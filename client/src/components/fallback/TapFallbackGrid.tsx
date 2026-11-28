'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { TaskIcon } from '@/components/ui/TaskIcon';
import type { TaskId } from '@/types/intent';

interface TapFallbackGridProps {
  onSelectTask: (taskId: TaskId) => void;
  heading?: string;
}

export function TapFallbackGrid({ onSelectTask, heading }: TapFallbackGridProps) {
  const { content } = useLanguage();

  return (
    <section aria-label={heading || content.demo.fallbackHeading}>
      <h2 className="font-serif text-[22px] font-bold text-[#1A1A17]">
        {heading || content.demo.fallbackHeading}
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {content.tasks.map((task) => {
          const isEmergency = task.id === 'send_sos';
          return (
            <button
              key={task.id}
              type="button"
              onClick={() => onSelectTask(task.id)}
              className={`flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-[#1A1A17] p-4 text-center transition-colors ${
                isEmergency
                  ? 'bg-[#B3261E] text-[#FFFFFF] hover:bg-[#991f18]'
                  : 'bg-[#FFFFFF] text-[#1A1A17] hover:bg-[#F5B50A]'
              }`}
            >
              <TaskIcon task={task.id} className="h-7 w-7 shrink-0" />
              <span className="text-[18px] font-bold leading-snug">{task.title}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
