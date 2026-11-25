import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../ui/Button';

const DRAFT_MS = 800;

/** Mock "Draft with AI": waits a moment, then hands a template text to the field. */
export function AiDraftButton({ draft, onDraft }: { readonly draft: () => string; readonly onDraft: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const run = () => {
    setBusy(true);
    timer.current = window.setTimeout(() => {
      onDraft(draft());
      setBusy(false);
    }, DRAFT_MS);
  };

  return (
    <Button variant="secondary" size="xs" loading={busy} onClick={run} icon={<Sparkles className="size-3.5" aria-hidden />} className="self-start">
      {busy ? 'Drafting…' : 'Draft with AI'}
    </Button>
  );
}
