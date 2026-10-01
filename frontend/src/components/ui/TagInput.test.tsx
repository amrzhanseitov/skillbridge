import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TagInput } from './TagInput';

function Harness({ initial = [] }: { readonly initial?: readonly string[] }) {
  const [tags, setTags] = useState<readonly string[]>(initial);
  return (
    <>
      <label htmlFor="tags">Tags</label>
      <TagInput id="tags" value={tags} onChange={setTags} max={3} maxLength={10} suggestions={['frontend', 'dataviz']} />
      <output data-testid="tags">{tags.join('|')}</output>
    </>
  );
}

describe('TagInput', () => {
  it('adds trimmed tags on Enter and comma, and on blur', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('Tags');
    await user.type(input, '  data   viz {Enter}');
    await user.type(input, 'frontend,');
    await user.type(input, 'alumni');
    await user.tab();
    expect(screen.getByTestId('tags')).toHaveTextContent('data viz|frontend|alumni');
  });

  it('rejects duplicates (ignoring case), long tags and more than the max', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['Frontend']} />);
    const input = screen.getByLabelText('Tags');
    await user.type(input, 'frontend{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('“Frontend” is already added');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    await user.clear(input);
    await user.type(input, 'way-too-long-tag{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('A tag can be up to 10 characters');

    await user.clear(input);
    await user.type(input, 'a{Enter}b{Enter}c{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('You can add up to 3 tags');
    expect(screen.getByTestId('tags')).toHaveTextContent('Frontend|a|b');
  });

  it('removes tags with their button and with Backspace in an empty input', async () => {
    const user = userEvent.setup();
    render(<Harness initial={['frontend', 'dataviz', 'alumni']} />);
    await user.click(screen.getByRole('button', { name: 'Remove tag dataviz' }));
    expect(screen.getByTestId('tags')).toHaveTextContent('frontend|alumni');
    await user.click(screen.getByLabelText('Tags'));
    await user.keyboard('{Backspace}');
    expect(screen.getByTestId('tags')).toHaveTextContent('frontend');
  });
});
