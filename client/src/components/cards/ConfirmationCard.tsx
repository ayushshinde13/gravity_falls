'use client';

import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { Button } from '@/components/ui/Button';
import { TaskIcon } from '@/components/ui/TaskIcon';
import { BillCard } from './BillCard';
import { CabCard } from './CabCard';
import { CallCard } from './CallCard';
import { OrderCard } from './OrderCard';
import { ReminderCard } from './ReminderCard';
import type { TaskDetails } from '@/types/intent';

interface ConfirmationCardProps {
  details: TaskDetails;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmationCard({
  details,
  onConfirm,
  onCancel,
}: ConfirmationCardProps) {
  const { content } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const taskLabel =
    content.tasks.find((t) => t.id === details.task)?.title ?? details.task;

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.35 }}
      className="space-y-4 rounded-2xl border-2 border-[#1A1A17] bg-[#FFFFFF] p-5"
    >
      <div className="flex items-center gap-3 border-b-2 border-[#E3DACA] pb-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[#1A1A17] bg-[#F5B50A] text-[#1A1A17]">
          <TaskIcon task={details.task} className="h-6 w-6" />
        </span>
        <div>
          <h2 className="font-serif text-[22px] font-bold text-[#1A1A17]">
            {taskLabel}
          </h2>
          <p className="text-[16px] font-medium text-[#1A1A17]">
            {content.demo.isThisRight}
          </p>
        </div>
      </div>

      {details.task === 'book_cab' && <CabCard data={details.data} />}
      {details.task === 'pay_bill' && <BillCard data={details.data} />}
      {details.task === 'call_contact' && <CallCard data={details.data} />}
      {details.task === 'set_reminder' && <ReminderCard data={details.data} />}
      {details.task === 'order_items' && <OrderCard data={details.data} />}

      <p className="text-[17px] font-semibold text-[#1A1A17]">
        {content.demo.confirmHint}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Button variant="primary" onClick={onConfirm}>
          <Check className="h-6 w-6" aria-hidden="true" />
          <span>{content.demo.confirmBtn}</span>
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          <X className="h-6 w-6" aria-hidden="true" />
          <span>{content.demo.cancelBtn}</span>
        </Button>
      </div>
    </motion.div>
  );
}
