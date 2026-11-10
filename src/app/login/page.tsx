"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import "../landing.css";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not sign in.");
      router.replace("/kpi");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="lp lp-login-screen">
      <section className="lp-login-card lp-glass" aria-labelledby="login-title">
        <div className="lp-brand">
          <span className="brand-mark"><Image src="/logo.png" alt="IMO" width={713} height={482} priority unoptimized /></span>
          <span className="brand-name">EXTENSION DEPARTMENT</span>
        </div>
        <h1 id="login-title" className="lp-login-title">Sign in</h1>
        <p className="lp-login-lead">Enter your account details to open the operations portal.</p>
        <form className="lp-login-form" onSubmit={handleSubmit}>
          <label className="lp-field" htmlFor="username">
            <span>Username</span>
            <input id="username" name="username" type="text" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required autoFocus />
          </label>
          <label className="lp-field" htmlFor="password">
            <span>Password</span>
            <input id="password" name="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          </label>
          {error && <p className="lp-login-error" role="alert">{error}</p>}
          <button className="lp-btn lp-btn-gold lp-login-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="lp-login-foot">Authorized team members only.</p>
      </section>
    </main>
  );
}
