'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LOW_CONFIDENCE_THRESHOLD, SILENCE_TIMEOUT_MS } from '@/lib/constants';
import { SPEECH_LOCALES } from '@/lib/speech/languages';
import type { AppLanguage } from '@/types/intent';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export type MicPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

interface UseSpeechRecognitionOptions {
  language: AppLanguage;
  onTranscript: (text: string) => void;
  onInterim?: (text: string) => void;
  onLowConfidence: (candidateText?: string, confidence?: number) => void;
  onSilence: () => void;
  onPermissionDenied: () => void;
}

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions) {
  const { language, onTranscript, onInterim, onLowConfidence, onSilence, onPermissionDenied } =
    options;
  const [isListening, setIsListening] = useState(false);
  const [permission, setPermission] = useState<MicPermissionState>('unknown');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotResultRef = useRef(false);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!getSpeechCtor()) {
      setPermission('unsupported');
    }
    return () => {
      clearSilenceTimer();
      recognitionRef.current?.abort();
    };
  }, [clearSilenceTimer]);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already stopped
    }
    setIsListening(false);
  }, [clearSilenceTimer]);

  const startListening = useCallback(
    (overrideLocale?: string) => {
      const Ctor = getSpeechCtor();
      if (!Ctor) {
        setPermission('unsupported');
        onPermissionDenied();
        return;
      }

      clearSilenceTimer();
      gotResultRef.current = false;

      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore abort errors
      }

      const rec = new Ctor();
      rec.lang = overrideLocale ?? SPEECH_LOCALES[language];
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        const lastIdx = event.results.length - 1;
        if (lastIdx < 0) return;
        const result = event.results[lastIdx];
        const alt = result[0];
        if (!alt) return;

        const text = alt.transcript.trim();
        if (!result.isFinal) {
          onInterim?.(text);
          return;
        }

        gotResultRef.current = true;
        clearSilenceTimer();
        setIsListening(false);

        if (!text || (alt.confidence > 0 && alt.confidence < LOW_CONFIDENCE_THRESHOLD)) {
          onLowConfidence(text, alt.confidence);
          return;
        }
        onTranscript(text);
      };

      rec.onerror = (event) => {
        clearSilenceTimer();
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setPermission('denied');
          onPermissionDenied();
          return;
        }
        if (event.error === 'no-speech') {
          onSilence();
          return;
        }
        if (event.error === 'audio-capture' || event.error === 'network') {
          onLowConfidence();
        }
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        setPermission('granted');
        setIsListening(true);

        silenceTimerRef.current = setTimeout(() => {
          if (!gotResultRef.current) {
            try {
              rec.stop();
            } catch {
              // Ignore
            }
            setIsListening(false);
            onSilence();
          }
        }, SILENCE_TIMEOUT_MS);
      } catch {
        setIsListening(false);
      }
    },
    [
      clearSilenceTimer,
      language,
      onInterim,
      onLowConfidence,
      onPermissionDenied,
      onSilence,
      onTranscript,
    ]
  );

  return {
    isListening,
    permission,
    startListening,
    stopListening,
    isSupported: permission !== 'unsupported',
  };
}
