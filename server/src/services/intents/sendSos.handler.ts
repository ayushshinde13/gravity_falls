import { notificationService } from '../mock/notification.service.js';

export interface SendSosResult {
  sos: {
    location: string;
    contactsNotified: string[];
    dispatchedAt: string;
    isDemo: true;
  };
  summary: string;
}

export async function handleSendSos(userId: string, slots: Record<string, any>): Promise<SendSosResult> {
  const location = slots.locationLabel || slots.location || 'Green Park, New Delhi';
  const contactsNotified = Array.isArray(slots.contactsNotified)
    ? slots.contactsNotified
    : ['Rahul', 'Neighbour (Dr. Sharma)'];

  await notificationService.sendEmergencyAlert({
    contacts: contactsNotified,
    location,
    message: `EMERGENCY ALERT: Assistance requested at ${location}. (Demo Mode)`,
    isDemo: true,
  });

  const summary = `Emergency alert dispatched to ${contactsNotified.join(', ')} (${location}) [Demo]`;
  return {
    sos: {
      location,
      contactsNotified,
      dispatchedAt: new Date().toISOString(),
      isDemo: true,
    },
    summary,
  };
}
