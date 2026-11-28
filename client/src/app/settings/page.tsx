'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mic, ShieldCheck } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';
import { DEMO_CONTACTS, DEMO_ESSENTIALS } from '@/lib/constants';

export default function SettingsPage() {
  const { content } = useLanguage();
  const s = content.settingsPage;
  const [micState, setMicState] = useState<'prompt' | 'granted' | 'denied'>('prompt');

  const checkMic = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicState('denied');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicState('granted');
    } catch {
      setMicState('denied');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header activeSection="home" />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-[32px] font-bold text-[#1A1A17]">{s.title}</h1>
            <p className="text-[18px] text-[#1A1A17]">{s.subtitle}</p>
          </div>
          <Link
            href="/app"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-5 py-2 text-[18px] font-bold text-[#1A1A17]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{s.backToDemo}</span>
          </Link>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border-2 border-[#1F5D3A] bg-[#1F5D3A] p-4 text-[#FFFFFF]">
          <ShieldCheck className="h-6 w-6 shrink-0" aria-hidden="true" />
          <p className="text-[18px] font-semibold">{s.privacyBanner}</p>
        </div>

        {/* Microphone Permission Check */}
        <section className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
          <h2 className="font-serif text-[24px] font-bold text-[#1A1A17]">{s.micTitle}</h2>
          <p className="mt-2 text-[18px] text-[#1A1A17]">
            {micState === 'granted'
              ? s.micStatusGranted
              : micState === 'denied'
                ? s.micStatusDenied
                : s.micStatusPrompt}
          </p>
          <Button variant="primary" onClick={checkMic} className="mt-4">
            <Mic className="h-5 w-5" aria-hidden="true" />
            <span>{s.micCheckBtn}</span>
          </Button>
        </section>

        {/* Demo Contacts */}
        <section className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
          <h2 className="font-serif text-[24px] font-bold text-[#1A1A17]">{s.contactsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {DEMO_CONTACTS.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-4"
              >
                <div>
                  <p className="font-serif text-[20px] font-bold text-[#1A1A17]">
                    {c.name} ({c.relation})
                  </p>
                  <p className="text-[16px] text-[#1A1A17]">{c.phoneMask}</p>
                </div>
                {c.isEmergency && (
                  <span className="rounded-full bg-[#B3261E] px-3 py-1 text-[14px] font-bold text-[#FFFFFF]">
                    SOS
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Saved Essentials */}
        <section className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
          <h2 className="font-serif text-[24px] font-bold text-[#1A1A17]">{s.essentialsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {DEMO_ESSENTIALS.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-4"
              >
                <span className="text-[18px] font-semibold text-[#1A1A17]">{item.label}</span>
                <span className="font-serif text-[20px] font-bold text-[#1A1A17]">
                  ₹{item.price}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
