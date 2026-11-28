import React from 'react';
import {
  AlertTriangle,
  CarTaxiFront,
  Phone,
  Pill,
  ShoppingCart,
  Zap,
} from 'lucide-react';
import type { TaskId } from '@/types/intent';

// TODO: Dedicated SVG task icons not found in /public/icons (only bridge.png, building.png, lady.png, old_age.png, sketch.png, taxi.png exist). Using lucide-react icons paired with text labels.
export function TaskIcon({ task, className = 'h-6 w-6' }: { task: TaskId; className?: string }) {
  switch (task) {
    case 'book_cab':
      return <CarTaxiFront className={className} strokeWidth={2.4} aria-hidden="true" />;
    case 'pay_bill':
      return (
        <Zap
          className={className}
          fill="currentColor"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      );
    case 'call_contact':
      return (
        <Phone
          className={className}
          fill="currentColor"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      );
    case 'set_reminder':
      return (
        <Pill
          className={className}
          fill="#FFFFFF"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      );
    case 'send_sos':
      return <AlertTriangle className={className} strokeWidth={2.4} aria-hidden="true" />;
    case 'order_items':
      return <ShoppingCart className={className} strokeWidth={2.4} aria-hidden="true" />;
  }
}
