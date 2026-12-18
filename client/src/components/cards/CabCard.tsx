'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { CabDetails } from '@/types/intent';

export function CabCard({ data }: { data: Partial<CabDetails> }) {
  const { language, content } = useLanguage();
  const l = content.demo.labels;

  const cabLabel = language === 'hi' ? 'लोकल सिटी कैब' : 'Local City Cab';
  const acText = data.ac ? l.acYes : l.acNo;
  const typeWithProvider = data.provider ? `${data.provider} • ${acText}` : acText;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[14px] font-medium text-[#4A473F]">{cabLabel}</span>
        <span className="rounded-full border border-[#1A1A17]/30 bg-[#F5B50A]/20 px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-[#1A1A17]">
          Demo
        </span>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
          <dt className="text-[15px] font-semibold text-[#1A1A17]">
            {l.pickup} → {l.drop}
          </dt>
          <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
            {data.pickup ?? 'Home'} → {data.drop ?? 'Station'}
          </dd>
        </div>

        <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
          <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.cabType}</dt>
          <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
            {typeWithProvider}
          </dd>
        </div>

        <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
          <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.fare}</dt>
          <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
            ~₹{data.fareEstimate ?? 180}
          </dd>
        </div>
      </dl>
    </div>
  );
}
