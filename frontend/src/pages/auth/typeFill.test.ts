import { afterEach, describe, expect, it, vi } from 'vitest';
import { typeFill } from './typeFill';

type Field = 'email' | 'password';

function recorder() {
  const writes: string[] = [];
  const fields: (Field | null)[] = [];
  return {
    writes,
    fields,
    write: (field: Field, value: string) => writes.push(`${field}=${value}`),
    onField: (field: Field | null) => fields.push(field),
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('typeFill', () => {
  it('types each value one character at a time, field by field', async () => {
    vi.useFakeTimers();
    const r = recorder();
    const done = typeFill<Field>(
      [
        { field: 'email', value: 'ab' },
        { field: 'password', value: 'x' },
      ],
      r.write,
      { signal: new AbortController().signal, onField: r.onField, charMs: 10, fieldPauseMs: 50 },
    );

    expect(r.writes).toEqual(['email=a']);
    await vi.runAllTimersAsync();
    await done;

    expect(r.writes).toEqual(['email=a', 'email=ab', 'password=x']);
    expect(r.fields).toEqual(['email', 'password', null]);
  });

  it('stops typing when aborted', async () => {
    vi.useFakeTimers();
    const r = recorder();
    const controller = new AbortController();
    const done = typeFill<Field>([{ field: 'email', value: 'abcdef' }], r.write, { signal: controller.signal, charMs: 10 });
    const outcome = expect(done).rejects.toBeDefined();

    await vi.advanceTimersByTimeAsync(15);
    controller.abort();
    await outcome;
    await vi.runAllTimersAsync();

    expect(r.writes).toEqual(['email=a', 'email=ab']);
  });

  it('writes whole values at once under reduced motion', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    const r = recorder();

    await typeFill<Field>([{ field: 'email', value: 'hello' }], r.write, { signal: new AbortController().signal });

    expect(r.writes).toEqual(['email=hello']);
  });
});
