import { api } from '../../../services/api/client';

export interface SupportChatResponse {
  id: string;
  userMessage: string;
  reply: string;
  createdAt: string;
}

export interface SupportChatHistoryEntry extends SupportChatResponse {
}

export function sendSupportMessage(message: string, context?: string): Promise<SupportChatResponse> {
  return api<SupportChatResponse>('/api/v1/ai/support/chat', {
    method: 'POST',
    body: JSON.stringify({ message, ...(context ? { context } : {}) }),
  });
}

export function getSupportChatHistory(): Promise<SupportChatHistoryEntry[]> {
  return api<SupportChatHistoryEntry[]>('/api/v1/ai/support/history');
}
