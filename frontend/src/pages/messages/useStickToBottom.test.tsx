import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useStickToBottom } from './useStickToBottom';

/** jsdom has no layout, so every element reports the geometry of this one fake scroll box. */
const box = { scrollTop: 0, scrollHeight: 0, clientHeight: 0 };

function Probe({ count, lastIsMine = false }: { readonly count: number; readonly lastIsMine?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useStickToBottom(ref, count, lastIsMine);
  return <div ref={ref} role="log" />;
}

function layout(scrollHeight: number, clientHeight: number) {
  box.scrollHeight = scrollHeight;
  box.clientHeight = clientHeight;
}

beforeEach(() => {
  Object.assign(box, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 });
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => box.scrollHeight);
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => box.clientHeight);
  vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(() => box.scrollTop);
  vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation((value: number) => {
    box.scrollTop = Math.max(0, Math.min(value, box.scrollHeight - box.clientHeight));
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useStickToBottom', () => {
  it('opens on the newest message even when the composer appears with the messages and shrinks the box', () => {
    layout(731, 731); // spinner fills the box
    const { rerender } = render(<Probe count={0} />);
    layout(797, 605); // messages loaded, composer and banner now take space below
    rerender(<Probe count={12} />);
    expect(box.scrollTop).toBe(797 - 605);
  });

  it('follows new messages while the reader is at the bottom', () => {
    layout(800, 600);
    const { rerender } = render(<Probe count={5} />);
    expect(box.scrollTop).toBe(200);
    layout(900, 600);
    rerender(<Probe count={6} />);
    expect(box.scrollTop).toBe(300);
  });

  it('never yanks a reader who scrolled up to older messages, unless they send a message themselves', () => {
    layout(800, 600);
    const { rerender } = render(<Probe count={5} />);
    box.scrollTop = 0;
    fireEvent.scroll(screen.getByRole('log'));

    layout(900, 600);
    rerender(<Probe count={6} />);
    expect(box.scrollTop).toBe(0);

    layout(1000, 600);
    rerender(<Probe count={7} lastIsMine />);
    expect(box.scrollTop).toBe(400);
  });
});
