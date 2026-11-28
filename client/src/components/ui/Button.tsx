import React from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'green';
}

export function Button({
  variant = 'primary',
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#F5B50A] text-[#1A1A17] border-2 border-[#1A1A17] hover:bg-[#e5a800]',
    secondary: 'bg-[#FBF6EC] text-[#1A1A17] border-2 border-[#1A1A17] hover:bg-[#F3EBDC]',
    danger: 'bg-[#B3261E] text-[#FFFFFF] border-2 border-[#1A1A17] hover:bg-[#991f18]',
    green: 'bg-[#1F5D3A] text-[#FFFFFF] border-2 border-[#1A1A17] hover:bg-[#17482c]',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-3 text-[18px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
