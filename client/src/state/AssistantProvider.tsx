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
import { isExplicitNo, isPureExplicitNo } from '@/lib/speech/yesNo';
import type { SpeechEngineName, SpeechError } from '@/lib/speech/engines';
import {
  DEMO_CONTACTS,
  DEMO_ESSENTIALS,
  MAX_VOICE_FAILURES,
} from '@/lib/constants';
import { formatReadbackReply } from '@/lib/speech/nlu';
import { understandUtterance } from '@/lib/api/understand';
import {
  createPendingAction,
  confirmPendingAction,
  cancelPendingAction,
  isServerActionId,
} from '@/lib/api/actions';
import { getContacts } from '@/lib/api/contacts';
import { getFavourites } from '@/lib/api/favourites';
import { getHistory, deleteHistory } from '@/lib/api/history';
import { getMeLive, updateMe } from '@/lib/api/users';
import { getNextRetryLocale } from '@/lib/speech/retryStrategy';
import { formatTimeNow, makeId } from '@/lib/utils';
import {
  assistantReducer,
  buildLowConfidenceReadback,
  getEffectivePhase,
  initialAssistantState,
  resolveLowConfidenceCandidateReply,
  resolveUnderstandDecision,
  type AssistantState,
} from './assistantMachine';
import {
  cancelPendingTaskFlow,
  confirmPendingTaskFlow,
  createPendingActionRefs,
  getConfirmationFastPath,
  queuePendingActionCreate,
  resetPendingActionRefs,
} from './pendingActionCoordinator';
import type { UserProfile } from '@/types/api';
import type {
  AppLanguage,
  SavedContact,
  SavedEssential,
  TaskDetails,
  TaskId,
} from '@/types/intent';

const DEFAULT_USER_PROFILE: UserProfile = {
  _id: 'demo_user_kolkata',
  name: 'Demo User (Gariahat)',
  preferredLanguage: 'bn',
  homeAddress: 'Gariahat, Kolkata',
  cescConsumerId: 'CESC-700019',
  voiceRate: 0.86,
};

