import type { UserRole } from '../../api/types';

/** Quick questions under the chat input. */
export function suggestionsFor(role: UserRole | undefined): readonly string[] {
  if (role === 'company') return ['How do I describe a project?', 'Which candidates should I invite?', 'How do I review a delivery?'];
  return ['Which project should I pick?', 'Help me write a motivation', 'How do I grow my Skill Passport?'];
}

/** Requests behind the "Draft with AI" buttons; the server adds who is asking and the product facts. */
export function motivationPrompt(projectTitle: string, companyName: string): string {
  return (
    `Draft my application motivation for the project "${projectTitle}" by ${companyName}: 3-4 sentences in first person, in English. ` +
    'Say why the project interests me, what similar work I can show from my portfolio and how I will deliver on time.'
  );
}

export function projectDescriptionPrompt(title: string): string {
  const topic = title.trim() || 'a small task for a student';
  return (
    `Draft a micro-project description for "${topic}" in English, under 1500 characters, as four short paragraphs ` +
    'that start with "Context:", "Task:", "Deliverables:" and "How we evaluate:".'
  );
}
