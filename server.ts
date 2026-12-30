import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === "production";

// Shared text client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Charon", "Puck", "Fenrir"]);
const ALLOWED_MODELS = new Set(["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]);
const ALLOWED_LANGUAGES = new Set(["hi-IN", "en-IN"]);

function parseWavInfo(buffer: Buffer): {
  durationSeconds: number;
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
} {
  const fallback = {
    durationSeconds: 0,
    sampleRate: 24000,
    channels: 1,
    bitsPerSample: 16,
  };

  if (buffer.length < 44) return fallback;
  const riff = buffer.toString("ascii", 0, 4);
  const wave = buffer.toString("ascii", 8, 12);
  if (riff !== "RIFF" || wave !== "WAVE") return fallback;

  let offset = 12;
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let byteRate = 48000;
  let dataSize = Math.max(0, buffer.length - 44);

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const chunkDataOffset = offset + 8;

    if (chunkId === "fmt " && chunkDataOffset + 16 <= buffer.length) {
      channels = buffer.readUInt16LE(chunkDataOffset + 2);
      sampleRate = buffer.readUInt32LE(chunkDataOffset + 4);
      byteRate = buffer.readUInt32LE(chunkDataOffset + 8);
      bitsPerSample = buffer.readUInt16LE(chunkDataOffset + 14);
    } else if (chunkId === "data") {
      dataSize = Math.min(chunkSize, buffer.length - chunkDataOffset);
      break;
    }

    offset = chunkDataOffset + chunkSize + (chunkSize % 2);
  }

  const durationSeconds = byteRate > 0 ? dataSize / byteRate : 0;
  return {
    durationSeconds: Number(durationSeconds.toFixed(2)),
    sampleRate,
    channels,
    bitsPerSample,
  };
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err as {
    status?: number;
    statusCode?: number;
    code?: number;
    message?: string;
    error?: { message?: string; status?: string; code?: number };
  };
  const statusCandidate = raw?.status ?? raw?.statusCode ?? raw?.error?.code ?? 500;
  const status =
    typeof statusCandidate === "number" && statusCandidate >= 400 && statusCandidate <= 599
      ? statusCandidate
      : 500;

  let message =
    raw?.error?.message ||
    raw?.message ||
    "Voiceover synthesis failed. Please try again.";

  if (status === 403 || message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")) {
    message =
      "Unable to authenticate with Gemini API. Please check your API key in Settings > Secrets.";
  } else if (status === 429 || message.includes("RESOURCE_EXHAUSTED")) {
    message =
      "Rate limit or quota reached while generating audio. Please wait a moment and retry, or verify your billing tier in Settings > Secrets.";
  } else if (status === 404) {
    message = "Requested speech model was not found on the v1beta endpoint.";
  }

  return { status, message };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const { status } = extractApiError(err);
      const retryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || attempt >= maxRetries) {
        throw err;
      }
      const delayMs = 900 * Math.pow(2, attempt);
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

function findAudioFromInteraction(interaction: {
  output_audio?: { data?: string; mime_type?: string };
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; data?: string; mime_type?: string }>;
  }>;
}): { data: string; mimeType: string } | null {
  if (interaction.output_audio?.data) {
    return {
      data: interaction.output_audio.data,
      mimeType: interaction.output_audio.mime_type || "audio/wav",
    };
  }
  if (Array.isArray(interaction.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i -= 1) {
      const step = interaction.steps[i];
      if (step.type === "model_output" && Array.isArray(step.content)) {
        for (let j = step.content.length - 1; j >= 0; j -= 1) {
          const part = step.content[j];
          if (part.type === "audio" && part.data) {
            return {
              data: part.data,
              mimeType: part.mime_type || "audio/wav",
            };
          }
        }
      }
    }
  }
  return null;
}

const app = express();
app.use(express.json({ limit: "4mb" }));

