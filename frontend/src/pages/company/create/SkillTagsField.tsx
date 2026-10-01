import { useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { Tag } from '../../../components/ui/Badges';
import { Field, TextInput } from '../../../components/ui/FormControls';
import { FIELD_IDS } from './fieldIds';
import { addListItem, addListItems, removeListItem, SKILL_RULES } from './projectForm';

const SKILLS_INPUT_ID = FIELD_IDS.skills;

interface SkillTagsFieldProps {
  readonly skills: readonly string[];
  readonly draft: string;
  readonly error?: string;
  readonly onDraftChange: (draft: string) => void;
  readonly onSkillsChange: (skills: readonly string[]) => void;
}

/**
 * "Required Skills (Tags)": Enter or comma turns the typed text into a tag (unique, case-insensitive, max 10);
 * Backspace in an empty input removes the last tag. Tags render below the input as in Figma (12px gap).
 */
export function SkillTagsField({ skills, draft, error, onDraftChange, onSkillsChange }: SkillTagsFieldProps) {
  const [notice, setNotice] = useState<string | null>(null);

  const commit = () => {
    const result = addListItem(skills, draft, SKILL_RULES);
    if (!result.ok) {
      setNotice(result.message);
      // A duplicate is already on the list, so the typed text can go; keep it for the other cases.
      if (result.reason === 'duplicate') onDraftChange('');
      return;
    }
    if (result.items !== skills) onSkillsChange(result.items);
    onDraftChange('');
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      commit();
    } else if (event.key === 'Backspace' && draft === '' && skills.length > 0) {
      onSkillsChange(skills.slice(0, -1));
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNotice(null);
    const { value } = event.target;
    if (!value.includes(',')) {
      onDraftChange(value);
      return;
    }
    // Pasted "React, TypeScript, Node": add every complete part, keep the text after the last comma.
    const parts = value.split(',');
    const rest = parts.pop() ?? '';
    onSkillsChange(addListItems(skills, parts, SKILL_RULES));
    onDraftChange(rest.trimStart());
  };

  const remove = (index: number) => {
    setNotice(null);
    onSkillsChange(removeListItem(skills, index));
  };

  return (
    <Field label="Required Skills (Tags)" htmlFor={SKILLS_INPUT_ID} error={error} hint={notice} className="gap-2!">
      <div className="flex flex-col gap-3">
        <TextInput
          id={SKILLS_INPUT_ID}
          value={draft}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type skill name and press enter..."
          maxLength={SKILL_RULES.maxLength + 1}
          autoComplete="off"
          enterKeyHint="enter"
          invalid={Boolean(error)}
        />
        {skills.length > 0 && (
          <ul aria-label="Selected skills" className="flex flex-wrap gap-2">
            {skills.map((skill, index) => (
              <li key={skill}>
                <Tag onRemove={() => remove(index)} removeLabel={`Remove ${skill}`}>
                  {skill}
                </Tag>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {notice ?? ''}
      </span>
    </Field>
  );
}
