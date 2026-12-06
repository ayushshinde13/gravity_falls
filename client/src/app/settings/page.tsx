'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, MapPin, Mic, ShieldCheck, Volume2 } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';
import { useAssistant } from '@/hooks/useAssistant';

export default function SettingsPage() {
  const { content } = useLanguage();
  const { userProfile, contacts, essentials, updateUserProfile, refreshProfileData } =
    useAssistant();
  const s = content.settingsPage;
  const [micState, setMicState] = useState<'prompt' | 'granted' | 'denied'>('prompt');

  useEffect(() => {
    void refreshProfileData();
  }, [refreshProfileData]);

  const handleAddressSelect = async (addr: string) => {
    await updateUserProfile({ homeAddress: addr });
  };

  const handleRateSelect = async (rate: number) => {
    await updateUserProfile({ voiceRate: rate });
  };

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

        {/* Tap-to-edit Profile Settings */}
        <section className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <MapPin className="h-6 w-6 text-[#1A1A17]" />
            <h2 className="font-serif text-[24px] font-bold text-[#1A1A17]">
              Home Address (Tap to change)
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            {['Green Park, New Delhi', 'Indiranagar, Bengaluru', 'Bandra West, Mumbai'].map((addr) => {
              const isSelected = (userProfile?.homeAddress ?? 'Green Park, New Delhi') === addr;
              return (
                <button
                  key={addr}
                  type="button"
                  onClick={() => handleAddressSelect(addr)}
                  className={`flex min-h-[48px] items-center gap-2 rounded-xl border-2 px-4 py-2 text-[17px] font-bold transition-colors ${
                    isSelected
                      ? 'border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]'
                      : 'border-[#E3DACA] bg-[#FBF6EC] text-[#1A1A17] hover:border-[#1A1A17]'
                  }`}
                >
                  {isSelected && <Check className="h-5 w-5" />}
                  <span>{addr}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#E3DACA]">
            <div className="flex items-center gap-3 mb-3">
              <Volume2 className="h-6 w-6 text-[#1A1A17]" />
              <h3 className="font-serif text-[20px] font-bold text-[#1A1A17]">
                Assistant Voice Speed (Tap to set)
              </h3>
            </div>
            <div className="flex flex-wrap gap-3">
              {[
                { label: 'Normal Pace (0.86x)', value: 0.86 },
                { label: 'Slower Pace (0.75x)', value: 0.75 },
              ].map((opt) => {
                const isSelected = (userProfile?.voiceRate ?? 0.86) === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleRateSelect(opt.value)}
                    className={`flex min-h-[48px] items-center gap-2 rounded-xl border-2 px-4 py-2 text-[17px] font-bold transition-colors ${
                      isSelected
                        ? 'border-[#1F5D3A] bg-[#1F5D3A] text-[#FFFFFF]'
                        : 'border-[#E3DACA] bg-[#FBF6EC] text-[#1A1A17] hover:border-[#1A1A17]'
                    }`}
                  >
                    {isSelected && <Check className="h-5 w-5" />}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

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

        {/* Saved Contacts */}
        <section className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6">
          <h2 className="font-serif text-[24px] font-bold text-[#1A1A17]">{s.contactsTitle}</h2>
          <ul className="mt-4 space-y-3">
            {contacts.map((c) => (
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
            {essentials.map((item) => (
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
