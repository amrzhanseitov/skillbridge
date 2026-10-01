import { Tag } from '../../../components/ui/Badges';
import { cn } from '../../../lib/cn';

interface SkillTagListProps {
  readonly skills: readonly string[];
  /** Show at most this many tags followed by a "+N" tag. */
  readonly max?: number;
  readonly label?: string;
  readonly className?: string;
}

/** Wrapping row of skill tags (6px gap like the applicant cards in Figma). */
export function SkillTagList({ skills, max, label = 'Skills', className }: SkillTagListProps) {
  if (skills.length === 0) return null;
  const visible = max === undefined ? skills : skills.slice(0, max);
  const hidden = skills.slice(visible.length);
  return (
    <ul aria-label={label} className={cn('flex flex-wrap gap-1.5', className)}>
      {visible.map((skill) => (
        <li key={skill}>
          <Tag>{skill}</Tag>
        </li>
      ))}
      {hidden.length > 0 && (
        <li title={hidden.join(', ')}>
          <Tag>
            <span aria-hidden>+{hidden.length}</span>
            <span className="sr-only">and {hidden.join(', ')}</span>
          </Tag>
        </li>
      )}
    </ul>
  );
}
