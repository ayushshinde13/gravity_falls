'use client';

import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { AppLanguage } from '@/types/intent';

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'bn', label: 'বাংলা' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'en', label: 'English' },
];

export function LanguageSwitcher() {
  const { language, setLanguage, content } = useLanguage();

  return (
    <div
      role="group"
      aria-label={content.nav.languageLabel}
      className="inline-flex min-h-[48px] items-center gap-1 rounded-full border-2 border-[#1A1A17] bg-[#FFFFFF] p-1"
    >
      <Globe className="ml-2 h-5 w-5 shrink-0 text-[#1A1A17]" aria-hidden="true" />
      {LANGUAGES.map((item) => {
        const active = language === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLanguage(item.code)}
            aria-pressed={active}
            className={`min-h-[40px] rounded-full px-3 py-1 text-[16px] font-semibold transition-colors ${
              active
                ? 'bg-[#F5B50A] text-[#1A1A17]'
                : 'bg-transparent text-[#1A1A17] hover:bg-[#FBF6EC]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
