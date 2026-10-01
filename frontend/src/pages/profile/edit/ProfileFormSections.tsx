import { Field, TextArea, TextInput } from '../../../components/ui/FormControls';
import { cn } from '../../../lib/cn';
import { AvatarField } from './AvatarField';
import { FormSection } from './FormSection';
import {
  LIMITS,
  normalizeUrlInput,
  type ProfileField,
  type ProfileFormErrors,
  type ProfileFormValues,
} from './profileForm';
import { SkillsField } from './SkillsField';

export type FieldChangeHandler = <K extends ProfileField>(field: K, value: ProfileFormValues[K]) => void;

export interface SectionProps {
  readonly values: ProfileFormValues;
  readonly errors: ProfileFormErrors;
  readonly onFieldChange: FieldChangeHandler;
}

type TextField = Exclude<ProfileField, 'skills'>;

interface TextFieldProps extends SectionProps {
  readonly field: TextField;
  readonly label: string;
  readonly placeholder?: string;
  readonly hint?: string;
  readonly autoComplete?: string;
  readonly inputMode?: 'numeric' | 'decimal' | 'url' | 'text';
  readonly type?: 'text' | 'url';
  readonly trailing?: string;
  readonly normalizeOnBlur?: (value: string) => string;
}

function ProfileTextField(props: TextFieldProps) {
  const { field, label, values, errors, onFieldChange, normalizeOnBlur, trailing, ...input } = props;
  const value = values[field];
  return (
    <Field label={label} htmlFor={field} error={errors[field]} hint={input.hint}>
      <TextInput
        id={field}
        name={field}
        type={input.type ?? 'text'}
        value={value}
        onChange={(event) => onFieldChange(field, event.target.value)}
        onBlur={() => {
          const normalized = normalizeOnBlur?.(value);
          if (normalized !== undefined && normalized !== value) onFieldChange(field, normalized);
        }}
        placeholder={input.placeholder}
        autoComplete={input.autoComplete ?? 'off'}
        inputMode={input.inputMode}
        invalid={Boolean(errors[field])}
        trailing={trailing ? <span className="text-12 text-muted">{trailing}</span> : undefined}
      />
    </Field>
  );
}

interface BasicsSectionProps extends SectionProps {
  readonly avatarUrl: string | null;
}

export function BasicsSection({ avatarUrl, ...section }: BasicsSectionProps) {
  return (
    <FormSection title="Basics" description="Your photo, name, headline and location appear at the top of your profile." first>
      <AvatarField name={section.values.fullName.trim() || 'Student'} avatarUrl={avatarUrl} />
      <ProfileTextField {...section} field="fullName" label="Full name" autoComplete="name" placeholder="e.g. Amir Zhanseitov" />
      <div className="grid gap-6 sm:grid-cols-2">
        <ProfileTextField {...section} field="headline" label="Headline" placeholder="e.g. Information Systems Student" />
        <ProfileTextField
          {...section}
          field="location"
          label="Location"
          autoComplete="address-level2"
          placeholder="e.g. Almaty, Kazakhstan"
        />
      </div>
    </FormSection>
  );
}

export function AboutSection({ values, errors, onFieldChange }: SectionProps) {
  const length = values.about.length;
  return (
    <FormSection title="About" description="A few sentences about your interests, strengths and what you want to work on.">
      <Field
        label="About me"
        htmlFor="about"
        error={errors.about}
        aside={
          <span className={cn('text-12 font-medium', length > LIMITS.about ? 'text-danger-ink' : 'text-muted')}>
            {length.toLocaleString('en-US')} / {LIMITS.about.toLocaleString('en-US')}
          </span>
        }
      >
        <TextArea
          id="about"
          name="about"
          rows={6}
          value={values.about}
          onChange={(event) => onFieldChange('about', event.target.value)}
          placeholder="I am a 3rd-year student passionate about… I enjoy… I'm looking for projects where…"
          invalid={Boolean(errors.about)}
          className="leading-[1.6]"
        />
      </Field>
    </FormSection>
  );
}

export function EducationSection(props: SectionProps) {
  return (
    <FormSection title="Education" description="Where and what you study.">
      <ProfileTextField {...props} field="university" label="University" placeholder="e.g. Kazakh-British Technical University" />
      <ProfileTextField {...props} field="degree" label="Degree" placeholder="e.g. Bachelor of Information Systems" />
      <div className="grid gap-6 sm:grid-cols-3">
        <ProfileTextField {...props} field="studyStartYear" label="Start year" inputMode="numeric" placeholder="2023" />
        <ProfileTextField {...props} field="studyEndYear" label="End year" inputMode="numeric" placeholder="2027" />
        <ProfileTextField {...props} field="gpa" label="GPA" inputMode="decimal" placeholder="3.7" trailing="/ 4.0" />
      </div>
    </FormSection>
  );
}

interface SkillsSectionProps extends SectionProps {
  readonly suggestions: readonly string[];
}

export function SkillsSection({ values, errors, onFieldChange, suggestions }: SkillsSectionProps) {
  return (
    <FormSection title="Skills" description="Companies compare your skills with the requirements of their projects.">
      <SkillsField
        id="skills"
        skills={values.skills}
        onChange={(skills) => onFieldChange('skills', skills)}
        error={errors.skills}
        suggestions={suggestions}
      />
    </FormSection>
  );
}

export function LinksSection(props: SectionProps) {
  return (
    <FormSection title="Links" description="Show companies your work outside SkillBridge.">
      <ProfileTextField
        {...props}
        field="portfolioUrl"
        label="Portfolio URL"
        type="url"
        inputMode="url"
        placeholder="https://your-portfolio.com"
        hint="A personal site, case study or Behance / Dribbble page."
        normalizeOnBlur={normalizeUrlInput}
      />
      <ProfileTextField
        {...props}
        field="githubUrl"
        label="GitHub URL"
        type="url"
        inputMode="url"
        placeholder="https://github.com/username"
        hint="Public repositories help companies review your code."
        normalizeOnBlur={normalizeUrlInput}
      />
    </FormSection>
  );
}
