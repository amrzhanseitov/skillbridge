import { MessagesSquare } from 'lucide-react';
import type { MessageThread, UserRole } from '../../api/types';
import { firstNameOf } from './names';

interface ConversationEmptyProps {
  readonly thread: MessageThread;
  readonly viewerRole: UserRole;
  /** Puts the suggestion into the composer (it is not sent). */
  readonly onSuggest?: (text: string) => void;
}

const STUDENT_SUGGESTIONS = [
  'What does a great result look like for you?',
  'Which tools or files should I use?',
  'When would you like to see a first draft?',
] as const;

function companySuggestions(firstName: string): readonly string[] {
  return [
    `Hi ${firstName}, thanks for applying! Could you tell us a bit more about your experience?`,
    'Do you have any questions about the brief?',
    'When could you start?',
  ];
}

const READ_ONLY_COPY = {
  title: 'No messages yet',
  description: 'Messages about this application appear here.',
  suggestions: [],
} as const;

function copyFor(thread: MessageThread, viewerRole: UserRole) {
  const name = thread.counterpart.name;
  if (!thread.canSend) return READ_ONLY_COPY;
  if (viewerRole === 'student') {
    const onlyOne = thread.applicationStatus === 'applied' && thread.canSend;
    return {
      title: `Ask ${name} about the brief`,
      description: onlyOne
        ? `Questions about scope, tools or timing? You can send one message until ${name} replies.`
        : `Questions about scope, tools or timing? ${name} will see your message next to your application.`,
      suggestions: STUDENT_SUGGESTIONS,
    };
  }
  return {
    title: `Start the conversation with ${firstNameOf(name)}`,
    description: 'Say hello, clarify the brief or agree on the next steps.',
    suggestions: companySuggestions(firstNameOf(name)),
  };
}

/** Empty thread: a friendly prompt with three suggestion chips that fill the composer. */
export function ConversationEmpty({ thread, viewerRole, onSuggest }: ConversationEmptyProps) {
  const copy = copyFor(thread, viewerRole);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-2 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-tag text-tag-ink">
        <MessagesSquare className="size-6" aria-hidden />
      </span>
      <div className="flex flex-col gap-2">
        <h3 className="text-16 font-bold text-navy">{copy.title}</h3>
        <p className="mx-auto max-w-sm text-14 leading-[1.5] text-body">{copy.description}</p>
      </div>
      {copy.suggestions.length > 0 && onSuggest && (
        <ul className="flex max-w-md flex-wrap justify-center gap-2" aria-label="Suggestions">
          {copy.suggestions.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => onSuggest(suggestion)}
                className="rounded-full border border-line bg-white px-3.5 py-2 text-13 font-medium text-navy transition-colors hover:border-navy hover:bg-subtle"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
