'use client';

import React, { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Play, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface DemoModalProps {
  open: boolean;
  onClose: () => void;
}

export function DemoModal({ open, onClose }: DemoModalProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="watch-demo-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1A1A17]/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
        className="w-full max-w-2xl rounded-2xl border-2 border-[#1A1A17] bg-[#FBF6EC] p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#E3DACA] pb-4">
          <h2
            id="watch-demo-title"
            className="font-serif text-[26px] font-bold text-[#1A1A17]"
          >
            {content.hero.modalTitle}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={content.hero.modalClose}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-3 text-[#1A1A17]"
          >
            <X className="h-6 w-6" aria-hidden="true" />
            <span className="ml-1 text-[16px] font-semibold">{content.hero.modalClose}</span>
          </button>
        </div>

        {/* Accessible video placeholder */}
        <div className="mt-5 flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl border-2 border-[#1A1A17] bg-[#1A1A17] p-6 text-center text-[#FBF6EC]">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F5B50A] text-[#1A1A17]">
            <Play className="ml-1 h-8 w-8 fill-[#1A1A17]" aria-hidden="true" />
          </span>
          <p className="font-serif text-[22px] font-bold text-[#FFFFFF]">
            {content.hero.watchDemo}
          </p>
          <p className="max-w-md text-[18px] text-[#FBF6EC]">
            {content.hero.modalDescription}
          </p>
        </div>

        <ol className="mt-5 space-y-2.5 text-[18px] text-[#1A1A17]">
          {content.hero.modalSteps.map((step, i) => (
            <li
              key={i}
              className="rounded-xl border border-[#E3DACA] bg-[#FFFFFF] px-4 py-3 font-medium"
            >
              {step}
            </li>
          ))}
        </ol>
      </motion.div>
    </div>
  );
}
