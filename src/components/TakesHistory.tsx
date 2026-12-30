import { Download, Play, Trash2 } from "lucide-react";
import { GeneratedTake } from "../data/presets";
import { formatFileSize, formatTime, triggerWavDownload } from "../utils/audio";

interface TakesHistoryProps {
  takes: GeneratedTake[];
  activeTakeId: string | null;
  onSelectTake: (id: string) => void;
  onDeleteTake: (id: string) => void;
  onGenerateFirst: () => void;
}

export function TakesHistory({
  takes,
  activeTakeId,
  onSelectTake,
  onDeleteTake,
  onGenerateFirst,
}: TakesHistoryProps) {
  return (
    <section className="rounded-xl border border-white/[0.08] bg-[#12161E] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-white/[0.07]">
        <div>
          <h2 className="text-xl font-semibold text-[#F1F5F9]">Session Takes</h2>
          <p className="mt-1 text-sm text-slate-400">
            Compare voices and delivery tones generated in this session, then download your favorite master WAV.
          </p>
        </div>
        <span className="text-xs text-slate-400 tabular-nums">
          {takes.length} {takes.length === 1 ? "take" : "takes"}
        </span>
      </div>

      {takes.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <p className="text-sm font-medium text-slate-200">No takes recorded yet</p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-400">
            Generate your first Indian male Hindi voiceover to compare pacing, download the WAV file, or audition alternate voices.
          </p>
          <button
            type="button"
            onClick={onGenerateFirst}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#E85D2A] px-4 text-sm font-medium text-white transition-colors hover:bg-[#D14E1F] whitespace-nowrap"
          >
            Generate First Take
          </button>
        </div>
      ) : (
        <div className="mt-2 divide-y divide-white/[0.06]">
          {takes.map((take) => {
            const isSelected = take.id === activeTakeId;
            return (
              <div
                key={take.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#F1F5F9] truncate">
                      {take.label}
                    </span>
                    {isSelected && (
                      <span className="text-xs font-medium text-[#E85D2A]">Active</span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
                    <span>
                      {take.voiceName} ({take.voice})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{take.styleLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatTime(take.durationSeconds)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFileSize(take.byteLength)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{take.createdAt}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onSelectTake(take.id)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? "border-[#E85D2A]/60 bg-[#1B1F29] text-white"
                        : "border-white/[0.12] bg-[#181D27] text-slate-200 hover:bg-[#222938]"
                    }`}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{isSelected ? "Loaded" : "Load"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      triggerWavDownload(
                        take.blob,
                        `coding-bytes-${take.voiceName.toLowerCase()}-${take.id.slice(-4)}`
                      )
                    }
                    aria-label={`Download ${take.label}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.1] bg-[#181D27] text-slate-300 transition-colors hover:bg-[#222938] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteTake(take.id)}
                    aria-label={`Remove ${take.label}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0E1218] text-slate-400 transition-colors hover:border-red-500/40 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
