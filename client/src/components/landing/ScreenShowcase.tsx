'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLanguage } from '@/context/LanguageContext';
import { ConfirmationScreen } from '@/components/screens/ConfirmationScreen';
import { DoneScreen } from '@/components/screens/DoneScreen';
import { EmergencyScreen } from '@/components/screens/EmergencyScreen';
import { HomeScreen } from '@/components/screens/HomeScreen';
import { ListeningScreen } from '@/components/screens/ListeningScreen';
import { PhoneFrame } from '@/components/screens/PhoneFrame';
import { ThinkingScreen } from '@/components/screens/ThinkingScreen';

export function ScreenShowcase() {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();

  const screens = [
    {
      key: 'home',
      label: content.showcase.screens.home.label,
      variant: 'cream' as const,
      node: <HomeScreen />,
    },
    {
      key: 'listening',
      label: content.showcase.screens.listening.label,
      variant: 'cream' as const,
      node: <ListeningScreen />,
    },
    {
      key: 'thinking',
      label: content.showcase.screens.thinking.label,
      variant: 'cream' as const,
      node: <ThinkingScreen />,
    },
    {
      key: 'confirmation',
      label: content.showcase.screens.confirmation.label,
      variant: 'cream' as const,
      node: <ConfirmationScreen />,
    },
    {
      key: 'done',
      label: content.showcase.screens.done.label,
      variant: 'cream' as const,
      node: <DoneScreen />,
    },
    {
      key: 'emergency',
      label: content.showcase.screens.emergency.label,
      variant: 'red' as const,
      node: <EmergencyScreen />,
    },
  ];

  return (
    <section
      id="features"
      className="border-b-2 border-[#E3DACA] bg-[#FBF6EC] py-12 md:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 xl:px-8">
        {/* Heading with dividers */}
        <div className="flex items-center justify-center gap-4 text-center">
          <span className="hidden h-[2px] flex-1 bg-[#E3DACA] sm:block" aria-hidden="true" />
          <h2 className="font-serif text-[28px] font-bold text-[#1A1A17] md:text-[34px]">
            {content.showcase.heading}
          </h2>
          <span className="hidden h-[2px] flex-1 bg-[#E3DACA] sm:block" aria-hidden="true" />
        </div>

        {/* Continuous seamless slider (no arrow buttons, no pauses) */}
        <div
          className="mt-8 overflow-hidden"
          aria-label={content.showcase.heading}
        >
          {shouldReduceMotion ? (
            <div className="no-scrollbar flex gap-5 overflow-x-auto pb-2">
              {screens.map((screen) => (
                <div key={screen.key} className="shrink-0">
                  <PhoneFrame label={screen.label} variant={screen.variant}>
                    {screen.node}
                  </PhoneFrame>
                </div>
              ))}
            </div>
          ) : (
            <motion.div
              className="flex w-max pb-2"
              animate={{ x: ['0%', '-50%'] }}
              transition={{
                duration: 28,
                ease: 'linear',
                repeat: Infinity,
              }}
            >
              {[0, 1].map((copyIdx) => (
                <div
                  key={copyIdx}
                  className="flex shrink-0 gap-5 pr-5"
                  aria-hidden={copyIdx === 1}
                >
                  {screens.map((screen) => (
                    <div key={`${copyIdx}-${screen.key}`} className="shrink-0">
                      <PhoneFrame label={screen.label} variant={screen.variant}>
                        {screen.node}
                      </PhoneFrame>
                    </div>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
