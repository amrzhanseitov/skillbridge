import { useRef, useState } from 'react';
import type { UserRole } from '../../api/types';
import { useConversation } from './useConversation';
import { useMessageActions } from './useMessageActions';

/** State shared by the drawer and the inbox pane: the conversation, the unsent draft and the message actions. */
export function useConversationView(applicationId: string, viewerRole: UserRole, active = true) {
  const conversation = useConversation(applicationId, active);
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { actions, dialogs } = useMessageActions(conversation.thread.data, viewerRole);

  /** A suggestion chip: fills the composer and focuses it (nothing is sent). */
  const suggest = (text: string) => {
    setDraft(text);
    textareaRef.current?.focus();
  };

  return { conversation, draft, setDraft, textareaRef, actions, dialogs, suggest };
}

export type ConversationView = ReturnType<typeof useConversationView>;
