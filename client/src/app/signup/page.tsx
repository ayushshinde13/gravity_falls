'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, UserPlus } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { useLanguage } from '@/context/LanguageContext';

export default function SignupPage() {
  const { content } = useLanguage();
  const a = content.auth;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSubmitted(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header activeSection="home" />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="rounded-3xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-6 sm:p-8">
          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center gap-2 text-[18px] font-semibold text-[#1A1A17] underline-offset-4 hover:underline"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{a.backHome}</span>
          </Link>

          <h1 className="mt-4 font-serif text-[30px] font-bold text-[#1A1A17]">
            {a.signupTitle}
          </h1>
          <p className="mt-2 text-[18px] text-[#1A1A17]">{a.signupSubtitle}</p>

          {submitted ? (
            <div className="mt-6 space-y-4 rounded-2xl border-2 border-[#1F5D3A] bg-[#FBF6EC] p-5">
              <div className="flex items-center gap-3 text-[#1F5D3A]">
                <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                <p className="font-serif text-[20px] font-bold text-[#1A1A17]">
                  {a.successTitle}
                </p>
              </div>
              <Link
                href="/app"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-5 py-3 text-[18px] font-bold text-[#1A1A17]"
              >
                {a.continueDemo}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="signup-name"
                  className="block text-[18px] font-bold text-[#1A1A17]"
                >
                  {a.nameLabel}
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={a.namePlaceholder}
                  className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#FBF6EC] px-4 text-[18px] text-[#1A1A17] placeholder:text-[#4A473F]"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-phone"
                  className="block text-[18px] font-bold text-[#1A1A17]"
                >
                  {a.phoneLabel}
                </label>
                <input
                  id="signup-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={a.phonePlaceholder}
                  className="mt-2 min-h-[52px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#FBF6EC] px-4 text-[18px] text-[#1A1A17] placeholder:text-[#4A473F]"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full">
                <UserPlus className="h-5 w-5" aria-hidden="true" />
                <span>{a.signupBtn}</span>
              </Button>

              <p className="text-center text-[16px] text-[#1A1A17]">{a.privacyNote}</p>

              <div className="border-t-2 border-[#E3DACA] pt-4 text-center">
                <Link
                  href="/login"
                  className="inline-flex min-h-[48px] items-center text-[18px] font-bold text-[#1A1A17] underline underline-offset-4"
                >
                  {a.switchToLogin}
                </Link>
              </div>
            </form>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
