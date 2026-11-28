'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { useSpeechRecognition, type MicPermissionState } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import {
  DEMO_CONTACTS,
  EMERGENCY_COUNTDOWN_SECONDS,
  MAX_VOICE_FAILURES,
} from '@/lib/constants';
import { evaluateUtterance, formatReadbackReply } from '@/lib/speech/nlu';
import { getNextRetryLocale } from '@/lib/speech/retryStrategy';
import { formatTimeNow, makeId } from '@/lib/utils';
import {
  assistantReducer,
  initialAssistantState,
  type AssistantState,
} from './assistantMachine';
import type { AppLanguage, TaskDetails, TaskId } from '@/types/intent';

interface AssistantContextValue {
  state: AssistantState;
  isListening: boolean;
  isSpeaking: boolean;
  micPermission: MicPermissionState;
  isSpeechSupported: boolean;
  toggleMic: () => void;
  submitUtterance: (text: string) => void;
  triggerTaskFromTap: (taskId: TaskId) => void;
  confirmCurrentTask: () => void;
  cancelCurrentTask: () => void;
  resetToHome: () => void;
  clearHistory: () => void;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

function summarizeTask(details: TaskDetails | null): string {
  if (!details) return 'Voice Action';
  switch (details.task) {
    case 'book_cab':
      return `${details.data.pickup ?? 'Home'} → ${details.data.drop ?? 'Station'} (${
        details.data.ac ? 'AC' : 'Non-AC'
      }, ~₹${details.data.fareEstimate ?? 180})`;
    case 'pay_bill':
      return `CESC Bill (${details.data.consumerId ?? 'CESC-700019'}) — ₹${details.data.amount ?? 1420}`;
    case 'call_contact':
      return `Call ${details.data.contactName ?? 'Family'} (${details.data.relation ?? 'Family'})`;
    case 'set_reminder':
      return `${details.data.medicine ?? 'Medicine'} at ${details.data.time ?? '8:00 PM'}`;
    case 'order_items':
      return `${details.data.items?.join(', ') ?? 'Saved Essentials'} (~₹${details.data.totalEstimate ?? 540})`;
    case 'send_sos':
      return `Emergency SOS sent (${details.data.locationLabel ?? 'Kolkata'})`;
  }
}

export function AssistantProvider({ children }: { children: React.ReactNode }) {
  const { language, content } = useLanguage();
  const [state, dispatch] = useReducer(assistantReducer, {
    ...initialAssistantState,
    replyLanguage: language,
  });
  const { isSpeaking, speak, cancelSpeech } = useSpeechSynthesis();
  const { fetchLocation } = useGeolocation();

  const stateRef = useRef(state);
  stateRef.current = state;

  const emergencyTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [countdownVal, setCountdownVal] = useState(EMERGENCY_COUNTDOWN_SECONDS);

  const clearEmergencyTimer = useCallback(() => {
    if (emergencyTimerRef.current) {
      clearInterval(emergencyTimerRef.current);
      emergencyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearEmergencyTimer();
      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
    };
  }, [clearEmergencyTimer]);

  const startEmergencyFlow = useCallback(
    async (lang: AppLanguage) => {
      clearEmergencyTimer();
      const geo = await fetchLocation();
      const sosDetails: TaskDetails = {
        task: 'send_sos',
        data: {
          locationLabel: geo.label,
          coordinates: geo.coordinates,
          contactsNotified: DEMO_CONTACTS.filter((c) => c.isEmergency).map((c) => c.name),
        },
      };

      const startReply =
        lang === 'bn'
          ? 'Joruri SOS! 5 second-er moddhe poribar-ke location pathano hochhe. Cancel korte bolun Na.'
          : lang === 'hi'
            ? 'Emergency SOS! 5 second mein parivar ko location bheji ja rahi hai. Rokne ke liye Cancel dabayein.'
            : 'Emergency SOS! Sharing your live location in 5 seconds. Tap Cancel to stop.';

      setCountdownVal(EMERGENCY_COUNTDOWN_SECONDS);
      dispatch({
        type: 'START_EMERGENCY',
        language: lang,
        details: sosDetails,
        replyText: startReply,
        seconds: EMERGENCY_COUNTDOWN_SECONDS,
      });
      speak(startReply, lang);

      let remaining = EMERGENCY_COUNTDOWN_SECONDS;
      emergencyTimerRef.current = setInterval(() => {
        remaining -= 1;
        setCountdownVal(remaining);
        dispatch({ type: 'TICK_EMERGENCY', seconds: remaining });
        if (remaining <= 0) {
          clearEmergencyTimer();
          const sentMsg =
            lang === 'bn'
              ? 'Hoye geche. Poribar-ke emergency alert pathano hoyeche.'
              : lang === 'hi'
                ? 'Ho gaya. Parivar ko emergency alert bhej diya gaya hai.'
                : 'Done. Emergency alert and location shared with your family.';
          dispatch({
            type: 'SET_DONE',
            language: lang,
            replyText: sentMsg,
            historyItem: {
              id: makeId(),
              task: 'send_sos',
              summary: summarizeTask(sosDetails),
              timestamp: formatTimeNow(lang),
              status: 'completed',
            },
          });
          speak(sentMsg, lang);
        }
      }, 1000);
    },
    [clearEmergencyTimer, fetchLocation, speak]
  );

  const confirmCurrentTask = useCallback(() => {
    const current = stateRef.current;
    if (!current.details) return;
    const lang = current.replyLanguage;
    const doneWord = lang === 'bn' ? 'Hoye geche!' : lang === 'hi' ? 'Ho gaya!' : 'Done!';
    dispatch({
      type: 'SET_DONE',
      language: lang,
      replyText: doneWord,
      historyItem: {
        id: makeId(),
        task: current.details.task,
        summary: summarizeTask(current.details),
        timestamp: formatTimeNow(lang),
        status: 'completed',
      },
    });
    speak(doneWord, lang);
  }, [speak]);

  const cancelCurrentTask = useCallback(() => {
    clearEmergencyTimer();
    cancelSpeech();
    const current = stateRef.current;
    const lang = current.replyLanguage;
    const msg =
      current.phase === 'emergency'
        ? content.demo.emergencyCancelled
        : content.demo.cancelledReply;

    dispatch({
      type: 'CANCEL_TASK',
      replyText: msg,
      historyItem: current.details
        ? {
            id: makeId(),
            task: current.details.task,
            summary: summarizeTask(current.details),
            timestamp: formatTimeNow(lang),
            status: 'cancelled',
          }
        : undefined,
    });
    speak(msg, lang);
  }, [cancelSpeech, clearEmergencyTimer, content.demo.cancelledReply, content.demo.emergencyCancelled, speak]);

  const processUtterance = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const current = stateRef.current;

      dispatch({ type: 'START_THINKING', transcript: trimmed });

      if (thinkingTimerRef.current) clearTimeout(thinkingTimerRef.current);
      thinkingTimerRef.current = setTimeout(() => {
        const result = evaluateUtterance(
          trimmed,
          language,
          current.details,
          current.missingField,
          current.phase === 'confirmation'
        );

        if (result.triggerEmergency) {
          void startEmergencyFlow(result.language);
          return;
        }

        if (current.phase === 'confirmation' && !result.needsConfirmation) {
          if (result.details) {
            confirmCurrentTask();
          } else {
            cancelCurrentTask();
          }
          return;
        }

        if (result.task === 'unknown') {
          dispatch({
            type: 'SET_UNKNOWN',
            language: result.language,
            replyText: result.replyText,
          });
          speak(result.replyText, result.language);
          return;
        }

        if (result.missingField && result.details) {
          dispatch({
            type: 'SET_CLARIFYING',
            language: result.language,
            details: result.details,
            missingField: result.missingField,
            replyText: result.replyText,
          });
          speak(result.replyText, result.language);
          return;
        }

        if (result.details && result.needsConfirmation) {
          dispatch({
            type: 'SET_CONFIRMATION',
            language: result.language,
            details: result.details,
            replyText: result.replyText,
          });
          speak(result.replyText, result.language);
        }
      }, 450);
    },
    [cancelCurrentTask, confirmCurrentTask, language, speak, startEmergencyFlow]
  );

  const handleLowConfidence = useCallback(() => {
    const nextFailures = stateRef.current.failureCount + 1;
    const showFallback = nextFailures >= MAX_VOICE_FAILURES;
    const reply =
      language === 'bn'
        ? 'Ektu aste bolben? Abar bolun.'
        : language === 'hi'
          ? 'Thoda dheere boliyega? Kripya dobara bolein.'
          : 'Could you speak a bit slower? Please repeat.';

    dispatch({
      type: 'RECORD_FAILURE',
      replyText: reply,
      showFallback,
    });
    speak(reply, language);
  }, [language, speak]);

  const handleSilence = useCallback(() => {
    if (stateRef.current.silenceAsked) return;
    const msg = content.demo.silencePrompt;
    dispatch({ type: 'RECORD_SILENCE', replyText: msg });
    speak(msg, language);
  }, [content.demo.silencePrompt, language, speak]);

  const handlePermissionDenied = useCallback(() => {
    dispatch({
      type: 'SHOW_FALLBACK',
      replyText: content.demo.micDeniedTapPrompt,
    });
  }, [content.demo.micDeniedTapPrompt]);

  const { isListening, permission, startListening, stopListening, isSupported } =
    useSpeechRecognition({
      language,
      onTranscript: processUtterance,
      onInterim: (text) => dispatch({ type: 'SET_INTERIM', text }),
      onLowConfidence: handleLowConfidence,
      onSilence: handleSilence,
      onPermissionDenied: handlePermissionDenied,
    });

  const toggleMic = useCallback(() => {
    if (isListening) {
      stopListening();
      if (stateRef.current.phase === 'listening') {
        dispatch({ type: 'RESET_HOME' });
      }
      return;
    }
    cancelSpeech();
    dispatch({ type: 'START_LISTENING' });
    const locale =
      stateRef.current.failureCount > 0
        ? getNextRetryLocale(language, stateRef.current.failureCount)
        : undefined;
    startListening(locale);
  }, [cancelSpeech, isListening, language, startListening, stopListening]);

  const triggerTaskFromTap = useCallback(
    (taskId: TaskId) => {
      cancelSpeech();
      if (taskId === 'send_sos') {
        void startEmergencyFlow(language);
        return;
      }
      const presetMap: Record<Exclude<TaskId, 'send_sos'>, TaskDetails> = {
        book_cab: {
          task: 'book_cab',
          data: { pickup: 'Home', drop: 'Station', ac: false, fareEstimate: 180 },
        },
        pay_bill: {
          task: 'pay_bill',
          data: {
            provider: 'CESC Limited (Kolkata)',
            consumerId: 'CESC-700019',
            amount: 1420,
            dueDate: '15th of this month',
          },
        },
        call_contact: {
          task: 'call_contact',
          data: {
            contactName: DEMO_CONTACTS[0].name,
            relation: DEMO_CONTACTS[0].relation,
            phoneMask: DEMO_CONTACTS[0].phoneMask,
          },
        },
        set_reminder: {
          task: 'set_reminder',
          data: { medicine: 'Metformin', time: '8:00 PM' },
        },
        order_items: {
          task: 'order_items',
          data: {
            items: ['BP & Sugar Medicines (30-day strip)'],
            totalEstimate: 540,
          },
        },
      };
      const details = presetMap[taskId];
      const reply = formatReadbackReply(details, language);
      dispatch({
        type: 'SET_CONFIRMATION',
        language,
        details,
        replyText: reply,
      });
      speak(reply, language);
    },
    [cancelSpeech, language, speak, startEmergencyFlow]
  );

  const resetToHome = useCallback(() => {
    clearEmergencyTimer();
    cancelSpeech();
    stopListening();
    dispatch({ type: 'RESET_HOME' });
  }, [cancelSpeech, clearEmergencyTimer, stopListening]);

  const clearHistory = useCallback(() => {
    dispatch({ type: 'CLEAR_HISTORY' });
  }, []);

  return (
    <AssistantContext.Provider
      value={{
        state: { ...state, emergencySeconds: countdownVal },
        isListening,
        isSpeaking,
        micPermission: permission,
        isSpeechSupported: isSupported,
        toggleMic,
        submitUtterance: processUtterance,
        triggerTaskFromTap,
        confirmCurrentTask,
        cancelCurrentTask,
        resetToHome,
        clearHistory,
      }}
    >
      {children}
    </AssistantContext.Provider>
  );
}

export function useAssistantContext(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) {
    throw new Error('useAssistantContext must be used within AssistantProvider');
  }
  return ctx;
}
