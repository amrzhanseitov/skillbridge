import { useId, useState, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import { addUniqueItem, type AddItemResult } from '../../lib/tagList';
import { Tag } from './Badges';

interface TagInputProps {
  /** Id of the text input (for a `<Field htmlFor>` label). */
  readonly id: string;
  readonly value: readonly string[];
  readonly onChange: (tags: readonly string[]) => void;
  /** Max number of tags. */
  readonly max: number;
  /** Max characters per tag. */
  readonly maxLength: number;
  readonly placeholder?: string;
  /** Suggestions offered by the browser while typing (e.g. tags already used elsewhere). */
  readonly suggestions?: readonly string[];
  /** Singular noun for messages ("tag", "skill"). */
  readonly noun?: string;
  readonly invalid?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
}

function problemText(result: Exclude<AddItemResult, { ok: true }>, noun: string, max: number, maxLength: number): string | null {
  if (result.reason === 'empty') return null;
  if (result.reason === 'duplicate') return `“${result.existing}” is already added`;
  if (result.reason === 'too-long') return `A ${noun} can be up to ${maxLength} characters`;
  return `You can add up to ${max} ${noun}s`;
}

interface TagDraft {
  readonly draft: string;
  readonly problem: string | null;
  readonly setDraft: (value: string) => void;
  readonly commit: () => void;
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly remove: (tag: string) => void;
}

/** Draft text, validation message and the add/remove rules of a TagInput. */
function useTagDraft({ value, onChange, max, maxLength, noun }: Required<Pick<TagInputProps, 'value' | 'onChange' | 'max' | 'maxLength' | 'noun'>>): TagDraft {
  const [draft, setDraftText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const commit = () => {
    const result = addUniqueItem(value, draft, { max, maxLength });
    if (!result.ok) {
      setProblem(problemText(result, noun, max, maxLength));
      return;
    }
    onChange(result.items);
    setDraftText('');
    setProblem(null);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  return {
    draft,
    problem,
    setDraft: (text) => {
      setDraftText(text);
      setProblem(null);
    },
    commit,
    onKeyDown,
    remove: (tag) => {
      onChange(value.filter((item) => item !== tag));
      setProblem(null);
    },
  };
}

/**
 * Tag entry: Enter or comma adds the typed text (trimmed, unique ignoring case, length- and count-limited),
 * Backspace in an empty input removes the last tag, and each tag has a remove button.
 */
export function TagInput({
  id,
  value,
  onChange,
  max,
  maxLength,
  placeholder = 'Type and press Enter',
  suggestions,
  noun = 'tag',
  invalid = false,
  disabled = false,
  className,
}: TagInputProps) {
  const { draft, problem, setDraft, commit, onKeyDown, remove } = useTagDraft({ value, onChange, max, maxLength, noun });
  const listId = useId();
  const problemId = `${id}-problem`;
  const hasSuggestions = Boolean(suggestions && suggestions.length > 0);

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div
        className={cn(
          'flex min-h-[45px] flex-wrap items-center gap-2 rounded-lg border bg-white px-3 py-2 transition-colors has-[input:focus]:ring-[3px]',
          invalid || problem
            ? 'border-danger has-[input:focus]:ring-danger/15'
            : 'border-line has-[input:focus]:border-navy has-[input:focus]:ring-navy/10',
          disabled && 'bg-subtle',
        )}
      >
        {value.map((tag) => (
          <Tag key={tag} onRemove={disabled ? undefined : () => remove(tag)} removeLabel={`Remove ${noun} ${tag}`}>
            {tag}
          </Tag>
        ))}
        <input
          id={id}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => draft.trim() && commit()}
          placeholder={value.length >= max ? '' : placeholder}
          disabled={disabled}
          list={hasSuggestions ? listId : undefined}
          aria-invalid={invalid || problem ? true : undefined}
          aria-describedby={problem ? problemId : undefined}
          autoComplete="off"
          className="h-7 min-w-[120px] flex-1 bg-transparent text-14 text-ink outline-none placeholder:text-muted disabled:cursor-not-allowed"
        />
        {hasSuggestions && (
          <datalist id={listId}>
            {suggestions?.map((suggestion) => <option key={suggestion} value={suggestion} />)}
          </datalist>
        )}
      </div>
      {problem && (
        <p id={problemId} role="alert" className="text-12 font-medium text-danger-ink">
          {problem}
        </p>
      )}
    </div>
  );
}
