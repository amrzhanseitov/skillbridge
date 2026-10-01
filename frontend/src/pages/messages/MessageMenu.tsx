import { Ban, EllipsisVertical, Flag } from 'lucide-react';
import type { ReactNode } from 'react';
import { Popover } from '../../components/ui/Popover';
import { cn } from '../../lib/cn';

interface MessageMenuProps {
  readonly onReport: () => void;
  /** Students only: "Block {Company}". */
  readonly blockLabel?: string;
  readonly onBlock?: () => void;
  /** Opens upwards for the last messages, so the menu is not cut off at the bottom of the list. */
  readonly side?: 'top' | 'bottom';
}

interface MenuItemProps {
  readonly icon: ReactNode;
  readonly label: string;
  readonly danger?: boolean;
  readonly onSelect: () => void;
}

function MenuItem({ icon, label, danger = false, onSelect }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-14 font-medium hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-none',
        danger ? 'text-danger-ink' : 'text-ink',
      )}
    >
      {icon}
      {label}
    </button>
  );
}

/** Per-message kebab (only on the other side's messages): Report, and Block for students. */
export function MessageMenu({ onReport, blockLabel, onBlock, side = 'bottom' }: MessageMenuProps) {
  return (
    <Popover
      label="Message options"
      align="end"
      side={side}
      panelClassName="w-[200px] p-1.5"
      className="shrink-0"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label="Message options"
          className="rounded-md p-1.5 text-muted transition-opacity hover:bg-subtle hover:text-navy focus-visible:opacity-100 aria-expanded:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <EllipsisVertical className="size-4" aria-hidden />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem
            icon={<Flag className="size-4" aria-hidden />}
            label="Report message"
            onSelect={() => {
              close();
              onReport();
            }}
          />
          {onBlock && blockLabel && (
            <MenuItem
              icon={<Ban className="size-4" aria-hidden />}
              label={blockLabel}
              danger
              onSelect={() => {
                close();
                onBlock();
              }}
            />
          )}
        </>
      )}
    </Popover>
  );
}
