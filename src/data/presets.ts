export type VoiceId = "Charon" | "Puck" | "Fenrir";
export type TtsModelId = "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts";
export type LanguageCode = "hi-IN" | "en-IN";

export interface VoicePreset {
  id: VoiceId;
  displayName: string;
  archetype: string;
  description: string;
  avatarUrl: string;
  defaultStyleNote: string;
}

export interface StylePreset {
  id: string;
  label: string;
  prompt: string;
}

export interface GeneratedTake {
  id: string;
  label: string;
  createdAt: string;
  voice: VoiceId;
  voiceName: string;
  model: TtsModelId;
  language: LanguageCode;
  styleLabel: string;
  durationSeconds: number;
  byteLength: number;
  sampleRate: number;
  blob: Blob;
  url: string;
  peaks: number[];
  scriptSnapshot: string;
  isStitched?: boolean;
}

export interface ScriptSegment {
  id: string;
  index: number;
  title: string;
  text: string;
}

export const DEFAULT_SCRIPT = `Imagine karo tum online shopping kar rahe ho.

Tumne Pay Now button click kiya, lekin internet slow hone ki wajah se response nahi aaya.

Tumne socha payment nahi hui, aur dobara button click kar diya.

Aur suddenly… tumhare account se do baar paise deduct ho gaye!

Ye sirf tumhare saath nahi hota. Ye ek real-world software engineering problem hai.

But why does this happen?

Jab user payment request send karta hai, network delay ya timeout ki wajah se response late aa sakta hai.

Lekin iska matlab ye nahi ki payment process nahi hui.

Agar application same request dobara process kar de, toh duplicate payment create ho sakti hai.

Ab iska solution kya hai?

Developers use karte hain Idempotency Keys.

Jab payment request generate hoti hai, backend us request ke saath ek unique key attach karta hai.

Agar same request dobara aati hai, toh system usse new payment ki tarah process nahi karta.

Instead, pehle wale result ko return karta hai.

Frontend par Pay Now button temporarily disable karna bhi helpful hai, lekin sirf button disable karna complete solution nahi hai.

Actual protection backend par implement honi chahiye.

Agar tum sirf technology use nahi, balki uske peeche ki engineering bhi samajhna chahte ho, toh abhi YouTube par CODING BYTES ko Subscribe karo aur Instagram par @coding_bytes ko Follow karo!

Yahan milenge real-world tech problems, smart solutions aur aisi knowledge jo tumhari coding skills ko next level tak le jaayegi.

Subscribe karo, Follow karo aur technology ke saath updated raho!

CODING BYTES — REAL TECH. REAL SOLUTIONS!`;

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "Charon",
    displayName: "Rohan",
    archetype: "Deep Explainer",
    description: "Baritone, crisp Hindi-English articulation for tech breakdowns.",
    avatarUrl: "/src/assets/images/narrator_charon_portrait_1797829074233.jpg",
    defaultStyleNote:
      "Confident Indian male software engineer voice, deep warm studio baritone, clear natural Hindi-English (Hinglish) accent from India, crisp diction on English tech terms.",
  },
  {
    id: "Puck",
    displayName: "Arjun",
    archetype: "Energetic Creator",
    description: "Bright, punchy pacing ideal for YouTube Shorts and Reels.",
    avatarUrl: "/src/assets/images/narrator_puck_portrait_1797829076932.jpg",
    defaultStyleNote:
      "Energetic young Indian male tech YouTuber speaking natural Hinglish with relatable warmth, brisk conversational pacing, engaging upward inflection on hooks and strong punch on the CTA.",
  },
  {
    id: "Fenrir",
    displayName: "Vikram",
    archetype: "Documentary Host",
    description: "Grounded, composed tone with dramatic storytelling pauses.",
    avatarUrl: "/src/assets/images/narrator_fenrir_portrait_1797829075359.jpg",
    defaultStyleNote:
      "Warm, authoritative Indian male documentary narrator speaking natural Hindi-English (Hinglish), steady confident cadence with deliberate suspenseful pauses before key reveals.",
  },
];

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "explainer",
    label: "Tech Explainer",
    prompt:
      "Confident, clear Indian male educator speaking natural Hindi-English (Hinglish). Balanced conversational pace, clean emphasis on 'Idempotency Keys', natural pauses between sentences, warm studio broadcast tone, and upbeat closing sign-off.",
  },
  {
    id: "reel",
    label: "Fast Reel",
    prompt:
      "High-energy Indian male tech content creator recording a viral Instagram Reel in natural Hinglish. Crisp hook delivery, dynamic suspense on 'do baar paise deduct ho gaye', brisk engaging rhythm, and punchy confident call to action.",
  },
  {
    id: "calm",
    label: "Calm Deep Dive",
    prompt:
      "Calm, articulate Indian male senior engineer explaining system design over a studio condenser mic in natural Hindi-English (Hinglish). Measured pacing, thoughtful pauses, clear explanation, zero shouting.",
  },
  {
    id: "dramatic",
    label: "Bold Story",
    prompt:
      "Compelling Indian male documentary host narrating a real-world engineering problem in Hinglish. Build tension in the opening lines, pause briefly after rhetorical questions, deliver 'Idempotency Keys' with authority, and finish strongly on 'CODING BYTES'.",
  },
];

export const MODEL_OPTIONS: Array<{
  id: TtsModelId;
  label: string;
  detail: string;
}> = [
  {
    id: "gemini-3.8-flash-tts",
    label: "Studio Expressive",
    detail: "Best nuance, pauses, and custom Indian male tone direction",
  },
  {
    id: "gemini-3.8-flash-lite-tts",
    label: "Fast Draft",
    detail: "Quicker turnaround for rapid script checks and iterations",
  },
];

export const PLAYBACK_SPEEDS = [0.85, 1, 1.15, 1.25];

export function splitScriptIntoBeats(script: string): ScriptSegment[] {
  const paragraphs = script
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [];

  // Group short consecutive lines into balanced editorial beats for easy auditioning
  const groups: Array<{ title: string; lines: string[] }> = [];
  const total = paragraphs.length;

  const beatNames = ["Hook", "The Problem", "How It Happens", "Solution", "Engineering Rule", "Outro & CTA"];

  if (total <= 6) {
    paragraphs.forEach((p, idx) => {
      groups.push({ title: beatNames[idx] || `Beat ${idx + 1}`, lines: [p] });
    });
  } else {
    // Preserve clear narrative flow across 5–6 coherent segments
    const chunkSize = Math.ceil(total / 5);
    let idx = 0;
    let groupNum = 0;
    while (idx < total) {
      const slice = paragraphs.slice(idx, idx + chunkSize);
      const isLast = idx + chunkSize >= total;
      const title =
        isLast && slice.some((l) => /CODING BYTES|Subscribe|Follow/i.test(l))
          ? "Outro & CTA"
          : beatNames[groupNum] || `Beat ${groupNum + 1}`;
      groups.push({ title, lines: slice });
      idx += chunkSize;
      groupNum += 1;
    }
  }

  return groups.map((g, index) => ({
    id: `beat-${index + 1}`,
    index: index + 1,
    title: g.title,
    text: g.lines.join("\n\n"),
  }));
}

export function estimateWordCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateDurationSeconds(text: string): number {
  const words = estimateWordCount(text);
  // Natural Hindi-English conversational narration averages ~140 words/min (~2.33 words/sec)
  return Math.round(words / 2.25);
}
