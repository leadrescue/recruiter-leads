// The public address people use to reach the app, from a PUBLIC_ORIGIN setting such as https://apply.example.com.
export function configuredOrigin(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

export function applyUrl(origin: string | undefined, slug: string): string {
  return `${origin ?? ""}/apply/${encodeURIComponent(slug)}`;
}
