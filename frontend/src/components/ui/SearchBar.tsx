import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

interface SearchBarProps {
  /** The applied search (usually from the URL). */
  readonly value: string;
  readonly onSearch: (query: string) => void;
  readonly placeholder?: string;
  /** Accessible name of the input. */
  readonly label?: string;
  readonly maxLength?: number;
  readonly buttonLabel?: string;
  readonly className?: string;
}

/**
 * Figma search-bar: white card, 1px border, radius 12, padding 16 (15 + 1px border), gap 16.
 * The text is only applied on Enter or the Search button.
 */
export function SearchBar({
  value,
  onSearch,
  placeholder = 'Search…',
  label = 'Search',
  maxLength = 100,
  buttonLabel = 'Search',
  className,
}: SearchBarProps) {
  const [draft, setDraft] = useState(value);
  const [appliedValue, setAppliedValue] = useState(value);
  // Follow URL changes (back/forward, "Clear all") without an effect.
  if (value !== appliedValue) {
    setAppliedValue(value);
    setDraft(value);
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(draft.trim());
  };

  return (
    <form
      role="search"
      onSubmit={submit}
      className={cn(
        'flex items-center gap-3 rounded-xl border border-line bg-white p-[11px] transition-[border-color,box-shadow] has-[input:focus]:border-navy has-[input:focus]:ring-[3px] has-[input:focus]:ring-navy/10 sm:gap-4 sm:p-[15px]',
        className,
      )}
    >
      <Search size={20} nonScalingStroke className="ml-1 shrink-0 text-body sm:ml-0" aria-hidden />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="search"
        className="h-[41px] min-w-0 flex-1 bg-transparent text-16 text-ellipsis text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:appearance-none"
      />
      <Button type="submit" size="md" className="px-6">
        {buttonLabel}
      </Button>
    </form>
  );
}
