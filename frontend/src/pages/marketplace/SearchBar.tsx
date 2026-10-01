import { SearchBar as SharedSearchBar } from '../../components/ui/SearchBar';
import { MAX_QUERY_LENGTH } from './filters';

interface SearchBarProps {
  readonly value: string;
  readonly onSearch: (query: string) => void;
}

/** Moved to `components/ui/SearchBar`; this wrapper keeps the marketplace placeholder, label and limit. */
export function SearchBar(props: SearchBarProps) {
  return (
    <SharedSearchBar
      {...props}
      placeholder="Search for projects, companies, or specific technologies..."
      label="Search projects"
      maxLength={MAX_QUERY_LENGTH}
    />
  );
}
