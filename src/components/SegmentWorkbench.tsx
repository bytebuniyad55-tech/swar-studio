import { useRef, useState } from "react";
import { Download, Layers, Loader2, Pause, Play, RefreshCw } from "lucide-react";
import { ScriptSegment } from "../data/presets";
import { formatTime, triggerWavDownload } from "../utils/audio";

export interface RenderedSegment {
  segmentId: string;
  blob: Blob;
  url: string;
  durationSeconds: number;
  voiceName: string;
}

interface SegmentWorkbenchProps {
  segments: ScriptSegment[];
  renderedMap: Record<string, RenderedSegment>;
  activeSegmentId: string | null;
  isStitching: boolean;
  pauseMs: number;
  onChangePauseMs: (ms: number) => void;
  onGenerateSegment: (segment: ScriptSegment) => Promise<void>;
  onGenerateAllAndStitch: () => Promise<void>;
  onStitchExisting: () => Promise<void>;
  isBatchRunning: boolean;
}

export function SegmentWorkbench({
  segments,
  renderedMap,
  activeSegmentId,
  isStitching,
  pauseMs,
  onChangePauseMs,
  onGenerateSegment,
  onGenerateAllAndStitch,
  onStitchExisting,
  isBatchRunning,
}: SegmentWorkbenchProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const readyCount = segments.filter((s) => Boolean(renderedMap[s.id])).length;
  const allReady = segments.length > 0 && readyCount === segments.length;

  const handleTogglePlay = (segId: string, url: string) => {
    const el = audioRef.current;
    if (!el) return;

    if (playingId === segId) {
      el.pause();
      setPlayingId(null);
      return;
    }

    el.src = url;
    el.play()
      .then(() => setPlayingId(segId))
      .catch(() => setPlayingId(null));
  };

  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12161E] p-5">
      <audio
        ref={audioRef}
        onEnded={() => setPlayingId(null)}
        onPause={() => {
          if (audioRef.current?.ended) setPlayingId(null);
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/[0.07]">
        <div>
          <h2 className="text-xl font-semibold text-[#F1F5F9]">Beat-by-Beat Studio</h2>
          <p className="mt-1 text-sm text-slate-400">
            Generate or re-record individual sections, then combine them into one continuous master WAV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <label htmlFor="beat-pause" className="whitespace-nowrap">
              Beat pause
            </label>
            <select
              id="beat-pause"
              value={pauseMs}
              onChange={(e) => onChangePauseMs(Number(e.target.value))}
              className="rounded-md border border-white/[0.1] bg-[#0B0E13] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-[#E85D2A] focus:outline-none tabular-nums"
            >
              <option value={180}>180 ms</option>
              <option value={280}>280 ms</option>
              <option value={400}>400 ms</option>
              <option value={600}>600 ms</option>
            </select>
          </div>

          {allReady ? (
            <button
              type="button"
              onClick={onStitchExisting}
              disabled={isStitching || isBatchRunning}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E85D2A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#D14E1F] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isStitching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Layers className="h-4 w-4" />
              )}
              <span>Export Master WAV</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGenerateAllAndStitch}
              disabled={isBatchRunning || isStitching || segments.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#E85D2A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#D14E1F] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isBatchRunning || isStitching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Layers className="h-4 w-4" />
              )}
              <span>Render All & Stitch</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-2 divide-y divide-white/[0.06]">
        {segments.map((seg) => {
          const rendered = renderedMap[seg.id];
          const isBusy = activeSegmentId === seg.id;
          const isPlaying = playingId === seg.id;

          return (
            <div
              key={seg.id}
              className="flex flex-col gap-3 py-4 md:flex-row md:items-start md:justify-between md:gap-6"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-[#F1F5F9]">
                    {String(seg.index).padStart(2, "0")}. {seg.title}
                  </span>
                  {rendered && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-slate-300">
                        {formatTime(rendered.durationSeconds)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{rendered.voiceName}</span>
                    </>
                  )}
                </div>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-300 max-w-2xl">
                  {seg.text}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 md:pt-1">
                {rendered && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(seg.id, rendered.url)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#181D27] px-3 text-xs font-medium text-white transition-colors hover:bg-[#222938] whitespace-nowrap"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Play</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        triggerWavDownload(
                          rendered.blob,
                          `coding-bytes-beat-${String(seg.index).padStart(2, "0")}`
                        )
                      }
                      aria-label={`Download beat ${seg.index}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#181D27] text-slate-300 transition-colors hover:bg-[#222938] hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => onGenerateSegment(seg)}
                  disabled={isBusy || isBatchRunning}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0B0E13] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#E85D2A]/60 hover:text-white disabled:opacity-50 whitespace-nowrap"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85D2A]" />
                      <span>Rendering</span>
                    </>
                  ) : rendered ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Redo</span>
                    </>
                  ) : (
                    <span>Render Beat</span>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {readyCount > 0 && readyCount < segments.length && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
          <p className="text-xs text-slate-400 tabular-nums">
            {readyCount} of {segments.length} beats rendered in this session.
          </p>
          <button
            type="button"
            onClick={onStitchExisting}
            disabled={isStitching || isBatchRunning}
            className="text-xs font-medium text-[#E85D2A] hover:text-[#F27A4E] transition-colors whitespace-nowrap"
          >
            Combine {readyCount} ready beats into WAV
          </button>
        </div>
      )}
    </section>
  );
}
