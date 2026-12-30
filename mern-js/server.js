import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "4mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Shared text client (Gemini Helium)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

const ALLOWED_VOICES = new Set(["Charon", "Puck", "Fenrir"]);
const ALLOWED_MODELS = new Set(["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]);
const ALLOWED_LANGUAGES = new Set(["hi-IN", "en-IN"]);

function parseWavInfo(buffer) {
  const fallback = { durationSeconds: 0, sampleRate: 24000 };
  if (buffer.length < 44) return fallback;

  const riff = buffer.toString("ascii", 0, 4);
  const wave = buffer.toString("ascii", 8, 12);
  if (riff !== "RIFF" || wave !== "WAVE") return fallback;

  let offset = 12;
  let sampleRate = 24000;
  let byteRate = 48000;
  let dataSize = Math.max(0, buffer.length - 44);

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;

    if (chunkId === "fmt " && dataOffset + 16 <= buffer.length) {
      sampleRate = buffer.readUInt32LE(dataOffset + 4);
      byteRate = buffer.readUInt32LE(dataOffset + 8);
    } else if (chunkId === "data") {
      dataSize = Math.min(chunkSize, buffer.length - dataOffset);
      break;
    }

    offset = dataOffset + chunkSize + (chunkSize % 2);
  }

  return {
    durationSeconds: byteRate > 0 ? Number((dataSize / byteRate).toFixed(2)) : 0,
    sampleRate,
  };
}

function findAudioData(interaction) {
  if (interaction?.output_audio?.data) {
    return {
      data: interaction.output_audio.data,
      mimeType: interaction.output_audio.mime_type || "audio/wav",
    };
  }

  if (Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step.type === "model_output" && Array.isArray(step.content)) {
        for (let j = step.content.length - 1; j >= 0; j--) {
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(fn, maxRetries = 2) {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const status = err?.status || err?.statusCode || err?.error?.code || 500;
      const retryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || attempt >= maxRetries) throw err;
      await sleep(900 * Math.pow(2, attempt));
      attempt++;
    }
  }
}

// Generate Indian male Hindi/Hinglish voiceover (WAV)
app.post("/api/tts", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing. Copy .env.example to .env and add your key.",
      });
    }

    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    if (!text) {
      return res.status(400).json({ error: "Please enter script text first." });
    }
    if (text.length > 8000) {
      return res.status(400).json({ error: "Script text exceeds the 8,000-character limit." });
    }

    const voice = ALLOWED_VOICES.has(req.body?.voice) ? req.body.voice : "Charon";
    const model = ALLOWED_MODELS.has(req.body?.model) ? req.body.model : "gemini-3.8-flash-tts";
    const language = ALLOWED_LANGUAGES.has(req.body?.language) ? req.body.language : "hi-IN";
    const style =
      typeof req.body?.style === "string" && req.body.style.trim()
        ? req.body.style.trim().slice(0, 420)
        : "Confident Indian male tech educator speaking natural Hindi-English (Hinglish) with crisp articulation and warm studio broadcast tone.";

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model,
        input: [
          {
            type: "text",
            text,
            annotations: [{ type: "speech_metadata", style }],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [{ language, voice }],
        },
        store: false,
      })
    );

    const extracted = findAudioData(interaction);
    if (!extracted) {
      return res.status(502).json({ error: "Speech model returned no audio data." });
    }

    const wavBuffer = Buffer.from(extracted.data, "base64");
    const wavInfo = parseWavInfo(wavBuffer);

    res.json({
      audioBase64: extracted.data,
      mimeType: extracted.mimeType,
      durationSeconds: wavInfo.durationSeconds,
      sampleRate: wavInfo.sampleRate,
      byteLength: wavBuffer.length,
      voice,
      model,
      language,
    });
  } catch (err) {
    const status = err?.status || err?.statusCode || 500;
    const message = err?.error?.message || err?.message || "Voiceover synthesis failed.";
    res.status(status >= 400 && status <= 599 ? status : 500).json({ error: message });
  }
});

// Convert Hinglish to Devanagari Hindi or tighten for a 60s Reel
app.post("/api/script/adapt", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing. Copy .env.example to .env and add your key.",
      });
    }

    const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
    const mode = req.body?.mode === "tighten" ? "tighten" : "devanagari";
    if (!text) {
      return res.status(400).json({ error: "Please provide script text to adapt." });
    }

    const systemInstruction =
      mode === "devanagari"
        ? "Convert Romanized Hindi-English (Hinglish) voiceover scripts into clean Devanagari Hindi for natural Indian male TTS pronunciation. Keep English tech terms, brand names, and handles (Pay Now, Idempotency Keys, CODING BYTES, @coding_bytes) readable. Output only the rewritten script."
        : "Tighten this Hindi-English (Hinglish) tech voiceover script for a crisp 50–60 second YouTube Short or Instagram Reel while keeping the hook, Idempotency Keys explanation, and CODING BYTES call-to-action. Output only the rewritten script.";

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
      return res.status(502).json({ error: "Could not adapt script right now." });
    }

    res.json({ text: adaptedText, mode });
  } catch (err) {
    const status = err?.status || err?.statusCode || 500;
    const message = err?.error?.message || err?.message || "Script adaptation failed.";
    res.status(status >= 400 && status <= 599 ? status : 500).json({ error: message });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Swar Studio (Simple JS) running at http://localhost:${PORT}`);
});
