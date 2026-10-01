import { SendHorizontal } from 'lucide-react';
import { useId, type FormEvent, type KeyboardEvent, type RefObject } from 'react';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/cn';
import { MESSAGE_COUNTER_FROM, MESSAGE_MAX } from '../../lib/limits';

interface ComposerProps {
  readonly counterpartName: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Receives the trimmed body; the parent clears `value` once it was sent. */
  readonly onSend: (body: string) => void;
  readonly sending: boolean;
  readonly textareaRef?: RefObject<HTMLTextAreaElement | null>;
}

const TEXTAREA =
  'field-sizing-content max-h-40 min-h-[45px] w-full resize-none rounded-lg border border-line bg-white px-3.5 py-3 text-14 leading-[1.4] text-ink outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-[3px] focus:ring-navy/10';

/** Message box: Enter sends, Shift+Enter adds a new line; a counter appears from 1800 characters. */
export function Composer({ counterpartName, value, onChange, onSend, sending, textareaRef }: ComposerProps) {
  const id = useId();
  const counterId = `${id}-counter`;
  const trimmed = value.trim();
  const showCounter = value.length >= MESSAGE_COUNTER_FROM;

  const submit = () => {
    if (trimmed.length === 0 || sending) return;
    onSend(trimmed);
  };
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    submit();
  };

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-1.5" aria-label={`Message ${counterpartName}`}>
      <div className="flex items-end gap-2">
        <label htmlFor={id} className="sr-only">
          Message to {counterpartName}
        </label>
        <textarea
          id={id}
          ref={textareaRef}
          rows={1}
          value={value}
          maxLength={MESSAGE_MAX}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Write a message…"
          aria-describedby={showCounter ? counterId : undefined}
          className={TEXTAREA}
        />
        <Button
          type="submit"
          size="lg"
          loading={sending}
          disabled={trimmed.length === 0}
          icon={<SendHorizontal className="size-4" aria-hidden />}
          className="px-4 sm:px-5"
        >
          Send
        </Button>
      </div>
      <div className="flex items-center justify-between gap-3 text-12 text-muted">
        <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line</span>
        {showCounter && (
          <span
            id={counterId}
            aria-live="polite"
            className={cn('ml-auto tabular-nums', value.length >= MESSAGE_MAX ? 'font-semibold text-danger-ink' : 'text-warning-ink')}
          >
            {value.length} / {MESSAGE_MAX}
          </span>
        )}
      </div>
    </form>
  );
}
