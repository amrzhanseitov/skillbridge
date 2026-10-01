/** True for absolute http(s) URLs with a host — the same rule the API enforces for links. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** The normalised href when `value` is a safe http(s) link, otherwise null (never render javascript:/data: links). */
export function safeHttpUrl(value: string): string | null {
  return isHttpUrl(value) ? new URL(value).href : null;
}
