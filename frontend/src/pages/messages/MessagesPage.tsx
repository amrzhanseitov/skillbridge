import { MessagesSquare } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../../auth/useAuth';
import { PageContainer } from '../../components/layout/PageContainer';
import { ButtonLink } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/PageState';
import { cn } from '../../lib/cn';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { ConversationPane } from './ConversationPane';
import { ThreadList } from './ThreadList';
import { parseApplicationParam } from './threadMessages';
import { useThreadList } from './useThreadList';

function NoConversations({ role }: { readonly role: 'student' | 'company' }) {
  return (
    <Card>
      <EmptyState
        icon={<MessagesSquare className="size-6" aria-hidden />}
        title="No messages yet"
        description={
          role === 'student'
            ? 'Conversations with companies about your applications show up here. Use "Message" on My Projects to ask about a brief.'
            : 'Conversations with applicants show up here. Use "Message" on an applicant card to start one.'
        }
        action={
          role === 'student' ? (
            <ButtonLink to="/my-projects" variant="outline" size="md">
              Go to My Projects
            </ButtonLink>
          ) : (
            <ButtonLink to="/company" variant="outline" size="md">
              Open Company Console
            </ButtonLink>
          )
        }
      />
    </Card>
  );
}

function SelectPrompt() {
  return (
    <EmptyState
      icon={<MessagesSquare className="size-6" aria-hidden />}
      title="Select a conversation"
      description="Pick a thread on the left to read and reply."
      className="flex-1"
    />
  );
}

/**
 * Messages inbox (`/messages`, both roles): the thread list and the selected conversation (`?application=<id>`).
 * Side by side from `lg`; below it the list, then the thread full width with a way back.
 */
export function MessagesPage() {
  useDocumentTitle('Messages');
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const selectedId = parseApplicationParam(searchParams.get('application'));
  const threads = useThreadList();
  const role = user?.role ?? 'student';
  const empty = threads.data?.items.length === 0 && selectedId === null;

  return (
    <PageContainer className={cn('flex flex-col gap-6 pt-8 pb-10 lg:pt-12', selectedId && 'max-lg:py-4')}>
      <h1 className={cn('text-28 leading-[34px] font-extrabold text-navy', selectedId && 'max-lg:sr-only')}>Messages</h1>
      {empty ? (
        <NoConversations role={role} />
      ) : (
        <Card
          className={cn(
            'flex overflow-hidden lg:grid lg:h-[calc(100dvh-218px)] lg:min-h-[560px] lg:grid-cols-[360px_minmax(0,1fr)]',
            selectedId && 'h-[calc(100dvh-104px)] min-h-[480px]',
          )}
        >
          <div
            className={cn(
              'min-h-0 w-full flex-col border-line lg:flex lg:border-r',
              selectedId ? 'hidden' : 'flex',
            )}
          >
            <ThreadList query={threads} selectedId={selectedId} />
          </div>
          <div className={cn('min-h-0 w-full min-w-0 flex-col lg:flex', selectedId ? 'flex' : 'hidden')}>
            {selectedId ? (
              <ConversationPane key={selectedId} applicationId={selectedId} viewerRole={role} />
            ) : (
              <SelectPrompt />
            )}
          </div>
        </Card>
      )}
    </PageContainer>
  );
}
