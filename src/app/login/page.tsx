"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import "../landing.css";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [phase, setPhase] = useState<"idle" | "success" | "leaving">("idle");
  const [welcomeName, setWelcomeName] = useState("");
  const [shake, setShake] = useState(false);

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
      // Play a short welcome animation, then fade the card out before opening the dashboard.
      setWelcomeName(typeof result.username === "string" ? result.username : username.trim());
      setPhase("success");
      await new Promise((resolve) => setTimeout(resolve, 1500));
      setPhase("leaving");
      await new Promise((resolve) => setTimeout(resolve, 450));
      // A full page load, so the menu is rebuilt for the signed-in user.
      window.location.replace("/kpi");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not sign in. Try again.");
      setShake(true);
      setIsSubmitting(false);
    }
  }

  return (
    <main className="lp lp-login-screen">
      <section className={`lp-login-card lp-glass${shake ? " lp-login-shake" : ""}${phase === "success" ? " lp-login-success" : ""}${phase === "leaving" ? " lp-login-leaving" : ""}`} aria-labelledby="login-title" onAnimationEnd={(event) => { if (event.animationName === "lp-login-shake") setShake(false); }}>
        <div className="lp-brand">
          <span className="brand-mark"><Image src="/logo.png" alt="IMO" width={713} height={482} priority unoptimized /></span>
          <span className="brand-name">EXTENSION DEPARTMENT</span>
        </div>
        {phase !== "idle" ? (
          <div className="lp-welcome" role="status" aria-live="polite">
            <svg className="lp-check" viewBox="0 0 52 52" aria-hidden="true"><circle className="lp-check-circle" cx="26" cy="26" r="24" /><path className="lp-check-mark" d="M14 27 l8 8 l16 -17" /></svg>
            <h1 className="lp-login-title lp-welcome-title">Welcome back{welcomeName ? `, ${welcomeName}` : ""}</h1>
            <p className="lp-login-lead">Opening your dashboard…</p>
            <div className="lp-welcome-bar" aria-hidden="true"><span /></div>
          </div>
        ) : <>
        <h1 id="login-title" className="sr-only">Sign in</h1>
        <form className="lp-login-form" onSubmit={handleSubmit}>
          <label className="lp-field" htmlFor="username">
            <span>Username</span>
            <input id="username" name="username" type="text" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" suppressHydrationWarning required autoFocus />
          </label>
          <div className="lp-field">
            <label htmlFor="password">Password</label>
            <span className="lp-password-control">
              <input className="lp-password-input" id="password" name="password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
              <button className="lp-password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} aria-controls="password" title={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              </button>
            </span>
          </div>
          {error && <p className="lp-login-error" role="alert">{error}</p>}
          <button className="lp-btn lp-btn-gold lp-login-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? <><LoaderCircle className="lp-login-spinner" aria-hidden /> Signing in…</> : "Sign in"}
          </button>
        </form>
        <p className="lp-login-foot">Authorized team members only.</p>
        </>}
      </section>
    </main>
  );
}
