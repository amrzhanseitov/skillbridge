import { PageContainer } from '../../components/layout/PageContainer';
import { SearchBar } from '../../components/ui/SearchBar';
import { cn } from '../../lib/cn';
import { FIGMA_LINE_HEIGHTS } from '../../lib/figma';
import { TALENT_QUERY_MAX } from '../../lib/limits';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { InvitedPanel, useCompanyInvitations } from './InvitedPanel';
import { SearchPanel } from './SearchPanel';
import { ShortlistPanel } from './ShortlistPanel';
import { TalentTabs } from './TalentTabs';
import { useShortlistMarks } from './useShortlist';
import { useTalentUrlState } from './useTalentState';

/** Full-bleed navy hero like the marketplace, with the search bar inside it. */
function TalentHero({ q, onSearch }: { readonly q: string; readonly onSearch: (q: string) => void }) {
  return (
    <section className="w-full bg-navy">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center gap-5 px-4 py-12 text-center sm:px-8 sm:py-16 lg:px-16">
        <h1 className="w-full max-w-[900px] text-32 leading-[1.15] font-extrabold text-white sm:text-48 sm:leading-[55px]">Find verified student talent</h1>
        <p className="w-full max-w-[680px] text-16 leading-[1.5] text-muted sm:text-18">
          Search students by the skills companies verified in real projects. Shortlist them with private notes and invite
          them to your projects.
        </p>
        <SearchBar
          value={q}
          onSearch={onSearch}
          placeholder="Search by name, university or headline…"
          label="Search students"
          maxLength={TALENT_QUERY_MAX}
          className="mt-3 w-full max-w-[900px] text-left"
        />
      </div>
    </section>
  );
}

/**
 * Find Talent (`/company/talent`, company role): search, shortlist and invited tabs, all in the URL
 * (`?tab=search|shortlist|invited&q&skills&verifiedOnly&minRating&university&availableNow&forProject&sort&tag`).
 */
export function TalentPage() {
  useDocumentTitle('Find Talent');
  const { tab, state, tag, setFilter, clearAll, search, setTag } = useTalentUrlState();
  const marks = useShortlistMarks();
  const invitations = useCompanyInvitations();

  return (
    <div className={cn('flex flex-1 flex-col', FIGMA_LINE_HEIGHTS)}>
      <TalentHero q={state.q} onSearch={search} />
      <PageContainer className="flex flex-col gap-8 pt-8 pb-20">
        <TalentTabs active={tab} shortlistCount={marks.data?.length} invitedCount={invitations.data?.items.length} />
        {tab === 'search' && <SearchPanel state={state} onChange={setFilter} onClearAll={clearAll} />}
        {tab === 'shortlist' && <ShortlistPanel tag={tag} onTagChange={setTag} />}
        {tab === 'invited' && <InvitedPanel />}
      </PageContainer>
    </div>
  );
}
