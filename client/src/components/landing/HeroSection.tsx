'use client';

import React from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { Mic, Play } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { TaskIcon } from '@/components/ui/TaskIcon';

interface HeroSectionProps {
  onWatchDemo: () => void;
}

export function HeroSection({ onWatchDemo }: HeroSectionProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="home"
      className="overflow-hidden border-b-2 border-[#E3DACA] bg-[#FBF6EC] pt-8 md:pt-12"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-end gap-8 px-4 sm:px-6 lg:grid-cols-12 xl:px-8">
        {/* Left Column */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45 }}
          className="pb-6 lg:col-span-6 lg:pb-12 xl:col-span-7"
        >
          <h1 className="font-serif text-[36px] font-bold leading-tight text-[#1A1A17] md:text-[48px] xl:text-[54px]">
            {content.hero.headline}
          </h1>

          <div className="mt-2 inline-block">
            <p className="font-serif text-[26px] font-bold text-[#1A1A17] md:text-[32px]">
              {content.hero.subheadline}
            </p>
            {/* Hand-drawn yellow underline SVG */}
            <svg
              viewBox="0 0 320 16"
              className="mt-1 h-4 w-full max-w-[320px]"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 11C75 4 210 3 316 9"
                stroke="#F5B50A"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <p className="mt-4 max-w-2xl text-[19px] leading-relaxed text-[#1A1A17]">
            {content.hero.description}
          </p>

          {/* Six task tiles: 3x2 grid on mobile, 6 across on md/xl */}
          <div className="mt-7 grid grid-cols-3 gap-3 sm:gap-4 md:grid-cols-6">
            {content.tasks.map((task) => {
              const isEmergency = task.id === 'send_sos';
              return (
                <Link
                  key={task.id}
                  href={`/app?task=${task.id}`}
                  className="flex min-h-[108px] flex-col items-center justify-start gap-2 rounded-2xl border-2 border-[#E3DACA] bg-[#FFFFFF] p-3 text-center transition-colors hover:border-[#1A1A17]"
                >
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#1A1A17] ${
                      isEmergency
                        ? 'bg-[#B3261E] text-[#FFFFFF]'
                        : 'bg-[#F5B50A] text-[#1A1A17]'
                    }`}
                  >
                    <TaskIcon task={task.id} className="h-7 w-7" />
                  </span>
                  <span className="text-[15px] font-bold leading-snug text-[#1A1A17]">
                    {task.title}
                  </span>
                </Link>
              );
            })}
          </div>

          {/* Primary CTAs — No app-store buttons */}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/app"
              className="inline-flex min-h-[56px] items-center justify-center gap-3 rounded-full border-2 border-[#1A1A17] bg-[#F5B50A] px-7 py-3 text-[20px] font-bold text-[#1A1A17] transition-colors hover:bg-[#e5a800]"
            >
              <Mic className="h-6 w-6" aria-hidden="true" />
              <span>{content.hero.tryDemo}</span>
            </Link>

            <button
              type="button"
              onClick={onWatchDemo}
              className="inline-flex min-h-[56px] items-center justify-center gap-3 rounded-full border-2 border-[#1A1A17] bg-[#FFFFFF] px-6 py-3 text-[18px] font-bold text-[#1A1A17] transition-colors hover:bg-[#F3EBDC]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1A1A17] text-[#FFFFFF]">
                <Play className="ml-0.5 h-4 w-4 fill-[#FFFFFF]" aria-hidden="true" />
              </span>
              <span>{content.hero.watchDemo}</span>
            </button>
          </div>
        </motion.div>

        {/* Right Column: Kolkata hero scene (flows naturally below on mobile/tablet) */}
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.08 }}
          className="relative lg:col-span-6 xl:col-span-5"
        >
          <div className="relative mx-auto flex w-full max-w-[540px] flex-col">
            {/* Top-right flat yellow curved accent */}
            <svg
              viewBox="0 0 220 260"
              className="pointer-events-none absolute -top-6 right-0 z-0 h-56 w-44 sm:h-64 sm:w-56"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M150 0C120 75 95 160 110 260H220V0H150Z"
                fill="#F5B50A"
              />
            </svg>

            {/* Top bar: Kolkata tag + Speak in mic pill (natural flow, zero overlap in en/hi/bn) */}
            <div className="relative z-40 flex flex-wrap items-center justify-between gap-3 pb-2">
              <div className="-rotate-3 px-1">
                <p className="font-serif text-[20px] font-bold italic leading-tight text-[#1A1A17] sm:text-[23px]">
                  {content.brand.heroTag}
                </p>
                <svg
                  viewBox="0 0 180 12"
                  className="mt-0.5 h-3 w-36"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8C55 3 125 3 177 7"
                    stroke="#F5B50A"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              <Link
                href="/app"
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2.5 rounded-2xl border-2 border-[#E3DACA] bg-[#FBF6EC] px-3 py-2 text-[#1A1A17] transition-colors hover:border-[#1A1A17] hover:bg-[#FFFFFF]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE6D2] text-[#1A1A17]">
                  <Mic className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="max-w-[140px] text-left text-[14px] font-bold leading-snug sm:text-[15px]">
                  {content.hero.micCardTitle}
                </span>
              </Link>
            </div>

            {/* Scene area: Yellow dome + Bridge + Taxi + Senior Couple */}
            <div className="relative flex h-[280px] w-full items-end justify-center overflow-hidden sm:h-[340px] lg:h-[360px]">
              {/* Bottom flat yellow semicircular dome behind couple */}
              <div
                className="pointer-events-none absolute bottom-0 left-1/2 z-0 h-[62%] w-[94%] -translate-x-1/2 rounded-t-full bg-[#F5B50A]"
                aria-hidden="true"
              />

              {/* Howrah Bridge backdrop faded cleanly into cream background */}
              <img
                src="/icons/bridge.png"
                alt={content.hero.bridgeAlt}
                style={{
                  WebkitMaskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0) 100%)',
                  maskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,0.85) 55%, rgba(0,0,0,0) 100%)',
                }}
                className="pointer-events-none absolute left-0 right-0 top-0 z-10 h-44 w-full object-cover object-center opacity-80 sm:h-56"
              />

              {/* Yellow Ambassador taxi on right behind the lady's shoulder */}
              <img
                src="/icons/taxi.png"
                alt={content.hero.taxiAlt}
                className="pointer-events-none absolute bottom-10 right-0 z-20 h-20 w-auto object-contain sm:bottom-14 sm:h-28"
              />

              {/* Foreground senior couple flush at the bottom */}
              <img
                src="/icons/old_age.png"
                alt={content.hero.imageAlt}
                className="relative z-30 -mb-1 h-[245px] w-auto max-w-[88%] object-contain object-bottom sm:h-[310px] lg:h-[330px]"
              />
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
