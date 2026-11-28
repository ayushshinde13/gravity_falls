'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { BillDetails } from '@/types/intent';

export function BillCard({ data }: { data: Partial<BillDetails> }) {
  const { language, content } = useLanguage();
  const l = content.demo.labels;

  const billLabel =
    language === 'bn'
      ? 'CESC বিদ্যুৎ বিল'
      : language === 'hi'
        ? 'CESC बिजली बिल'
        : 'CESC Electricity';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-medium text-[#4A473F]">{billLabel}</span>
        <span className="rounded-full border border-[#1A1A17]/30 bg-[#F5B50A]/20 px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#1A1A17]">
          Demo
        </span>
      </div>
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
    </div>
  );
}
