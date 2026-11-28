'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CarFront, Menu, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export type NavSectionKey = 'home' | 'features' | 'about' | 'faqs' | 'contact';

interface HeaderProps {
  activeSection?: NavSectionKey;
  onOpenModal?: (modal: 'faqs' | 'contact') => void;
}

export function Header({ activeSection = 'home', onOpenModal }: HeaderProps) {
  const { content } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: {
    key: NavSectionKey;
    label: string;
    href: string;
    modal?: 'faqs' | 'contact';
  }[] = [
    { key: 'home', label: content.nav.home, href: '/#home' },
    { key: 'features', label: content.nav.features, href: '/#features' },
    { key: 'about', label: content.nav.about, href: '/#about' },
    { key: 'faqs', label: content.nav.faqs, href: '/#faqs', modal: 'faqs' },
    { key: 'contact', label: content.nav.contact, href: '/#contact', modal: 'contact' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b-2 border-[#E3DACA] bg-[#FBF6EC]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 xl:px-8">
        <Link
          href="/"
          className="flex min-h-[48px] items-center gap-3 rounded-xl px-1 focus-visible:outline-offset-4"
        >
          {/* TODO: Dedicated brand logo icon missing in /public/icons. Using CarFront lucide icon inside yellow badge. */}
          <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]">
            <CarFront className="h-7 w-7" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="font-serif text-[22px] font-bold text-[#1A1A17]">
              {content.brand.name}
            </span>
            <span className="text-[14px] font-medium text-[#1A1A17]">
              {content.brand.tagline}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-3 xl:gap-5 lg:flex" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = activeSection === item.key;
            if (item.modal && onOpenModal) {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onOpenModal(item.modal!)}
                  className={`min-h-[48px] whitespace-nowrap border-b-4 px-1.5 text-[17px] xl:text-[18px] font-semibold text-[#1A1A17] transition-colors ${
                    isActive
                      ? 'border-[#F5B50A]'
                      : 'border-transparent hover:border-[#F5B50A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            }
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`inline-flex min-h-[48px] whitespace-nowrap items-center border-b-4 px-1.5 text-[17px] xl:text-[18px] font-semibold text-[#1A1A17] transition-colors ${
                  isActive
                    ? 'border-[#F5B50A]'
                    : 'border-transparent hover:border-[#F5B50A]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <LanguageSwitcher />
          <Link
            href="/login"
            className="inline-flex min-h-[48px] whitespace-nowrap items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[17px] font-bold text-[#1A1A17] transition-colors hover:bg-[#F3EBDC]"
          >
            {content.nav.login}
          </Link>
          <Link
            href="/signup"
            className="inline-flex min-h-[48px] whitespace-nowrap items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#F5B50A] px-4 py-2 text-[17px] font-bold text-[#1A1A17] transition-colors hover:bg-[#e5a800]"
          >
            {content.nav.signup}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? content.nav.closeMenu : content.nav.openMenu}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#FFFFFF] px-3 text-[#1A1A17] lg:hidden"
        >
          {mobileOpen ? (
            <X className="h-6 w-6" aria-hidden="true" />
          ) : (
            <Menu className="h-6 w-6" aria-hidden="true" />
          )}
          <span className="ml-2 text-[16px] font-semibold">
            {mobileOpen ? content.nav.closeMenu : content.nav.home}
          </span>
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t-2 border-[#E3DACA] bg-[#FBF6EC] px-4 py-4 lg:hidden">
          <div className="mb-4 flex justify-start md:hidden">
            <LanguageSwitcher />
          </div>
          <nav className="flex flex-col gap-2" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const isActive = activeSection === item.key;
              if (item.modal && onOpenModal) {
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenModal(item.modal!);
                    }}
                    className={`flex min-h-[48px] w-full items-center rounded-xl border-l-4 px-4 text-left text-[18px] font-semibold text-[#1A1A17] ${
                      isActive ? 'border-[#F5B50A] bg-[#FFFFFF]' : 'border-transparent'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              }
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[48px] w-full items-center rounded-xl border-l-4 px-4 text-[18px] font-semibold text-[#1A1A17] ${
                    isActive ? 'border-[#F5B50A] bg-[#FFFFFF]' : 'border-transparent'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 grid grid-cols-2 gap-3 md:hidden">
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#FFFFFF] px-4 py-2 text-[18px] font-bold text-[#1A1A17]"
            >
              {content.nav.login}
            </Link>
            <Link
              href="/signup"
              onClick={() => setMobileOpen(false)}
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border-2 border-[#1A1A17] bg-[#F5B50A] px-4 py-2 text-[18px] font-bold text-[#1A1A17]"
            >
              {content.nav.signup}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
