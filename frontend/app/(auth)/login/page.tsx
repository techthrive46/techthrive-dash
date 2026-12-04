"use client";

import { AwaitingApprovalCard } from "@/components/auth/awaiting-approval-card";
import {
  AuthField,
  AuthHeader,
  AuthTabs,
  Divider,
  FormAlert,
  LockIcon,
  MailIcon,
  SubmitButton,
} from "@/components/auth/auth-ui";
import { GoogleSignIn, googleSignInEnabled } from "@/components/auth/google-sign-in";
import { api, ApiError } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set once we learn the account is still waiting for an admin.
  const [awaitingEmail, setAwaitingEmail] = useState<string | null | undefined>(undefined);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await api.login(email, password);
      // Never show a previous account's cached data.
      queryClient.clear();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.code === "account_pending") {
        setAwaitingEmail(email);
      } else {
        setError(err instanceof ApiError ? err.message : "Sign-in failed. Try again.");
      }
      setLoading(false);
    }
  }

  if (awaitingEmail !== undefined) {
    return <AwaitingApprovalCard email={awaitingEmail} onBack={() => setAwaitingEmail(undefined)} />;
  }

  return (
    <div className="space-y-7">
      <AuthTabs />
      <AuthHeader title="Welcome back" subtitle="Sign in to pick up where you left off." />

      {googleSignInEnabled && (
        <div className="space-y-6">
          <GoogleSignIn context="signin" onAwaitingApproval={setAwaitingEmail} />
          <Divider>or continue with email</Divider>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          label="Email"
          icon={<MailIcon />}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="you@company.com"
        />
        <AuthField
          label="Password"
          icon={<LockIcon />}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          placeholder="Your password"
        />
        {error && <FormAlert>{error}</FormAlert>}
        <div className="pt-1">
          <SubmitButton loading={loading}>Sign in</SubmitButton>
        </div>
      </form>
    </div>
  );
}
