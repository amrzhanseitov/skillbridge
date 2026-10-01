import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlainText, USER_LINK_REL } from './PlainText';

describe('PlainText', () => {
  it('renders user text as text, never as HTML', () => {
    const { container } = render(<PlainText text={'<img src=x onerror=alert(1)> <b>bold</b>'} />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)> <b>bold</b>')).toBeInTheDocument();
  });

  it('links only http(s) URLs, opening them safely in a new tab', () => {
    render(<PlainText as="p" text="Map: https://example.com/emily-process-map — or javascript:alert(1)" />);
    const link = screen.getByRole('link', { name: 'https://example.com/emily-process-map' });
    expect(link).toHaveAttribute('href', 'https://example.com/emily-process-map');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', USER_LINK_REL);
    expect(USER_LINK_REL).toBe('noopener noreferrer nofollow ugc');
    expect(screen.getAllByRole('link')).toHaveLength(1);
  });

  it('keeps line breaks and strips bidi overrides', () => {
    const { container } = render(<PlainText as="div" text={'Line one\nLine ‮two'} className="text-14" />);
    const element = container.firstElementChild;
    expect(element?.tagName).toBe('DIV');
    expect(element).toHaveClass('whitespace-pre-line', 'break-words', 'text-14');
    expect(element?.textContent).toBe('Line one\nLine two');
  });
});
