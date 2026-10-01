import { ChevronDown } from 'lucide-react';
import { useId } from 'react';
import type { ProjectSort } from '../../api/types';
import { SORT_OPTIONS } from './filters';

interface SortSelectProps {
  readonly value: ProjectSort;
  readonly onChange: (sort: ProjectSort) => void;
}

/** "Sort by: Newest / Closing soon", a native select drawn like the Figma filter chips (37px, radius 8, 14/500). */
export function SortSelect({ value, onChange }: SortSelectProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-14 whitespace-nowrap text-body">
        Sort by
      </label>
      <div className="relative flex items-center">
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(SORT_OPTIONS.find((option) => option.value === event.target.value)?.value ?? 'newest')}
          className="h-[37px] cursor-pointer appearance-none rounded-lg border border-line bg-white pr-9 pl-[15px] text-14 font-medium text-navy transition-colors outline-none hover:bg-subtle focus-visible:border-navy focus-visible:ring-[3px] focus-visible:ring-navy/10"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={14} nonScalingStroke className="pointer-events-none absolute right-[13px] text-body" aria-hidden />
      </div>
    </div>
  );
}
