'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  Mic,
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
import { SummaryStrip } from '@/components/dashboard/SummaryStrip';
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
    engine,
    engineNotice,
    alternatives,
    confidence,
    lastError,
    lastAnswerPath,
    getVoiceInventory,
    toggleMic,
    submitUtterance,
    triggerTaskFromTap,
    confirmCurrentTask,
    cancelCurrentTask,
    resetToHome,
  } = useAssistant();

  const isDebug = searchParams.get('debug') === '1';
  const voiceInv = getVoiceInventory();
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

  const showMicBanner =
    micPermission === 'denied' || micPermission === 'unsupported' || !isSpeechSupported;

  return (
    <main className="mx-auto flex-1 max-w-7xl px-4 py-8 sm:px-6 xl:px-8">
      {/* Top action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E3DACA] pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[18px] font-semibold text-[#1A1A17] hover:bg-[#F5B50A]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{content.demo.backHome}</span>
          </Link>
          <StatusBadge phase={state.phase} />
          {/* STT Engine Badge for Judges & Hackathon Visibility */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-bold ${
              engine === 'wispr'
                ? 'border-2 border-[#1F5D3A] bg-[#E8F5E9] text-[#1F5D3A]'
                : 'border-2 border-[#B25E00] bg-[#FFF3E0] text-[#B25E00]'
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${engine === 'wispr' ? 'bg-[#1F5D3A]' : 'bg-[#B25E00]'}`} />
            Voice: {engine === 'wispr' ? 'Wispr Flow' : 'Backup'}
          </span>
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

      {/* Today's Summary Strip (Reminders & Due Bills) */}
      <div className="mt-6">
        <SummaryStrip
          onPayBillClick={() => triggerTaskFromTap('pay_bill')}
          onReminderClick={() => triggerTaskFromTap('set_reminder')}
        />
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
                <div className="flex flex-col items-end gap-1">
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
                  <p className="text-[12px] font-medium text-[#4A473F]">
                    {language === 'bn'
                      ? 'ঐচ্ছিক (ডিফল্ট বন্ধ)। মাইক অন রাখে। ট্যাপ-টু-স্পিক ডিফল্ট।'
                      : language === 'hi'
                        ? 'वैकल्पिक (डिफ़ॉल्ट बंद)। माइक खुला रखता है। टैप-टू-स्पीक डिफ़ॉल्ट है।'
                        : 'Optional (default OFF). Keeps mic on. Tap-to-speak is default.'}
                  </p>
                </div>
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

              {/* Calm engine switch notice */}
              {engineNotice && (
                <p className="inline-flex items-center gap-2 rounded-xl border-2 border-[#B25E00] bg-[#FFF3E0] px-4 py-1.5 text-[15px] font-bold text-[#B25E00]">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{engineNotice}</span>
                </p>
              )}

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
                  data={state.details?.task === 'send_sos' ? state.details.data : undefined}
                  onConfirm={confirmCurrentTask}
                  onCancel={cancelCurrentTask}
                />
              </div>
            )}

            {state.phase === 'done' && (
              <div className="mt-6">
                <DoneCard summary={state.replyText} onNewTask={resetToHome} />
              </div>
            )}

            {/* Quick sample utterance chips (Tap to speak / test hands-free) */}
            <div className="mt-6 border-t-2 border-[#E3DACA] pt-5">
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
                      onClick={() =>
                        submitUtterance(language === 'bn' ? 'হ্যাঁ' : language === 'hi' ? 'हाँ' : 'Yes')
                      }
                      className="min-h-[48px] rounded-xl border-2 border-[#1F5D3A] bg-[#1F5D3A] px-4 py-2 text-[16px] font-bold text-[#FFFFFF]"
                    >
                      {language === 'bn' ? '“হ্যাঁ”' : language === 'hi' ? '“हाँ”' : '“Yes”'}
                    </button>
                    {state.details?.task === 'book_cab' && (
                      <button
                        type="button"
                        onClick={() =>
                          submitUtterance(
                            language === 'bn' ? 'AC লাগবে' : language === 'hi' ? 'AC चाहिए' : 'Need AC'
                          )
                        }
                        className="min-h-[48px] rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[16px] font-bold text-[#1A1A17]"
                      >
                        {language === 'bn' ? '“AC লাগবে”' : language === 'hi' ? '“AC चाहिए”' : '“Need AC”'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        submitUtterance(language === 'bn' ? 'না' : language === 'hi' ? 'नहीं' : 'No')
                      }
                      className="min-h-[48px] rounded-xl border-2 border-[#B3261E] bg-[#B3261E] px-4 py-2 text-[16px] font-bold text-[#FFFFFF]"
                    >
                      {language === 'bn' ? '“না”' : language === 'hi' ? '“नहीं”' : '“No”'}
                    </button>
                  </>
                )}
                {state.phase === 'emergency' && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        submitUtterance(language === 'bn' ? 'হ্যাঁ' : language === 'hi' ? 'हाँ' : 'Yes')
                      }
                      className="min-h-[48px] rounded-xl border-2 border-[#B3261E] bg-[#B3261E] px-4 py-2 text-[16px] font-bold text-[#FFFFFF]"
                    >
                      {language === 'bn'
                        ? '“হ্যাঁ” (অ্যালার্ট পাঠান)'
                        : language === 'hi'
                          ? '“हाँ” (अलर्ट भेजें)'
                          : '“Yes” (Send Alert)'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        submitUtterance(language === 'bn' ? 'না' : language === 'hi' ? 'नहीं' : 'Cancel')
                      }
                      className="min-h-[48px] rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[16px] font-bold text-[#1A1A17]"
                    >
                      {language === 'bn'
                        ? '“না” (বাতিল)'
                        : language === 'hi'
                          ? '“नहीं” (रद्द)'
                          : '“No” (Cancel)'}
                    </button>
                  </>
                )}
              </div>
            </div>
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
                locationLabel={
                  state.details?.task === 'send_sos'
                    ? state.details.data.locationLabel
                    : undefined
                }
                onConfirm={confirmCurrentTask}
                onCancel={cancelCurrentTask}
              />
            )}
          </PhoneFrame>
        </aside>
      </div>

      {/* Hackathon Debug Panel (shown only with ?debug=1) */}
      {isDebug && (
        <section
          aria-label="Speech Layer Diagnostics"
          className="mt-10 rounded-3xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6 shadow-sm"
        >
          <div className="flex items-center justify-between border-b-2 border-[#E3DACA] pb-3">
            <h2 className="font-serif text-[20px] font-bold text-[#1A1A17]">
              Speech Layer Diagnostics (?debug=1)
            </h2>
            <span className="rounded-full bg-[#1A1A17] px-3 py-1 text-[12px] font-semibold text-[#FFFFFF]">
              Live Diagnostics
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Active STT Engine</p>
              <p className="mt-1 text-[16px] font-bold text-[#1A1A17]">
                {engine === 'wispr' ? 'Wispr Flow (Default)' : 'Web Speech API (Backup)'}
              </p>
            </div>

            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Language Context</p>
              <p className="mt-1 text-[16px] font-bold text-[#1A1A17]">
                {language.toUpperCase()} ({language === 'bn' ? 'Bengali' : language === 'hi' ? 'Hindi' : 'English'})
              </p>
            </div>

            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Decision Pipeline</p>
              <p className="mt-1 text-[16px] font-bold text-[#1F5D3A]">
                {lastAnswerPath}
              </p>
            </div>

            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Failure Count</p>
              <p className="mt-1 text-[16px] font-bold text-[#1A1A17]">
                {state.failureCount} / 3 (Max)
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Raw Transcript</p>
              <p className="mt-1 font-mono text-[14px] text-[#1A1A17] break-words">
                {state.transcript || 'None (ready for speech)'}
              </p>

              <p className="mt-3 text-[12px] font-bold uppercase tracking-wider text-[#736F65]">
                Alternatives (Confidence: {(confidence * 100).toFixed(0)}%)
              </p>
              <ul className="mt-1 space-y-1 font-mono text-[13px] text-[#4A473F]">
                {alternatives.length > 0 ? (
                  alternatives.map((alt, idx) => (
                    <li key={idx}>
                      #{idx + 1}: “{alt}”
                    </li>
                  ))
                ) : (
                  <li>None recorded yet</li>
                )}
              </ul>
            </div>

            <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Device Speech Synthesis Voices</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
                <span className={`rounded-lg px-2.5 py-1 font-bold ${voiceInv.bnFound ? 'bg-[#E8F5E9] text-[#1F5D3A]' : 'bg-[#FFEBEE] text-[#B3261E]'}`}>
                  Bengali (bn): {voiceInv.bnFound ? 'Installed' : 'Hindi/English Fallback'}
                </span>
                <span className={`rounded-lg px-2.5 py-1 font-bold ${voiceInv.hiFound ? 'bg-[#E8F5E9] text-[#1F5D3A]' : 'bg-[#FFEBEE] text-[#B3261E]'}`}>
                  Hindi (hi): {voiceInv.hiFound ? 'Installed' : 'Unavailable'}
                </span>
                <span className={`rounded-lg px-2.5 py-1 font-bold ${voiceInv.enFound ? 'bg-[#E8F5E9] text-[#1F5D3A]' : 'bg-[#FFEBEE] text-[#B3261E]'}`}>
                  English (en): {voiceInv.enFound ? 'Installed' : 'Unavailable'}
                </span>
              </div>

              <p className="mt-3 text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Last Speech Error</p>
              <p className="mt-1 text-[14px] text-[#1A1A17]">
                {lastError ? `${lastError.type}: ${lastError.message}` : 'None (Healthy)'}
              </p>

              <p className="mt-3 text-[12px] font-bold uppercase tracking-wider text-[#736F65]">Audio Privacy</p>
              <p className="mt-1 text-[13px] text-[#4A473F]">
                Streaming buffer only. No audio is stored on disk or server.
              </p>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default function AppDemoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header />
      <Suspense fallback={<div className="flex-1 p-8 text-[20px]">Loading...</div>}>
        <VoiceDemoInner />
      </Suspense>
      <Footer />
    </div>
  );
}
