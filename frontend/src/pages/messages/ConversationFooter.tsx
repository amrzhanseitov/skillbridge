import type { RefObject } from 'react';
import type { MessageThread, UserRole } from '../../api/types';
import { Composer } from './Composer';
import { ReadOnlyBanner, SafetyHint } from './ConversationParts';
import type { ConversationState } from './useConversation';

interface ConversationFooterProps {
  readonly thread: MessageThread;
  readonly viewerRole: UserRole;
  readonly send: ConversationState['send'];
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly textareaRef: RefObject<HTMLTextAreaElement | null>;
}

/** Composer (or the read-only banner with its reason) and, for students, the safety hint. */
export function ConversationFooter({ thread, viewerRole, send, draft, onDraftChange, textareaRef }: ConversationFooterProps) {
  const onSend = (body: string) => {
    send.mutate(body, { onSuccess: () => onDraftChange('') });
  };
  return (
    <div className="flex flex-col gap-2.5">
      {thread.canSend ? (
        <Composer
          counterpartName={thread.counterpart.name}
          value={draft}
          onChange={onDraftChange}
          onSend={onSend}
          sending={send.isPending}
          textareaRef={textareaRef}
        />
      ) : (
        <ReadOnlyBanner reason={thread.readOnlyReason ?? 'This conversation is read-only'} />
      )}
      {viewerRole === 'student' && <SafetyHint />}
    </div>
  );
}
