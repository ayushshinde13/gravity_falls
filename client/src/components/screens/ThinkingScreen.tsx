'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';

interface ThinkingScreenProps {
  caption?: string;
}

export function ThinkingScreen({ caption }: ThinkingScreenProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const s = content.showcase.screens.thinking;

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 px-2 text-center">
      <div
        className="flex h-24 w-24 items-center justify-center gap-2.5 rounded-full border-2 border-[#E3DACA] bg-[#FFFFFF]"
        aria-hidden="true"
      >
        {[0, 1, 2].map((dot) => (
          <motion.span
            key={dot}
            className="h-3.5 w-3.5 rounded-full bg-[#1A1A17]"
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: [0.3, 1, 0.3], y: [0, -4, 0] }}
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: 0.9,
                    repeat: Infinity,
                    delay: dot * 0.2,
                  }
            }
          />
        ))}
      </div>

      <p className="font-serif text-[20px] font-bold leading-snug text-[#1A1A17]">
        {caption || s.caption}
      </p>
    </div>
  );
}
