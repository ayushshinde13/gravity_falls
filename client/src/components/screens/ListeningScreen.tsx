'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface ListeningScreenProps {
  transcript?: string;
  onStop?: () => void;
  interactive?: boolean;
}

const BAR_HEIGHTS = [16, 28, 42, 24, 46, 32, 44, 22, 34, 18];

export function ListeningScreen({
  transcript,
  onStop,
  interactive = false,
}: ListeningScreenProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const s = content.showcase.screens.listening;

  return (
    <div className="flex h-full flex-col items-center justify-between py-3 text-center">
      <p className="font-serif text-[20px] font-bold text-[#1A1A17]">{s.title}</p>

      <div className="flex h-14 items-center justify-center gap-1.5" aria-hidden="true">
        {BAR_HEIGHTS.map((height, idx) => (
          <motion.span
            key={idx}
            className="w-2 rounded-full bg-[#F5B50A]"
            animate={
              shouldReduceMotion
                ? { height }
                : { height: [Math.max(12, height * 0.45), height, Math.max(12, height * 0.45)] }
            }
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: 0.9,
                    repeat: Infinity,
                    delay: idx * 0.08,
                    ease: 'easeInOut',
                  }
            }
            style={{ height }}
          />
        ))}
      </div>

      <p className="px-2 font-serif text-[18px] font-bold leading-snug text-[#1A1A17]">
        {transcript || s.sampleTranscript}
      </p>

      <div className="flex flex-col items-center gap-2">
        <motion.button
          type="button"
          onClick={onStop}
          disabled={!interactive}
          aria-label={s.tapToStop}
          animate={shouldReduceMotion ? undefined : { scale: [1, 1.07, 1] }}
          transition={
            shouldReduceMotion ? undefined : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
          }
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]"
        >
          <Mic className="h-8 w-8" aria-hidden="true" />
        </motion.button>
        <span className="text-[14px] font-semibold text-[#1A1A17]">{s.tapToStop}</span>
      </div>
    </div>
  );
}
