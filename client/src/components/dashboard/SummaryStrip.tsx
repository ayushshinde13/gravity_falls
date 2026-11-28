'use client';

import React, { useEffect, useState } from 'react';
import { Bell, Zap } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { getSummary } from '@/lib/api/summary';
import type { SummaryData } from '@/types/api';

interface SummaryStripProps {
  onPayBillClick?: () => void;
  onReminderClick?: () => void;
}

export function SummaryStrip({ onPayBillClick, onReminderClick }: SummaryStripProps) {
  const { language } = useLanguage();
  const [summary, setSummary] = useState<SummaryData | null>(null);

  useEffect(() => {
    getSummary()
      .then(setSummary)
      .catch(() => {});
  }, []);

  if (!summary) return null;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Next Medicine Reminder Strip */}
      <button
        type="button"
        onClick={onReminderClick}
        className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-4 text-left shadow-sm transition-colors hover:border-[#1F5D3A] hover:bg-[#F3EBDC]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1A1A17] bg-[#1F5D3A] text-[#FFFFFF]">
            <Bell className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[13px] font-bold uppercase tracking-wider text-[#4A473F]">
              {language === 'bn'
                ? 'পরবর্তী ওষুধের রিমাইন্ডার'
                : language === 'hi'
                  ? 'अगला दवाई रिमाइंडर'
                  : 'Next Medicine Reminder'}
            </p>
            <p className="font-serif text-[18px] font-bold text-[#1A1A17]">
              {summary.nextReminder.medicine}
            </p>
            <p className="text-[14px] text-[#4A473F] font-medium">
              {language === 'bn'
                ? `আজ ${summary.nextReminder.time} (${summary.nextReminder.repeat})`
                : language === 'hi'
                  ? `आज ${summary.nextReminder.time} (${summary.nextReminder.repeat})`
                  : `Today at ${summary.nextReminder.time} (${summary.nextReminder.repeat})`}
            </p>
          </div>
        </div>
      </button>

      {/* Due Bill Strip */}
      <button
        type="button"
        onClick={onPayBillClick}
        className="flex items-center justify-between gap-3 rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-4 text-left shadow-sm transition-colors hover:border-[#F5B50A] hover:bg-[#F3EBDC]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]">
            <Zap className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[13px] font-bold uppercase tracking-wider text-[#4A473F]">
                {language === 'bn' ? 'বকেয়া বিল' : language === 'hi' ? 'बाकी बिल' : 'Due Bill'}
              </p>
              <span className="rounded-full border border-[#1A1A17]/30 bg-[#F5B50A]/20 px-2 py-0.2 text-[11px] font-bold uppercase text-[#1A1A17]">
                Demo
              </span>
            </div>
            <p className="font-serif text-[18px] font-bold text-[#1A1A17]">
              {summary.dueBill.provider} — ₹{summary.dueBill.amount}
            </p>
            <p className="text-[14px] text-[#4A473F] font-medium">
              {language === 'bn'
                ? `শেষ তারিখ: ${summary.dueBill.dueDate} • ${summary.dueBill.consumerId}`
                : language === 'hi'
                  ? `अंतिम तिथि: ${summary.dueBill.dueDate} • ${summary.dueBill.consumerId}`
                  : `Due: ${summary.dueBill.dueDate} • ${summary.dueBill.consumerId}`}
            </p>
          </div>
        </div>
      </button>
    </div>
  );
}
