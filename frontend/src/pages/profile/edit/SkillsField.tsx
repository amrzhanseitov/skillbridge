import { Plus } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type FocusEvent, type KeyboardEvent } from 'react';
import { Tag } from '../../../components/ui/Badges';
import { Field, TextInput } from '../../../components/ui/FormControls';
import { cn } from '../../../lib/cn';
import { LIMITS } from './profileForm';
import { addSkills, removeSkill, type AddSkillsResult } from './skillList';

const MAX_SUGGESTIONS = 6;

interface SkillsFieldProps {
  readonly id: string;
  readonly skills: readonly string[];
  readonly onChange: (skills: readonly string[]) => void;
  readonly error?: string;
  /** Popular skills on the marketplace, most frequent first. */
  readonly suggestions?: readonly string[];
}

/** Tag input: Enter or comma adds, × or Backspace removes; unique ignoring case, max 20. */
export function SkillsField({ id, skills, onChange, error, suggestions = [] }: SkillsFieldProps) {
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState<string>();
  const containerRef = useRef<HTMLDivElement>(null);
  const atLimit = skills.length >= LIMITS.skills;

  const apply = (result: AddSkillsResult, draftAfter: string) => {
    if (result.skills !== skills) onChange(result.skills);
    setDraft(draftAfter);
    setNotice(result.notice);
  };

  const commit = (raw: string) => {
    if (!raw.trim()) return;
    const result = addSkills(skills, raw);
    apply(result, result.rest);
  };

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value;
    const lastComma = value.lastIndexOf(',');
    if (lastComma === -1) {
      setDraft(value);
      return;
    }
    // Pasted a list ("React, Figma, Git"): add every complete entry, keep the unfinished tail.
    const result = addSkills(skills, value.slice(0, lastComma));
    const tail = value.slice(lastComma + 1).trimStart();
    apply(result, [result.rest, tail].filter(Boolean).join(', '));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return; // IME composition in progress
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commit(draft);
    } else if (event.key === 'Backspace' && draft === '' && skills.length > 0) {
      onChange(skills.slice(0, -1));
      setNotice(undefined);
    }
  };

  const onBlur = (event: FocusEvent<HTMLInputElement>) => {
    // Moving to a remove/suggestion button of this field is not "done typing".
    if (event.relatedTarget instanceof Node && containerRef.current?.contains(event.relatedTarget)) return;
    commit(draft);
  };

  const addSuggestion = (skill: string) => apply(addSkills(skills, skill), draft);

  const remove = (skill: string) => {
    onChange(removeSkill(skills, skill));
    setNotice(undefined);
    document.getElementById(id)?.focus();
  };

  const taken = new Set(skills.map((skill) => skill.toLowerCase()));
  const available = atLimit
    ? []
    : suggestions.filter((skill) => !taken.has(skill.toLowerCase())).slice(0, MAX_SUGGESTIONS);

  return (
    <Field
      label="Your skills"
      htmlFor={id}
      error={error ?? notice}
      aside={
        <span className={cn('text-12 font-medium', atLimit ? 'text-warning-ink' : 'text-muted')}>
          {skills.length} / {LIMITS.skills}
        </span>
      }
    >
      <div ref={containerRef} className="flex flex-col gap-3">
        <TextInput
          id={id}
          value={draft}
          onChange={onInputChange}
          onKeyDown={onKeyDown}
          onBlur={onBlur}
          placeholder={atLimit ? 'Skill limit reached' : 'Type a skill and press Enter…'}
          invalid={Boolean(error ?? notice)}
          autoComplete="off"
          enterKeyHint="done"
        />
        {skills.length > 0 && (
          <ul aria-label="Added skills" className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <li key={skill} className="flex">
                <Tag onRemove={() => remove(skill)} removeLabel={`Remove ${skill}`}>
                  {skill}
                </Tag>
              </li>
            ))}
          </ul>
        )}
        {available.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-12 font-medium text-muted">Popular on SkillBridge:</span>
            {available.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => addSuggestion(skill)}
                aria-label={`Add ${skill}`}
                className="inline-flex items-center gap-1 rounded-md border border-dashed border-line bg-white px-2 py-1 text-12 font-medium text-body transition-colors hover:border-navy/40 hover:text-navy"
              >
                <Plus nonScalingStroke className="size-3" aria-hidden />
                {skill}
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}
