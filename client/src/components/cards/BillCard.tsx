'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { BillDetails } from '@/types/intent';

export function BillCard({ data }: { data: Partial<BillDetails> }) {
  const { content } = useLanguage();
  const l = content.demo.labels;

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.provider}</dt>
        <dd className="mt-1 font-serif text-[20px] font-bold text-[#1A1A17]">
          {data.provider ?? 'CESC Limited'}
        </dd>
      </div>
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.consumerId}</dt>
        <dd className="mt-1 font-serif text-[20px] font-bold text-[#1A1A17]">
          {data.consumerId ?? 'CESC-700019'}
        </dd>
      </div>
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.amount}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          ₹{data.amount ?? 1420}
        </dd>
      </div>
    </dl>
  );
}
