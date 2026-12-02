import { useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { AiDraftButton } from '../../../components/ai/AiDraftButton';
import { projectDescriptionPrompt } from '../../../components/ai/assistantPrompts';
import { Button, ButtonLink } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { Field, Select, TextArea, TextInput } from '../../../components/ui/FormControls';
import { formatWeeks } from '../../../lib/format';
import { ConfirmModal } from '../shared/ConfirmModal';
import { DeadlineField } from './DeadlineField';
import { DeliverablesField } from './DeliverablesField';
import { FIELD_IDS } from './fieldIds';
import { PaymentField } from './PaymentField';
import { DURATION_OPTIONS, minDeadline, PROJECT_LIMITS } from './projectForm';
import { SkillTagsField } from './SkillTagsField';
import { useCreateProjectForm } from './useCreateProjectForm';
import { WorkFormatField } from './WorkFormatField';

/** Character counter shown in the label row once the user starts typing. */
function Counter({ length, max }: { readonly length: number; readonly max: number }) {
  if (length === 0) return null;
  return (
    <span className="text-12 text-muted tabular-nums">
      {length.toLocaleString('en-US')} / {max.toLocaleString('en-US')}
    </span>
  );
}

/**
 * Figma form-sheet: 720px card, 40px padding (39px + 1px stroke), 28px between fields, 8px label → input.
 */
export function CreateProjectForm() {
  const form = useCreateProjectForm();
  const navigate = useNavigate();
  const [discardOpen, setDiscardOpen] = useState(false);
  const { values, errors, update } = form;
  const L = PROJECT_LIMITS;

  const handleCancel = (event: MouseEvent<HTMLAnchorElement>) => {
    const modified = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (!form.isDirty || modified) return;
    event.preventDefault();
    setDiscardOpen(true);
  };

  return (
    <Card className="w-full max-w-[720px] p-[23px] sm:p-[39px]">
      <form noValidate onSubmit={form.submit} aria-label="Publish a micro-project" className="flex flex-col gap-7">
        <Field label="Project Title" htmlFor={FIELD_IDS.title} error={errors.title} className="gap-2!">
          <TextInput
            id={FIELD_IDS.title}
            value={values.title}
            onChange={(event) => update('title', event.target.value)}
            placeholder="e.g. Design a Figma Design System for Developer Component Library"
            maxLength={L.titleMax}
            autoComplete="off"
            invalid={Boolean(errors.title)}
          />
        </Field>

        <Field label="Category (optional)" htmlFor={FIELD_IDS.category} error={errors.category} className="gap-2! sm:max-w-[308px]">
          <TextInput
            id={FIELD_IDS.category}
            value={values.category}
            onChange={(event) => update('category', event.target.value)}
            placeholder="e.g. Design / UX Research"
            maxLength={L.categoryMax}
            autoComplete="off"
            invalid={Boolean(errors.category)}
          />
        </Field>

        <Field
          label="Detailed Task Description"
          htmlFor={FIELD_IDS.description}
          error={errors.description}
          className="gap-2!"
          aside={<Counter length={values.description.length} max={L.descriptionMax} />}
        >
          <TextArea
            id={FIELD_IDS.description}
            value={values.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder="Provide a detailed breakdown of the task instructions, reference materials, and target objectives..."
            maxLength={L.descriptionMax}
            className="h-[120px] leading-[17px]!"
            invalid={Boolean(errors.description)}
          />
          <AiDraftButton
            prompt={() => projectDescriptionPrompt(values.title)}
            onDraft={(text) => update('description', text)}
          />
        </Field>

        <SkillTagsField
          skills={values.skills}
          draft={form.skillDraft}
          error={errors.skills}
          onDraftChange={form.setSkillDraft}
          onSkillsChange={(skills) => update('skills', skills)}
        />

        <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 sm:gap-6">
          <Field label="Estimated Duration" htmlFor={FIELD_IDS.durationWeeks} error={errors.durationWeeks} className="gap-2!">
            <Select
              id={FIELD_IDS.durationWeeks}
              value={String(values.durationWeeks)}
              onChange={(event) => update('durationWeeks', Number(event.target.value))}
              invalid={Boolean(errors.durationWeeks)}
            >
              {DURATION_OPTIONS.map((weeks) => (
                <option key={weeks} value={weeks}>
                  {formatWeeks(weeks)}
                </option>
              ))}
            </Select>
          </Field>
          <DeadlineField
            value={values.deadline}
            min={minDeadline()}
            error={errors.deadline}
            onChange={(deadline) => update('deadline', deadline)}
          />
        </div>

        <WorkFormatField
          value={values.workFormat}
          location={values.location}
          locationError={errors.location ?? errors.workFormat}
          onChange={(format) => update('workFormat', format)}
          onLocationChange={(location) => update('location', location)}
        />

        <PaymentField
          isPaid={values.isPaid}
          stipend={values.stipend}
          error={errors.stipend}
          onPaidChange={(isPaid) => update('isPaid', isPaid)}
          onStipendChange={(stipend) => update('stipend', stipend)}
        />

        <DeliverablesField
          deliverables={values.deliverables}
          draft={form.deliverableDraft}
          error={errors.deliverables}
          onDraftChange={form.setDeliverableDraft}
          onDeliverablesChange={(deliverables) => update('deliverables', deliverables)}
        />

        <hr className="border-line" />

        <div className="flex flex-col-reverse gap-4 sm:flex-row sm:justify-end">
          <ButtonLink to="/company" variant="secondary" size="lg" onClick={handleCancel}>
            Cancel Draft
          </ButtonLink>
          <Button type="submit" size="lg" loading={form.isPublishing}>
            Publish Project Listing
          </Button>
        </div>
      </form>

      {discardOpen && (
        <ConfirmModal
          title="Discard this draft?"
          description="Everything you entered for this listing will be lost."
          confirmLabel="Discard draft"
          cancelLabel="Keep editing"
          tone="danger"
          onConfirm={() => navigate('/company')}
          onClose={() => setDiscardOpen(false)}
        />
      )}
    </Card>
  );
}
