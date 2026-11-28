'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { AssistantPhase } from '@/types/intent';

export function StatusBadge({ phase }: { phase: AssistantPhase }) {
  const { content } = useLanguage();
  const labels: Record<AssistantPhase, string> = {
    home: content.showcase.screens.home.label,
    listening: content.showcase.screens.listening.label,
    thinking: content.showcase.screens.thinking.label,
    clarifying: content.showcase.screens.thinking.label,
    confirmation: content.showcase.screens.confirmation.label,
    done: content.showcase.screens.done.label,
    emergency: content.showcase.screens.emergency.label,
  };

  const styles: Record<AssistantPhase, string> = {
    home: 'bg-[#FFFFFF] text-[#1A1A17] border-[#1A1A17]',
    listening: 'bg-[#F5B50A] text-[#1A1A17] border-[#1A1A17]',
    thinking: 'bg-[#F5B50A] text-[#1A1A17] border-[#1A1A17]',
    clarifying: 'bg-[#F5B50A] text-[#1A1A17] border-[#1A1A17]',
    confirmation: 'bg-[#F5B50A] text-[#1A1A17] border-[#1A1A17]',
    done: 'bg-[#1F5D3A] text-[#FFFFFF] border-[#1F5D3A]',
    emergency: 'bg-[#B3261E] text-[#FFFFFF] border-[#B3261E]',
  };

  return (
    <span
      className={`inline-flex min-h-[36px] items-center rounded-full border-2 px-4 py-1 text-[16px] font-bold ${styles[phase]}`}
    >
      {labels[phase]}
    </span>
  );
}
