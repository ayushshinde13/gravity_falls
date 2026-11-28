'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { OrderDetails } from '@/types/intent';

export function OrderCard({ data }: { data: Partial<OrderDetails> }) {
  const { content } = useLanguage();
  const l = content.demo.labels;

  return (
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.items}</dt>
        <dd className="mt-1 font-serif text-[20px] font-bold text-[#1A1A17]">
          {data.items?.join(', ') ?? 'BP & Sugar Medicines'}
        </dd>
      </div>
      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.total}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          ~₹{data.totalEstimate ?? 540}
        </dd>
      </div>
    </dl>
  );
}
