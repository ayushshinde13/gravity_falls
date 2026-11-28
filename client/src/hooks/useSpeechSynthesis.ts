'use client';

import { useCallback, useEffect, useState } from 'react';
import { SPEECH_LOCALES } from '@/lib/speech/languages';
import type { AppLanguage } from '@/types/intent';

export function useSpeechSynthesis() {
  const [isSpeaking, setIsSpeaking] = useState(false);

  const cancelSpeech = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel errors
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string, language: AppLanguage, onDone?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onDone?.();
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const targetLocale = SPEECH_LOCALES[language];
        utterance.lang = targetLocale;
        // Slower, warmer pace for seniors and clarity
        utterance.rate = 0.86;
        utterance.pitch = 1.0;

        const voices = window.speechSynthesis.getVoices();
        const matched =
          voices.find((v) => v.lang.toLowerCase() === targetLocale.toLowerCase()) ??
          voices.find((v) => v.lang.toLowerCase().startsWith(language));
        if (matched) {
          utterance.voice = matched;
        }

        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => {
          setIsSpeaking(false);
          onDone?.();
        };
        utterance.onerror = () => {
          setIsSpeaking(false);
          onDone?.();
        };

        window.speechSynthesis.speak(utterance);
      } catch {
        setIsSpeaking(false);
        onDone?.();
      }
    },
    []
  );

  useEffect(() => {
    return () => cancelSpeech();
  }, [cancelSpeech]);

  return { isSpeaking, speak, cancelSpeech };
}
