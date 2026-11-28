'use client';

import React from 'react';
import { AlertTriangle, Send, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';
import type { SosDetails } from '@/types/intent';

interface SosCardProps {
  data?: Partial<SosDetails>;
  onConfirm: () => void;
  onCancel: () => void;
}

export function SosCard({ data, onConfirm, onCancel }: SosCardProps) {
  const { language, content } = useLanguage();

  const sosPrompt =
    language === 'bn'
      ? 'Rahul aar apnar protibeshi-ke ekhon-i sahajyo alert pathabo? Haan bolun.'
      : language === 'hi'
        ? 'Rahul aur aapke paradosi ko abhi emergency alert bhejein? Haan bolein.'
        : 'Send help alert to Rahul and your neighbour now? Say yes.';

  const sendAlertLabel =
    language === 'bn'
      ? 'অ্যালার্ট পাঠান'
      : language === 'hi'
        ? 'अलर्ट भेजें'
        : 'Send alert';

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#B3261E] bg-[#FFFFFF] shadow-lg">
      <div className="flex items-center justify-between bg-[#B3261E] px-5 py-4 text-[#FFFFFF]">
        <div className="flex items-center gap-3">
          <AlertTriangle className="h-8 w-8 shrink-0" aria-hidden="true" />
          <h2 className="font-serif text-[24px] font-bold text-[#FFFFFF]">
            {content.demo.emergencyTitle}
          </h2>
        </div>
        <span className="rounded-full border border-[#FFFFFF] bg-[#FFFFFF]/20 px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#FFFFFF]">
          Demo
        </span>
      </div>

      <div className="space-y-4 p-5">
        <p aria-live="assertive" className="text-[20px] font-bold text-[#B3261E]">
          {sosPrompt}
        </p>

        <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3 text-[18px] text-[#1A1A17]">
          <p>
            <strong>{content.demo.labels.location}:</strong>{' '}
            {data?.locationLabel ?? 'Gariahat, Kolkata'}
          </p>
          <p className="mt-1">
            <strong>{content.demo.labels.contactsNotified}:</strong>{' '}
            {data?.contactsNotified?.join(', ') ?? 'Rahul, Neighbour (Dr. Sen)'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button variant="danger" onClick={onConfirm} className="w-full py-4 text-[20px]">
            <Send className="h-6 w-6" aria-hidden="true" />
            <span>{sendAlertLabel}</span>
          </Button>
          <Button variant="secondary" onClick={onCancel} className="w-full py-4 text-[20px]">
            <X className="h-6 w-6" aria-hidden="true" />
            <span>{content.demo.cancelBtn}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
