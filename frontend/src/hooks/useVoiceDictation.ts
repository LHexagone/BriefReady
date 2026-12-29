import { useCallback, useEffect, useRef, useState } from 'react';

export interface VoiceLanguageOption {
  code: string;
  label: string;
}

export const VOICE_LANGUAGES: VoiceLanguageOption[] = [
  { code: 'en-US', label: 'English' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'mr-IN', label: 'मराठी (Marathi)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'es-ES', label: 'Español' },
  { code: 'fr-FR', label: 'Français' },
  { code: 'de-DE', label: 'Deutsch' },
];

interface MinimalSpeechRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface MinimalSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: MinimalSpeechRecognitionEvent) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionCtor = new () => MinimalSpeechRecognition;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useVoiceDictation(onTranscript: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [language, setLanguage] = useState('en-US');
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MinimalSpeechRecognition | null>(null);
  const callbackRef = useRef(onTranscript);
  useEffect(() => {
    callbackRef.current = onTranscript;
  }, [onTranscript]);

  const isSupported = getRecognitionCtor() !== null;

  const stopListening = useCallback(() => {
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setError('Voice dictation is not supported in this browser.');
      return;
    }
    stopListening();
    setError(null);
    const rec = new Ctor();
    rec.lang = language;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      if (recRef.current !== rec) return;
      const finals: string[] = [];
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res?.isFinal && res[0]?.transcript) {
          finals.push(res[0].transcript.trim());
        }
      }
      if (finals.length > 0) {
        callbackRef.current(finals.join(' '));
      }
    };
    rec.onerror = (ev) => {
      if (recRef.current !== rec) return;
      if (ev?.error === 'aborted') return;
      setError(
        ev?.error === 'not-allowed'
          ? 'Microphone permission denied.'
          : 'Voice dictation stopped. Please try again.',
      );
      setIsListening(false);
    };
    rec.onend = () => {
      if (recRef.current !== rec) return;
      setIsListening(false);
      recRef.current = null;
    };
    try {
      rec.start();
      recRef.current = rec;
      setIsListening(true);
    } catch {
      setError('Could not start voice dictation.');
      setIsListening(false);
    }
  }, [language, stopListening]);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  useEffect(() => stopListening, [stopListening]);

  return {
    isSupported,
    isListening,
    language,
    setLanguage,
    error,
    startListening,
    stopListening,
    toggleListening,
  };
}
