import type { WorkFormat } from '../../../api/types';
import { Field, TextInput } from '../../../components/ui/FormControls';
import { FIELD_IDS, radioId } from './fieldIds';
import { PROJECT_LIMITS } from './projectForm';

const LOCATION_INPUT_ID = FIELD_IDS.location;

const OPTIONS: ReadonlyArray<{ readonly value: WorkFormat; readonly label: string }> = [
  { value: 'remote', label: 'Remote Only' },
  { value: 'onsite', label: 'On-site / Office' },
  { value: 'hybrid', label: 'Hybrid' },
];

/** Figma radio: 18px circle, 1px #E2E8F0 border; selected = 5px navy border around a white dot. */
const RADIO =
  'size-[18px] shrink-0 cursor-pointer appearance-none rounded-full border border-line bg-white transition-[border-color,border-width] duration-150 checked:border-[5px] checked:border-navy';

interface WorkFormatFieldProps {
  readonly value: WorkFormat;
  readonly location: string;
  readonly locationError?: string;
  readonly onChange: (value: WorkFormat) => void;
  readonly onLocationChange: (value: string) => void;
}

export function WorkFormatField({ value, location, locationError, onChange, onLocationChange }: WorkFormatFieldProps) {
  return (
    <div className="flex flex-col gap-3">
      <span id="project-format-label" className="text-14 font-semibold text-navy">
        Work Format
      </span>
      <div role="radiogroup" aria-labelledby="project-format-label" className="flex flex-wrap gap-x-6 gap-y-3">
        {OPTIONS.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-2 text-14 text-ink">
            <input
              id={radioId(option.value)}
              type="radio"
              name="workFormat"
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className={RADIO}
            />
            {option.label}
          </label>
        ))}
      </div>
      {value !== 'remote' && (
        <Field
          label="Office location"
          htmlFor={LOCATION_INPUT_ID}
          error={locationError}
          hint="Shown on the listing, e.g. “Hybrid (SF)”."
          className="mt-1 gap-2! sm:max-w-[308px]"
        >
          <TextInput
            id={LOCATION_INPUT_ID}
            value={location}
            onChange={(event) => onLocationChange(event.target.value)}
            placeholder="e.g. San Francisco, CA"
            maxLength={PROJECT_LIMITS.locationMax}
            autoComplete="off"
            invalid={Boolean(locationError)}
          />
        </Field>
      )}
    </div>
  );
}
