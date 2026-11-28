'use client';

import React from 'react';
import { CarFront, Mic, Settings } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { TaskIcon } from '@/components/ui/TaskIcon';
import type { TaskId } from '@/types/intent';

interface HomeScreenProps {
  onMicClick?: () => void;
  onTaskClick?: (taskId: TaskId) => void;
  interactive?: boolean;
}

export function HomeScreen({
  onMicClick,
  onTaskClick,
  interactive = false,
}: HomeScreenProps) {
  const { content } = useLanguage();
  const s = content.showcase.screens.home;

  return (
    <div className="flex h-full flex-col justify-between gap-2">
      <div className="flex items-center justify-between border-b border-[#E3DACA] pb-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F5B50A] text-[#1A1A17]">
            <CarFront className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-serif text-[16px] font-bold text-[#1A1A17]">
            {content.brand.name}
          </span>
        </div>
        <Settings className="h-4 w-4 text-[#1A1A17]" aria-hidden="true" />
      </div>

      <div className="text-center">
        <p className="font-serif text-[20px] font-bold text-[#1A1A17]">{s.greeting}</p>
        <p className="text-[14px] font-medium text-[#1A1A17]">{s.prompt}</p>
      </div>

      <div className="flex flex-col items-center gap-1">
        <button
          type="button"
          onClick={onMicClick}
          disabled={!interactive}
          aria-label={s.tapOrSpeak}
          className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]"
        >
          <Mic className="h-8 w-8" aria-hidden="true" />
        </button>
        <span className="text-[13px] font-semibold text-[#1A1A17]">{s.tapOrSpeak}</span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {content.tasks.map((task) => (
          <button
            key={task.id}
            type="button"
            disabled={!interactive}
            onClick={() => onTaskClick?.(task.id)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E3DACA] bg-[#FFFFFF] p-1.5 text-center text-[#1A1A17] transition-colors hover:border-[#1A1A17]"
          >
            <TaskIcon task={task.id} className="h-4 w-4 shrink-0" />
            <span className="text-[11px] font-semibold leading-tight">
              {task.shortLabel}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
