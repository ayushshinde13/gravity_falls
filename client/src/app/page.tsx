'use client';

import React, { useState } from 'react';
import { DemoModal } from '@/components/landing/DemoModal';
import { HeroSection } from '@/components/landing/HeroSection';
import { InfoModal } from '@/components/landing/InfoModal';
import { ScreenShowcase } from '@/components/landing/ScreenShowcase';
import { ThreeColumnsSection } from '@/components/landing/ThreeColumnsSection';
import { Footer } from '@/components/layout/Footer';
import { Header } from '@/components/layout/Header';
import { useLanguage } from '@/context/LanguageContext';

type ModalKey = 'faqs' | 'contact' | 'privacy' | 'terms' | 'accessibility' | null;

export default function LandingPage() {
  const { content } = useLanguage();
  const [watchDemoOpen, setWatchDemoOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalKey>(null);

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF6EC] text-[#1A1A17]">
      <Header
        activeSection="home"
        onOpenModal={(key) => setActiveModal(key)}
      />

      <main className="flex-1">
        <HeroSection onWatchDemo={() => setWatchDemoOpen(true)} />
        <ScreenShowcase />
        <ThreeColumnsSection />
      </main>

      <Footer onOpenModal={(key) => setActiveModal(key)} />

      <DemoModal open={watchDemoOpen} onClose={() => setWatchDemoOpen(false)} />
      <InfoModal
        modalData={activeModal ? content.modals[activeModal] : null}
        onClose={() => setActiveModal(null)}
      />
    </div>
  );
}
