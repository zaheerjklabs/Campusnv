import type { LanguageCode } from '../types/campus';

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
