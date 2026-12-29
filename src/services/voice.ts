import type { CampusLocation, LanguageCode } from '../types/campus';

export interface LanguageOption {
  code: LanguageCode;
  name: string;
  nativeName: string;
  bcp47: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', nativeName: 'English', bcp47: 'en-IN' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', bcp47: 'kn-IN' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', bcp47: 'ur-IN' },
];

export type TurnInstructionType =
  | 'start'
  | 'straight'
  | 'turn_left'
  | 'turn_right'
  | 'arrive';

export function formatTurnInstruction(
  type: TurnInstructionType,
  language: LanguageCode,
  distanceMeters?: number,
  targetLabel?: string
): string {
  const meters = Math.max(0, Math.round(distanceMeters ?? 0));
  const target = targetLabel?.trim() || '';

  const templates: Record<LanguageCode, Record<TurnInstructionType, string>> = {
    en: {
      start: target ? `Start walking towards ${target}.` : 'Start walking along the route.',
      straight: `Continue straight for ${meters} metres.`,
      turn_left: `Turn left in ${meters} metres.`,
      turn_right: `Turn right in ${meters} metres.`,
      arrive: target ? `You have reached ${target}.` : 'You have reached your destination.',
    },
    kn: {
      start: target ? `${target} ಕಡೆಗೆ ನಡೆಯಲು ಪ್ರಾರಂಭಿಸಿ.` : 'ಮಾರ್ಗದ ಉದ್ದಕ್ಕೂ ನಡೆಯಲು ಪ್ರಾರಂಭಿಸಿ.',
      straight: `${meters} ಮೀಟರ್ ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.`,
      turn_left: `${meters} ಮೀಟರ್ ನಂತರ ಎಡಕ್ಕೆ ತಿರುಗಿ.`,
      turn_right: `${meters} ಮೀಟರ್ ನಂತರ ಬಲಕ್ಕೆ ತಿರುಗಿ.`,
      arrive: target ? `ನೀವು ${target} ತಲುಪಿದ್ದೀರಿ.` : 'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ.',
    },
    hi: {
      start: target ? `${target} की ओर चलना शुरू करें।` : 'मार्ग पर चलना शुरू करें।',
      straight: `${meters} मीटर सीधे चलते रहें।`,
      turn_left: `${meters} मीटर बाद बाएं मुड़ें।`,
      turn_right: `${meters} मीटर बाद दाएं मुड़ें।`,
      arrive: target ? `आप ${target} पहुँच गए हैं।` : 'आप अपने गंतव्य पर पहुँच गए हैं।',
    },
    ur: {
      start: target ? `${target} کی طرف چلنا شروع کریں۔` : 'راستے پر چلنا شروع کریں۔',
      straight: `${meters} میٹر سیدھے چلتے رہیں۔`,
      turn_left: `${meters} میٹر کے بعد بائیں مڑیں۔`,
      turn_right: `${meters} میٹر کے بعد دائیں مڑیں۔`,
      arrive: target ? `آپ ${target} پہنچ گئے ہیں۔` : 'آپ اپنی منزل پر پہنچ گئے ہیں۔',
    },
  };

  return templates[language][type];
}

export type NavigationAnnouncementPhase =
  | 'overview'
  | 'ahead'
  | 'approach'
  | 'now'
  | 'rerouting'
  | 'arrive';

export interface LiveNavigationCalloutParams {
  type: TurnInstructionType;
  phase: NavigationAnnouncementPhase;
  language: LanguageCode;
  distanceMeters?: number;
  targetLabel?: string;
  totalDistanceMeters?: number;
  etaMinutes?: number;
}

