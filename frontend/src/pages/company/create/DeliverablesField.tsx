import { CircleCheckBig, Plus, X } from 'lucide-react';
import { useState, type KeyboardEvent } from 'react';
import { TextInput } from '../../../components/ui/FormControls';
import { FIELD_IDS } from './fieldIds';
import { addListItem, DELIVERABLE_RULES, removeListItem } from './projectForm';

const DELIVERABLES_INPUT_ID = FIELD_IDS.deliverables;

/** Figma checklist checkbox: 18px, radius 4, #DCFCE7 fill, #22C55E border, 10px check-circle (2px stroke). */
export function ChecklistMark() {
  return (
    <span
      aria-hidden
      className="flex size-[18px] shrink-0 items-center justify-center rounded border border-success bg-success-bg text-success-ink"
    >
      <CircleCheckBig className="size-2.5" strokeWidth={2} nonScalingStroke />
    </span>
  );
}

interface DeliverablesFieldProps {
  readonly deliverables: readonly string[];
  readonly draft: string;
  readonly error?: string;
  readonly onDraftChange: (draft: string) => void;
  readonly onDeliverablesChange: (deliverables: readonly string[]) => void;
}

/** "Expected Deliverables Checklist": checked rows (× on hover) + an input that adds a row on Enter. */
export function DeliverablesField({
  deliverables,
  draft,
  error,
  onDraftChange,
  onDeliverablesChange,
}: DeliverablesFieldProps) {
  const [notice, setNotice] = useState<string | null>(null);
  const errorId = `${DELIVERABLES_INPUT_ID}-error`;

  const commit = () => {
    const result = addListItem(deliverables, draft, DELIVERABLE_RULES);
    if (!result.ok) {
      setNotice(result.message);
      // A duplicate is already on the list, so the typed text can go; keep it for the other cases.
      if (result.reason === 'duplicate') onDraftChange('');
      return;
    }
    if (result.items !== deliverables) onDeliverablesChange(result.items);
    onDraftChange('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    commit();
  };

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={DELIVERABLES_INPUT_ID} className="text-14 font-semibold text-navy">
        Expected Deliverables Checklist
      </label>
      {deliverables.length > 0 && (
        <ul aria-label="Deliverables" className="flex flex-col gap-2">
          {deliverables.map((item, index) => (
            <li key={item} className="group flex items-start gap-2.5">
              <ChecklistMark />
              <span className="min-w-0 flex-1 py-px text-13 break-words text-body">{item}</span>
              <button
                type="button"
                onClick={() => {
                  setNotice(null);
                  onDeliverablesChange(removeListItem(deliverables, index));
                }}
                aria-label={`Remove deliverable: ${item}`}
                className="flex size-[18px] shrink-0 items-center justify-center rounded text-muted opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-subtle hover:text-navy focus-visible:opacity-100 pointer-coarse:opacity-100"
              >
                <X strokeWidth={2} nonScalingStroke className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <TextInput
        id={DELIVERABLES_INPUT_ID}
        value={draft}
        onChange={(event) => {
          setNotice(null);
          onDraftChange(event.target.value);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Add a deliverable and press Enter"
        maxLength={DELIVERABLE_RULES.maxLength + 1}
        autoComplete="off"
        enterKeyHint="enter"
        invalid={Boolean(error)}
        trailing={
          <button
            type="button"
            onClick={commit}
            disabled={!draft.trim()}
            aria-label="Add deliverable"
            className="flex size-7 items-center justify-center rounded-md text-body transition-colors hover:bg-subtle hover:text-navy disabled:pointer-events-none disabled:opacity-40"
          >
            <Plus strokeWidth={2} nonScalingStroke className="size-4" aria-hidden />
          </button>
        }
      />
      {error ? (
        <p id={errorId} role="alert" className="-mt-1 text-12 font-medium text-danger-ink">
          {error}
        </p>
      ) : (
        notice && <p className="-mt-1 text-12 text-muted">{notice}</p>
      )}
      <span className="sr-only" aria-live="polite">
        {notice ?? ''}
      </span>
    </div>
  );
}
