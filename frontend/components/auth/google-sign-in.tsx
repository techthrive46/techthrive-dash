"use client";

import { FormAlert } from "@/components/auth/auth-ui";
import { api, ApiError } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
// Google renders its button at a fixed pixel width, 400 at most.
const MAX_BUTTON_WIDTH = 400;

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (config: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        ux_mode?: "popup" | "redirect";
        context?: "signin" | "signup" | "use";
      }) => void;
      renderButton: (parent: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadGoogleScript(): Promise<void> {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error("Couldn't load Google sign-in"));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

/** The email inside a Google ID token, only to show it back to the user. */
function emailFromCredential(credential: string): string | null {
  try {
    const payload = credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).email ?? null;
  } catch {
    return null;
  }
}

export const googleSignInEnabled = Boolean(CLIENT_ID);

/**
 * "Continue with Google". Approved accounts go
 * to the dashboard; new and pending ones call `onAwaitingApproval`. Renders
 * nothing unless NEXT_PUBLIC_GOOGLE_CLIENT_ID is set.
 */
export function GoogleSignIn({
  context,
  onAwaitingApproval,
}: {
  context: "signin" | "signup";
  onAwaitingApproval: (email: string | null) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { resolvedTheme } = useTheme();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // The Google callback is registered once; keep it pointing at fresh props.
  const handleCredential = useRef<(credential: string) => void>(() => {});
  useEffect(() => {
    handleCredential.current = async (credential: string) => {
      setError("");
      setLoading(true);
      try {
        await api.googleLogin(credential);
        // Never show a previous account's cached data.
        queryClient.clear();
        router.push("/dashboard");
        router.refresh();
      } catch (err) {
        if (err instanceof ApiError && err.code === "account_pending") {
          onAwaitingApproval(emailFromCredential(credential));
        } else {
          setError(err instanceof ApiError ? err.message : "Google sign-in failed");
        }
        setLoading(false);
      }
    };
  });

  useEffect(() => {
    if (!CLIENT_ID) return;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        const parent = buttonRef.current;
        if (cancelled || !parent || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: (response) => handleCredential.current(response.credential),
          ux_mode: "popup",
          context,
        });
        parent.replaceChildren();
        window.google.accounts.id.renderButton(parent, {
          type: "standard",
          theme: resolvedTheme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: context === "signup" ? "signup_with" : "continue_with",
          width: Math.min(parent.offsetWidth || MAX_BUTTON_WIDTH, MAX_BUTTON_WIDTH),
        });
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load Google sign-in. Check your connection or ad blocker.");
      });
    return () => {
      cancelled = true;
    };
  }, [context, resolvedTheme]);

  if (!CLIENT_ID) return null;

  return (
    <div className="space-y-3">
      <div className="relative">
        <div
          ref={buttonRef}
          className={`flex min-h-[44px] w-full justify-center transition-opacity ${loading ? "pointer-events-none opacity-40" : ""}`}
          // Google's iframe paints an opaque white box under a dark color-scheme.
          style={{ colorScheme: "light" }}
          aria-busy={loading}
        />
        {loading && (
          <p className="absolute inset-0 flex items-center justify-center text-[13px] font-medium text-[var(--foreground)]">
            Signing you in…
          </p>
        )}
      </div>
      {error && <FormAlert>{error}</FormAlert>}
    </div>
  );
}
