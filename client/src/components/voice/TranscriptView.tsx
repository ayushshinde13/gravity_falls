'use client';

import React from 'react';
import { Volume2 } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface TranscriptViewProps {
  userText: string;
  replyText: string;
  isSpeaking?: boolean;
}

export function TranscriptView({ userText, replyText, isSpeaking }: TranscriptViewProps) {
  const { content } = useLanguage();

  if (!userText && !replyText) return null;

  return (
    <div className="space-y-3" aria-live="polite">
      {userText && (
        <div className="rounded-2xl border-2 border-[#E3DACA] bg-[#FFFFFF] p-4">
          <p className="text-[15px] font-bold uppercase tracking-wide text-[#1A1A17]">
            {content.demo.heardLabel}
          </p>
          <p className="mt-1 text-[20px] font-medium text-[#1A1A17]">“{userText}”</p>
        </div>
      )}

      {replyText && (
        <div className="rounded-2xl border-2 border-[#1A1A17] bg-[#F5B50A] p-4 text-[#1A1A17]">
          <div className="flex items-center gap-2">
            <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <p className="text-[15px] font-bold uppercase tracking-wide">
              <span>{`${content.demo.assistantLabel}${isSpeaking ? ' ...' : ''}`}</span>
            </p>
          </div>
          <p className="mt-1 font-serif text-[22px] font-bold leading-snug text-[#1A1A17]">
            {replyText}
          </p>
        </div>
      )}
    </div>
  );
}
