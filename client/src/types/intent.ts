export type AppLanguage = 'hi' | 'en';

export type TaskId =
  | 'book_cab'
  | 'pay_bill'
  | 'call_contact'
  | 'set_reminder'
  | 'send_sos'
  | 'order_items';

export type AssistantPhase =
  | 'home'
  | 'listening'
  | 'thinking'
  | 'clarifying'
  | 'confirmation'
  | 'done'
  | 'emergency';

export interface CabProviderOption {
  provider: string;
  fare: number;
  etaMinutes?: number;
}

export interface CabDetails {
  pickup: string;
  drop: string;
  ac: boolean;
  provider?: string;
  providerOptions?: CabProviderOption[];
  fareEstimate: number;
}

export interface BillDetails {
  provider: string;
  consumerId: string;
  amount: number;
  dueDate: string;
}

export interface CallDetails {
  contactName: string;
  relation: string;
  phoneMask: string;
}

export interface ReminderDetails {
  medicine: string;
  time: string;
  repeat?: string;
}

export interface OrderDetails {
  items: string[];
  totalEstimate: number;
}

export interface SosDetails {
  locationLabel: string;
  coordinates?: { lat: number; lng: number };
  contactsNotified: string[];
}

export type TaskDetails =
  | { task: 'book_cab'; data: Partial<CabDetails> }
  | { task: 'pay_bill'; data: Partial<BillDetails> }
  | { task: 'call_contact'; data: Partial<CallDetails> }
  | { task: 'set_reminder'; data: Partial<ReminderDetails> }
  | { task: 'send_sos'; data: Partial<SosDetails> }
  | { task: 'order_items'; data: Partial<OrderDetails> };

export interface SavedContact {
  id: string;
  name: string;
  relation: string;
  phoneMask: string;
  aliases: string[];
  isEmergency?: boolean;
}

export interface SavedEssential {
  id: string;
  label: string;
  category?: string;
  price: number;
  aliases: string[];
}

export interface HistoryItem {
  id: string;
  task: TaskId;
  summary: string;
  timestamp: string;
  status: 'completed' | 'cancelled';
}
