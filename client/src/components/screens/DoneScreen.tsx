'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';

interface DoneScreenProps {
  title?: string;
  subtitle?: string;
  onAction?: () => void;
  interactive?: boolean;
}

export function DoneScreen({
  title,
  subtitle,
  onAction,
  interactive = false,
}: DoneScreenProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const s = content.showcase.screens.done;

  return (
    <div className="flex h-full flex-col items-center justify-between py-3 text-center">
      <div className="mt-3 flex h-20 w-20 items-center justify-center rounded-full bg-[#1F5D3A]">
        <svg
          viewBox="0 0 36 36"
          className="h-11 w-11 text-[#FFFFFF]"
          fill="none"
          aria-hidden="true"
        >
          <motion.path
            d="M8 19L15 26L28 11"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={36}
            initial={shouldReduceMotion ? { strokeDashoffset: 0 } : { strokeDashoffset: 36 }}
            animate={{ strokeDashoffset: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, ease: 'easeOut' }}
          />
        </svg>
      </div>

      <div>
        <p className="font-serif text-[26px] font-bold text-[#1A1A17]">
          {title || s.title}
        </p>
        <p className="mt-1 text-[16px] font-medium text-[#1A1A17]">
          {subtitle || s.subtitle}
        </p>
      </div>

      <button
        type="button"
        onClick={onAction}
        disabled={!interactive}
        className="min-h-[48px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-3 text-[16px] font-bold text-[#1A1A17]"
      >
        {interactive ? content.demo.newTaskBtn : s.viewDetails}
      </button>
    </div>
  );
}
