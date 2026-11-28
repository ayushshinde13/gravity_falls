'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Check, ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export function ThreeColumnsSection() {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const c = content.columns;
  const [activeSlide, setActiveSlide] = useState(0);

  const totalSlides = c.testimonials.length;
  const currentTestimonial = c.testimonials[activeSlide] ?? c.testimonials[0];

  const handlePrev = () => {
    setActiveSlide((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const handleNext = () => {
    setActiveSlide((prev) => (prev + 1) % totalSlides);
  };

  return (
    <section id="about" className="bg-[#FBF6EC] py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-6 px-4 sm:px-6 md:grid-cols-2 xl:grid-cols-12 xl:px-8">
        {/* Column 1: Why Choose Sahayak? */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#E3DACA] bg-[#FBF0C9] p-6 xl:col-span-4">
          <div className="relative z-10">
            <h2 className="font-serif text-[26px] font-bold text-[#1A1A17]">
              {c.whyChooseTitle}
            </h2>
            <ul className="mt-5 space-y-3.5">
              {c.whyChooseItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F5D3A] text-[#FFFFFF]">
                    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span className="text-[18px] font-medium text-[#1A1A17]">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="-mx-6 -mb-6 mt-4 flex justify-end">
            <img
              src="/icons/building.png"
              alt={c.buildingAlt}
              className="h-28 w-full object-contain object-bottom sm:h-32"
            />
          </div>
        </div>

        {/* Column 2: Voice Demo Scenarios */}
        <div className="flex flex-col justify-between rounded-3xl bg-[#FBF6EC] px-2 py-2 xl:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={c.trustedPrevLabel}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border-2 border-[#E3DACA] bg-[#FFFFFF] text-[#1A1A17] transition-colors hover:border-[#1A1A17] hover:bg-[#F5B50A]"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>

            <h2 className="text-center font-serif text-[24px] font-bold text-[#1A1A17]">
              {c.trustedTitle}
            </h2>

            <button
              type="button"
              onClick={handleNext}
              aria-label={c.trustedNextLabel}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border-2 border-[#E3DACA] bg-[#FFFFFF] text-[#1A1A17] transition-colors hover:border-[#1A1A17] hover:bg-[#F5B50A]"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <motion.div
            key={activeSlide}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
            className="mt-4 flex flex-1 flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#E3DACA] bg-[#FFFFFF] p-5 sm:flex-row sm:text-left"
          >
            <img
              src="/icons/lady.png"
              alt={currentTestimonial.alt}
              className="h-24 w-24 shrink-0 rounded-full border-2 border-[#E3DACA] bg-[#FBF6EC] object-cover"
            />
            <div className="text-center sm:text-left">
              <p className="font-serif text-[18px] font-medium leading-snug text-[#1A1A17]">
                {currentTestimonial.quote}
              </p>
              <p className="mt-2 text-[16px] font-bold text-[#1A1A17]">
                — {currentTestimonial.author}
              </p>
            </div>
          </motion.div>

          <div
            className="mt-4 flex items-center justify-center gap-2"
            role="tablist"
            aria-label={c.trustedTitle}
          >
            {c.testimonials.map((_, idx) => {
              const isSelected = idx === activeSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`${c.trustedTitle} ${idx + 1}`}
                  onClick={() => setActiveSlide(idx)}
                  className="flex min-h-[48px] min-w-[28px] items-center justify-center"
                >
                  <span
                    className={`h-3 w-3 rounded-full transition-colors ${
                      isSelected ? 'bg-[#F5B50A] ring-2 ring-[#1A1A17]' : 'bg-[#D6CCB8]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Column 3: Green "Safe. Accessible. Reliable." banner */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border-2 border-[#1F5D3A] bg-[#1F5D3A] p-6 text-[#FFFFFF] md:col-span-2 xl:col-span-4">
          <div className="relative z-10">
            <h2 className="font-serif text-[28px] font-bold text-[#FFFFFF]">
              {c.bannerTitle}
            </h2>
            <p className="mt-1.5 text-[19px] font-medium text-[#FBF6EC]">
              {c.bannerSubtitle}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#F5B50A] bg-[#17482c] text-[#FFFFFF]">
                <ShieldCheck className="h-9 w-9" aria-hidden="true" />
              </span>

              <Link
                href="/app"
                className="inline-flex min-h-[48px] items-center gap-2 rounded-full border-2 border-[#F5B50A] bg-[#17482c] px-6 py-3 text-[18px] font-bold text-[#FFFFFF] transition-colors hover:bg-[#F5B50A] hover:text-[#1A1A17]"
              >
                <span>{c.bannerCta}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="pointer-events-none relative z-0 -mx-6 -mb-6 mt-4 flex justify-end">
            <img
              src="/icons/sketch.png"
              alt={c.sketchAlt}
              className="h-28 w-full object-contain object-right-bottom opacity-35 invert mix-blend-screen"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
