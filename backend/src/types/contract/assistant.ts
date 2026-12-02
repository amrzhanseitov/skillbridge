/** Mirror of `frontend/src/api/contract/assistant.ts` (field docs live there). */

export type AssistantRole = 'user' | 'assistant';

export interface AssistantMessage {
  readonly role: AssistantRole;
  readonly text: string;
}

export interface AssistantChatInput {
  readonly messages: readonly AssistantMessage[];
}

export interface AssistantReply {
  readonly reply: string;
}
