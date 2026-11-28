'use client';

import React from 'react';
import Link from 'next/link';
import { CarFront, Heart } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

interface FooterProps {
  onOpenModal?: (modal: 'privacy' | 'terms' | 'accessibility' | 'faqs' | 'contact') => void;
}

export function Footer({ onOpenModal }: FooterProps) {
  const { content } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t-4 border-[#F5B50A] bg-[#1A1A17] text-[#FBF6EC]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 xl:px-8">
        <div className="flex flex-col items-start justify-between gap-6 border-b border-[#3A3830] pb-8 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            {/* TODO: Dedicated footer logo icon missing in /public/icons. Using CarFront lucide icon. */}
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5B50A] text-[#1A1A17]">
              <CarFront className="h-7 w-7" aria-hidden="true" />
            </span>
            <div>
              <p className="font-serif text-[22px] font-bold text-[#FFFFFF]">
                {content.brand.name}
              </p>
              <p className="text-[16px] text-[#FBF6EC]">{content.brand.tagline}</p>
            </div>
          </div>

          <nav className="flex flex-wrap gap-5" aria-label="Footer navigation">
            <Link
              href="/#home"
              className="inline-flex min-h-[48px] items-center text-[18px] font-medium text-[#FBF6EC] underline-offset-4 hover:text-[#F5B50A] hover:underline"
            >
              {content.nav.home}
            </Link>
            <Link
              href="/#features"
              className="inline-flex min-h-[48px] items-center text-[18px] font-medium text-[#FBF6EC] underline-offset-4 hover:text-[#F5B50A] hover:underline"
            >
              {content.nav.features}
            </Link>
            <Link
              href="/#about"
              className="inline-flex min-h-[48px] items-center text-[18px] font-medium text-[#FBF6EC] underline-offset-4 hover:text-[#F5B50A] hover:underline"
            >
              {content.nav.about}
            </Link>
            {onOpenModal && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenModal('faqs')}
                  className="inline-flex min-h-[48px] items-center text-[18px] font-medium text-[#FBF6EC] underline-offset-4 hover:text-[#F5B50A] hover:underline"
                >
                  {content.nav.faqs}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('contact')}
                  className="inline-flex min-h-[48px] items-center text-[18px] font-medium text-[#FBF6EC] underline-offset-4 hover:text-[#F5B50A] hover:underline"
                >
                  {content.nav.contact}
                </button>
              </>
            )}
          </nav>

          <div className="font-serif text-[20px] font-semibold text-[#F5B50A]">
            {content.footer.tagLine}
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 pt-6 md:flex-row md:items-center">
          <p className="text-[16px] text-[#FBF6EC]">
            © {currentYear} {content.footer.rights}
          </p>

          <p className="inline-flex items-center gap-2 text-[18px] font-semibold text-[#FFFFFF]">
            <span>{content.footer.madeIn}</span>
            <Heart className="h-5 w-5 fill-[#B3261E] text-[#B3261E]" aria-hidden="true" />
          </p>

          <div className="flex flex-wrap gap-4">
            {onOpenModal ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenModal('privacy')}
                  className="inline-flex min-h-[48px] items-center text-[16px] font-medium text-[#FBF6EC] underline underline-offset-4 hover:text-[#F5B50A]"
                >
                  {content.footer.privacy}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('terms')}
                  className="inline-flex min-h-[48px] items-center text-[16px] font-medium text-[#FBF6EC] underline underline-offset-4 hover:text-[#F5B50A]"
                >
                  {content.footer.terms}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenModal('accessibility')}
                  className="inline-flex min-h-[48px] items-center text-[16px] font-medium text-[#FBF6EC] underline underline-offset-4 hover:text-[#F5B50A]"
                >
                  {content.footer.accessibility}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/#home"
                  className="inline-flex min-h-[48px] items-center text-[16px] text-[#FBF6EC]"
                >
                  {content.footer.privacy}
                </Link>
                <Link
                  href="/#home"
                  className="inline-flex min-h-[48px] items-center text-[16px] text-[#FBF6EC]"
                >
                  {content.footer.terms}
                </Link>
                <Link
                  href="/#home"
                  className="inline-flex min-h-[48px] items-center text-[16px] text-[#FBF6EC]"
                >
                  {content.footer.accessibility}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
