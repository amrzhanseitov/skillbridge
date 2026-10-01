import { StickyNote } from 'lucide-react';
import { useId, useState, type FormEvent } from 'react';
import { errorMessage } from '../../api/client';
import { buttonClasses, Button } from '../../components/ui/Button';
import { Field, TextArea } from '../../components/ui/FormControls';
import { Popover } from '../../components/ui/Popover';
import { TagInput } from '../../components/ui/TagInput';
import { cn } from '../../lib/cn';
import { SHORTLIST_NOTE_MAX, SHORTLIST_TAG_MAX_LENGTH, SHORTLIST_TAGS_MAX } from '../../lib/limits';
import { tagsOf, useSaveShortlistNote, useShortlistMark, useShortlistMarks } from './useShortlist';

interface NotePopoverProps {
  readonly studentId: string;
  readonly studentName: string;
  readonly align?: 'start' | 'end';
  readonly className?: string;
}

interface NoteFormProps {
  readonly studentId: string;
  readonly initialNote: string;
  readonly initialTags: readonly string[];
  readonly suggestions: readonly string[];
  readonly onDone: () => void;
}

/** The popover body: private note with a counter, up to 8 tags, Save / Cancel. */
function NoteForm({ studentId, initialNote, initialTags, suggestions, onDone }: NoteFormProps) {
  const [note, setNote] = useState(initialNote);
  const [tags, setTags] = useState<readonly string[]>(initialTags);
  const save = useSaveShortlistNote(studentId);
  const noteId = useId();
  const tagsId = useId();
  const tooLong = note.trim().length > SHORTLIST_NOTE_MAX;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (tooLong) return;
    save.mutate({ note: note.trim(), tags }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label="Private note"
        htmlFor={noteId}
        error={tooLong ? `Keep the note under ${SHORTLIST_NOTE_MAX} characters` : undefined}
        aside={
          <span className={cn('text-12 tabular-nums', tooLong ? 'text-danger-ink' : 'text-muted')}>
            {note.trim().length}/{SHORTLIST_NOTE_MAX}
          </span>
        }
        hint="Only your company can see notes and tags."
      >
        <TextArea
          id={noteId}
          rows={4}
          value={note}
          invalid={tooLong}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Why they stand out, what to ask next…"
        />
      </Field>
      <Field label="Tags" htmlFor={tagsId} hint={`Up to ${SHORTLIST_TAGS_MAX} tags, e.g. frontend, Q4 hire.`}>
        <TagInput
          id={tagsId}
          value={tags}
          onChange={setTags}
          max={SHORTLIST_TAGS_MAX}
          maxLength={SHORTLIST_TAG_MAX_LENGTH}
          suggestions={suggestions}
          placeholder="Add a tag and press Enter"
        />
      </Field>
      {save.isError && (
        <p role="alert" className="text-13 font-medium text-danger-ink">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone} disabled={save.isPending}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={save.isPending} disabled={tooLong}>
          Save note
        </Button>
      </div>
    </form>
  );
}

/**
 * "Add note" / "Edit note": a popover styled like FilterMenuPanel with a textarea and a TagInput. Saving also adds
 * the student to the shortlist (the API upserts).
 */
export function NotePopover({ studentId, studentName, align = 'end', className }: NotePopoverProps) {
  const mark = useShortlistMark(studentId);
  const marks = useShortlistMarks();
  const hasNote = Boolean(mark && (mark.note || mark.tags.length > 0));
  const label = hasNote ? 'Edit note' : 'Add note';
  return (
    <Popover
      label={`${label}: ${studentName}`}
      align={align}
      className={className}
      panelClassName="w-[340px] p-4"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`${label} about ${studentName}`}
          className={buttonClasses({ variant: 'secondary', size: 'md', className: 'px-3.5' })}
        >
          <StickyNote size={16} nonScalingStroke aria-hidden />
          <span>{label}</span>
        </button>
      )}
    >
      {(close) => (
        <NoteForm
          studentId={studentId}
          initialNote={mark?.note ?? ''}
          initialTags={mark?.tags ?? []}
          suggestions={tagsOf(marks.data ?? [])}
          onDone={close}
        />
      )}
    </Popover>
  );
}
