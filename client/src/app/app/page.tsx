'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Mic,
  Send,
  Settings,
  ShieldAlert,
} from 'lucide-react';
import { ConfirmationCard } from '@/components/cards/ConfirmationCard';
import { DoneCard } from '@/components/cards/DoneCard';
import { SosCard } from '@/components/cards/SosCard';
import { TapFallbackGrid } from '@/components/fallback/TapFallbackGrid';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { ConfirmationScreen } from '@/components/screens/ConfirmationScreen';
import { DoneScreen } from '@/components/screens/DoneScreen';
import { EmergencyScreen } from '@/components/screens/EmergencyScreen';
import { HomeScreen } from '@/components/screens/HomeScreen';
import { ListeningScreen } from '@/components/screens/ListeningScreen';
import { PhoneFrame } from '@/components/screens/PhoneFrame';
import { ThinkingScreen } from '@/components/screens/ThinkingScreen';
import { Button } from '@/components/ui/Button';
import { ListeningIndicator } from '@/components/voice/ListeningIndicator';
import { MicButton } from '@/components/voice/MicButton';
import { StatusBadge } from '@/components/voice/StatusBadge';
import { TranscriptView } from '@/components/voice/TranscriptView';
import { useLanguage } from '@/context/LanguageContext';
import { useAssistant } from '@/hooks/useAssistant';
import { containsWakeWord } from '@/lib/speech/nlu';
import { SPEECH_LOCALES } from '@/lib/speech/languages';
import type { TaskId } from '@/types/intent';

