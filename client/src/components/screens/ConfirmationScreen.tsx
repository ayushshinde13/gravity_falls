'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { TaskIcon } from '@/components/ui/TaskIcon';
import type { TaskDetails } from '@/types/intent';

interface ConfirmationScreenProps {
  details?: TaskDetails | null;
  onConfirm?: () => void;
  onCancel?: () => void;
  interactive?: boolean;
}

export function ConfirmationScreen({
  details,
  onConfirm,
  onCancel,
  interactive = false,
}: ConfirmationScreenProps) {
  const { content } = useLanguage();
  const s = content.showcase.screens.confirmation;

  let primaryLine = s.route;
  let secondaryLine = s.cabType;
  let highlightLine = s.fare;
  const taskKind = details?.task ?? 'book_cab';

  if (details?.task === 'book_cab') {
    primaryLine = `${details.data.pickup ?? 'Home'} → ${details.data.drop ?? 'Station'}`;
    const acLabel = details.data.ac ? content.demo.labels.acYes : content.demo.labels.acNo;
    secondaryLine = details.data.provider ? `${details.data.provider} • ${acLabel}` : acLabel;
    highlightLine = `≈ ₹${details.data.fareEstimate ?? 180}`;
  } else if (details?.task === 'pay_bill') {
    primaryLine = details.data.provider ?? 'State Electricity Board';
    secondaryLine = details.data.consumerId ?? 'EB-700019';
    highlightLine = `₹${details.data.amount ?? 1420}`;
  } else if (details?.task === 'call_contact') {
    primaryLine = details.data.contactName ?? 'Riya';
    secondaryLine = details.data.relation ?? 'Daughter';
    highlightLine = details.data.phoneMask ?? '+91 98100 •••21';
  } else if (details?.task === 'set_reminder') {
    primaryLine = details.data.medicine ?? 'Metformin';
    secondaryLine = content.demo.labels.time;
    highlightLine = details.data.time ?? '8:00 PM';
  } else if (details?.task === 'order_items') {
    primaryLine = details.data.items?.[0] ?? 'BP & Sugar Medicines';
    secondaryLine = content.demo.labels.total;
    highlightLine = `≈ ₹${details.data.totalEstimate ?? 540}`;
  }

  return (
    <div className="flex h-full flex-col justify-between gap-2 py-1 text-center">
      <div className="flex flex-col items-center gap-1 pt-1">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] text-[#1A1A17]">
          <TaskIcon task={taskKind} className="h-6 w-6" />
        </span>
      </div>

      <div className="rounded-2xl border-2 border-[#E3DACA] bg-[#FFFFFF] px-3 py-3">
        <p className="font-serif text-[18px] font-bold leading-snug text-[#1A1A17]">
          {primaryLine}
        </p>
        <p className="mt-1 text-[15px] font-medium text-[#1A1A17]">{secondaryLine}</p>
        <p className="mt-2 font-serif text-[22px] font-bold text-[#1A1A17]">{highlightLine}</p>
      </div>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onConfirm}
          disabled={!interactive}
          className="min-h-[48px] w-full rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-3 text-[16px] font-bold text-[#1A1A17]"
        >
          {interactive ? content.demo.confirmBtn : s.confirm}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={!interactive}
          className="min-h-[48px] w-full rounded-xl border-2 border-[#E3DACA] bg-[#FFFFFF] px-3 text-[16px] font-semibold text-[#1A1A17]"
        >
          {interactive ? content.demo.cancelBtn : s.cancel}
        </button>
      </div>
    </div>
  );
}
