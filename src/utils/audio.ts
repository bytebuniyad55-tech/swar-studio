export function base64ToBlob(base64: string, mimeType = "audio/wav"): Blob {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function decodeWavPeaks(blob: Blob, barCount = 96): Promise<{ peaks: number[]; duration: number }> {
  try {
    const arrayBuffer = await blob.arrayBuffer();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    try {
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
      const channelData = audioBuffer.getChannelData(0);
      const blockSize = Math.max(1, Math.floor(channelData.length / barCount));
      const rawPeaks: number[] = [];
      let maxPeak = 0;

      for (let i = 0; i < barCount; i += 1) {
        const start = i * blockSize;
        const end = Math.min(channelData.length, start + blockSize);
        let sumSq = 0;
        let count = 0;
        for (let j = start; j < end; j += 1) {
          const sample = channelData[j];
          sumSq += sample * sample;
          count += 1;
        }
        const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
        if (rms > maxPeak) maxPeak = rms;
        rawPeaks.push(rms);
      }

      const norm = maxPeak > 0.0001 ? maxPeak : 1;
      const peaks = rawPeaks.map((v) => Math.max(0.06, Math.min(1, v / norm)));
      return { peaks, duration: audioBuffer.duration };
    } finally {
      await ctx.close().catch(() => {});
    }
  } catch {
    // Fallback if browser decoder rejects an unusual chunk
    return { peaks: Array.from({ length: barCount }, () => 0.14), duration: 0 };
  }
}

interface ParsedWavPcm {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  pcmData: Uint8Array;
}

function extractPcmFromWav(bytes: Uint8Array): ParsedWavPcm {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataOffset = 44;
  let dataSize = Math.max(0, bytes.byteLength - 44);

  if (bytes.byteLength >= 44) {
    let offset = 12;
    while (offset + 8 <= bytes.byteLength) {
      const id = String.fromCharCode(
        bytes[offset],
        bytes[offset + 1],
        bytes[offset + 2],
        bytes[offset + 3]
      );
      const size = view.getUint32(offset + 4, true);
      const payloadStart = offset + 8;

      if (id === "fmt " && payloadStart + 16 <= bytes.byteLength) {
        channels = view.getUint16(payloadStart + 2, true);
        sampleRate = view.getUint32(payloadStart + 4, true);
        bitsPerSample = view.getUint16(payloadStart + 14, true);
      } else if (id === "data") {
        dataOffset = payloadStart;
        dataSize = Math.min(size, bytes.byteLength - payloadStart);
        break;
      }

      offset = payloadStart + size + (size % 2);
    }
  }

  return {
    sampleRate,
    channels,
    bitsPerSample,
    pcmData: bytes.subarray(dataOffset, dataOffset + dataSize),
  };
}

function buildWavFromPcm(
  pcmData: Uint8Array,
  sampleRate: number,
  channels: number,
  bitsPerSample: number
): Blob {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const wavBuffer = new ArrayBuffer(44 + pcmData.byteLength);
  const view = new DataView(wavBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmData.byteLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, pcmData.byteLength, true);

  new Uint8Array(wavBuffer, 44).set(pcmData);
  return new Blob([wavBuffer], { type: "audio/wav" });
}

export async function concatWavBlobs(
  blobs: Blob[],
  pauseMs = 280
): Promise<{ blob: Blob; durationSeconds: number; sampleRate: number }> {
  if (blobs.length === 0) {
    throw new Error("No audio segments available to combine.");
  }

  const parts: ParsedWavPcm[] = [];
  for (const blob of blobs) {
    const ab = await blob.arrayBuffer();
    parts.push(extractPcmFromWav(new Uint8Array(ab)));
  }

  const { sampleRate, channels, bitsPerSample } = parts[0];
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  const silenceSamples = Math.round((sampleRate * Math.max(0, pauseMs)) / 1000);
  const silenceBytes = silenceSamples * channels * bytesPerSample;

  let totalLength = 0;
  parts.forEach((p, idx) => {
    totalLength += p.pcmData.byteLength;
    if (idx < parts.length - 1) totalLength += silenceBytes;
  });

  const merged = new Uint8Array(totalLength);
  let cursor = 0;
  parts.forEach((p, idx) => {
    merged.set(p.pcmData, cursor);
    cursor += p.pcmData.byteLength;
    if (idx < parts.length - 1) {
      cursor += silenceBytes; // already zero-filled
    }
  });

  const byteRate = sampleRate * channels * bytesPerSample;
  const durationSeconds = byteRate > 0 ? Number((merged.byteLength / byteRate).toFixed(2)) : 0;

  return {
    blob: buildWavFromPcm(merged, sampleRate, channels, bitsPerSample),
    durationSeconds,
    sampleRate,
  };
}

export function triggerWavDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".wav") ? filename : `${filename}.wav`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
