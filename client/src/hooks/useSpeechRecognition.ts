'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SILENCE_TIMEOUT_MS, LOW_CONFIDENCE_THRESHOLD } from '@/lib/constants';
import {
  BrowserEngine,
  WisprEngine,
  getDefaultEngineChoice,
  type SpeechEngine,
  type SpeechEngineName,
  type SpeechError,
} from '@/lib/speech/engines';
import type { AppLanguage } from '@/types/intent';

export type MicPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export interface UseSpeechRecognitionOptions {
  language: AppLanguage;
  isSpeaking?: boolean;
  onTranscript: (text: string, alternatives?: string[], confidence?: number) => void;
  onInterim?: (text: string) => void;
  onLowConfidence: (candidateText?: string, confidence?: number) => void;
  onSilence: () => void;
  onPermissionDenied: () => void;
  onEngineSwitch?: (from: SpeechEngineName, to: SpeechEngineName, reason: string) => void;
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
    onEngineSwitch,
  } = options;

  const [activeEngineName, setActiveEngineName] = useState<SpeechEngineName>(getDefaultEngineChoice);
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

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  // Environment feature check
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const hasMedia = Boolean(window.navigator?.mediaDevices?.getUserMedia);
    const win = window as unknown as {
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };
    const hasWebSpeech = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);

    if (!hasMedia && !hasWebSpeech) {
      setPermission('unsupported');
    }
  }, []);

  const switchEngineRef = useRef<((to: SpeechEngineName, reason: string, overrideLocale?: string) => void) | null>(null);

  const stopListening = useCallback(() => {
    clearSilenceTimer();
    try {
      engineRef.current?.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
    isStartingRef.current = false;
  }, [clearSilenceTimer]);

  const abortListening = useCallback(() => {
    clearSilenceTimer();
    try {
      engineRef.current?.abort();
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

  // Create active engine instance with hardened fallback callbacks
  const createEngine = useCallback(
    (name: SpeechEngineName, overrideLocale?: string): SpeechEngine => {
      const callbacks = {
        onInterim: (text: string) => {
          setInterimTranscript(text);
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

          if (err.type === 'not-allowed' || err.type === 'service-not-allowed') {
            setPermission('denied');
            onPermissionDenied();
            return;
          }

          if (err.type === 'no-speech') {
            onSilence();
            return;
          }

          // If current engine is Wispr and it fails, auto-fallback to browser engine
          if (name === 'wispr') {
            switchEngineRef.current?.('browser', `Wispr error: ${err.message}`, overrideLocale);
            return;
          }

          // Otherwise trigger low confidence or silence for browser engine
          if (err.type === 'audio-capture' || err.type === 'network') {
            onLowConfidence();
          }
        },
        onSwitchToBackup: (reason: string) => {
          if (name === 'wispr') {
            switchEngineRef.current?.('browser', reason, overrideLocale);
          }
        },
      };

      if (name === 'wispr') {
        return new WisprEngine(callbacks);
      }
      return new BrowserEngine(callbacks);
    },
    [clearSilenceTimer, onInterim, onLowConfidence, onPermissionDenied, onSilence, onTranscript]
  );

  const switchEngine = useCallback(
    (to: SpeechEngineName, reason: string, overrideLocale?: string) => {
      const from = activeEngineName;
      if (from === to) return;

      abortListening();
      setActiveEngineName(to);
      onEngineSwitch?.(from, to, reason);

      // Seamlessly restart with backup engine for this attempt
      setTimeout(() => {
        const backupEngine = createEngine(to, overrideLocale);
        engineRef.current = backupEngine;
        try {
          void backupEngine.start({ language, overrideLocale });
          setIsListening(true);
        } catch {
          setIsListening(false);
          onLowConfidence();
        }
      }, 50);
    },
    [abortListening, activeEngineName, createEngine, language, onEngineSwitch, onLowConfidence]
  );
  switchEngineRef.current = switchEngine;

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

      const activeEngine = createEngine(activeEngineName, overrideLocale);
      engineRef.current = activeEngine;

      try {
        await activeEngine.start({ language, overrideLocale });
        setPermission('granted');
        setIsListening(true);
        isStartingRef.current = false;

        // Silence timeout: SILENCE_TIMEOUT_MS (6000ms)
        silenceTimerRef.current = setTimeout(() => {
          if (!gotResultRef.current) {
            try {
              activeEngine.stop();
            } catch {
              // Ignore
            }
            setIsListening(false);
            onSilence();
          }
        }, SILENCE_TIMEOUT_MS);
      } catch {
        setIsListening(false);
        isStartingRef.current = false;
        // If Wispr start threw an exception, switchEngine was already called via onSwitchToBackup
      }
    },
    [
      activeEngineName,
      clearSilenceTimer,
      createEngine,
      isListening,
      isSpeaking,
      language,
      onSilence,
    ]
  );

  useEffect(() => {
    return () => {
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
    switchEngine,
  };
}
