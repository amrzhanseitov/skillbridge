import { useState } from 'react';
import { toast } from 'sonner';
import { errorMessage } from '../../../api/client';
import type { StudentVisibility, UpdateVisibilityInput } from '../../../api/types';
import { Switch } from '../../../components/ui/Switch';
import { useUpdateVisibility } from '../useVisibility';
import { withPendingChanges } from '../visibility';
import { AvailabilityFields } from './AvailabilityFields';
import { BlockedCompanies } from './BlockedCompanies';
import { FormSection } from './FormSection';
import { VisibilityChoice } from './VisibilityChoice';

/** The success toast for each kind of change. */
function successMessage(input: UpdateVisibilityInput): string {
  if (input.discoverable !== undefined) {
    return input.discoverable ? 'Companies can now find you and invite you to projects' : 'Companies can no longer find you';
  }
  if (input.profileVisibility !== undefined) {
    return input.profileVisibility === 'private'
      ? 'Only you and companies you work with can see your profile now'
      : 'Everyone can see your profile now';
  }
  if (input.showGpa !== undefined) return input.showGpa ? 'Your GPA is visible' : 'Your GPA is hidden';
  return 'Availability saved';
}

function DiscoverableHelp({ isPrivate }: { readonly isPrivate: boolean }) {
  return (
    <>
      Anyone with a company account can find you and invite you to their projects. They see your name, photo, headline,
      university, skills and verified skills — never your email.
      {isPrivate && <span className="mt-1 block font-medium text-warning-ink">Set your profile to Everyone to turn this on.</span>}
    </>
  );
}

const DIVIDER = <div className="h-px bg-line" aria-hidden />;

/**
 * Saves one change at a time. `visibility` shows the requested value from the click until the save settles; it is
 * kept in local state set in the same event, because the mutation's own pending state reaches React a tick later
 * and a controlled radio or switch would flick back to the stored value in between. Once the save settles the
 * stored values win again, so a failed save reverts on its own.
 */
function useVisibilitySave(stored: StudentVisibility) {
  const update = useUpdateVisibility();
  const [requested, setRequested] = useState<UpdateVisibilityInput | undefined>(undefined);
  const save = (input: UpdateVisibilityInput) => {
    setRequested(input);
    update.mutate(input, {
      onSuccess: () => toast.success(successMessage(input)),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => setRequested(undefined),
    });
  };
  return { visibility: withPendingChanges(stored, requested), saving: requested !== undefined || update.isPending, save };
}

/**
 * Edit profile → "Visibility & availability" (`#visibility`, focused from the hash). Its own white sheet: every
 * control saves right away through PATCH /api/me/visibility (the profile form below keeps its Save button).
 */
export function VisibilitySection({ visibility: stored }: { readonly visibility: StudentVisibility }) {
  const { visibility, saving, save } = useVisibilitySave(stored);
  const isPrivate = visibility.profileVisibility === 'private';

  return (
    <div className="rounded-xl border border-line bg-white p-6 shadow-card sm:p-10">
      <FormSection
        id="visibility"
        first
        title="Visibility & availability"
        description="Choose who can see your profile and whether companies can invite you. Changes are saved right away."
      >
        <Switch
          id="discoverable"
          checked={visibility.discoverable}
          disabled={saving || isPrivate}
          onChange={(discoverable) => save({ discoverable })}
          label="Let companies find me and invite me to projects"
          description={<DiscoverableHelp isPrivate={isPrivate} />}
        />
        {DIVIDER}
        <VisibilityChoice
          value={visibility.profileVisibility}
          disabled={saving}
          onChange={(profileVisibility) => save({ profileVisibility })}
        />
        <Switch
          id="showGpa"
          checked={visibility.showGpa}
          disabled={saving}
          onChange={(showGpa) => save({ showGpa })}
          label="Show my GPA"
          description="When it's off, only you can see your GPA."
        />
        {DIVIDER}
        <AvailabilityFields availability={visibility.availability} disabled={saving} onSave={save} />
        {DIVIDER}
        <BlockedCompanies companies={visibility.blockedCompanies} />
      </FormSection>
    </div>
  );
}
