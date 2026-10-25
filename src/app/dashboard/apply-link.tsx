"use client";

import { useSyncExternalStore } from "react";
import { applyUrl } from "@/lib/origin";

const subscribe = () => () => {};

// The browser always knows the address it used to reach the app. The server does not: after a server-action redirect it
// renders with its own internal hostname. A configured public origin, when there is one, wins.
export function ApplyLink({ slug, origin }: { slug: string; origin?: string }) {
  const browserOrigin = useSyncExternalStore(
    subscribe,
    () => window.location.origin,
    () => "",
  );
  return <input readOnly value={applyUrl(origin ?? (browserOrigin || undefined), slug)} aria-label="Your application link" />;
}
