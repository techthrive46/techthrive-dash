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

export default function RegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  // Set once the account exists but needs an admin's approval.
  const [awaitingEmail, setAwaitingEmail] = useState<string | null | undefined>(undefined);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const account = await api.register(email, password);
      if (account.status !== "approved") {
        setAwaitingEmail(email);
        return;
      }
      // The very first account on a new workspace is approved straight away.
      await api.login(email, password);
      // Never show a previous account's cached data.
      queryClient.clear();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create your account. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (awaitingEmail !== undefined) {
    return <AwaitingApprovalCard email={awaitingEmail} title="Request sent" />;
  }

  return (
    <div className="space-y-7">
      <AuthTabs />
      <AuthHeader
        title="Create your account"
        subtitle="An admin reviews new accounts before you can sign in."
      />

      {googleSignInEnabled && (
        <div className="space-y-6">
          <GoogleSignIn context="signup" onAwaitingApproval={setAwaitingEmail} />
          <Divider>or sign up with email</Divider>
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
          minLength={8}
          autoComplete="new-password"
          placeholder="Create a password"
          hint="At least 8 characters."
        />
        {error && <FormAlert>{error}</FormAlert>}
        <div className="pt-1">
          <SubmitButton loading={loading}>Create account</SubmitButton>
        </div>
      </form>
    </div>
  );
}
