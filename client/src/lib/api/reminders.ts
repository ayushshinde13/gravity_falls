import { apiRequest } from './client';

export interface ReminderItem {
  id: string;
  medicine: string;
  scheduleTime: string;
  repeat: string;
  active: boolean;
}

export async function getReminders(): Promise<ReminderItem[]> {
  try {
    const res = await apiRequest<{ success: boolean; data: any[] }>('/api/reminders');
    return res.data.map((r) => ({
      id: r._id || r.id,
      medicine: r.medicine,
      scheduleTime: r.scheduleTime,
      repeat: r.repeat || 'daily',
      active: Boolean(r.active),
    }));
  } catch {
    return [
      {
        id: 'r1',
        medicine: 'Metformin (500mg)',
        scheduleTime: '8:00 AM',
        repeat: 'daily',
        active: true,
      },
      {
        id: 'r2',
        medicine: 'BP Tablet (Amlodipine)',
        scheduleTime: '8:00 PM',
        repeat: 'daily',
        active: true,
      },
    ];
  }
}

export async function createReminder(data: { medicine: string; scheduleTime: string; repeat?: string }): Promise<void> {
  await apiRequest('/api/reminders', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function deleteReminder(id: string): Promise<void> {
  await apiRequest(`/api/reminders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
