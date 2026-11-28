'use client';

import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';
import type { SosDetails } from '@/types/intent';

interface SosCardProps {
  seconds: number;
  data?: Partial<SosDetails>;
  onCancel: () => void;
}

export function SosCard({ seconds, data, onCancel }: SosCardProps) {
  const { content } = useLanguage();

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF]">
      <div className="flex items-center gap-3 bg-[#B3261E] px-5 py-4 text-[#FFFFFF]">
        <AlertTriangle className="h-8 w-8 shrink-0" aria-hidden="true" />
        <h2 className="font-serif text-[24px] font-bold text-[#FFFFFF]">
          {content.demo.emergencyTitle}
        </h2>
      </div>

      <div className="space-y-4 p-5">
        <p aria-live="assertive" className="text-[20px] font-bold text-[#1A1A17]">
          {content.demo.emergencySendingIn}{' '}
          <span className="font-serif text-[28px] text-[#B3261E]">{seconds}</span>{' '}
          {content.demo.emergencySeconds}
        </p>

        <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3 text-[18px] text-[#1A1A17]">
          <p>
            <strong>{content.demo.labels.location}:</strong>{' '}
            {data?.locationLabel ?? 'Gariahat, Kolkata'}
          </p>
          <p className="mt-1">
            <strong>{content.demo.labels.contactsNotified}:</strong>{' '}
            {data?.contactsNotified?.join(', ') ?? 'Riya, Arjun'}
          </p>
        </div>

        <Button variant="danger" onClick={onCancel} className="w-full py-4 text-[20px]">
          {content.demo.cancelBtn}
        </Button>
      </div>
    </div>
  );
}
