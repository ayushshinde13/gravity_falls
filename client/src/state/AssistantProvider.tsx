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
import { useSpeechSynthesis, type VoiceInventory } from '@/hooks/useSpeechSynthesis';
import { isExplicitNo, isExplicitYes, checkAlternativesYesNo } from '@/lib/speech/yesNo';
import type { SpeechEngineName, SpeechError } from '@/lib/speech/engines';
import {
  DEMO_CONTACTS,
  MAX_VOICE_FAILURES,
} from '@/lib/constants';
import { formatReadbackReply } from '@/lib/speech/nlu';
import { understandUtterance } from '@/lib/api/understand';
import { confirmPendingAction, cancelPendingAction } from '@/lib/api/actions';
import { getHistory, deleteHistory } from '@/lib/api/history';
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
  engine: SpeechEngineName;
  engineNotice: string | null;
  alternatives: string[];
  confidence: number;
  lastError: SpeechError | null;
  lastAnswerPath: string;
  getVoiceInventory: () => VoiceInventory;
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
  const [engineNotice, setEngineNotice] = useState<string | null>(null);
  const [lastAnswerPath, setLastAnswerPath] = useState<string>('Wispr Flow');
  const { isSpeaking, speak, cancelSpeech, getVoiceInventory } = useSpeechSynthesis({
    voiceRate: 0.85,
  });
  const { fetchLocation } = useGeolocation();

  const stateRef = useRef(state);
  stateRef.current = state;

  const thinkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bestCandidateRef = useRef<{ text: string; confidence: number } | null>(null);
  const retryCountRef = useRef(0);
  const pendingActionIdRef = useRef<string | null>(null);

  // Load history from API on mount
  useEffect(() => {
    getHistory().then((items) => {
      if (items && items.length > 0) {
        dispatch({ type: 'SET_HISTORY', items });
      }
    });
  }, []);

  useEffect(() => {
    const timer = thinkingTimerRef.current;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, []);

  const startEmergencyFlow = useCallback(
    async (lang: AppLanguage) => {
      const geo = await fetchLocation();
      const sosDetails: TaskDetails = {
        task: 'send_sos',
        data: {
          locationLabel: geo.label,
          coordinates: geo.coordinates,
          contactsNotified: ['Rahul', 'Neighbour (Dr. Sen)'],
        },
      };

      const startReply =
        lang === 'bn'
          ? 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.'
          : lang === 'hi'
            ? 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.'
            : 'Send help alert to Rahul and your neighbour now? Say yes.';

      dispatch({
        type: 'START_EMERGENCY',
        language: lang,
        details: sosDetails,
        replyText: startReply,
        seconds: 0,
      });
      speak(startReply, lang);
    },
    [fetchLocation, speak]
  );

  const confirmCurrentTask = useCallback(async () => {
    const current = stateRef.current;
    if (!current.details) return;
    const lang = current.replyLanguage;
    const isSos = current.details.task === 'send_sos';
    const actionId = pendingActionIdRef.current || `action-${Date.now()}`;
    const initialSummary = summarizeTask(current.details);

    let finalSummary = initialSummary;
    try {
      const res = await confirmPendingAction(actionId, initialSummary, lang);
      if (res?.summary) finalSummary = res.summary;
    } catch {
      // Offline fallback already returns cleanly
    }
    pendingActionIdRef.current = null;

    const doneWord = isSos
      ? lang === 'bn'
        ? 'Hoye geche. Emergency alert pathano hoyeche.'
        : lang === 'hi'
          ? 'Ho gaya. Emergency alert bhej diya gaya hai.'
          : 'Done. Emergency alert has been sent.'
      : lang === 'bn'
        ? 'Hoye geche!'
        : lang === 'hi'
          ? 'Ho gaya!'
          : 'Done!';
    dispatch({
      type: 'SET_DONE',
      language: lang,
      replyText: doneWord,
      historyItem: {
        id: makeId(),
        task: current.details.task,
        summary: finalSummary,
        timestamp: formatTimeNow(lang),
        status: 'completed',
      },
    });
    speak(doneWord, lang);
  }, [speak]);

  const cancelCurrentTask = useCallback(async () => {
    cancelSpeech();
    const current = stateRef.current;
    const lang = current.replyLanguage;
    const actionId = pendingActionIdRef.current;
    if (actionId) {
      void cancelPendingAction(actionId);
      pendingActionIdRef.current = null;
    }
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
  }, [cancelSpeech, content.demo.cancelledReply, content.demo.emergencyCancelled, speak]);

  const processUtterance = useCallback(
    async (text: string, alternatives: string[] = [], confidence = 0) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const current = stateRef.current;

      bestCandidateRef.current = null;
      retryCountRef.current = 0;
      dispatch({ type: 'START_THINKING', transcript: trimmed });

      // Check all alternatives for affirmative or negative response during confirmation/emergency
      const candidateList = alternatives.length > 0 ? alternatives : [trimmed];
      const altDecision = checkAlternativesYesNo(candidateList);

      if (current.phase === 'emergency') {
        if (altDecision === 'yes' || isExplicitYes(trimmed)) {
          void confirmCurrentTask();
          return;
        }
        if (altDecision === 'no' || isExplicitNo(trimmed)) {
          void cancelCurrentTask();
          return;
        }
      }

      if (current.phase === 'confirmation') {
        if (altDecision === 'yes' || isExplicitYes(trimmed)) {
          void confirmCurrentTask();
          return;
        }
        if (altDecision === 'no' || isExplicitNo(trimmed)) {
          void cancelCurrentTask();
          return;
        }
      }

      const result = await understandUtterance(
        trimmed,
        language,
        current.details,
        current.missingField,
        current.phase === 'confirmation',
        pendingActionIdRef.current
      );

      setLastAnswerPath(result.task ? 'Server Understand Pipeline' : 'Local NLU Fallback');

      if (result.pendingActionId) {
        pendingActionIdRef.current = result.pendingActionId;
      }

      if (result.triggerEmergency || result.task === 'send_sos') {
        void startEmergencyFlow(result.language);
        return;
      }

      if (current.phase === 'confirmation' && !result.needsConfirmation) {
        if (result.details) {
          void confirmCurrentTask();
        } else {
          void cancelCurrentTask();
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
    },
    [cancelCurrentTask, confirmCurrentTask, language, speak, startEmergencyFlow]
  );

  const startListeningRef = useRef<((loc?: string) => void) | null>(null);

  const handleLowConfidence = useCallback(
    (candidateText?: string, confidence = 0) => {
      if (candidateText && confidence > (bestCandidateRef.current?.confidence ?? 0)) {
        bestCandidateRef.current = { text: candidateText, confidence };
      }

      const nextFailures = stateRef.current.failureCount + 1;
      const showFallback = nextFailures >= MAX_VOICE_FAILURES;
      retryCountRef.current += 1;

      if (showFallback && bestCandidateRef.current?.text) {
        const candidate = bestCandidateRef.current.text;
        const readbackPrompt =
          language === 'bn'
            ? `Apni ki bolechhen "${candidate}"? Haan ba Na bolun.`
            : language === 'hi'
              ? `Kya aapne kaha "${candidate}"? Haan ya Na bolein.`
              : `Did you mean "${candidate}"? Say yes or no.`;

        dispatch({
          type: 'RECORD_FAILURE',
          replyText: readbackPrompt,
          showFallback: true,
        });
        speak(readbackPrompt, language);
        return;
      }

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

      const nextLocale = getNextRetryLocale(language, retryCountRef.current);
      speak(reply, language, () => {
        if (!showFallback) {
          startListeningRef.current?.(nextLocale);
        }
      });
    },
    [language, speak]
  );

  const handleSilence = useCallback(() => {
    const current = stateRef.current;
    if (current.phase === 'confirmation') {
      if (current.silenceAsked) {
        // Second silence during confirmation: cancel safely with no action per rule B7
        void cancelCurrentTask();
        return;
      }
      // Re-ask once
      const reask =
        language === 'bn'
          ? 'Eta ki thik ache? Haan bolun ba cancel korun.'
          : language === 'hi'
            ? 'Kya yeh sahi hai? Haan bolein ya cancel karein.'
            : 'Is this right? Say yes or cancel.';
      dispatch({ type: 'RECORD_SILENCE', replyText: reask });
      speak(reask, language);
      return;
    }

    if (current.silenceAsked) return;
    const msg = content.demo.silencePrompt;
    dispatch({ type: 'RECORD_SILENCE', replyText: msg });
    speak(msg, language);
  }, [cancelCurrentTask, content.demo.silencePrompt, language, speak]);

  const handlePermissionDenied = useCallback(() => {
    dispatch({
      type: 'SHOW_FALLBACK',
      replyText: content.demo.micDeniedTapPrompt,
    });
  }, [content.demo.micDeniedTapPrompt]);

  const {
    isListening,
    permission,
    startListening,
    stopListening,
    isSupported,
    engine,
    alternatives,
    confidence,
    lastError,
  } = useSpeechRecognition({
    language,
    isSpeaking,
    onTranscript: processUtterance,
    onInterim: (text) => dispatch({ type: 'SET_INTERIM', text }),
    onLowConfidence: handleLowConfidence,
    onSilence: handleSilence,
    onPermissionDenied: handlePermissionDenied,
    onEngineSwitch: () => {
      setEngineNotice('Switching to backup voice');
      setTimeout(() => setEngineNotice(null), 4000);
    },
  });
  startListeningRef.current = startListening;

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
          data: {
            pickup: language === 'bn' ? 'বাড়ি' : language === 'hi' ? 'घर' : 'Home',
            drop: language === 'bn' ? 'হাওড়া স্টেশন' : language === 'hi' ? 'हावड़ा स्टेशन' : 'Station',
            ac: false,
            fareEstimate: 180,
          },
        },
        pay_bill: {
          task: 'pay_bill',
          data: {
            provider: 'CESC Limited (Kolkata)',
            consumerId: 'CESC-700019',
            amount: 1420,
            dueDate:
              language === 'bn'
                ? 'এই মাসের ১৫ তারিখ'
                : language === 'hi'
                  ? 'इस महीने की 15 तारीख'
                  : '15th of this month',
          },
        },
        call_contact: {
          task: 'call_contact',
          data: {
            contactName: DEMO_CONTACTS[0].name,
            relation:
              language === 'bn' ? 'ছেলে' : language === 'hi' ? 'बेटा' : DEMO_CONTACTS[0].relation,
            phoneMask: DEMO_CONTACTS[0].phoneMask,
          },
        },
        set_reminder: {
          task: 'set_reminder',
          data: {
            medicine:
              language === 'bn' ? 'মেটফরমিন' : language === 'hi' ? 'मेटफॉर्मिन' : 'Metformin',
            time: language === 'bn' ? 'রাত ৮:০০' : language === 'hi' ? 'रात 8:00' : '8:00 PM',
          },
        },
        order_items: {
          task: 'order_items',
          data: {
            items: [
              language === 'bn'
                ? 'বিপি এবং সুগারের ওষুধ (৩০ দিনের স্ট্রিপ)'
                : language === 'hi'
                  ? 'बीपी और शुगर की दवाइयाँ (30-दिन की स्ट्रिप)'
                  : 'BP & Sugar Medicines (30-day strip)',
            ],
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
    cancelSpeech();
    stopListening();
    dispatch({ type: 'RESET_HOME' });
  }, [cancelSpeech, stopListening]);

  const clearHistory = useCallback(async () => {
    await deleteHistory();
    dispatch({ type: 'CLEAR_HISTORY' });
  }, []);

  return (
    <AssistantContext.Provider
      value={{
        state,
        isListening,
        isSpeaking,
        micPermission: permission,
        isSpeechSupported: isSupported,
        engine,
        engineNotice,
        alternatives,
        confidence,
        lastError,
        lastAnswerPath,
        getVoiceInventory,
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
