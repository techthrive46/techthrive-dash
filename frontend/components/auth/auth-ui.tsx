"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type InputHTMLAttributes, type ReactNode } from "react";

/** Page heading above an auth form. */
export function AuthHeader({ title, subtitle }: { title: string; subtitle: ReactNode }) {
  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[var(--foreground)]">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{subtitle}</p>
    </div>
  );
}

const TABS = [
  { href: "/login", label: "Sign in" },
  { href: "/register", label: "Create account" },
];

/** Segmented switch between the sign-in and sign-up pages. */
export function AuthTabs() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Account"
      className="grid grid-cols-2 gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] p-1"
    >
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-center text-[13px] font-medium transition-colors",
              active
                ? "auth-tab-active text-[var(--foreground)] shadow-sm ring-1 ring-[var(--border-strong)]"
                : "text-[var(--muted)] hover:text-[var(--foreground)]",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon: ReactNode;
  hint?: string;
}

/** A labelled input with a leading icon. Password inputs get a show/hide toggle. */
export function AuthField({ label, icon, hint, id, type, className, ...props }: AuthFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, "-")}`;
  const isPassword = type === "password";

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-[13px] font-medium text-[var(--foreground)]">
        {label}
      </label>
      <div className="group relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-[var(--muted-light)] transition-colors group-focus-within:text-[var(--accent)]">
          {icon}
        </span>
        <input
          id={inputId}
          type={isPassword && revealed ? "text" : type}
          className={cn(
            "h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] pl-10 text-sm text-[var(--foreground)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--muted-light)] focus:border-[var(--accent)] focus:ring-4 focus:ring-[var(--accent-glow)]",
            isPassword ? "pr-11" : "pr-3.5",
            className,
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((value) => !value)}
            className="absolute inset-y-0 right-1.5 my-auto flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted-light)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--foreground)]"
            aria-label={revealed ? "Hide password" : "Show password"}
            aria-pressed={revealed}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>
      {hint && <p className="text-xs text-[var(--muted-light)]">{hint}</p>}
    </div>
  );
}

export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-[13px] leading-snug text-red-500"
    >
      <AlertIcon />
      <span>{children}</span>
    </div>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="btn-tech group inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60"
    >
      {loading ? (
        <Spinner />
      ) : (
        <>
          {children}
          <ArrowIcon />
        </>
      )}
    </button>
  );
}

export function Divider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs text-[var(--muted-light)]">
      <span className="h-px flex-1 bg-[var(--border)]" />
      {children}
      <span className="h-px flex-1 bg-[var(--border)]" />
    </div>
  );
}

// Icons ----------------------------------------------------------------------

const iconProps = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function MailIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg {...iconProps}>
      <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.7 16.7 0 0 1-2.6 3.4M6.6 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.8 0 3.3-.5 4.6-1.2" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg {...iconProps} className="mt-px shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5M12 16.2v.1" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg {...iconProps} className="transition-transform duration-200 group-hover:translate-x-0.5">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg {...iconProps} className="animate-spin" aria-label="Loading">
      <path d="M21 12a9 9 0 1 1-6.2-8.6" />
    </svg>
  );
}