export function formatLiveNavigationCallout(
  params: LiveNavigationCalloutParams
): string {
  const { type, phase, language } = params;
  const meters = Math.max(0, Math.round(params.distanceMeters ?? 0));
  const totalMeters = Math.max(0, Math.round(params.totalDistanceMeters ?? meters));
  const eta = Math.max(1, Math.round(params.etaMinutes ?? Math.ceil(totalMeters / 75)));
  const target = params.targetLabel?.trim() || '';

  if (phase === 'rerouting') {
    const rerouteMap: Record<LanguageCode, string> = {
      en: 'Off route. Rerouting...',
      kn: 'ಮಾರ್ಗ ಬದಲಾಗಿದೆ. ಹೊಸ ಮಾರ್ಗ ಹುಡುಕಲಾಗುತ್ತಿದೆ...',
      hi: 'रास्ता भटक गए हैं। फिर से मार्ग खोज रहे हैं...',
      ur: 'راستے سے ہٹ گئے ہیں۔ دوبارہ راستہ تلاش کیا جا رہا ہے...',
    };
    return rerouteMap[language];
  }

  if (phase === 'arrive' || type === 'arrive') {
    if (phase === 'ahead' || phase === 'approach') {
      const approachingDest: Record<LanguageCode, string> = {
        en: target
          ? `In ${meters} metres, you will arrive at ${target}.`
          : `In ${meters} metres, you will arrive at your destination.`,
        kn: target
          ? `${meters} ಮೀಟರ್ ನಂತರ ನೀವು ${target} ತಲುಪುತ್ತೀರಿ.`
          : `${meters} ಮೀಟರ್ ನಂತರ ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪುತ್ತೀರಿ.`,
        hi: target
          ? `${meters} मीटर आगे आप ${target} पहुँच जाएँगे।`
          : `${meters} मीटर आगे आप अपने गंतव्य पर पहुँच जाएँगे।`,
        ur: target
          ? `${meters} میٹر آگے آپ ${target} پہنچ جائیں گے۔`
          : `${meters} میٹر آگے آپ اپنی منزل پر پہنچ جائیں گے۔`,
      };
      return approachingDest[language];
    }

    const arrivedMap: Record<LanguageCode, string> = {
      en: target
        ? `You have arrived at ${target}.`
        : 'You have arrived at your destination.',
      kn: target
        ? `ನೀವು ${target} ತಲುಪಿದ್ದೀರಿ.`
        : 'ನೀವು ನಿಮ್ಮ ಗಮ್ಯಸ್ಥಾನವನ್ನು ತಲುಪಿದ್ದೀರಿ.',
      hi: target ? `आप ${target} पहुँच गए हैं।` : 'आप अपने गंतव्य पर पहुँच गए हैं।',
      ur: target ? `آپ ${target} پہنچ گئے ہیں۔` : 'آپ اپنی منزل پر پہنچ گئے ہیں۔',
    };
    return arrivedMap[language];
  }

  if (phase === 'overview') {
    const overviewMap: Record<LanguageCode, string> = {
      en: target
        ? `Starting navigation to ${target}, ${totalMeters} metres, about ${eta} ${eta === 1 ? 'minute' : 'minutes'} walk.`
        : `Starting navigation, ${totalMeters} metres, about ${eta} ${eta === 1 ? 'minute' : 'minutes'} walk.`,
      kn: target
        ? `${target} ಗೆ ನ್ಯಾವಿಗೇಷನ್ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ, ${totalMeters} ಮೀಟರ್, ಸುಮಾರು ${eta} ನಿಮಿಷದ ನಡಿಗೆ.`
        : `ನ್ಯಾವಿಗೇಷನ್ ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ, ${totalMeters} ಮೀಟರ್, ಸುಮಾರು ${eta} ನಿಮಿಷದ ನಡಿಗೆ.`,
      hi: target
        ? `${target} के लिए नेविगेशन शुरू हो रहा है, ${totalMeters} मीटर, लगभग ${eta} मिनट की पैदल दूरी।`
        : `नेविगेशन शुरू हो रहा है, ${totalMeters} मीटर, लगभग ${eta} मिनट की पैदल दूरी।`,
      ur: target
        ? `${target} کے لیے نیویگیشن شروع ہو رہی ہے، ${totalMeters} میٹر، تقریباً ${eta} منٹ کی پیدل مسافت۔`
        : `نیویگیشن شروع ہو رہی ہے، ${totalMeters} میٹر، تقریباً ${eta} منٹ کی پیدل مسافت۔`,
    };
    return overviewMap[language];
  }

  if (phase === 'now') {
    const nowMap: Record<LanguageCode, Record<'start' | 'straight' | 'turn_left' | 'turn_right', string>> = {
      en: {
        start: target ? `Head towards ${target}.` : 'Head straight ahead.',
        straight: target ? `Continue straight towards ${target}.` : 'Continue straight ahead.',
        turn_left: target ? `Turn left now towards ${target}.` : 'Turn left now.',
        turn_right: target ? `Turn right now towards ${target}.` : 'Turn right now.',
      },
      kn: {
        start: target ? `${target} ಕಡೆಗೆ ನಡೆಯಿರಿ.` : 'ನೇರವಾಗಿ ನಡೆಯಿರಿ.',
        straight: target ? `${target} ಕಡೆಗೆ ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.` : 'ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.',
        turn_left: target ? `ಈಗ ${target} ಕಡೆಗೆ ಎಡಕ್ಕೆ ತಿರುಗಿ.` : 'ಈಗ ಎಡಕ್ಕೆ ತಿರುಗಿ.',
        turn_right: target ? `ಈಗ ${target} ಕಡೆಗೆ ಬಲಕ್ಕೆ ತಿರುಗಿ.` : 'ಈಗ ಬಲಕ್ಕೆ ತಿರುಗಿ.',
      },
      hi: {
        start: target ? `${target} की ओर चलें।` : 'सीधे आगे चलें।',
        straight: target ? `${target} की ओर सीधे चलते रहें।` : 'सीधे चलते रहें।',
        turn_left: target ? `अभी ${target} की ओर बाएं मुड़ें।` : 'अभी बाएं मुड़ें।',
        turn_right: target ? `अभी ${target} की ओर दाएं मुड़ें।` : 'अभी दाएं मुड़ें।',
      },
      ur: {
        start: target ? `${target} کی طرف چلیں۔` : 'سیدھے آگے چلیں۔',
        straight: target ? `${target} کی طرف سیدھے چلتے رہیں۔` : 'سیدھے چلتے رہیں۔',
        turn_left: target ? `ابھی ${target} کی طرف بائیں مڑیں۔` : 'ابھی بائیں مڑیں۔',
        turn_right: target ? `ابھی ${target} کی طرف دائیں مڑیں۔` : 'ابھی دائیں مڑیں۔',
      },
    };
    return nowMap[language][type];
  }

  // 'ahead' (e.g., 100 metres ahead) or 'approach' (e.g., In 30 metres)
  const isAhead = phase === 'ahead';
  const distMap: Record<LanguageCode, Record<'start' | 'straight' | 'turn_left' | 'turn_right', string>> = {
    en: {
      start: target ? `Head towards ${target} in ${meters} metres.` : `Head straight for ${meters} metres.`,
      straight: `Continue straight for ${meters} metres.`,
      turn_left: isAhead
        ? target
          ? `${meters} metres ahead, turn left towards ${target}.`
          : `${meters} metres ahead, turn left.`
        : target
          ? `In ${meters} metres, turn left towards ${target}.`
          : `In ${meters} metres, turn left.`,
      turn_right: isAhead
        ? target
          ? `${meters} metres ahead, turn right towards ${target}.`
          : `${meters} metres ahead, turn right.`
        : target
          ? `In ${meters} metres, turn right towards ${target}.`
          : `In ${meters} metres, turn right.`,
    },
    kn: {
      start: `${meters} ಮೀಟರ್ ಮುಂದೆ ನಡೆಯಿರಿ.`,
      straight: `${meters} ಮೀಟರ್ ನೇರವಾಗಿ ಮುಂದುವರಿಯಿರಿ.`,
      turn_left: target
        ? `${meters} ಮೀಟರ್ ಮುಂದೆ, ${target} ಕಡೆಗೆ ಎಡಕ್ಕೆ ತಿರುಗಿ.`
        : `${meters} ಮೀಟರ್ ನಂತರ ಎಡಕ್ಕೆ ತಿರುಗಿ.`,
      turn_right: target
        ? `${meters} ಮೀಟರ್ ಮುಂದೆ, ${target} ಕಡೆಗೆ ಬಲಕ್ಕೆ ತಿರುಗಿ.`
        : `${meters} ಮೀಟರ್ ನಂತರ ಬಲಕ್ಕೆ ತಿರುಗಿ.`,
    },
    hi: {
      start: `${meters} मीटर आगे चलें।`,
      straight: `${meters} मीटर सीधे चलते रहें।`,
      turn_left: target
        ? `${meters} मीटर आगे, ${target} की ओर बाएं मुड़ें।`
        : `${meters} मीटर आगे बाएं मुड़ें।`,
      turn_right: target
        ? `${meters} मीटर आगे, ${target} की ओर दाएं मुड़ें।`
        : `${meters} मीटर आगे दाएं मुड़ें।`,
    },
    ur: {
      start: `${meters} میٹر آگے چلیں۔`,
      straight: `${meters} میٹر سیدھے چلتے رہیں۔`,
      turn_left: target
        ? `${meters} میٹر آگے، ${target} کی طرف بائیں مڑیں۔`
        : `${meters} میٹر آگے بائیں مڑیں۔`,
      turn_right: target
        ? `${meters} میٹر آگے، ${target} کی طرف دائیں مڑیں۔`
        : `${meters} میٹر آگے دائیں مڑیں۔`,
    },
  };

  return distMap[language][type];
}