app.post("/api/tts", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      voice?: unknown;
      model?: unknown;
      style?: unknown;
      language?: unknown;
    };

    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) {
      res.status(400).json({ error: "Please provide script text to synthesize." });
      return;
    }
    if (text.length > 8000) {
      res.status(400).json({ error: "Script text exceeds the 8,000-character limit per take." });
      return;
    }

    const voice =
      typeof body.voice === "string" && ALLOWED_VOICES.has(body.voice) ? body.voice : "Charon";
    const model =
      typeof body.model === "string" && ALLOWED_MODELS.has(body.model)
        ? body.model
        : "gemini-3.8-flash-tts";
    const language =
      typeof body.language === "string" && ALLOWED_LANGUAGES.has(body.language)
        ? body.language
        : "hi-IN";

    const rawStyle = typeof body.style === "string" ? body.style.trim() : "";
    const style = rawStyle
      ? rawStyle.slice(0, 420)
      : "Confident Indian male tech educator speaking natural Hindi-English (Hinglish) with crisp articulation, engaging studio warmth, natural pauses, and subtle emphasis on engineering terms and the closing call to action.";

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model,
        input: [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language,
              voice,
            },
          ],
        },
        store: false,
      })
    );

    const extracted = findAudioFromInteraction(
      interaction as {
        output_audio?: { data?: string; mime_type?: string };
        steps?: Array<{
          type?: string;
          content?: Array<{ type?: string; data?: string; mime_type?: string }>;
        }>;
      }
    );

    if (!extracted) {
      res.status(502).json({
        error: "The speech model returned an empty audio response. Please try again.",
      });
      return;
    }

    const wavBuffer = Buffer.from(extracted.data, "base64");
    const wavInfo = parseWavInfo(wavBuffer);

    res.json({
      audioBase64: extracted.data,
      mimeType: extracted.mimeType || "audio/wav",
      durationSeconds: wavInfo.durationSeconds,
      sampleRate: wavInfo.sampleRate,
      channels: wavInfo.channels,
      bitsPerSample: wavInfo.bitsPerSample,
      byteLength: wavBuffer.length,
      voice,
      model,
      language,
    });
  } catch (err) {
    const { status, message } = extractApiError(err);
    console.error("[POST /api/tts] Error:", message);
    res.status(status).json({ error: message });
  }
});

app.post("/api/script/adapt", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as { text?: unknown; mode?: unknown };
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const mode = body.mode === "tighten" ? "tighten" : "devanagari";

    if (!text) {
      res.status(400).json({ error: "Please provide script text to adapt." });
      return;
    }
    if (text.length > 8000) {
      res.status(400).json({ error: "Script text exceeds the 8,000-character limit." });
      return;
    }

    const systemInstruction =
      mode === "devanagari"
        ? "You convert Romanized Hindi-English (Hinglish) voiceover scripts into clean Devanagari Hindi for ultra-natural Indian male TTS pronunciation. Keep English technical terms, brand names, and social handles (such as Pay Now, Idempotency Keys, backend, frontend, YouTube, Instagram, CODING BYTES, @coding_bytes) in Latin script or natural phrasing so an Indian tech creator reads them smoothly. Preserve exact meaning, sentence rhythm, and paragraph breaks. Do not add commentary or quotes—output only the rewritten script."
        : "You tighten a Hindi-English (Hinglish) tech voiceover script for a crisp 50–60 second YouTube Short or Instagram Reel without losing the hook, the Idempotency Keys explanation, or the CODING BYTES call-to-action. Preserve the user's original Romanized Hinglish style and paragraph breaks. Do not add commentary, stage directions, or quotes—output only the rewritten script.";

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: "gemini-helium",
        input: text,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        store: false,
      })
    );

    const adaptedText = interaction.output_text?.trim();
    if (!adaptedText) {
      res.status(502).json({ error: "Unable to adapt the script right now. Please try again." });
      return;
    }

    res.json({ text: adaptedText, mode });
  } catch (err) {
    const { status, message } = extractApiError(err);
    console.error("[POST /api/script/adapt] Error:", message);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Swar Studio listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
