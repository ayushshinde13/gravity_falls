'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { CallDetails } from '@/types/intent';

export function CallCard({ data }: { data: Partial<CallDetails> }) {
  const { content } = useLanguage();
  const l = content.demo.labels;

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.contact}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          {data.contactName ?? 'Riya'} ({data.relation ?? 'Family'})
        </dd>
      </div>
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">Phone</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          {data.phoneMask ?? '+91 98300 •••12'}
        </dd>
      </div>
    </dl>
  );
}