function localizeRelation(relation: string, lang: AppLanguage): string {
  const normalized = relation.trim().toLowerCase();
  if (normalized === 'daughter') {
    return lang === 'bn' ? 'মেয়ে' : lang === 'hi' ? 'बेटी' : 'Daughter';
  }
  if (normalized === 'son') {
    return lang === 'bn' ? 'ছেলে' : lang === 'hi' ? 'बेटा' : 'Son';
  }
  if (normalized.includes('doctor')) {
    return lang === 'bn'
      ? 'প্রতিবেশী ও পারিবারিক ডাক্তার'
      : lang === 'hi'
        ? 'पड़ोसी और पारिवारिक डॉक्टर'
        : relation;
  }
  if (normalized === 'niece') {
    return lang === 'bn' ? 'ভাইজি' : lang === 'hi' ? 'भतीजी' : 'Niece';
  }
  return relation;
}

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
  userProfile: UserProfile;
  contacts: SavedContact[];
  essentials: SavedEssential[];
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<UserProfile>;
  refreshProfileData: () => Promise<void>;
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
  const { language, setLanguage, content } = useLanguage();
  const [state, dispatch] = useReducer(assistantReducer, {
    ...initialAssistantState,
    replyLanguage: language,
  });
  const [engineNotice, setEngineNotice] = useState<string | null>(null);
  const [lastAnswerPath, setLastAnswerPath] = useState<string>('Deepgram STT');
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);
  const [contacts, setContacts] = useState<SavedContact[]>(DEMO_CONTACTS);
  const [essentials, setEssentials] = useState<SavedEssential[]>(DEMO_ESSENTIALS);

  const { isSpeaking, speak, cancelSpeech, getVoiceInventory } = useSpeechSynthesis({
    voiceRate: userProfile.voiceRate,
  });
  const { fetchLocation } = useGeolocation();

  const stateRef = useRef(state);
  stateRef.current = state;

  const bestCandidateRef = useRef<{ text: string; confidence: number } | null>(null);
  const pendingLowConfidenceCandidateRef = useRef<string | null>(null);
  const retryCountRef = useRef(0);
  const pendingRefs = useRef(createPendingActionRefs());
  const localProfileModifiedRef = useRef(false);
  const hasLoadedLiveProfileRef = useRef(false);

  const refreshProfileData = useCallback(async () => {
    const [meRes, contactsRes, favRes] = await Promise.allSettled([
      getMeLive(),
      getContacts(),
      getFavourites(),
    ]);

    if (meRes.status === 'fulfilled' && meRes.value) {
      const { profile, isFallback } = meRes.value;
      if (!isFallback && !localProfileModifiedRef.current) {
        hasLoadedLiveProfileRef.current = true;
        setUserProfile(profile);
        try {
          const savedLang =
            typeof window !== 'undefined' ? window.localStorage.getItem('sahayak_ui_language') : null;
          if (!savedLang && profile.preferredLanguage) {
            setLanguage(profile.preferredLanguage);
          }
        } catch {
          // Ignore storage errors
        }
      } else if (
        isFallback &&
        !localProfileModifiedRef.current &&
        !hasLoadedLiveProfileRef.current
      ) {
        try {
          const savedLang =
            typeof window !== 'undefined' ? window.localStorage.getItem('sahayak_ui_language') : null;
          if (!savedLang && profile.preferredLanguage) {
            setLanguage(profile.preferredLanguage);
          }
        } catch {
          // Ignore storage errors
        }
      }
    }

    if (contactsRes.status === 'fulfilled' && contactsRes.value.length > 0) {
      setContacts(contactsRes.value);
    }

    if (favRes.status === 'fulfilled' && favRes.value.length > 0) {
      setEssentials(favRes.value);
    }
  }, [setLanguage]);

  const updateUserProfile = useCallback(
    async (updates: Partial<UserProfile>): Promise<UserProfile> => {
      try {
        const updated = await updateMe(updates);
        localProfileModifiedRef.current = false;
        hasLoadedLiveProfileRef.current = true;
        setUserProfile(updated);
        return updated;
      } catch {
        localProfileModifiedRef.current = true;
        let merged: UserProfile = { ...userProfile, ...updates };
        setUserProfile((prev) => {
          merged = { ...prev, ...updates };
          return merged;
        });
        return merged;
      }
    },
    [userProfile]
  );

  // Load history, profile settings, contacts, and favourites on mount
  useEffect(() => {
    getHistory().then((items) => {
      if (items && items.length > 0) {
        dispatch({ type: 'SET_HISTORY', items });
      }
    });
    void refreshProfileData();
  }, [refreshProfileData]);

  const queueServerPendingAction = useCallback(
    (task: TaskId, slots: Record<string, unknown>, readbackText: string, lang: AppLanguage) => {
      void queuePendingActionCreate(pendingRefs.current, () =>
        createPendingAction({
          task,
          slots,
          readbackText,
          language: lang,
        })
      );
    },
    []
  );

  const startEmergencyFlow = useCallback(
    async (lang: AppLanguage, options?: { createServerAction?: boolean }) => {
      const geo = await fetchLocation();
      const emergencyNames = contacts.filter((c) => c.isEmergency).map((c) => c.name);
      const contactsNotified = emergencyNames.length > 0 ? emergencyNames : ['Rahul', 'Dr. Sen'];
      const sosDetails: TaskDetails = {
        task: 'send_sos',
        data: {
          locationLabel: geo.coordinates ? geo.label : userProfile.homeAddress || geo.label,
          coordinates: geo.coordinates,
          contactsNotified,
        },
      };

      const startReply =
        lang === 'bn'
          ? 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.'
          : lang === 'hi'
            ? 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.'
            : 'Send help alert to Rahul and your neighbour now? Say yes.';

      if (options?.createServerAction !== false) {
        queueServerPendingAction(
          'send_sos',
          sosDetails.data as Record<string, unknown>,
          startReply,
          lang
        );
      }

      dispatch({
        type: 'START_EMERGENCY',
        language: lang,
        details: sosDetails,
        replyText: startReply,
      });
      speak(startReply, lang);
    },
    [contacts, fetchLocation, queueServerPendingAction, speak, userProfile.homeAddress]
  );

  const confirmCurrentTask = useCallback(async () => {
    const current = stateRef.current;
    await confirmPendingTaskFlow(
      pendingRefs.current,
      { details: current.details, replyLanguage: current.replyLanguage },
      {
        confirmPendingAction,
        summarizeTask,
        formatTimeNow,
        makeId,
        dispatch,
        speak,
      }
    );
  }, [speak]);

  const cancelCurrentTask = useCallback(async () => {
    const current = stateRef.current;
    await cancelPendingTaskFlow(
      pendingRefs.current,
      {
        phase: getEffectivePhase(current),
        details: current.details,
        replyLanguage: current.replyLanguage,
      },
      {
        cancelledReply: content.demo.cancelledReply,
        emergencyCancelled: content.demo.emergencyCancelled,
      },
      {
        cancelSpeech,
        cancelPendingAction,
        summarizeTask,
        formatTimeNow,
        makeId,
        dispatch,
        speak,
      }
    );
  }, [cancelSpeech, content.demo.cancelledReply, content.demo.emergencyCancelled, speak]);

  const processUtterance = useCallback(
    async (text: string, alternatives: string[] = []) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const current = stateRef.current;

      setEngineNotice(null);
      bestCandidateRef.current = null;
      retryCountRef.current = 0;

      const lowConfResolution = resolveLowConfidenceCandidateReply(
        pendingLowConfidenceCandidateRef.current,
        trimmed
      );
      if (lowConfResolution.kind !== 'none') {
        pendingLowConfidenceCandidateRef.current = null;
        if (lowConfResolution.kind === 'accept') {
          await processUtterance(lowConfResolution.transcript, []);
          return;
        }
        if (lowConfResolution.kind === 'reject') {
          dispatch({
            type: 'SHOW_FALLBACK',
            replyText: content.demo.repeatPrompt,
          });
          speak(content.demo.repeatPrompt, language);
          return;
        }
      }

      // Fast-path explicit Yes or pure No during confirmation/emergency
      // BEFORE invalidating actionEpoch or clearing pendingCreatePromise.
      const effectivePhase = getEffectivePhase(current);
      const fastPath = getConfirmationFastPath(effectivePhase, trimmed, alternatives);
      if (fastPath === 'confirm') {
        if (pendingRefs.current.confirmingEpoch !== pendingRefs.current.actionEpoch) {
          dispatch({ type: 'START_THINKING', transcript: trimmed });
          void confirmCurrentTask();
        }
        return;
      }
      if (fastPath === 'cancel') {
        dispatch({ type: 'START_THINKING', transcript: trimmed });
        void cancelCurrentTask();
        return;
      }

      const isConfirmationLike =
        effectivePhase === 'confirmation' || effectivePhase === 'emergency';
      if (!isConfirmationLike) {
        pendingRefs.current.actionEpoch += 1;
        pendingRefs.current.pendingCreatePromise = null;
        pendingRefs.current.pendingCreateError = null;
      }
      const utteranceEpoch = pendingRefs.current.actionEpoch;

      dispatch({ type: 'START_THINKING', transcript: trimmed });

      const result = await understandUtterance(
        trimmed,
        language,
        current.details,
        current.missingField,
        isConfirmationLike,
        pendingRefs.current.pendingActionId,
        {
          contacts,
          essentials,
          homeAddress: userProfile.homeAddress,
          consumerId: userProfile.cescConsumerId,
        }
      );

      if (pendingRefs.current.actionEpoch !== utteranceEpoch) {
        return;
      }

      setLastAnswerPath(
        result.source === 'offline'
          ? 'Local NLU Fallback'
          : result.decisionSource === 'llm'
            ? 'Server LLM Pipeline'
            : 'Server Understand Pipeline'
      );

      const explicitNo = isPureExplicitNo(trimmed);
      const hasExplicitNo = isExplicitNo(trimmed);
      const decision = resolveUnderstandDecision(effectivePhase, result, {
        explicitNo,
        hasExplicitNo,
      });

      if (isServerActionId(result.pendingActionId)) {
        pendingRefs.current.actionEpoch += 1;
        pendingRefs.current.pendingCreatePromise = null;
        pendingRefs.current.pendingCreateError = null;
        pendingRefs.current.pendingActionId = result.pendingActionId;
      } else if (
        result.pendingActionId &&
        !pendingRefs.current.pendingActionId &&
        !pendingRefs.current.pendingCreatePromise
      ) {
        pendingRefs.current.pendingActionId = result.pendingActionId;
      } else if (decision.action === 'unknown') {
        pendingRefs.current.actionEpoch += 1;
        pendingRefs.current.pendingCreatePromise = null;
        pendingRefs.current.pendingCreateError = null;
        pendingRefs.current.pendingActionId = null;
      }

      switch (decision.action) {
        case 'emergency':
          void startEmergencyFlow(decision.language, {
            createServerAction: !isServerActionId(result.pendingActionId),
          });
          return;
        case 'confirm':
          void confirmCurrentTask();
          return;
        case 'cancel':
          void cancelCurrentTask();
          return;
        case 'reprompt_confirmation':
          if (effectivePhase === 'emergency' && current.details) {
            dispatch({
              type: 'START_EMERGENCY',
              language: decision.language,
              details: current.details,
              replyText: decision.replyText,
            });
            speak(decision.replyText, decision.language);
          } else if (current.details) {
            dispatch({
              type: 'SET_CONFIRMATION',
              language: decision.language,
              details: current.details,
              replyText: decision.replyText,
            });
            speak(decision.replyText, decision.language);
          } else {
            pendingRefs.current.pendingActionId = null;
            pendingRefs.current.pendingCreatePromise = null;
            pendingRefs.current.pendingCreateError = null;
            dispatch({
              type: 'SET_UNKNOWN',
              language: decision.language,
              replyText: decision.replyText,
            });
            speak(decision.replyText, decision.language);
          }
          return;
        case 'clarify':
          dispatch({
            type: 'SET_CLARIFYING',
            language: decision.language,
            details: decision.details,
            missingField: decision.missingField,
            replyText: decision.replyText,
          });
          speak(decision.replyText, decision.language);
          return;
        case 'confirm_prompt':
          dispatch({
            type: 'SET_CONFIRMATION',
            language: decision.language,
            details: decision.details,
            replyText: decision.replyText,
          });
          speak(decision.replyText, decision.language);
          return;
        case 'unknown':
          pendingRefs.current.pendingActionId = null;
          pendingRefs.current.pendingCreatePromise = null;
          pendingRefs.current.pendingCreateError = null;
          dispatch({
            type: 'SET_UNKNOWN',
            language: decision.language,
            replyText: decision.replyText,
          });
          speak(decision.replyText, decision.language);
          return;
      }
    },
    [
      cancelCurrentTask,
      confirmCurrentTask,
      contacts,
      content.demo.repeatPrompt,
      essentials,
      language,
      speak,
      startEmergencyFlow,
      userProfile.cescConsumerId,
      userProfile.homeAddress,
    ]
  );

  const startListeningRef = useRef<((loc?: string) => void) | null>(null);

  const handleLowConfidence = useCallback(
    (candidateText?: string, confidence = 0) => {
      const cleanCandidate = candidateText?.trim() ?? '';
      const hasUsableCandidate =
        cleanCandidate.length > 1 && cleanCandidate !== '...' && cleanCandidate !== '???';

      if (hasUsableCandidate && confidence >= (bestCandidateRef.current?.confidence ?? 0)) {
        bestCandidateRef.current = { text: cleanCandidate, confidence };
      }

      const nextFailures = stateRef.current.failureCount + 1;
      const showFallback = nextFailures >= MAX_VOICE_FAILURES;
      retryCountRef.current += 1;
      const nextLocale = getNextRetryLocale(language, retryCountRef.current);

      const candidateToReadBack = hasUsableCandidate
        ? cleanCandidate
        : bestCandidateRef.current?.text;

      if (candidateToReadBack) {
        pendingLowConfidenceCandidateRef.current = candidateToReadBack;
        const readbackPrompt = buildLowConfidenceReadback(candidateToReadBack, language);

        dispatch({
          type: 'RECORD_FAILURE',
          replyText: readbackPrompt,
          showFallback,
        });
        speak(readbackPrompt, language, () => {
          if (!showFallback) {
            startListeningRef.current?.(nextLocale);
          }
        });
        return;
      }

      pendingLowConfidenceCandidateRef.current = null;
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
    const effectivePhase = getEffectivePhase(current);
    if (effectivePhase === 'confirmation' || effectivePhase === 'emergency') {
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

  const handleSpeechError = useCallback(
    (err: SpeechError) => {
      const notice =
        err.type === 'token-error'
          ? language === 'bn'
            ? 'Voice service unavailable — please use the tap buttons below.'
            : language === 'hi'
              ? 'Voice service unavailable — neeche diye buttons ka upyog karein.'
              : 'Voice service unavailable — please use the tap buttons below.'
          : err.type === 'audio-capture' || err.type === 'unsupported'
            ? language === 'bn'
              ? 'Microphone unavailable — please use the tap buttons below.'
              : language === 'hi'
                ? 'Microphone uplabdh nahi hai — neeche diye buttons chunein.'
                : 'Microphone unavailable — please use the tap buttons below.'
            : language === 'bn'
              ? 'Voice connection issue — please use the tap buttons below.'
              : language === 'hi'
                ? 'Voice connection samasya — neeche diye buttons chunein.'
                : 'Voice connection issue — please use the tap buttons below.';

      setEngineNotice(notice);
      dispatch({
        type: 'SHOW_FALLBACK',
        replyText: notice,
      });
      speak(notice, language);
    },
    [language, speak]
  );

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
    onError: handleSpeechError,
  });
  startListeningRef.current = startListening;

  const toggleMic = useCallback(() => {
    if (isListening) {
      stopListening();
      if (stateRef.current.phase === 'listening') {
        dispatch({ type: 'CANCEL_LISTENING' });
      }
      return;
    }
    setEngineNotice(null);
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
      pendingLowConfidenceCandidateRef.current = null;
      setEngineNotice(null);
      cancelSpeech();
      if (taskId === 'send_sos') {
        void startEmergencyFlow(language, { createServerAction: true });
        return;
      }

      const primaryContact = contacts[0] ?? DEMO_CONTACTS[0];
      const primaryEssential = essentials[0] ?? DEMO_ESSENTIALS[0];

      const presetMap: Record<Exclude<TaskId, 'send_sos'>, TaskDetails> = {
        book_cab: {
          task: 'book_cab',
          data: {
            pickup:
              userProfile.homeAddress ||
              (language === 'bn' ? 'বাড়ি' : language === 'hi' ? 'घर' : 'Home'),
            drop: language === 'bn' ? 'হাওড়া স্টেশন' : language === 'hi' ? 'हावड़ा स्टेशन' : 'Station',
            ac: false,
            fareEstimate: 180,
          },
        },
        pay_bill: {
          task: 'pay_bill',
          data: {
            provider: 'CESC Limited (Kolkata)',
            consumerId: userProfile.cescConsumerId || 'CESC-700019',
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
            contactName: primaryContact.name,
            relation: localizeRelation(primaryContact.relation, language),
            phoneMask: primaryContact.phoneMask,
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
            items: [primaryEssential.label],
            totalEstimate: primaryEssential.price,
          },
        },
      };
      const details = presetMap[taskId];
      const reply = formatReadbackReply(details, language);
      queueServerPendingAction(
        details.task,
        details.data as Record<string, unknown>,
        reply,
        language
      );
      dispatch({
        type: 'SET_CONFIRMATION',
        language,
        details,
        replyText: reply,
      });
      speak(reply, language);
    },
    [
      cancelSpeech,
      contacts,
      essentials,
      language,
      queueServerPendingAction,
      speak,
      startEmergencyFlow,
      userProfile.cescConsumerId,
      userProfile.homeAddress,
    ]
  );

  const resetToHome = useCallback(() => {
    pendingLowConfidenceCandidateRef.current = null;
    bestCandidateRef.current = null;
    setEngineNotice(null);
    resetPendingActionRefs(pendingRefs.current);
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
        userProfile,
        contacts,
        essentials,
        updateUserProfile,
        refreshProfileData,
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
