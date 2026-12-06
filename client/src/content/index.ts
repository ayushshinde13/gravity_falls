import { enContent } from './en';
import { hiContent } from './hi';
import type { AppLanguage } from '@/types/intent';
import type { SiteContent } from './types';

export const contentMap: Record<AppLanguage, SiteContent> = {
  hi: hiContent,
  en: enContent,
};

export type { SiteContent };
