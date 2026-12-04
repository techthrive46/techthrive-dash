import { cn } from "@/lib/utils";
import Link from "next/link";

const STEPS = [
  { label: "Account created", detail: "Your sign-up was received.", state: "done" },
  { label: "Admin review", detail: "An admin has been notified.", state: "current" },
  { label: "Sign in", detail: "Available once you're approved.", state: "upcoming" },
] as const;

/** Shown instead of the form when an account exists but an admin hasn't approved it yet. */
export function AwaitingApprovalCard({
  email,
  title = "You're on the list",
  onBack,
}: {
  email: string | null;
  title?: string;
  /** Go back to the form; without it the button links to /login. */
  onBack?: () => void;
}) {
  const backClass =
    "inline-flex h-11 w-full items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface)] text-sm font-medium text-[var(--foreground)] transition-colors hover:bg-[var(--surface-hover)]";

  return (
    <div>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--tint-blue)] text-[var(--tint-blue-fg)]">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      </span>
      <h1 className="mt-5 text-[28px] font-semibold leading-tight tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
        {email ? (
          <>
            <span className="font-medium text-[var(--foreground)]">{email}</span> is waiting for an
            admin to approve it.
          </>
        ) : (
          "Your account is waiting for an admin to approve it."
        )}{" "}
        Come back and sign in once it&apos;s approved.
      </p>

      <ol className="panel mt-7 space-y-0 p-5">
        {STEPS.map((step, index) => (
          <li key={step.label} className="relative flex gap-3.5 pb-5 last:pb-0">
            {index < STEPS.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[11px] top-7 h-[calc(100%-1.75rem)] w-px",
                  step.state === "done" ? "bg-emerald-500/50" : "bg-[var(--border-strong)]",
                )}
              />
            )}
            <StepDot state={step.state} />
            <div className="pt-0.5">
              <p
                className={cn(
                  "text-sm font-medium",
                  step.state === "upcoming" ? "text-[var(--muted)]" : "text-[var(--foreground)]",
                )}
              >
                {step.label}
              </p>
              <p className="mt-0.5 text-xs text-[var(--muted-light)]">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-7">
        {onBack ? (
          <button type="button" onClick={onBack} className={backClass}>
            Back to sign in
          </button>
        ) : (
          <Link href="/login" className={backClass}>
            Back to sign in
          </Link>
        )}
      </div>
    </div>
  );
}

function StepDot({ state }: { state: (typeof STEPS)[number]["state"] }) {
  if (state === "done") {
    return (
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
    );
  }
  if (state === "current") {
    return (
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-light)] ring-1 ring-[var(--accent)]/40">
        <span className="pulse-dot h-2 w-2 rounded-full bg-[var(--accent)]" />
      </span>
    );
  }
  return (
    <span className="relative h-6 w-6 shrink-0 rounded-full border border-dashed border-[var(--border-strong)] bg-[var(--surface)]" />
  );
}
