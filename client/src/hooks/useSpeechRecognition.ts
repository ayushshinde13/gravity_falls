'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SILENCE_TIMEOUT_MS, LOW_CONFIDENCE_THRESHOLD } from '../lib/constants';
import {
  DeepgramEngine,
  classifySpeechErrorAction,
  getDefaultEngineChoice,
  shouldScheduleSilenceOnInterim,
  type SpeechEngine,
  type SpeechEngineName,
  type SpeechError,
  type SpeechErrorAction,
} from '../lib/speech/engines';
import type { AppLanguage } from '../types/intent';

export { classifySpeechErrorAction, shouldScheduleSilenceOnInterim, type SpeechErrorAction };

export type MicPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export interface UseSpeechRecognitionOptions {
  language: AppLanguage;
  isSpeaking?: boolean;
  onTranscript: (text: string, alternatives?: string[], confidence?: number) => void;
  onInterim?: (text: string) => void;
  onLowConfidence: (candidateText?: string, confidence?: number) => void;
  onSilence: () => void;
  onPermissionDenied: () => void;
  onError?: (error: SpeechError) => void;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions) {
  const {
    language,
    isSpeaking,
    onTranscript,
    onInterim,
    onLowConfidence,
    onSilence,
    onPermissionDenied,
    onError,
  } = options;

  const [activeEngineName] = useState<SpeechEngineName>(getDefaultEngineChoice);
  const [isListening, setIsListening] = useState(false);
  const [permission, setPermission] = useState<MicPermissionState>('unknown');
  const [lastError, setLastError] = useState<SpeechError | null>(null);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [alternatives, setAlternatives] = useState<string[]>([]);
  const [confidence, setConfidence] = useState(1);

  const engineRef = useRef<SpeechEngine | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gotResultRef = useRef(false);
  const isStartingRef = useRef(false);
  const isStoppedRef = useRef(false);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const scheduleSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    silenceTimerRef.current = setTimeout(() => {
      if (!gotResultRef.current && !isStoppedRef.current) {
        try {
          engineRef.current?.abort();
        } catch {
          // Ignore
        }
        setIsListening(false);
        isStartingRef.current = false;
        onSilence();
      }
    }, SILENCE_TIMEOUT_MS);
  }, [clearSilenceTimer, onSilence]);

  // Environment feature check - requires mediaDevices.getUserMedia & Web Audio API for Deepgram STT
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hasMedia = Boolean(window.navigator?.mediaDevices?.getUserMedia);
    const hasAudioCtx = Boolean(
      window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    );

    if (!hasMedia || !hasAudioCtx) {
      setPermission('unsupported');
    }
  }, []);

  const stopListening = useCallback(() => {
    isStoppedRef.current = true;
    clearSilenceTimer();
    try {
      engineRef.current?.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
    isStartingRef.current = false;
  }, [clearSilenceTimer]);

  // Stop recognition if speech synthesis begins (Echo Guard)
  useEffect(() => {
    if (isSpeaking && isListening) {
      stopListening();
    }
  }, [isSpeaking, isListening, stopListening]);

  // Create active Wispr Flow engine instance
  const createEngine = useCallback(
    (): SpeechEngine => {
      const callbacks = {
        onInterim: (text: string) => {
          setInterimTranscript(text);
          if (
            shouldScheduleSilenceOnInterim({
              text,
              gotResult: gotResultRef.current,
              isStopped: isStoppedRef.current,
            })
          ) {
            scheduleSilenceTimer();
          }
          onInterim?.(text);
        },
        onFinal: (finalText: string, alts: string[] = [], conf = 0) => {
          gotResultRef.current = true;
          clearSilenceTimer();
          setIsListening(false);
          isStartingRef.current = false;

          const trimmed = finalText.trim();
          setTranscript(trimmed);
          setInterimTranscript('');
          setAlternatives(alts.length > 0 ? alts : [trimmed]);
          setConfidence(conf);

          // Evaluation of confidence:
          // If confidence is 0 or undefined, do NOT treat as low unless text is empty/too short/clearly broken.
          const isTooShort = trimmed.length <= 1;
          const isBroken = trimmed === '...' || trimmed === '???';
          const isRealLowConf = conf > 0 && conf < LOW_CONFIDENCE_THRESHOLD;

          if (!trimmed || isTooShort || isBroken || isRealLowConf) {
            onLowConfidence(trimmed, conf);
            return;
          }

          onTranscript(trimmed, alts, conf);
        },
        onError: (err: SpeechError) => {
          clearSilenceTimer();
          setIsListening(false);
          isStartingRef.current = false;
          setLastError(err);

          const action = classifySpeechErrorAction(err.type);
          switch (action) {
            case 'permission-denied':
              setPermission('denied');
              onPermissionDenied();
              return;
            case 'unsupported':
              setPermission('unsupported');
              onError?.(err);
              return;
            case 'silence':
              onSilence();
              return;
            case 'retry-low-confidence':
              onLowConfidence();
              return;
            case 'fatal-error':
              onError?.(err);
              return;
            case 'ignore':
              return;
          }
        },
      };

      return new DeepgramEngine(callbacks);
    },
    [
      clearSilenceTimer,
      onError,
      onInterim,
      onLowConfidence,
      onPermissionDenied,
      onSilence,
      onTranscript,
      scheduleSilenceTimer,
    ]
  );

  const startListening = useCallback(
    async (overrideLocale?: string) => {
      // Echo Guard: do not start listening while assistant is speaking
      if (isSpeaking) {
        return;
      }

      // Guard against double start
      if (isListening || isStartingRef.current) {
        return;
      }
      isStartingRef.current = true;
      isStoppedRef.current = false;

      clearSilenceTimer();
      gotResultRef.current = false;
      setLastError(null);
      setTranscript('');
      setInterimTranscript('');
      setAlternatives([]);

      // Clean up previous instance
      try {
        engineRef.current?.abort();
      } catch {
        // Ignore
      }

      const activeEngine = createEngine();
      engineRef.current = activeEngine;

      try {
        await activeEngine.start({ language, overrideLocale });
        if (isStoppedRef.current || engineRef.current !== activeEngine) {
          if (engineRef.current === activeEngine) {
            isStartingRef.current = false;
            setIsListening(false);
          }
          return;
        }
        setPermission('granted');
        setIsListening(true);
        isStartingRef.current = false;

        // Silence timeout: SILENCE_TIMEOUT_MS (6000ms), reset on non-empty interim transcripts
        scheduleSilenceTimer();
      } catch {
        if (engineRef.current === activeEngine) {
          setIsListening(false);
          isStartingRef.current = false;
        }
      }
    },
    [
      clearSilenceTimer,
      createEngine,
      isListening,
      isSpeaking,
      language,
      scheduleSilenceTimer,
    ]
  );

  useEffect(() => {
    return () => {
      isStoppedRef.current = true;
      clearSilenceTimer();
      try {
        engineRef.current?.abort();
      } catch {
        // Ignore
      }
    };
  }, [clearSilenceTimer]);

  return {
    isListening,
    engine: activeEngineName,
    permission,
    isSupported: permission !== 'unsupported',
    transcript,
    interimTranscript,
    alternatives,
    confidence,
    lastError,
    startListening,
    stopListening,
  };
}
