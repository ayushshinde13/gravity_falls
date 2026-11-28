'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import type { CabDetails } from '@/types/intent';

export function CabCard({ data }: { data: Partial<CabDetails> }) {
  const { content } = useLanguage();
  const l = content.demo.labels;

  return (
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
          {data.ac ? l.acYes : l.acNo}
        </dd>
      </div>

      <div className="rounded-xl border border-[#E3DACA] bg-[#FBF6EC] p-3">
        <dt className="text-[15px] font-semibold text-[#1A1A17]">{l.fare}</dt>
        <dd className="mt-1 font-serif text-[22px] font-bold text-[#1A1A17]">
          ~₹{data.fareEstimate ?? 180}
        </dd>
      </div>
    </dl>
  );
}
