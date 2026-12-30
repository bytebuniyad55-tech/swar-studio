/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Check, Copy, Loader2, RotateCcw, Languages, Scissors } from "lucide-react";
import {
  DEFAULT_SCRIPT,
  GeneratedTake,
  LanguageCode,
  ScriptSegment,
  STYLE_PRESETS,
  TtsModelId,
  VOICE_PRESETS,
  VoiceId,
  estimateDurationSeconds,
  estimateWordCount,
  splitScriptIntoBeats,
} from "./data/presets";
import { WaveformPlayer } from "./components/WaveformPlayer";
import { VoicePicker } from "./components/VoicePicker";
import { RenderedSegment, SegmentWorkbench } from "./components/SegmentWorkbench";
import { TakesHistory } from "./components/TakesHistory";
import { base64ToBlob, concatWavBlobs, decodeWavPeaks } from "./utils/audio";

type StudioView = "studio" | "segments" | "takes";

const STORAGE_KEY = "swar_studio_prefs_v1";

function loadSavedPrefs() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as {
      script?: string;
      voice?: VoiceId;
      styleId?: string;
      customDirection?: string;
      model?: TtsModelId;
      language?: LanguageCode;
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadSavedPrefs(), []);

  const [activeView, setActiveView] = useState<StudioView>("studio");
  const [script, setScript] = useState<string>(initialPrefs?.script || DEFAULT_SCRIPT);
  const [selectedVoice, setSelectedVoice] = useState<VoiceId>(initialPrefs?.voice || "Charon");
  const [selectedStyleId, setSelectedStyleId] = useState<string>(
    initialPrefs?.styleId || STYLE_PRESETS[0].id
  );
  const [customDirection, setCustomDirection] = useState<string>(
    initialPrefs?.customDirection || STYLE_PRESETS[0].prompt
  );
  const [selectedModel, setSelectedModel] = useState<TtsModelId>(
    initialPrefs?.model || "gemini-3.8-flash-tts"
  );
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageCode>(
    initialPrefs?.language || "hi-IN"
  );

  const [takes, setTakes] = useState<GeneratedTake[]>([]);
  const [activeTakeId, setActiveTakeId] = useState<string | null>(null);
  const [renderedSegments, setRenderedSegments] = useState<Record<string, RenderedSegment>>({});
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [isStitching, setIsStitching] = useState(false);
  const [pauseMs, setPauseMs] = useState(280);

  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isAdaptingScript, setIsAdaptingScript] = useState<"devanagari" | "tighten" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const takeCounterRef = useRef(1);
  const takesRef = useRef<GeneratedTake[]>([]);
  takesRef.current = takes;
  const renderedRef = useRef<Record<string, RenderedSegment>>({});
  renderedRef.current = renderedSegments;

  // Persist lightweight studio preferences locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          script,
          voice: selectedVoice,
          styleId: selectedStyleId,
          customDirection,
          model: selectedModel,
          language: selectedLanguage,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [script, selectedVoice, selectedStyleId, customDirection, selectedModel, selectedLanguage]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      takesRef.current.forEach((t) => URL.revokeObjectURL(t.url));
      Object.values(renderedRef.current).forEach((s) => URL.revokeObjectURL(s.url));
    };
  }, []);

  // Honest elapsed timer while waiting for Gemini TTS synthesis
  useEffect(() => {
    if (!isGenerating) {
      setElapsedSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const wordCount = useMemo(() => estimateWordCount(script), [script]);
  const estDuration = useMemo(() => estimateDurationSeconds(script), [script]);
  const segments = useMemo(() => splitScriptIntoBeats(script), [script]);
  const activeTake = useMemo(
    () => takes.find((t) => t.id === activeTakeId) || null,
    [takes, activeTakeId]
  );

  const currentVoicePreset = useMemo(
    () => VOICE_PRESETS.find((v) => v.id === selectedVoice) || VOICE_PRESETS[0],
    [selectedVoice]
  );

  const currentStylePreset = useMemo(
    () => STYLE_PRESETS.find((s) => s.id === selectedStyleId) || STYLE_PRESETS[0],
    [selectedStyleId]
  );

  const handleSelectStyle = (styleId: string) => {
    setSelectedStyleId(styleId);
    const preset = STYLE_PRESETS.find((s) => s.id === styleId);
    if (preset) {
      setCustomDirection(preset.prompt);
    }
  };

  const buildCombinedStylePrompt = () => {
    const parts = [currentVoicePreset.defaultStyleNote, customDirection.trim()].filter(Boolean);
    return parts.join(" ");
  };

  async function requestTtsAudio(textToSpeak: string) {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: textToSpeak,
        voice: selectedVoice,
        model: selectedModel,
        language: selectedLanguage,
        style: buildCombinedStylePrompt(),
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || "Failed to generate voiceover audio.");
    }
    if (!data?.audioBase64) {
      throw new Error("Server returned an empty audio payload.");
    }

    const blob = base64ToBlob(data.audioBase64, data.mimeType || "audio/wav");
    const url = URL.createObjectURL(blob);
    return {
      blob,
      url,
      durationSeconds: Number(data.durationSeconds) || 0,
      sampleRate: Number(data.sampleRate) || 24000,
      byteLength: Number(data.byteLength) || blob.size,
    };
  }

  const handleGenerateFull = async () => {
    const trimmed = script.trim();
    if (!trimmed) {
      setErrorMessage("Please enter script text before generating a voiceover.");
      return;
    }

    setErrorMessage(null);
    setIsGenerating(true);

    try {
      const audio = await requestTtsAudio(trimmed);
      const decoded = await decodeWavPeaks(audio.blob, 108);
      const finalDuration =
        audio.durationSeconds > 0 ? audio.durationSeconds : Number(decoded.duration.toFixed(2));

      const takeNum = takeCounterRef.current;
      takeCounterRef.current += 1;

      const newTake: GeneratedTake = {
        id: `take-${Date.now()}`,
        label: `Take ${takeNum} · ${currentVoicePreset.displayName} (${currentStylePreset.label})`,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        voice: selectedVoice,
        voiceName: currentVoicePreset.displayName,
        model: selectedModel,
        language: selectedLanguage,
        styleLabel: currentStylePreset.label,
        durationSeconds: finalDuration,
        byteLength: audio.byteLength,
        sampleRate: audio.sampleRate,
        blob: audio.blob,
        url: audio.url,
        peaks: decoded.peaks,
        scriptSnapshot: trimmed,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
      if (activeView === "takes") setActiveView("studio");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not generate voiceover.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSegment = async (segment: ScriptSegment) => {
    setErrorMessage(null);
    setActiveSegmentId(segment.id);
    try {
      const audio = await requestTtsAudio(segment.text);
      const old = renderedSegments[segment.id];
      if (old) URL.revokeObjectURL(old.url);

      setRenderedSegments((prev) => ({
        ...prev,
        [segment.id]: {
          segmentId: segment.id,
          blob: audio.blob,
          url: audio.url,
          durationSeconds: audio.durationSeconds,
          voiceName: currentVoicePreset.displayName,
        },
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : `Failed to render beat ${segment.index}.`
      );
    } finally {
      setActiveSegmentId(null);
    }
  };

  const stitchBlobsToMaster = async (orderedBlobs: Blob[], labelSuffix: string) => {
    setIsStitching(true);
    try {
      const merged = await concatWavBlobs(orderedBlobs, pauseMs);
      const url = URL.createObjectURL(merged.blob);
      const decoded = await decodeWavPeaks(merged.blob, 108);
      const takeNum = takeCounterRef.current;
      takeCounterRef.current += 1;

      const newTake: GeneratedTake = {
        id: `take-${Date.now()}`,
        label: `Take ${takeNum} · Master Stitch (${labelSuffix})`,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        voice: selectedVoice,
        voiceName: currentVoicePreset.displayName,
        model: selectedModel,
        language: selectedLanguage,
        styleLabel: "Stitched Beats",
        durationSeconds:
          merged.durationSeconds > 0
            ? merged.durationSeconds
            : Number(decoded.duration.toFixed(2)),
        byteLength: merged.blob.size,
        sampleRate: merged.sampleRate,
        blob: merged.blob,
        url,
        peaks: decoded.peaks,
        scriptSnapshot: script.trim(),
        isStitched: true,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
      setActiveView("studio");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Could not combine audio segments.");
    } finally {
      setIsStitching(false);
    }
  };

  const handleGenerateAllAndStitch = async () => {
    setErrorMessage(null);
    setIsBatchRunning(true);
    const collectedBlobs: Blob[] = [];
    try {
      for (const seg of segments) {
        const existing = renderedRef.current[seg.id];
        if (existing) {
          collectedBlobs.push(existing.blob);
          continue;
        }
        setActiveSegmentId(seg.id);
        const audio = await requestTtsAudio(seg.text);
        setRenderedSegments((prev) => ({
          ...prev,
          [seg.id]: {
            segmentId: seg.id,
            blob: audio.blob,
            url: audio.url,
            durationSeconds: audio.durationSeconds,
            voiceName: currentVoicePreset.displayName,
          },
        }));
        collectedBlobs.push(audio.blob);
      }
      setActiveSegmentId(null);
      if (collectedBlobs.length > 0) {
        await stitchBlobsToMaster(collectedBlobs, `${collectedBlobs.length} beats`);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Batch rendering stopped on error.");
    } finally {
      setActiveSegmentId(null);
      setIsBatchRunning(false);
    }
  };

  const handleStitchExisting = async () => {
    const orderedBlobs = segments
      .map((s) => renderedSegments[s.id]?.blob)
      .filter((b): b is Blob => Boolean(b));

    if (orderedBlobs.length === 0) {
      setErrorMessage("Render at least one beat before combining.");
      return;
    }
    setErrorMessage(null);
    await stitchBlobsToMaster(orderedBlobs, `${orderedBlobs.length} beats`);
  };

  const handleAdaptScript = async (mode: "devanagari" | "tighten") => {
    if (!script.trim()) return;
    setErrorMessage(null);
    setIsAdaptingScript(mode);
    try {
      const res = await fetch("/api/script/adapt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, mode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "Could not adapt script.");
      }
      if (data?.text) {
        setScript(data.text);
        setRenderedSegments((prev) => {
          Object.values(prev).forEach((s) => URL.revokeObjectURL(s.url));
          return {};
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Script adaptation failed.");
    } finally {
      setIsAdaptingScript(null);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleResetScript = () => {
    setScript(DEFAULT_SCRIPT);
    setRenderedSegments((prev) => {
      Object.values(prev).forEach((s) => URL.revokeObjectURL(s.url));
      return {};
    });
    setErrorMessage(null);
  };

  const handleDeleteTake = (id: string) => {
    setTakes((prev) => {
      const target = prev.find((t) => t.id === id);
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((t) => t.id !== id);
      if (activeTakeId === id) {
        setActiveTakeId(next[0]?.id || null);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0E13] text-[#F1F5F9]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0E13]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setActiveView("studio")}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A] rounded"
          >
            Swar Studio
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium">
            {(
              [
                { id: "studio", label: "Studio" },
                { id: "segments", label: "Segments" },
                { id: "takes", label: takes.length > 0 ? `Takes (${takes.length})` : "Takes" },
              ] as Array<{ id: StudioView; label: string }>
            ).map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active ? "text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-[#E85D2A]" />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleGenerateFull}
            disabled={isGenerating || !script.trim()}
            className="hidden sm:inline-flex h-9 items-center justify-center rounded-lg bg-[#E85D2A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#D14E1F] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E85D2A]"
          >
            {isGenerating ? `Generating · ${elapsedSeconds}s` : "Generate Voiceover"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] px-4 py-8 sm:px-6 lg:px-8">
        {/* Compact page title + unboxed metadata */}
        <div className="mb-6 flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl text-balance">
            CODING BYTES — Idempotency Keys
          </h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
            <span>Indian Male Hindi Voiceover</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">~{estDuration}s est.</span>
            <span aria-hidden="true">·</span>
            <span>{currentVoicePreset.displayName} ({selectedVoice})</span>
          </div>
        </div>

        {/* Real error feedback */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start justify-between gap-3 rounded-lg border border-red-500/35 bg-red-950/35 px-4 py-3 text-sm text-red-200"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-xs font-medium text-red-300 hover:text-white whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Balanced 2-column studio workbench */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          {/* Primary left column */}
          <div className="flex min-w-0 flex-col gap-6">
            <WaveformPlayer
              take={activeTake}
              isGenerating={isGenerating}
              elapsedSeconds={elapsedSeconds}
              onGenerateClick={handleGenerateFull}
            />

            {activeView === "studio" && (
              <section className="rounded-xl border border-white/[0.08] bg-[#12161E] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.07]">
                  <div>
                    <h2 className="text-base font-semibold text-[#F1F5F9]">Narration Script</h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Edit directly or convert to Devanagari script for sharper Hindi pronunciation.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleAdaptScript("devanagari")}
                      disabled={isAdaptingScript !== null || !script.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#181D27] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222938] disabled:opacity-50 whitespace-nowrap"
                    >
                      {isAdaptingScript === "devanagari" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85D2A]" />
                      ) : (
                        <Languages className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      <span>Devanagari Hindi</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAdaptScript("tighten")}
                      disabled={isAdaptingScript !== null || !script.trim()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#181D27] px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-[#222938] disabled:opacity-50 whitespace-nowrap"
                    >
                      {isAdaptingScript === "tighten" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#E85D2A]" />
                      ) : (
                        <Scissors className="h-3.5 w-3.5 text-slate-400" />
                      )}
                      <span>Tighten for 60s</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyScript}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0B0E13] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    {script !== DEFAULT_SCRIPT && (
                      <button
                        type="button"
                        onClick={handleResetScript}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0B0E13] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:text-white whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>

                <label htmlFor="script-editor" className="sr-only">
                  Voiceover script text
                </label>
                <textarea
                  id="script-editor"
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  rows={18}
                  spellCheck={false}
                  className="mt-4 w-full resize-y rounded-lg border border-white/[0.07] bg-[#0B0E13] px-4 py-3.5 text-[15px] leading-[1.7] text-[#E2E8F0] placeholder:text-slate-500 focus:border-[#E85D2A]/70 focus:outline-none"
                />

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="tabular-nums">
                    {script.length} / 8,000 characters
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveView("segments")}
                    className="font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    Split into {segments.length} editable beats
                  </button>
                </div>
              </section>
            )}

            {activeView === "segments" && (
              <SegmentWorkbench
                segments={segments}
                renderedMap={renderedSegments}
                activeSegmentId={activeSegmentId}
                isStitching={isStitching}
                pauseMs={pauseMs}
                onChangePauseMs={setPauseMs}
                onGenerateSegment={handleGenerateSegment}
                onGenerateAllAndStitch={handleGenerateAllAndStitch}
                onStitchExisting={handleStitchExisting}
                isBatchRunning={isBatchRunning}
              />
            )}

            {activeView === "takes" && (
              <TakesHistory
                takes={takes}
                activeTakeId={activeTakeId}
                onSelectTake={(id) => {
                  setActiveTakeId(id);
                  setActiveView("studio");
                }}
                onDeleteTake={handleDeleteTake}
                onGenerateFirst={handleGenerateFull}
              />
            )}
          </div>

          {/* Right studio control rail */}
          <VoicePicker
            selectedVoice={selectedVoice}
            onSelectVoice={setSelectedVoice}
            selectedStyleId={selectedStyleId}
            onSelectStyle={handleSelectStyle}
            customDirection={customDirection}
            onChangeDirection={setCustomDirection}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            selectedLanguage={selectedLanguage}
            onSelectLanguage={setSelectedLanguage}
            onGenerate={handleGenerateFull}
            isGenerating={isGenerating}
            elapsedSeconds={elapsedSeconds}
            disabled={!script.trim()}
          />
        </div>
      </main>
    </div>
  );
}
