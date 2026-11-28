import { useAssistantContext } from '@/state/AssistantProvider';

export function useAssistant() {
  return useAssistantContext();
}
