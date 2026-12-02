import { useMutation } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { errorMessage } from '../../api/client';
import { assistantApi } from '../../api/endpoints';
import { Button } from '../ui/Button';

/** "Draft with AI": asks the assistant for a first version and hands it to the field. */
export function AiDraftButton({ prompt, onDraft }: { readonly prompt: () => string; readonly onDraft: (text: string) => void }) {
  const draft = useMutation({
    mutationFn: () => assistantApi.chat({ messages: [{ role: 'user', text: prompt() }] }),
    onSuccess: (text) => onDraft(text),
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Button
      variant="secondary"
      size="xs"
      loading={draft.isPending}
      onClick={() => draft.mutate()}
      icon={<Sparkles className="size-3.5" aria-hidden />}
      className="self-start"
    >
      {draft.isPending ? 'Drafting…' : 'Draft with AI'}
    </Button>
  );
}
