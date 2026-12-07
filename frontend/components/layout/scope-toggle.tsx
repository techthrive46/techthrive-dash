"use client";

import { useCurrentUser } from "@/lib/queries";
import type { ListScope } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSyncExternalStore } from "react";

// Kept outside the pages so the choice survives opening an item and coming back.
let storedScope: ListScope = "mine";
const listeners = new Set<() => void>();

function setStoredScope(scope: ListScope) {
  storedScope = scope;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Which items a list page shows. Only admins can pick "all". */
export function useListScope(): ListScope {
  const { data: me } = useCurrentUser();
  const scope = useSyncExternalStore<ListScope>(
    subscribe,
    () => storedScope,
    () => "mine",
  );
  return me?.is_staff ? scope : "mine";
}

const OPTIONS: { scope: ListScope; label: string }[] = [
  { scope: "mine", label: "Mine" },
  { scope: "all", label: "Everyone" },
];

/** Lets admins switch a list to everyone's items. Hidden for other users. */
export function ScopeToggle() {
  const { data: me } = useCurrentUser();
  const current = useListScope();
  if (!me?.is_staff) return null;

  return (
    <div role="group" aria-label="Whose items to show" className="flex gap-1.5">
      {OPTIONS.map(({ scope, label }) => (
        <button
          key={scope}
          type="button"
          aria-pressed={current === scope}
          onClick={() => setStoredScope(scope)}
          className={cn(
            "chip",
            current === scope &&
              "border-transparent bg-[var(--ink)] text-[var(--ink-fg)] hover:text-[var(--ink-fg)]",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
