import { useEffect, useRef, useState } from "react";
import { Download, Loader2, Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { GeneratedTake, PLAYBACK_SPEEDS } from "../data/presets";
import { formatFileSize, formatTime, triggerWavDownload } from "../utils/audio";

interface WaveformPlayerProps {
  take: GeneratedTake | null;
  isGenerating: boolean;
  elapsedSeconds: number;
  onGenerateClick: () => void;
}

export function WaveformPlayer({
  take,
  isGenerating,
  elapsedSeconds,
  onGenerateClick,
}: WaveformPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(take?.durationSeconds || 0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = speed;
    }
  }, [take?.id]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(240, Math.floor(rect.width));
    const height = Math.max(72, Math.floor(rect.height));

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const midY = height / 2;
    const peaks = take?.peaks ?? [];
    const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

    if (peaks.length === 0) {
      // Calm reference baseline before first take is generated
      ctx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      const tickCount = 64;
      const gap = width / tickCount;
      for (let i = 0; i < tickCount; i += 1) {
        const x = i * gap + gap / 2;
        const h = i % 8 === 0 ? 12 : i % 4 === 0 ? 7 : 3;
        ctx.fillStyle = "rgba(148, 163, 184, 0.16)";
        ctx.fillRect(x - 1, midY - h / 2, 2, h);
      }
      return;
    }

    const barCount = peaks.length;
    const step = width / barCount;
    const barWidth = Math.max(2, Math.min(4, step * 0.56));
    const maxAmp = height * 0.43;

    for (let i = 0; i < barCount; i += 1) {
      const ratio = i / barCount;
      const amp = Math.max(3, peaks[i] * maxAmp);
      const x = i * step + (step - barWidth) / 2;

      const isPlayed = ratio <= progress;
      const isHovered = hoverRatio !== null && ratio <= hoverRatio && !isPlayed;

      if (isPlayed) {
        ctx.fillStyle = "#E85D2A";
      } else if (isHovered) {
        ctx.fillStyle = "rgba(232, 93, 42, 0.45)";
      } else {
        ctx.fillStyle = "rgba(148, 163, 184, 0.34)";
      }

      const radius = Math.min(2, barWidth / 2);
      const y = midY - amp;
      const h = amp * 2;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, h, radius);
      ctx.fill();
    }

    // Crisp playhead marker
    if (progress > 0 || isPlaying) {
      const px = progress * width;
      ctx.fillStyle = "#F8FAFC";
      ctx.fillRect(px - 0.75, 4, 1.5, height - 8);
    }
  }, [take, currentTime, duration, hoverRatio, isPlaying]);

  const handleTogglePlay = async () => {
    if (!audioRef.current || !take) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleRestart = () => {
    if (!audioRef.current || !take) return;
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    if (!isPlaying) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!audioRef.current || !take || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const nextTime = ratio * duration;
    audioRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!take) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoverRatio(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
  };

  const handleDownload = () => {
    if (!take) return;
    const slug = `coding-bytes-${take.voiceName.toLowerCase()}-hindi`;
    triggerWavDownload(take.blob, slug);
  };

  return (
    <section
      aria-label="Audio master deck"
      className="rounded-xl border border-white/[0.08] bg-[#12161E] p-5"
    >
      {take && (
        <audio
          ref={audioRef}
          src={take.url}
          preload="metadata"
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration) && e.currentTarget.duration > 0) {
              setDuration(e.currentTarget.duration);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(duration);
          }}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-sm font-medium text-[#F1F5F9]">
            <Volume2 className="h-4 w-4 text-[#E85D2A] shrink-0" />
            <span className="truncate">
              {take ? take.label : "Master Audio Output"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {take ? (
              <>
                <span>{take.voiceName} ({take.voice})</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>{take.styleLabel}</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="tabular-nums">{(take.sampleRate / 1000).toFixed(0)} kHz WAV</span>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span className="tabular-nums">{formatFileSize(take.byteLength)}</span>
              </>
            ) : (
              "Ready to render a 24 kHz mono WAV take from your script."
            )}
          </p>
        </div>

        <div className="font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap shrink-0">
          {formatTime(currentTime)} <span className="text-slate-500">/</span> {formatTime(duration)}
        </div>
      </div>

      {/* Waveform surface */}
      <div className="relative rounded-lg bg-[#0B0E13] px-3 py-2 border border-white/[0.06]">
        {isGenerating ? (
          <div className="flex h-[84px] flex-col items-center justify-center gap-2 text-center">
            <div className="flex items-center gap-2 text-sm font-medium text-[#F1F5F9]">
              <Loader2 className="h-4 w-4 animate-spin text-[#E85D2A]" />
              <span>Synthesizing Indian male voiceover</span>
            </div>
            <p className="text-xs text-slate-400 tabular-nums">
              Waiting for Gemini Speech studio render · {elapsedSeconds}s elapsed
            </p>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            onClick={handleSeek}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverRatio(null)}
            className={`h-[84px] w-full block ${take ? "cursor-pointer" : "cursor-default"}`}
          />
        )}
      </div>

      {/* Transport bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={take ? handleTogglePlay : onGenerateClick}
            disabled={isGenerating}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#E85D2A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#D14E1F] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12161E]"
          >
            {take ? (
              isPlaying ? (
                <>
                  <Pause className="h-4 w-4 fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  <span>Play Take</span>
                </>
              )
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Generate & Play</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            disabled={!take || isGenerating}
            aria-label="Restart playback"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.1] bg-[#181D27] text-slate-300 transition-colors hover:bg-[#1F2633] hover:text-white disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Speed segmented control */}
          <div
            role="group"
            aria-label="Playback speed"
            className="flex items-center gap-0.5 rounded-lg border border-white/[0.08] bg-[#0B0E13] p-0.5"
          >
            {PLAYBACK_SPEEDS.map((val) => {
              const active = speed === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSpeed(val)}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#1C2330] text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {val}x
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!take || isGenerating}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/[0.12] bg-[#181D27] px-4 text-sm font-medium text-[#F1F5F9] transition-colors hover:bg-[#212836] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
          >
            <Download className="h-4 w-4" />
            <span>Download WAV</span>
          </button>
        </div>
      </div>
    </section>
  );
}
