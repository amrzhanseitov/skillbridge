/** AI assistant: the chat widget and the "Draft with AI" buttons. */

export type AssistantRole = 'user' | 'assistant';

export interface AssistantMessage {
  readonly role: AssistantRole;
  /** 1–2000 chars, plain text. */
  readonly text: string;
}

/** POST /api/assistant/chat: 1–20 messages, oldest first; the last one is the new question. */
export interface AssistantChatInput {
  readonly messages: readonly AssistantMessage[];
}

export interface AssistantReply {
  /** Plain text from the model; it can be wrong. */
  readonly reply: string;
}
