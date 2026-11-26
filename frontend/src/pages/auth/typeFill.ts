import { useCallback, useEffect, useRef, useState } from 'react';

/** "Fill test data": each value is typed into its field one character at a time. */
export interface TypeStep<F extends string> {
  readonly field: F;
  readonly value: string;
}

interface TypeFillOptions<F extends string> {
  readonly signal: AbortSignal;
  readonly onField?: (field: F | null) => void;
  readonly charMs?: number;
  readonly fieldPauseMs?: number;
}

export function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), reject(signal.reason)), { once: true });
  });
}

/** Rejects with the abort reason if `signal` fires; writes everything at once under reduced motion. */
export async function typeFill<F extends string>(
  steps: readonly TypeStep<F>[],
  write: (field: F, value: string) => void,
  { signal, onField, charMs = 28, fieldPauseMs = 180 }: TypeFillOptions<F>,
): Promise<void> {
  const instant = prefersReducedMotion();
  for (const { field, value } of steps) {
    onField?.(field);
    if (instant) {
      write(field, value);
      continue;
    }
    for (let length = 1; length <= value.length; length += 1) {
      write(field, value.slice(0, length));
      await wait(charMs, signal);
    }
    await wait(fieldPauseMs, signal);
  }
  onField?.(null);
}

/** `run` resolves `true` when typing finished, `false` when it was cut short (new run or unmount). */
export function useTypeFill<F extends string>() {
  const [active, setActive] = useState<F | null>(null);
  const [typing, setTyping] = useState(false);
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => current.current?.abort(), []);

  const run = useCallback(async (steps: readonly TypeStep<F>[], write: (field: F, value: string) => void) => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setTyping(true);
    try {
      await typeFill(steps, write, { signal: controller.signal, onField: setActive });
      return true;
    } catch (error) {
      if (controller.signal.aborted) return false;
      throw error;
    } finally {
      if (current.current === controller) {
        setTyping(false);
        setActive(null);
      }
    }
  }, []);

  return { run, active, typing };
}

/** Same ring as a focused control, so the field being typed into is easy to follow. */
export const TYPING_FIELD = 'border-navy ring-[3px] ring-navy/10';
