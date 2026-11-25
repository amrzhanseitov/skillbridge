import type { UserRole } from '../../api/types';

/**
 * Mock AI for the presentation: keyword rules with canned answers, no model behind it.
 * shortcut: no real LLM, replace `mockReply` with an API call once a model is connected.
 */
export interface AssistantContext {
  readonly role: UserRole | undefined;
  readonly firstName: string | undefined;
}

interface Rule {
  readonly keywords: readonly string[];
  readonly reply: (ctx: AssistantContext) => string;
}

const RULES: readonly Rule[] = [
  {
    keywords: ['find project', 'which project', 'recommend', 'suitable', 'подбери', 'проект'],
    reply: () =>
      'Based on your skills I would start with the "Recommended for you" strip in the Marketplace. ' +
      'Projects with a match score above 70% are your best bet: you already have most of the required skills. ' +
      'Tip: short 1–2 week projects get accepted faster.',
  },
  {
    keywords: ['motivation', 'apply', 'cover', 'мотивац', 'отклик'],
    reply: () =>
      'A strong motivation has three parts: 1) one line about why this project interests you, ' +
      '2) a concrete example of similar work (link your portfolio), 3) how you plan to deliver in time. ' +
      'Use the "Draft with AI" button in the Apply window and edit the result in your own words.',
  },
  {
    keywords: ['passport', 'skill', 'навык', 'паспорт'],
    reply: () =>
      'Your Skill Passport grows with every accepted project: each one adds verified skills and a company review. ' +
      'To grow faster, finish your profile, turn on "Let companies find you" and complete one project per skill you want to prove.',
  },
  {
    keywords: ['describe', 'description', 'create project', 'publish', 'описан', 'создать'],
    reply: () =>
      'A good micro-project fits in 1–3 weeks and has one clear outcome. Describe the context, the exact task, ' +
      'the deliverables (e.g. "Figma file + short report") and how you will evaluate the result. ' +
      'In Create Project, the "Draft with AI" button writes a first version from your title.',
  },
  {
    keywords: ['candidate', 'talent', 'student', 'who', 'кандидат', 'студент'],
    reply: () =>
      'Open Find Talent and filter by the skills of your project. I would shortlist students with verified evidence ' +
      'in those skills and a rating of 4.5+, then use Compare to see them side by side before inviting.',
  },
  {
    keywords: ['review', 'deliverable', 'feedback', 'отзыв', 'сдач'],
    reply: () =>
      'When reviewing a delivery, check it against the listed deliverables first. If something is missing, use ' +
      '"Request changes" with a specific list; if it is good, accept it and leave a short review: it becomes ' +
      "verified evidence in the student's passport.",
  },
  {
    keywords: ['hello', 'привет'],
    reply: (ctx) => `Hi${ctx.firstName ? `, ${ctx.firstName}` : ''}! Ask me about projects, applications, skills or the Skill Passport.`,
  },
];

export function suggestionsFor(role: UserRole | undefined): readonly string[] {
  if (role === 'company') return ['How do I describe a project?', 'Which candidates should I invite?', 'How do I review a delivery?'];
  return ['Which project should I pick?', 'Help me write a motivation', 'How do I grow my Skill Passport?'];
}

export function mockReply(question: string, ctx: AssistantContext): string {
  const text = question.toLowerCase();
  const rule = RULES.find(({ keywords }) => keywords.some((word) => text.includes(word)));
  if (rule) return rule.reply(ctx);
  return ctx.role === 'company'
    ? 'I can help you write project descriptions, pick candidates and review deliveries. Try one of the suggestions below.'
    : 'I can help you pick projects, write an application and grow your Skill Passport. Try one of the suggestions below.';
}

/** Template drafts for the "Draft with AI" buttons. */
export function draftMotivation(projectTitle: string, companyName: string): string {
  return (
    `I'd love to work on "${projectTitle}" because it matches the skills I'm building right now. ` +
    `I have done similar tasks in my study projects and can share examples from my portfolio. ` +
    `I'll keep ${companyName} updated during the work and deliver a clean, documented result before the deadline.`
  );
}

export function draftProjectDescription(title: string): string {
  const topic = title.trim() || 'this task';
  return (
    `Context: we are a small team and need help with ${topic}.\n\n` +
    'Task: study the current state, propose a solution and implement it within the agreed time.\n\n' +
    'Deliverables: the finished work (files or a link) and a short report with the decisions you made.\n\n' +
    'How we evaluate: completeness against the deliverables, quality of the result and clear communication.'
  );
}
