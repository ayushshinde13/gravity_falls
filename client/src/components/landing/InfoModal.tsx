'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import type { InfoModalContent } from '@/content/types';

interface InfoModalProps {
  modalData: InfoModalContent | null;
  onClose: () => void;
}

export function InfoModal({ modalData, onClose }: InfoModalProps) {
  const { content } = useLanguage();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!modalData) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalData, onClose]);

  if (!modalData) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1A1A17]/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl border-2 border-[#1A1A17] bg-[#FBF6EC] p-6">
        <div className="flex items-start justify-between gap-4 border-b-2 border-[#E3DACA] pb-4">
          <h2 id="info-modal-title" className="font-serif text-[26px] font-bold text-[#1A1A17]">
            {modalData.title}
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={content.modals.close}
            className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-3 text-[#1A1A17]"
          >
            <X className="h-6 w-6" aria-hidden="true" />
            <span className="ml-1 text-[16px] font-semibold">{content.modals.close}</span>
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {modalData.body.map((line, i) => (
            <p
              key={i}
              className="rounded-xl border border-[#E3DACA] bg-[#FFFFFF] p-4 text-[18px] leading-relaxed text-[#1A1A17]"
            >
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}
