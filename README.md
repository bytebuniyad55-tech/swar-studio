# Swar Studio — Hindi Male Voiceover Generator

An Indian male Hindi & Hinglish voiceover studio built with **Gemini Text-to-Speech (`gemini-3.8-flash-tts` / `gemini-3.8-flash-lite-tts`)**, pre-loaded with the **CODING BYTES — Idempotency Keys** script.

## Live Preview

- **Shared App Preview:** https://ais-pre-io7n6u7nyvdkoz7ktwx2ke-475635620080.asia-northeast1.run.app

## Features

- Three Indian male narrator voice presets (**Rohan / Charon**, **Arjun / Puck**, **Vikram / Fenrir**)
- Delivery tone presets (**Tech Explainer**, **Fast Reel**, **Calm Deep Dive**, **Bold Story**) + editable direction notes
- **Devanagari Hindi** conversion & **Tighten for 60s** script helpers
- Real decoded **canvas waveform scrubber**, speed control (`0.85x`–`1.25x`), and **24 kHz WAV export**
- Beat-by-beat **Segments** synthesis with master WAV stitching and session **Takes** comparison

## Project Structure

This repository includes two clean versions so you can learn, customize, or deploy easily:

```text
.
├── src/                  # React + Tailwind + Express app (used for AI Studio live preview)
├── server.ts             # Express backend (TypeScript) calling Gemini 3.8 TTS securely
├── mern-js/              # Simple HTML, CSS, JavaScript + Node/Express version (no build step)
│   ├── server.js         # Plain JavaScript Express server
│   ├── package.json
│   ├── .env.example
│   └── public/
│       ├── index.html    # Pure semantic HTML
│       ├── style.css     # Plain CSS
│       ├── app.js        # Vanilla JavaScript (waveform player, TTS, WAV stitcher)
│       └── images/       # Narrator portraits
├── .env.example          # Environment variable template (never commit .env)
└── README.md
```

## Run Locally

### Option 1: Simple HTML / CSS / JavaScript + Node/Express (`mern-js/`)

```bash
cd mern-js
npm install
cp .env.example .env
# Add your GEMINI_API_KEY inside .env
npm start
```

Open `http://localhost:3000` in your browser.

### Option 2: Root React + Express App

```bash
npm install
cp .env.example .env
# Add your GEMINI_API_KEY inside .env
npm run dev
```

Open `http://localhost:3000` in your browser.

## Publishing to GitHub & Hosting Notes

- Never commit your `.env` file or API key (`.gitignore` already ignores `.env*` while keeping `.env.example`).
- Because this app calls Gemini Text-to-Speech securely from Node.js/Express (`process.env.GEMINI_API_KEY`), deploy to a Node host (like AI Studio Publish, Render, or Railway) rather than static-only GitHub Pages so voice generation works live.
- Optional **MongoDB** upgrade: session preferences are currently stored in `localStorage`, and takes live in memory; you can connect MongoDB with Mongoose in `server.js` whenever you want cloud-saved take history.
