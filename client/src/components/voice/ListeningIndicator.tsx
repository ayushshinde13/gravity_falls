'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const BARS = [14, 24, 38, 22, 42, 28, 36, 18];

export function ListeningIndicator({ active }: { active: boolean }) {
  const shouldReduceMotion = useReducedMotion();
  if (!active) return null;

  return (
    <div className="flex h-12 items-center justify-center gap-1.5" aria-hidden="true">
      {BARS.map((h, i) => (
        <motion.span
          key={i}
          className="w-2 rounded-full bg-[#F5B50A]"
          animate={
            shouldReduceMotion
              ? { height: h }
              : { height: [Math.max(10, h * 0.4), h, Math.max(10, h * 0.4)] }
          }
          transition={
            shouldReduceMotion
              ? undefined
              : { duration: 0.85, repeat: Infinity, delay: i * 0.08 }
          }
          style={{ height: h }}
        />
      ))}
    </div>
  );
}
