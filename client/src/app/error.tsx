'use client';

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-[#FBF6EC] p-6 text-center text-[#1A1A17]">
      <h1 className="font-serif text-[32px] font-bold">Something went wrong</h1>
      <p className="max-w-md text-[18px]">
        Please try again or return to the Sahayak home page.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={reset}>
          Try Again
        </Button>
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-5 py-2 text-[18px] font-bold text-[#1A1A17]"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
