import { useState } from "react";
import { Loader2, Mic, User } from "lucide-react";
import {
  LanguageCode,
  MODEL_OPTIONS,
  STYLE_PRESETS,
  TtsModelId,
  VOICE_PRESETS,
  VoiceId,
} from "../data/presets";

interface VoicePickerProps {
  selectedVoice: VoiceId;
  onSelectVoice: (voice: VoiceId) => void;
  selectedStyleId: string;
  onSelectStyle: (styleId: string) => void;
  customDirection: string;
  onChangeDirection: (val: string) => void;
  selectedModel: TtsModelId;
  onSelectModel: (model: TtsModelId) => void;
  selectedLanguage: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  elapsedSeconds: number;
  disabled: boolean;
}

export function VoicePicker({
  selectedVoice,
  onSelectVoice,
  selectedStyleId,
  onSelectStyle,
  customDirection,
  onChangeDirection,
  selectedModel,
  onSelectModel,
  selectedLanguage,
  onSelectLanguage,
  onGenerate,
  isGenerating,
  elapsedSeconds,
  disabled,
}: VoicePickerProps) {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <aside className="flex flex-col gap-6 rounded-xl border border-white/[0.08] bg-[#12161E] p-5">
      {/* Narrator selection */}
      <div>
        <div className="flex items-baseline justify-between gap-2 pb-3">
          <h2 className="text-base font-semibold text-[#F1F5F9]">Narrator Voice</h2>
          <span className="text-xs text-slate-400">Indian Male</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {VOICE_PRESETS.map((preset) => {
            const active = selectedVoice === preset.id;
            const imgFailed = failedImages[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectVoice(preset.id)}
                className={`group flex items-center gap-3.5 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] ${
                  active
                    ? "border-[#E85D2A]/70 bg-[#1B1F29]"
                    : "border-white/[0.07] bg-[#0E1218] hover:border-white/[0.16] hover:bg-[#151A24]"
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#1A202C]">
                  {imgFailed ? (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1F2937] to-[#0F172A] text-slate-400">
                      <User className="h-5 w-5" />
                    </div>
                  ) : (
                    <img
                      src={preset.avatarUrl}
                      alt={`${preset.displayName}, Indian male narrator`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [preset.id]: true }))
                      }
                      className="h-full w-full object-cover object-top"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F1F5F9] truncate">
                      {preset.displayName}
                    </span>
                    <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                      {preset.archetype}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400 line-clamp-2">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="h-px bg-white/[0.07]" />

      {/* Delivery style */}
      <div>
        <div className="flex items-baseline justify-between gap-2 pb-3">
          <h2 className="text-base font-semibold text-[#F1F5F9]">Delivery Tone</h2>
          <span className="text-xs text-slate-400">Direction</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B0E13] p-1">
          {STYLE_PRESETS.map((style) => {
            const active = selectedStyleId === style.id;
            return (
              <button
                key={style.id}
                type="button"
                onClick={() => onSelectStyle(style.id)}
                className={`rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  active
                    ? "bg-[#1C2330] text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {style.label}
              </button>
            );
          })}
        </div>

        <label htmlFor="voice-direction" className="mt-3 block text-xs text-slate-400">
          Voice direction notes
        </label>
        <textarea
          id="voice-direction"
          rows={3}
          value={customDirection}
          onChange={(e) => onChangeDirection(e.target.value)}
          placeholder="Describe accent, pacing, pauses, and emphasis..."
          className="mt-1.5 w-full resize-none rounded-lg border border-white/[0.08] bg-[#0B0E13] px-3 py-2.5 text-xs leading-relaxed text-slate-200 placeholder:text-slate-500 focus:border-[#E85D2A]/70 focus:outline-none"
        />
      </div>

      <div className="h-px bg-white/[0.07]" />

      {/* Engine & Locale */}
      <div className="flex flex-col gap-4">
        <div>
          <span className="block text-xs text-slate-400 pb-2">Locale Accent</span>
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/[0.08] bg-[#0B0E13] p-1">
            {(
              [
                { code: "hi-IN", label: "Hindi (India)" },
                { code: "en-IN", label: "Indian English" },
              ] as Array<{ code: LanguageCode; label: string }>
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => onSelectLanguage(opt.code)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap truncate ${
                  selectedLanguage === opt.code
                    ? "bg-[#1C2330] text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-xs text-slate-400 pb-2">Speech Engine</span>
          <div className="flex flex-col gap-1.5">
            {MODEL_OPTIONS.map((model) => {
              const active = selectedModel === model.id;
              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => onSelectModel(model.id)}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-[#E85D2A]/60 bg-[#1B1F29]"
                      : "border-white/[0.07] bg-[#0E1218] hover:border-white/[0.15]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F1F5F9]">
                      {model.label}
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      {active ? "Selected" : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{model.detail}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Primary action */}
      <button
        type="button"
        onClick={onGenerate}
        disabled={isGenerating || disabled}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#E85D2A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#D14E1F] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#12161E]"
      >
        {isGenerating ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="tabular-nums">Generating take · {elapsedSeconds}s</span>
          </>
        ) : (
          <>
            <Mic className="h-4 w-4" />
            <span>Generate Full Voiceover</span>
          </>
        )}
      </button>
    </aside>
  );
}
