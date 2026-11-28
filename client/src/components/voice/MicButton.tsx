'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic, Square } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface MicButtonProps {
  isListening: boolean;
  onClick: () => void;
  disabled?: boolean;
}

export function MicButton({ isListening, onClick, disabled }: MicButtonProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="flex flex-col items-center gap-3">
      <motion.button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-pressed={isListening}
        aria-label={isListening ? content.demo.micTapToStop : content.demo.micTapToSpeak}
        animate={
          isListening && !shouldReduceMotion ? { scale: [1, 1.06, 1] } : { scale: 1 }
        }
        transition={
          isListening && !shouldReduceMotion
            ? { duration: 1.3, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.2 }
        }
        className={`flex h-28 w-28 items-center justify-center rounded-full border-4 border-[#1A1A17] transition-colors ${
          isListening
            ? 'bg-[#B3261E] text-[#FFFFFF]'
            : 'bg-[#F5B50A] text-[#1A1A17] hover:bg-[#e5a800]'
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {isListening ? (
          <Square className="h-10 w-10 fill-current" aria-hidden="true" />
        ) : (
          <Mic className="h-12 w-12" aria-hidden="true" />
        )}
      </motion.button>
      <span className="text-[20px] font-bold text-[#1A1A17]">
        {isListening ? content.demo.micTapToStop : content.demo.micTapToSpeak}
      </span>
    </div>
  );
}