function VoiceDemoInner() {
  const { language, content } = useLanguage();
  const searchParams = useSearchParams();
  const {
    state,
    isListening,
    isSpeaking,
    micPermission,
    isSpeechSupported,
    toggleMic,
    submitUtterance,
    triggerTaskFromTap,
    confirmCurrentTask,
    cancelCurrentTask,
    resetToHome,
  } = useAssistant();

  const [typedInput, setTypedInput] = useState('');
  const [wakeWordActive, setWakeWordActive] = useState(false);
  const wakeRecRef = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const handledQueryRef = useRef<string | null>(null);

  // Trigger task if navigated from landing tile (/app?task=...)
  useEffect(() => {
    const taskParam = searchParams.get('task') as TaskId | null;
    if (
      taskParam &&
      handledQueryRef.current !== taskParam &&
      content.tasks.some((t) => t.id === taskParam)
    ) {
      handledQueryRef.current = taskParam;
      triggerTaskFromTap(taskParam);
    }
  }, [content.tasks, searchParams, triggerTaskFromTap]);

  // Optional wake-word listener ("Sahayak") when toggled on and not already actively listening
  useEffect(() => {
    if (!wakeWordActive || isListening || !isSpeechSupported) {
      wakeRecRef.current?.abort();
      wakeRecRef.current = null;
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
        abort: () => void;
      };
    };

    const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.lang = SPEECH_LOCALES[language];
    rec.continuous = true;
    rec.interimResults = true;

    rec.onresult = (event) => {
      const idx = event.results.length - 1;
      if (idx < 0) return;
      const transcript = event.results[idx][0]?.transcript ?? '';
      if (containsWakeWord(transcript)) {
        rec.stop();
        toggleMic();
      }
    };

    rec.onerror = () => {
      setWakeWordActive(false);
    };

    try {
      rec.start();
      wakeRecRef.current = rec;
    } catch {
      setWakeWordActive(false);
    }

    return () => {
      try {
        rec.abort();
      } catch {
        // Ignore
      }
    };
  }, [isListening, isSpeechSupported, language, toggleMic, wakeWordActive]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedInput.trim()) return;
    submitUtterance(typedInput);
    setTypedInput('');
  };

  const showMicBanner =
    micPermission === 'denied' || micPermission === 'unsupported' || !isSpeechSupported;

  return (
    <main className="mx-auto flex-1 max-w-7xl px-4 py-8 sm:px-6 xl:px-8">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E3DACA] pb-5">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[18px] font-semibold text-[#1A1A17] hover:bg-[#F5B50A]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{content.demo.backHome}</span>
          </Link>
          <StatusBadge phase={state.phase} />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#E3DACA] bg-[#FFFFFF] px-4 py-2 text-[18px] font-semibold text-[#1A1A17] hover:border-[#1A1A17]"
          >
            <Settings className="h-5 w-5" aria-hidden="true" />
            <span>{content.demo.settingsLink}</span>
          </Link>
          <Link
            href="/history"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#E3DACA] bg-[#FFFFFF] px-4 py-2 text-[18px] font-semibold text-[#1A1A17] hover:border-[#1A1A17]"
          >
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span>{content.demo.historyLink}</span>
          </Link>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left/Main Voice Interaction Panel */}
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-3xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h1 className="font-serif text-[30px] font-bold text-[#1A1A17]">
                {content.demo.pageTitle}
              </h1>

              {isSpeechSupported && (
                <button
                  type="button"
                  onClick={() => setWakeWordActive((prev) => !prev)}
                  aria-pressed={wakeWordActive}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-[#1A1A17] px-4 py-2 text-[16px] font-bold ${
                    wakeWordActive
                      ? 'bg-[#1F5D3A] text-[#FFFFFF]'
                      : 'bg-[#FBF6EC] text-[#1A1A17]'
                  }`}
                >
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {wakeWordActive
                      ? content.demo.wakeWordActive
                      : content.demo.wakeWordToggle}
                  </span>
                </button>
              )}
            </div>

            {/* Mic Permission / Unsupported Explanation */}
            {showMicBanner && (
              <div
                role="status"
                className="mt-5 rounded-2xl border-2 border-[#1A1A17] bg-[#FBF6EC] p-5"
              >
                <div className="flex items-start gap-3">
                  <ShieldAlert
                    className="mt-1 h-7 w-7 shrink-0 text-[#B3261E]"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="font-serif text-[22px] font-bold text-[#1A1A17]">
                      {micPermission === 'denied'
                        ? content.demo.micDeniedTitle
                        : content.demo.unsupportedSpeechTitle}
                    </h2>
                    <p className="mt-1 text-[18px] text-[#1A1A17]">
                      {micPermission === 'denied'
                        ? content.demo.micDeniedBody
                        : content.demo.unsupportedSpeechBody}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Primary Mic Area */}
            <div className="mt-6 flex flex-col items-center gap-4 rounded-2xl border-2 border-[#E3DACA] bg-[#FBF6EC] p-6">
              <MicButton isListening={isListening} onClick={toggleMic} />
              <ListeningIndicator active={isListening} />
              {state.interimTranscript && (
                <p className="text-center font-serif text-[20px] font-bold text-[#1A1A17]">
                  “{state.interimTranscript}”
                </p>
              )}
              {state.failureCount > 0 && state.phase === 'home' && (
                <p className="inline-flex items-center gap-2 rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[18px] font-bold text-[#B3261E]">
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                  <span>{content.demo.repeatPrompt}</span>
                </p>
              )}
            </div>

            {/* Spoken Transcript & Large Reply */}
            <div className="mt-6">
              <TranscriptView
                userText={state.transcript}
                replyText={state.replyText}
                isSpeaking={isSpeaking}
              />
            </div>

            {/* Active Phase Card */}
            {state.phase === 'confirmation' && state.details && (
              <div className="mt-6">
                <ConfirmationCard
                  details={state.details}
                  onConfirm={confirmCurrentTask}
                  onCancel={cancelCurrentTask}
                />
              </div>
            )}

            {state.phase === 'emergency' && (
              <div className="mt-6">
                <SosCard
                  seconds={state.emergencySeconds}
                  data={state.details?.task === 'send_sos' ? state.details.data : undefined}
                  onCancel={cancelCurrentTask}
                />
              </div>
            )}

            {state.phase === 'done' && (
              <div className="mt-6">
                <DoneCard summary={state.replyText} onNewTask={resetToHome} />
              </div>
            )}

            {/* Simulated voice input box for desktop / silent testing */}
            <form onSubmit={handleFormSubmit} className="mt-6 border-t-2 border-[#E3DACA] pt-5">
              <label
                htmlFor="voice-text-input"
                className="block text-[18px] font-bold text-[#1A1A17]"
              >
                {content.demo.typeInsteadLabel}
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="voice-text-input"
                  type="text"
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder={content.demo.typeInsteadPlaceholder}
                  className="min-h-[52px] flex-1 rounded-xl border-2 border-[#1A1A17] bg-[#FBF6EC] px-4 text-[18px] text-[#1A1A17] placeholder:text-[#4A473F]"
                />
                <Button type="submit" variant="primary" className="shrink-0">
                  <Send className="h-5 w-5" aria-hidden="true" />
                  <span>{content.demo.sendButton}</span>
                </Button>
              </div>

              {/* Sample mixed-language chips */}
              <div className="mt-4">
                <p className="text-[16px] font-bold text-[#1A1A17]">
                  {content.demo.trySampleLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {content.tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => submitUtterance(task.sampleUtterance)}
                      className="min-h-[48px] rounded-xl border-2 border-[#E3DACA] bg-[#FBF6EC] px-3.5 py-2 text-left text-[16px] font-semibold text-[#1A1A17] hover:border-[#1A1A17] hover:bg-[#F5B50A]"
                    >
                      {task.sampleUtterance}
                    </button>
                  ))}
                  {state.phase === 'confirmation' && (
                    <>
                      <button
                        type="button"
                        onClick={() => submitUtterance('Haan')}
                        className="min-h-[48px] rounded-xl border-2 border-[#1F5D3A] bg-[#1F5D3A] px-4 py-2 text-[16px] font-bold text-[#FFFFFF]"
                      >
                        “Haan”
                      </button>
                      <button
                        type="button"
                        onClick={() => submitUtterance('AC lagbe')}
                        className="min-h-[48px] rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[16px] font-bold text-[#1A1A17]"
                      >
                        “AC lagbe”
                      </button>
                      <button
                        type="button"
                        onClick={() => submitUtterance('Na')}
                        className="min-h-[48px] rounded-xl border-2 border-[#B3261E] bg-[#B3261E] px-4 py-2 text-[16px] font-bold text-[#FFFFFF]"
                      >
                        “Na”
                      </button>
                    </>
                  )}
                </div>
              </div>
            </form>
          </div>

          {/* Tap fallback grid (always visible when mic denied, after 2 failures, or on home) */}
          {(showMicBanner || state.showTapFallback || state.phase === 'home') && (
            <div className="rounded-3xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
              <TapFallbackGrid onSelectTask={triggerTaskFromTap} />
            </div>
          )}
        </div>

        {/* Right Column: Live Phone-Style Screen Mirror */}
        <aside className="flex flex-col items-center rounded-3xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6 lg:col-span-4">
          <h2 className="mb-4 font-serif text-[22px] font-bold text-[#1A1A17]">
            {content.brand.name} Screen
          </h2>
          <PhoneFrame variant={state.phase === 'emergency' ? 'red' : 'cream'}>
            {state.phase === 'home' && (
              <HomeScreen
                interactive
                onMicClick={toggleMic}
                onTaskClick={triggerTaskFromTap}
              />
            )}
            {state.phase === 'listening' && (
              <ListeningScreen
                interactive
                transcript={state.interimTranscript || state.transcript}
                onStop={toggleMic}
              />
            )}
            {(state.phase === 'thinking' || state.phase === 'clarifying') && (
              <ThinkingScreen caption={state.replyText || undefined} />
            )}
            {state.phase === 'confirmation' && (
              <ConfirmationScreen
                interactive
                details={state.details}
                onConfirm={confirmCurrentTask}
                onCancel={cancelCurrentTask}
              />
            )}
            {state.phase === 'done' && (
              <DoneScreen
                interactive
                title={content.demo.doneReply}
                subtitle={state.replyText}
                onAction={resetToHome}
              />
            )}
            {state.phase === 'emergency' && (
              <EmergencyScreen
                interactive
                seconds={state.emergencySeconds}
                locationLabel={
                  state.details?.task === 'send_sos'
                    ? state.details.data.locationLabel
                    : undefined
                }
                onCancel={cancelCurrentTask}
              />
            )}
          </PhoneFrame>
        </aside>
      </div>
    </main>
  );
}

export default function AppDemoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header activeSection="features" />
      <Suspense fallback={<div className="flex-1 p-8 text-[20px]">Loading...</div>}>
        <VoiceDemoInner />
      </Suspense>
      <Footer />
    </div>
  );
}