export type ParsedVoiceCommand =
  | { kind: 'stop' }
  | { kind: 'repeat' }
  | { kind: 'next_step' }
  | { kind: 'mute' }
  | { kind: 'unmute' }
  | { kind: 'recenter' }
  | { kind: 'route_from_to'; fromLocation: CampusLocation; toLocation: CampusLocation }
  | { kind: 'navigate_to'; location: CampusLocation }
  | { kind: 'unknown'; transcript: string };

function findLocationByPhrase(
  phrase: string,
  locations: CampusLocation[]
): CampusLocation | null {
  const q = phrase.trim().toLowerCase();
  if (!q) return null;

  const exact = locations.find(
    (loc) =>
      loc.name.toLowerCase() === q ||
      loc.aliases.some((alias) => alias.toLowerCase() === q)
  );
  if (exact) return exact;

  return (
    locations.find(
      (loc) =>
        loc.name.toLowerCase().includes(q) ||
        q.includes(loc.name.toLowerCase()) ||
        loc.aliases.some((alias) => q.includes(alias.toLowerCase()))
    ) ?? null
  );
}

export function parseVoiceCommand(
  transcript: string,
  locations: CampusLocation[]
): ParsedVoiceCommand {
  const raw = transcript.trim();
  const lower = raw.toLowerCase();

  if (
    /^(stop|stop navigation|cancel|cancel navigation|exit|exit navigation|end route)$/.test(
      lower
    )
  ) {
    return { kind: 'stop' };
  }
  if (/^(repeat|say again|repeat instruction|what did you say)$/.test(lower)) {
    return { kind: 'repeat' };
  }
  if (/^(next|next step|next turn|what is next|whats next|what's next)$/.test(lower)) {
    return { kind: 'next_step' };
  }
  if (/^(mute|mute voice|silence|be quiet|turn off voice)$/.test(lower)) {
    return { kind: 'mute' };
  }
  if (/^(unmute|sound on|enable voice|turn on voice)$/.test(lower)) {
    return { kind: 'unmute' };
  }
  if (/^(recenter|re-center|center|center map|my location)$/.test(lower)) {
    return { kind: 'recenter' };
  }

  const fromToMatch = lower.match(
    /^(?:navigate|directions|route|go|take me)?\s*(?:from)\s+(.+?)\s+(?:to)\s+(.+)$/i
  );
  if (fromToMatch) {
    const fromLoc = findLocationByPhrase(fromToMatch[1], locations);
    const toLoc = findLocationByPhrase(fromToMatch[2], locations);
    if (fromLoc && toLoc) {
      return { kind: 'route_from_to', fromLocation: fromLoc, toLocation: toLoc };
    }
  }

  const cleaned = lower
    .replace(
      /^(navigate to|take me to|go to|directions to|route to|find|show me|show|where is)\s+/i,
      ''
    )
    .trim();

  const target = findLocationByPhrase(cleaned, locations);
  if (target) {
    return { kind: 'navigate_to', location: target };
  }

  if (lower.includes('stop')) return { kind: 'stop' };

  return { kind: 'unknown', transcript: raw };
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isVoiceAvailableForLanguage(language: LanguageCode): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return true;
  const prefix = language.toLowerCase();
  return voices.some((voice) => voice.lang.toLowerCase().startsWith(prefix));
}

export function speakInstruction(
  text: string,
  language: LanguageCode,
  rate = 1.0
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) return false;
  const langConfig = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langConfig?.bcp47 ?? 'en-IN';
  utterance.rate = Math.min(2, Math.max(0.5, rate));
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as Record<string, unknown>;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
}

export function startVoiceRecognition(
  language: LanguageCode,
  callbacks: {
    onTranscript: (text: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): () => void {
  if (!isSpeechRecognitionSupported()) {
    callbacks.onError('Voice search is not supported in this browser. Use the search box instead.');
    callbacks.onEnd();
    return () => {};
  }

  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!RecognitionCtor) {
    callbacks.onEnd();
    return () => {};
  }

  const langConfig = SUPPORTED_LANGUAGES.find((l) => l.code === language);
  const recognition = new RecognitionCtor();
  recognition.lang = langConfig?.bcp47 ?? 'en-IN';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript ?? '';
    if (transcript) {
      callbacks.onTranscript(transcript);
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed') {
      callbacks.onError('Microphone permission denied. Allow mic access to use voice commands.');
    } else if (event.error !== 'aborted') {
      callbacks.onError(`Voice recognition error: ${event.error}`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore already stopped state
    }
  };
}
