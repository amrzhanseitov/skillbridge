import { useMutation } from '@tanstack/react-query';
import { Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { errorMessage } from '../../api/client';
import { assistantApi } from '../../api/endpoints';
import type { AssistantMessage } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { cn } from '../../lib/cn';
import { suggestionsFor } from './assistantPrompts';

interface ChatMessage {
  readonly id: number;
  /** `error` bubbles are shown but never sent back to the model. */
  readonly from: 'user' | 'ai' | 'error';
  readonly text: string;
}

/** The API takes at most 20 messages of up to 2000 chars each (docs/api-contract.md, "AI assistant"). */
const HISTORY_LIMIT = 20;
const TEXT_LIMIT = 2000;

function historyOf(messages: readonly ChatMessage[]): AssistantMessage[] {
  return messages
    .filter((message) => message.from !== 'error')
    .slice(-HISTORY_LIMIT)
    .map((message): AssistantMessage => ({
      role: message.from === 'user' ? 'user' : 'assistant',
      text: message.text.slice(0, TEXT_LIMIT),
    }));
}

/** Floating AI chat (bottom-right): the conversation goes to POST /api/assistant/chat. */
export function AssistantWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<readonly ChatMessage[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const chat = useMutation({ mutationFn: assistantApi.chat });
  const thinking = chat.isPending;
  const ctx = { role: user?.role, firstName: user?.fullName.trim().split(/\s+/)[0] };

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages, thinking]);

  const ask = (question: string) => {
    const text = question.trim();
    if (!text || thinking) return;
    const asked = [...messages, { id: messages.length, from: 'user' as const, text }];
    setDraft('');
    setMessages(asked);
    chat.mutate(
      { messages: historyOf(asked) },
      {
        onSuccess: (reply) => setMessages((current) => [...current, { id: current.length, from: 'ai', text: reply }]),
        onError: (error) => setMessages((current) => [...current, { id: current.length, from: 'error', text: errorMessage(error) }]),
      },
    );
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(draft);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 flex h-12 items-center gap-2 rounded-full bg-navy px-5 text-14 font-semibold text-white shadow-popover hover:bg-navy-hover sm:right-6 sm:bottom-6"
      >
        <Sparkles className="size-4" aria-hidden />
        Ask AI
      </button>
    );
  }

  return (
    <section
      aria-label="AI assistant"
      className="fixed right-4 bottom-4 z-40 flex h-[min(520px,calc(100vh-96px))] w-[calc(100vw-32px)] max-w-[380px] animate-pop-in flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-popover sm:right-6 sm:bottom-6"
    >
      <header className="flex items-center justify-between gap-3 bg-navy px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4" aria-hidden />
          <div className="flex flex-col">
            <span className="text-14 font-semibold">SkillBridge AI</span>
            <span className="text-11 text-white/70">AI can make mistakes</span>
          </div>
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close AI assistant" className="rounded-lg p-1.5 hover:bg-white/10">
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto p-4" aria-live="polite">
        <Bubble from="ai">
          Hi{ctx.firstName ? `, ${ctx.firstName}` : ''}! I'm your SkillBridge assistant. How can I help?
        </Bubble>
        {messages.map((message) => (
          <Bubble key={message.id} from={message.from}>
            {message.text}
          </Bubble>
        ))}
        {thinking && <Bubble from="ai">Thinking…</Bubble>}
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 pb-2">
        {suggestionsFor(ctx.role).map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => ask(suggestion)}
            disabled={thinking}
            className="rounded-full border border-line px-3 py-1 text-12 text-body hover:bg-subtle hover:text-navy disabled:opacity-50"
          >
            {suggestion}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex items-center gap-2 border-t border-line p-3">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask anything…"
          maxLength={TEXT_LIMIT}
          aria-label="Message to AI assistant"
          className="h-10 flex-1 rounded-lg border border-line px-3 text-14 text-ink outline-none focus:border-navy"
        />
        <button
          type="submit"
          disabled={!draft.trim() || thinking}
          aria-label="Send"
          className="flex size-10 items-center justify-center rounded-lg bg-navy text-white hover:bg-navy-hover disabled:opacity-50"
        >
          <Send className="size-4" aria-hidden />
        </button>
      </form>
    </section>
  );
}

function Bubble({ from, children }: { readonly from: ChatMessage['from']; readonly children: ReactNode }) {
  return (
    <p
      className={cn(
        'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-13 leading-[1.5] whitespace-pre-line',
        from === 'user' ? 'self-end bg-navy text-white' : 'self-start bg-subtle',
        from === 'ai' && 'text-body',
        from === 'error' && 'text-danger-ink',
      )}
    >
      {children}
    </p>
  );
}
