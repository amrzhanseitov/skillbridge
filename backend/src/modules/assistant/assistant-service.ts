import { z } from 'zod';
import type { AiConfig } from '../../config.js';
import { AppError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import type { AuthUser } from '../auth/types.js';
import type { AssistantMessage } from '../../types/api.js';

export const AssistantChatSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(20),
});

// Vercel stops the function after 30 s (vercel.json, maxDuration).
const REQUEST_TIMEOUT_MS = 25_000;
const MAX_REPLY_TOKENS = 1024;

const CompletionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
});

export const AI_NOT_CONFIGURED = 'The AI assistant is not configured on this server yet.';
export const AI_UNAVAILABLE = 'The AI assistant is unavailable right now. Please try again in a minute.';
export const AI_QUOTA_REACHED = 'The free AI limit is used up for now. Please try again later.';

const unavailable = (message: string) => new AppError(503, 'SERVICE_UNAVAILABLE', message);

const PRODUCT_FACTS = `SkillBridge facts you can rely on:
- Students apply to short micro-projects of companies (1-3 weeks), deliver the result, get a company review and verified skills in their Skill Passport.
- Marketplace has a "Recommended for you" strip; a match score above 70% means the student already has most required skills.
- A strong application motivation: why the project is interesting, a concrete example of similar work with a portfolio link, how the student will deliver on time. The Apply window has a "Draft with AI" button.
- The Skill Passport grows with every accepted project. To grow faster: finish the profile, turn on "Let companies find you" in Edit profile, complete one project per skill to prove.
- Companies publish projects in Create Project (context, exact task, deliverables, how the result is evaluated; it has a "Draft with AI" button), search students in Find Talent, keep a shortlist, compare candidates and invite them.
- Reviewing a delivery: check it against the listed deliverables; use "Request changes" with a specific list (at most 2 rounds) or accept and leave a short review, which becomes verified evidence in the student's passport.
- Every project has a chat between the company and the student; accepted work issues a public certificate.`;

/** The assistant's instructions; the role and name come from the session, never from the request body. */
export function systemPrompt(user: AuthUser): string {
  const firstName = user.fullName.trim().split(/\s+/)[0] ?? '';
  const who =
    user.role === 'company'
      ? `a company user${user.company ? ` from ${user.company.name}` : ''} who publishes projects and hires students`
      : 'a student who looks for projects and builds a Skill Passport';
  return [
    `You are SkillBridge AI, the assistant inside the SkillBridge platform. You talk to ${firstName}, ${who}.`,
    PRODUCT_FACTS,
    'You cannot see the database: never invent specific projects, students, companies, numbers or statuses.',
    "Answer in the user's language. Use plain text without Markdown. Keep answers under 120 words unless the user asks for a draft; a draft is the text alone, ready to paste.",
  ].join('\n\n');
}

/** Removes the reasoning some models (e.g. DeepSeek R1) put inside the answer. */
function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/** Sends the conversation to the configured OpenAI-compatible model and returns its answer as plain text. */
export async function askAssistant(ai: AiConfig | null, user: AuthUser, messages: readonly AssistantMessage[]): Promise<string> {
  if (!ai) throw unavailable(AI_NOT_CONFIGURED);
  let response: Response;
  try {
    response = await fetch(`${ai.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ai.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ai.model,
        max_tokens: MAX_REPLY_TOKENS,
        messages: [
          { role: 'system', content: systemPrompt(user) },
          ...messages.map(({ role, text }) => ({ role, content: text })),
        ],
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    logger.warn({ err }, 'AI provider unreachable');
    throw unavailable(AI_UNAVAILABLE);
  }

  const body: unknown = await response.json().catch(() => null);
  const parsed = CompletionSchema.safeParse(body);
  const reply = parsed.success ? stripThinking(parsed.data.choices[0]?.message.content ?? '') : '';
  if (!response.ok || !reply) {
    // The provider's error object never contains our key; log it to tell a bad model name from a quota.
    logger.warn({ status: response.status, error: (body as { error?: unknown } | null)?.error }, 'AI provider returned no answer');
    throw unavailable(response.status === 429 ? AI_QUOTA_REACHED : AI_UNAVAILABLE);
  }
  return reply;
}
