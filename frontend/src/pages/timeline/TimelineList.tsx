import type { ApplicationEvent, UserRole } from '../../api/types';
import { PlainText } from '../../components/ui/PlainText';
import { cn } from '../../lib/cn';
import { actorLabel, EVENT_META, eventTime, TONE_CLASSES } from './timelineEvents';

interface TimelineListProps {
  /** Oldest first, as the API returns them. */
  readonly events: readonly ApplicationEvent[];
  readonly viewerRole: UserRole | null;
}

/**
 * Vertical timeline: a 32px icon bubble per event on a 2px rail, the event title (14/600 navy), then
 * actor · relative time · absolute time (12px muted) and the note, if any, as plain text in a soft box.
 */
export function TimelineList({ events, viewerRole }: TimelineListProps) {
  return (
    <ol className="flex flex-col">
      {events.map((event, index) => (
        <TimelineItem key={event.id} event={event} viewerRole={viewerRole} last={index === events.length - 1} />
      ))}
    </ol>
  );
}

interface TimelineItemProps {
  readonly event: ApplicationEvent;
  readonly viewerRole: UserRole | null;
  readonly last: boolean;
}

function TimelineItem({ event, viewerRole, last }: TimelineItemProps) {
  const meta = EVENT_META[event.type];
  const Icon = meta.icon;
  const actor = actorLabel(event.actorRole, viewerRole);
  const time = eventTime(event.createdAt);
  return (
    <li className="relative flex gap-3.5">
      {!last && <span aria-hidden className="absolute top-9 bottom-1 left-[15px] w-0.5 rounded-full bg-line" />}
      <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', TONE_CLASSES[meta.tone])}>
        <Icon size={16} nonScalingStroke aria-hidden />
      </span>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1 pt-[7px]', last ? 'pb-1' : 'pb-6')}>
        <h3 className="text-14 leading-[17px] font-semibold text-navy">{meta.label}</h3>
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-12 leading-[15px] text-muted">
          {actor && (
            <>
              <span className="font-semibold text-body">{actor}</span>
              <span aria-hidden>·</span>
            </>
          )}
          {time.relative && (
            <>
              <span>{time.relative}</span>
              <span aria-hidden>·</span>
            </>
          )}
          <time dateTime={event.createdAt}>{time.absolute}</time>
        </p>
        {event.note && (
          <PlainText as="p" text={event.note} className="mt-1.5 rounded-lg bg-page px-3 py-2 text-13 leading-[1.5] text-ink" />
        )}
      </div>
    </li>
  );
}
