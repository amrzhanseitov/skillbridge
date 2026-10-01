import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

const NEAR_BOTTOM_PX = 120;

const distanceFromBottom = (element: HTMLElement): number =>
  element.scrollHeight - element.scrollTop - element.clientHeight;

/**
 * Keeps a scroll container pinned to the newest message: on first render, after you send, and when new messages
 * arrive while you were already near the bottom (reading older messages is never interrupted).
 * "Near the bottom" is remembered from the reader's last scroll, so the box shrinking when the composer appears
 * does not count as having scrolled away.
 */
export function useStickToBottom(ref: RefObject<HTMLElement | null>, count: number, lastIsMine: boolean): void {
  const pinned = useRef(true);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onScroll = () => {
      pinned.current = distanceFromBottom(element) < NEAR_BOTTOM_PX;
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => element.removeEventListener('scroll', onScroll);
  }, [ref]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || !(pinned.current || lastIsMine)) return;
    element.scrollTop = element.scrollHeight;
    pinned.current = true;
  }, [ref, count, lastIsMine]);
}
