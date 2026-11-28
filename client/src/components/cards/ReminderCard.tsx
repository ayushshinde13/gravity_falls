'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { ReminderDetails } from '@/types/intent';

export function ReminderCard({ data }: { data: Partial<ReminderDetails> }) {
  const { content } = useLanguage();
  const l = content.demo.labels;

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.medicine}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          {data.medicine ?? 'Metformin'}
        </dd>
      </div>
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.time}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          {data.time ?? '8:00 PM'}
        </dd>
      </div>
    </dl>
  );
}
