
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";

export default function AuthPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      const supabase = getSupabase();

      if (mode === "signup") {
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters.");
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/auth"
          }
        });

        if (error) throw error;

        if (data.session) {
          router.push("/dashboard");
          return;
        }

        setMessage(
          "Account created. Please check your email to confirm your account, then log in."
        );

      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password
        });

        if (error) throw error;

        router.push("/dashboard");
      }

    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">

      <div className="auth-nav">
        <Link href="/" className="brand">
          <span className="brand-symbol">A</span>
          AGENTGATE
        </Link>

        <Link href="/" className="text-link">
          ← Back to home
        </Link>
      </div>

      <div className="auth-card">

        <div className="eyebrow">AGENTGATE ACCESS</div>

        <h1>
          {mode === "signup" ? "Create your account." : "Welcome back."}
        </h1>

        <p className="auth-description">
          {mode === "signup"
            ? "Start building with a unified AI data gateway."
            : "Sign in to access your AgentGate workspace."}
        </p>

        <div className="auth-tabs">
          <button
            className={mode === "signup" ? "active" : ""}
            onClick={() => {
              setMode("signup");
              setError("");
              setMessage("");
            }}
          >
            Create Account
          </button>

          <button
            className={mode === "login" ? "active" : ""}
            onClick={() => {
              setMode("login");
              setError("");
              setMessage("");
            }}
          >
            Log In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">

          <label>
            Email Address
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              autoComplete={
                mode === "signup" ? "new-password" : "current-password"
              }
              required
              minLength={8}
            />
          </label>

          {error && (
            <div className="alert alert-error">{error}</div>
          )}

          {message && (
            <div className="alert alert-success">{message}</div>
          )}

          <button
            className="button button-primary button-full"
            disabled={busy}
            type="submit"
          >
            {busy
              ? "Please wait..."
              : mode === "signup"
                ? "Create Account →"
                : "Log In →"}
          </button>
        </form>

        {mode === "signup" && (
          <div className="auth-bonus">
            <strong>WELCOME CREDIT</strong>
            <span>$2.00</span>
            <p>Initial testing credits included with registration.</p>
          </div>
        )}

        <p className="auth-terms">
          By continuing, you agree to use AgentGate responsibly.
        </p>

      </div>

      <div className="auth-footer">
        AGENTGATE — THE AI DATA GATEWAY
      </div>

    </main>
  );
}
