import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePageVisible } from './usePageVisible';

function Probe() {
  return <p>{usePageVisible() ? 'visible' : 'hidden'}</p>;
}

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('usePageVisible', () => {
  it('follows document.visibilityState, so polling pauses in hidden tabs', () => {
    render(<Probe />);
    expect(screen.getByText('visible')).toBeInTheDocument();
    setVisibility('hidden');
    expect(screen.getByText('hidden')).toBeInTheDocument();
    setVisibility('visible');
    expect(screen.getByText('visible')).toBeInTheDocument();
  });
});
