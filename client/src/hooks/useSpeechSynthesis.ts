'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '@/types/intent';

interface UseSpeechSynthesisOptions {
  voiceRate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface VoiceInventory {
  bnFound: boolean;
  hiFound: boolean;
  enFound: boolean;
  voiceNames: string[];
}

export function useSpeechSynthesis(options?: UseSpeechSynthesisOptions) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voiceRate = options?.voiceRate ?? 0.85;

  const isSpeakingRef = useRef(false);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Load and cache voices, waiting for voiceschanged if necessary
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const updateVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        setVoices(list);
      }
    };

    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;

    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = null;
      }
    };
  }, []);

  const cancelSpeech = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
    isSpeakingRef.current = false;
    activeUtteranceRef.current = null;
    setIsSpeaking(false);
  }, []);

  /**
   * Voice selection in prioritized order:
   * Priority: bn-IN -> bn -> hi-IN -> hi -> en-IN -> en
   */
  const pickBestVoice = useCallback(
    (lang: AppLanguage): SpeechSynthesisVoice | undefined => {
      if (voices.length === 0) return undefined;

      const findByLocale = (localePrefix: string) =>
        voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(localePrefix.toLowerCase()));

      if (lang === 'bn') {
        return (
          findByLocale('bn-in') ??
          findByLocale('bn') ??
          findByLocale('hi-in') ??
          findByLocale('hi') ??
          findByLocale('en-in') ??
          voices[0]
        );
      }

      if (lang === 'hi') {
        return (
          findByLocale('hi-in') ??
          findByLocale('hi') ??
          findByLocale('en-in') ??
          findByLocale('en') ??
          voices[0]
        );
      }

      return findByLocale('en-in') ?? findByLocale('en') ?? voices[0];
    },
    [voices]
  );

  /**
   * Split long text into short sentences to prevent Chrome's silence bug on long utterances.
   */
  const splitSentences = useCallback((text: string): string[] => {
    return text
      .split(/(?<=[.!?।;:\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, []);

  /**
   * Speak utterance sequentially chunk-by-chunk.
   * Cancels prior speech before speaking.
   */
  const speak = useCallback(
    (text: string, language: AppLanguage, onDone?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onDone?.();
        return;
      }

      cancelSpeech();

      const sentences = splitSentences(text);
      if (sentences.length === 0) {
        onDone?.();
        return;
      }

      const voice = pickBestVoice(language);
      let currentIndex = 0;

      const speakNextChunk = () => {
        if (currentIndex >= sentences.length) {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          options?.onEnd?.();
          onDone?.();
          return;
        }

        const chunk = sentences[currentIndex++];
        const utterance = new SpeechSynthesisUtterance(chunk);
        activeUtteranceRef.current = utterance;

        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = language === 'bn' ? 'bn-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
        }

        utterance.rate = voiceRate;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          options?.onStart?.();
        };

        utterance.onend = () => {
          speakNextChunk();
        };

        utterance.onerror = (e) => {
          // If aborted by cancel(), do not trigger next chunk
          if (e.error === 'interrupted' || e.error === 'canceled') {
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            return;
          }
          speakNextChunk();
        };

        try {
          window.speechSynthesis.speak(utterance);
        } catch {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          onDone?.();
        }
      };

      speakNextChunk();
    },
    [cancelSpeech, options, pickBestVoice, splitSentences, voiceRate]
  );

  useEffect(() => {
    return () => cancelSpeech();
  }, [cancelSpeech]);

  // Debug info for voice inventory
  const getVoiceInventory = useCallback((): VoiceInventory => {
    const bnFound = voices.some((v) => v.lang.toLowerCase().startsWith('bn'));
    const hiFound = voices.some((v) => v.lang.toLowerCase().startsWith('hi'));
    const enFound = voices.some((v) => v.lang.toLowerCase().startsWith('en'));
    return {
      bnFound,
      hiFound,
      enFound,
      voiceNames: voices.map((v) => `${v.name} (${v.lang})`),
    };
  }, [voices]);

  return {
    isSpeaking,
    speak,
    cancelSpeech,
    getVoiceInventory,
    voices,
  };
}
