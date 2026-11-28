import { logger } from '../../utils/logger.js';

export interface NotificationPayload {
  contacts: string[];
  message: string;
  location?: string;
  isDemo: true;
}

export const notificationService = {
  async sendEmergencyAlert(payload: NotificationPayload): Promise<{ success: boolean; isDemo: true }> {
    logger.info('[DEMO NOTIFICATION] Emergency SOS alert sent:', {
      recipients: payload.contacts,
      message: payload.message,
      location: payload.location,
      mode: 'DEMO (SMS/WhatsApp simulation - no real SMS sent)',
    });
    return { success: true, isDemo: true };
  },
};
