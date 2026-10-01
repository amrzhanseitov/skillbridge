import { useCallback, useState } from 'react';
import { isApiError } from '../../api/client';
import type { FieldIssue } from '../../api/types';

type ErrorMap<F extends string> = Partial<Record<F, string>>;

export interface ServerFieldErrors<F extends string> {
  /** Server messages for fields the user has not edited since the error arrived. */
  readonly errors: ErrorMap<F>;
  /** Call when a field changes so its (now stale) server message disappears. */
  readonly markEdited: (field: F) => void;
}

/** Maps an `ApiError`'s field issues onto form fields and hides each message once that field is edited. */
export function useServerFieldErrors<F extends string>(
  error: unknown,
  mapIssues: (details: readonly FieldIssue[]) => ErrorMap<F>,
): ServerFieldErrors<F> {
  const [source, setSource] = useState<unknown>(error);
  const [edited, setEdited] = useState<readonly F[]>([]);
  if (source !== error) {
    // A new error arrived: show all of its messages again (derived-state reset during render).
    setSource(error);
    setEdited([]);
  }
  const all: ErrorMap<F> = isApiError(error) ? mapIssues(error.details) : {};
  const errors = Object.fromEntries(
    Object.entries(all).filter(([field]) => !edited.includes(field as F)),
  ) as ErrorMap<F>;
  const markEdited = useCallback(
    (field: F) => setEdited((list) => (list.includes(field) ? list : [...list, field])),
    [],
  );
  return { errors, markEdited };
}
