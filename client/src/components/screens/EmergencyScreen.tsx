'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface EmergencyScreenProps {
  locationLabel?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
  interactive?: boolean;
}

export function EmergencyScreen({
  locationLabel,
  onConfirm,
  onCancel,
  interactive = false,
}: EmergencyScreenProps) {
  const { content } = useLanguage();
  const s = content.showcase.screens.emergency;

  return (
    <div className="flex h-full flex-col justify-between">
      <div className="-mx-4 -mt-4 flex flex-col items-center gap-2 bg-[#B3261E] px-4 py-5 text-center text-[#FFFFFF]">
        <AlertTriangle className="h-9 w-9" aria-hidden="true" />
        <p className="font-serif text-[20px] font-bold text-[#FFFFFF]">{s.title}</p>
      </div>

      <div className="py-3 text-center">
        <p className="text-[16px] font-semibold leading-snug text-[#1A1A17]">
          {s.subtitle}
        </p>
        {locationLabel && (
          <p className="mt-1 text-[14px] font-medium text-[#1A1A17]">{locationLabel}</p>
        )}
        <p
          aria-live="polite"
          className="mt-3 font-serif text-[18px] font-bold text-[#B3261E]"
        >
          {content.demo.isThisRight}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={!interactive}
          className="min-h-[48px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#B3261E] px-3 text-[18px] font-bold text-[#FFFFFF] hover:bg-[#8F1D17]"
        >
          {content.demo.confirmBtn}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={!interactive}
          className="min-h-[48px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-3 text-[18px] font-bold text-[#1A1A17] hover:bg-[#F3EBDC]"
        >
          {s.cancel}
        </button>
      </div>
    </div>
  );
}
