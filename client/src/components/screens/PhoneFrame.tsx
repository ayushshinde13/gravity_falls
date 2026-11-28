import React from 'react';
import { cn } from '@/lib/utils';

interface PhoneFrameProps {
  label?: string;
  children: React.ReactNode;
  className?: string;
  variant?: 'cream' | 'red';
}

export function PhoneFrame({
  label,
  children,
  className,
  variant = 'cream',
}: PhoneFrameProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={cn(
          'flex h-[400px] w-[238px] shrink-0 flex-col justify-between overflow-hidden rounded-[28px] border-2 border-[#1A1A17] p-4',
          variant === 'red' ? 'bg-[#FFFFFF]' : 'bg-[#FBF6EC]',
          className
        )}
      >
        {children}
      </div>
      {label && (
        <span className="text-[18px] font-semibold text-[#1A1A17]">{label}</span>
      )}
    </div>
  );
}
