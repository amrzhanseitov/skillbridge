import { useEffect } from 'react';

const APP_NAME = 'SkillBridge';

/** Sets `<title>` to "Page · SkillBridge" while the component is mounted. */
export function useDocumentTitle(title: string | undefined): void {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} — Build experience through real company projects`;
  }, [title]);
}
