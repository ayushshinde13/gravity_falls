'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { env } from '@/config/env';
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

export interface MurfTtsAudio {
  src: string;
  shouldFallbackCache: boolean;
}

export async function fetchMurfTtsAudio(
  text: string,
  language: AppLanguage,
  voiceRate: number,
  signal?: AbortSignal
): Promise<{ audioSrc: string | null; unavailableStatus?: number }> {
  const baseUrl = env.apiUrl.replace(/\/+$/, '');
  if (!baseUrl || typeof fetch === 'undefined') {
    return { audioSrc: null };
  }

  try {
    const res = await fetch(`${baseUrl}/api/voice/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, language, voiceRate }),
      signal,
    });

    if (!res.ok) {
      return { audioSrc: null, unavailableStatus: res.status };
    }

    const data = (await res.json()) as {
      audioBase64?: string | null;
      audioUrl?: string | null;
      mimeType?: string;
    };

    const mimeType = data.mimeType || 'audio/mpeg';
    if (data.audioBase64) {
      return { audioSrc: `data:${mimeType};base64,${data.audioBase64}` };
    }
    if (data.audioUrl) {
      return { audioSrc: data.audioUrl };
    }
    return { audioSrc: null };
  } catch {
    return { audioSrc: null };
  }
}

export function useSpeechSynthesis(options?: UseSpeechSynthesisOptions) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const voiceRate = options?.voiceRate ?? 0.85;

  const isSpeakingRef = useRef(false);
  const playbackEpochRef = useRef(0);
  const murfCooldownUntilRef = useRef(0);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Load and cache browser fallback voices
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
    playbackEpochRef.current += 1;

    if (ttsAbortRef.current) {
      try {
        ttsAbortRef.current.abort();
      } catch {
        // Ignore
      }
      ttsAbortRef.current = null;
    }

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.src = '';
      } catch {
        // Ignore
      }
      activeAudioRef.current = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }

    isSpeakingRef.current = false;
    activeUtteranceRef.current = null;
    setIsSpeaking(false);
  }, []);

  const pickBestVoice = useCallback(
    (lang: AppLanguage): SpeechSynthesisVoice | undefined => {
      if (voices.length === 0) return undefined;

      const findByLocale = (localePrefix: string) =>
        voices.find((v) =>
          v.lang.toLowerCase().replace('_', '-').startsWith(localePrefix.toLowerCase())
        );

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

  const splitSentences = useCallback((text: string): string[] => {
    return text
      .split(/(?<=[.!?।;:\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, []);

  const speakWithBrowser = useCallback(
    (text: string, language: AppLanguage, epoch: number, onDone?: () => void) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        onDone?.();
        return;
      }

      const sentences = splitSentences(text);
      if (sentences.length === 0) {
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        onDone?.();
        return;
      }

      const voice = pickBestVoice(language);
      let currentIndex = 0;

      const speakNextChunk = () => {
        if (playbackEpochRef.current !== epoch) return;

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
          if (playbackEpochRef.current !== epoch) return;
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          options?.onStart?.();
        };

        utterance.onend = () => {
          speakNextChunk();
        };

        utterance.onerror = (e) => {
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
    [options, pickBestVoice, splitSentences, voiceRate]
  );

  /**
   * Speaks text using Murf TTS backend when available, automatically falling back
   * to browser Web Speech synthesis if Murf is unconfigured, rejected, or blocked.
   */
  const speak = useCallback(
    (text: string, language: AppLanguage, onDone?: () => void) => {
      const trimmed = text.trim();
      if (!trimmed) {
        onDone?.();
        return;
      }

      cancelSpeech();
      const epoch = playbackEpochRef.current;

      const canTryMurf =
        typeof window !== 'undefined' &&
        typeof Audio !== 'undefined' &&
        Date.now() >= murfCooldownUntilRef.current;

      if (!canTryMurf) {
        speakWithBrowser(trimmed, language, epoch, onDone);
        return;
      }

      const controller = new AbortController();
      ttsAbortRef.current = controller;
      isSpeakingRef.current = true;
      setIsSpeaking(true);

      void (async () => {
        const { audioSrc, unavailableStatus } = await fetchMurfTtsAudio(
          trimmed,
          language,
          voiceRate,
          controller.signal
        );

        if (playbackEpochRef.current !== epoch) return;

        if (unavailableStatus === 502 || unavailableStatus === 503) {
          murfCooldownUntilRef.current = Date.now() + 30_000;
        }

        if (!audioSrc) {
          speakWithBrowser(trimmed, language, epoch, onDone);
          return;
        }

        try {
          const audio = new Audio(audioSrc);
          activeAudioRef.current = audio;

          audio.onended = () => {
            if (playbackEpochRef.current !== epoch) return;
            activeAudioRef.current = null;
            isSpeakingRef.current = false;
            setIsSpeaking(false);
            options?.onEnd?.();
            onDone?.();
          };

          audio.onerror = () => {
            if (playbackEpochRef.current !== epoch) return;
            activeAudioRef.current = null;
            speakWithBrowser(trimmed, language, epoch, onDone);
          };

          options?.onStart?.();
          await audio.play();
        } catch {
          if (playbackEpochRef.current !== epoch) return;
          activeAudioRef.current = null;
          speakWithBrowser(trimmed, language, epoch, onDone);
        }
      })();
    },
    [cancelSpeech, options, speakWithBrowser, voiceRate]
  );

  useEffect(() => {
    return () => cancelSpeech();
  }, [cancelSpeech]);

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
