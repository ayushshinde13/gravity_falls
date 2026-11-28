'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { OrderDetails } from '@/types/intent';

export function OrderCard({ data }: { data: Partial<OrderDetails> }) {
  const { language, content } = useLanguage();
  const l = content.demo.labels;

  const storeLabel =
    language === 'bn'
      ? 'স্থানীয় ফার্মেসি ও দোকান'
      : language === 'hi'
        ? 'स्थानीय फार्मेसी और स्टोर'
        : 'Local Pharmacy & Store';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-medium text-[#4A473F]">{storeLabel}</span>
        <span className="rounded-full border border-[#1A1A17]/30 bg-[#F5B50A]/20 px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#1A1A17]">
          Demo
        </span>
      </div>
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
    </div>
  );
}
