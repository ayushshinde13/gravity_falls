'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { Button } from '@/components/ui/Button';
import { TaskIcon } from '@/components/ui/TaskIcon';
import { useLanguage } from '@/context/LanguageContext';
import { useAssistant } from '@/hooks/useAssistant';

export default function HistoryPage() {
  const { content } = useLanguage();
  const { state, clearHistory } = useAssistant();
  const h = content.historyPage;

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header activeSection="home" />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-[32px] font-bold text-[#1A1A17]">{h.title}</h1>
            <p className="text-[18px] text-[#1A1A17]">{h.subtitle}</p>
          </div>
          <Link
            href="/app"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] px-5 py-2 text-[18px] font-bold text-[#1A1A17]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{h.backToDemo}</span>
          </Link>
        </div>

        <p className="rounded-2xl border-2 border-[#E3DACA] bg-[#FFFFFF] p-4 text-[18px] font-medium text-[#1A1A17]">
          {h.privacyNote}
        </p>

        {state.history.length === 0 ? (
          <div className="rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-8 text-center text-[19px] text-[#1A1A17]">
            {h.emptyText}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button variant="secondary" onClick={clearHistory}>
                <Trash2 className="h-5 w-5" aria-hidden="true" />
                <span>{h.clearBtn}</span>
              </Button>
            </div>
            <ul className="space-y-3">
              {state.history.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]">
                      <TaskIcon task={item.task} className="h-6 w-6" />
                    </span>
                    <div>
                      <p className="font-serif text-[20px] font-bold text-[#1A1A17]">
                        {item.summary}
                      </p>
                      <p className="text-[16px] text-[#1A1A17]">{item.timestamp}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-4 py-1 text-[16px] font-bold ${
                      item.status === 'completed'
                        ? 'bg-[#1F5D3A] text-[#FFFFFF]'
                        : 'bg-[#B3261E] text-[#FFFFFF]'
                    }`}
                  >
                    {item.status === 'completed' ? h.completedBadge : h.cancelledBadge}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
