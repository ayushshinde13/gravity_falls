import { apiRequest } from './client';
import type { SummaryData } from '@/types/api';

export async function getSummary(): Promise<SummaryData> {
  try {
    const res = await apiRequest<{ success: boolean; data: SummaryData }>('/api/summary');
    return res.data;
  } catch {
    return {
      nextReminder: {
        medicine: 'Metformin (500mg)',
        time: '8:00 PM',
        repeat: 'daily',
      },
      dueBill: {
        provider: 'State Electricity Board (BBPS)',
        consumerId: 'EB-700019',
        amount: 1420,
        dueDate: '15th of this month',
        status: 'unpaid',
        isDemo: true,
      },
    };
  }
}
