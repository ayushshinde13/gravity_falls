import React from 'react';
import { cn } from '@/lib/utils';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'cream' | 'white' | 'green' | 'red';
}

export function Card({ tone = 'cream', className, children, ...props }: CardProps) {
  const tones: Record<NonNullable<CardProps['tone']>, string> = {
    cream: 'bg-[#FBF6EC] text-[#1A1A17] border-2 border-[#E3DACA]',
    white: 'bg-[#FFFFFF] text-[#1A1A17] border-2 border-[#E3DACA]',
    green: 'bg-[#1F5D3A] text-[#FFFFFF] border-2 border-[#1F5D3A]',
    red: 'bg-[#B3261E] text-[#FFFFFF] border-2 border-[#B3261E]',
  };

  return (
    <div className={cn('rounded-2xl p-5', tones[tone], className)} {...props}>
      {children}
    </div>
  );
}
