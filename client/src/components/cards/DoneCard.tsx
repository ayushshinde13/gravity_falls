'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';

interface DoneCardProps {
  summary?: string;
  onNewTask: () => void;
}

export function DoneCard({ summary, onNewTask }: DoneCardProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
      className="flex flex-col items-center gap-4 rounded-2xl border-2 border-[#1F5D3A] bg-[#FFFFFF] p-6 text-center"
    >
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#1F5D3A]">
        <svg viewBox="0 0 36 36" className="h-11 w-11 text-[#FFFFFF]" fill="none" aria-hidden="true">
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

      <h2 className="font-serif text-[28px] font-bold text-[#1A1A17]">
        {content.demo.doneReply}
      </h2>
      <p className="text-[19px] font-medium text-[#1A1A17]">
        {summary || content.demo.doneSubtitle}
      </p>

      <Button variant="primary" onClick={onNewTask} className="w-full sm:w-auto">
        {content.demo.newTaskBtn}
      </Button>
    </motion.div>
  );
}
