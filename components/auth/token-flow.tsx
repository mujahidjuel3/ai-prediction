"use client";

import { apiData, formatApiError } from "@/lib/api";
import { FormEvent, useState } from "react";

export function TokenFlow({
  title,
  description,
  mode,
  initialToken = "",
}: {
  title: string;
  description: string;
  mode: "accept" | "reset" | "verify" | "confirm-email" | "forgot";
  initialToken?: string;
}) {
  const [token, setToken] = useState(initialToken);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (mode === "forgot") {
        await apiData("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
        setMessage("If an active account matches that email, a reset link was queued.");
      } else if (mode === "reset") {
        await apiData("/auth/reset-password", { method: "POST", body: JSON.stringify({ token, password }) });
        setMessage("Password updated. Sign in with the new password.");
      } else if (mode === "accept") {
        await apiData("/auth/invitations/accept", { method: "POST", body: JSON.stringify({ token, password }) });
        setMessage("Account ready. You can continue to the dashboard.");
      } else if (mode === "verify") {
        await apiData("/auth/email/verify", { method: "POST", body: JSON.stringify({ token }) });
        setMessage("Email confirmed. You can sign in.");
      } else {
        await apiData("/auth/email-change/confirm", { method: "POST", body: JSON.stringify({ token }) });
        setMessage("Email updated. Sign in again.");
      }
    } catch (cause) {
      setError(formatApiError(cause));
    } finally {
      setBusy(false);
    }
  }

  const needsPassword = mode === "accept" || mode === "reset";
  const needsToken = mode !== "forgot";
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center px-4">
      <form onSubmit={(event) => void submit(event)} className="w-full space-y-4 rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{description}</p>
        {mode === "forgot" ? (
          <label className="block text-sm font-medium text-slate-700">Email
            <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3" />
          </label>
        ) : null}
        {needsToken ? (
          <label className="block text-sm font-medium text-slate-700">Link token
            <input required minLength={20} value={token} onChange={(event) => setToken(event.target.value)} className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3" />
          </label>
        ) : null}
        {needsPassword ? (
          <label className="block text-sm font-medium text-slate-700">New password
            <input required type="password" minLength={14} maxLength={128} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3" />
          </label>
        ) : null}
        {message ? <p className="text-sm text-slate-700">{message}</p> : null}
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <button disabled={busy} className="h-10 w-full rounded-md bg-slate-900 text-sm font-medium text-white disabled:opacity-60">{busy ? "Working…" : "Continue"}</button>
      </form>
    </main>
  );
}
