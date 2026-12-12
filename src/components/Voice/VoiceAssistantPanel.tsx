import React from 'react';
import {
  ArrowUp,
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RouteStepInstruction } from '../../algorithms/directions';
import type { RoutePathResult } from '../../algorithms/astar';

interface VoiceAssistantPanelProps {
  activeRoute: RoutePathResult | null;
  routeSteps: RouteStepInstruction[];
  isListening: boolean;
  voiceEnabled: boolean;
  lastTranscript: string | null;
  voiceFeedback: string | null;
  onToggleListening: () => void;
  onToggleVoiceEnabled: () => void;
  onRepeatInstruction: () => void;
}

export const VoiceAssistantPanel: React.FC<VoiceAssistantPanelProps> = ({
  activeRoute,
  routeSteps,
  isListening,
  voiceEnabled,
  lastTranscript,
  voiceFeedback,
  onToggleListening,
  onToggleVoiceEnabled,
  onRepeatInstruction,
}) => {
  const headlineStep = routeSteps[1] ?? routeSteps[0] ?? null;
  const walkingMinutes = activeRoute?.found
    ? Math.max(1, Math.round(activeRoute.totalDistanceMeters / 75))
    : null;

  return (
    <section className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
      {/* Top Turn-by-Turn Mobile-Style Banner */}
      <div className="bg-gradient-to-r from-campus-blue to-blue-600 px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
            <ArrowUp className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium uppercase tracking-wide text-blue-100">
              {activeRoute?.found
                ? `${walkingMinutes} min · ${activeRoute.totalDistanceMeters} m`
                : 'Turn-by-Turn Voice Guidance'}
            </div>
            <div className="truncate text-sm font-bold">
              {headlineStep
                ? headlineStep.text
                : 'Select destination & tap Start Navigation'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Voice Command Controls */}
      <div className="flex flex-col items-center justify-center gap-3 p-4 text-center">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onRepeatInstruction}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition hover:bg-slate-50"
            title="Repeat instruction"
            aria-label="Repeat instruction"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleListening}
            className={`relative flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg transition ${
              isListening
                ? 'animate-pulse bg-red-600 hover:bg-red-700'
                : 'bg-gradient-to-b from-sky-400 to-campus-blue hover:from-sky-500 hover:to-campus-blueDark'
            }`}
            title={isListening ? 'Stop voice recognition' : 'Speak voice command'}
            aria-label={isListening ? 'Stop voice recognition' : 'Start voice command'}
          >
            {isListening ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </button>

          <button
            type="button"
            onClick={onToggleVoiceEnabled}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
              voiceEnabled
                ? 'border-blue-200 bg-blue-50 text-campus-blue'
                : 'border-slate-200 text-slate-500 hover:bg-slate-50'
            }`}
            title={voiceEnabled ? 'Mute voice guidance' : 'Enable voice guidance'}
            aria-label={voiceEnabled ? 'Mute voice guidance' : 'Enable voice guidance'}
          >
            {voiceEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-800">
            {isListening
              ? 'Listening... say "Take me to Main Building"'
              : 'Just Say... "Take me to Main Building"'}
          </p>
          {lastTranscript && (
            <p className="mt-1 text-[11px] font-medium text-campus-blue">
              Heard: &ldquo;{lastTranscript}&rdquo;
            </p>
          )}
          {voiceFeedback && (
            <p className="mt-1 text-[11px] text-amber-700">{voiceFeedback}</p>
          )}
        </div>
      </div>
    </section>
  );
};
