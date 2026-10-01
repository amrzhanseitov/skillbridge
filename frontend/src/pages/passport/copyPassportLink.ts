import { toast } from 'sonner';

/** Absolute URL of a student's public passport, e.g. http://localhost:5173/students/<id>/passport. */
export function publicPassportUrl(studentId: string, origin: string = window.location.origin): string {
  return `${origin}/students/${encodeURIComponent(studentId)}/passport`;
}

/** Copies the public passport URL; if the Clipboard API is unavailable or denied, shows the URL for manual copying. */
export async function copyPassportLink(studentId: string): Promise<void> {
  const url = publicPassportUrl(studentId);
  try {
    await navigator.clipboard.writeText(url);
    toast.success('Passport link copied');
  } catch {
    toast.error('Could not copy the link', { description: url });
  }
}
