"use client";
import { useEffect, useState } from "react";
import { browserDb } from "@/client/supabase";
import { NEXT_COOKIE, safeNext, SIGN_IN_FAILURE_TEXT, type SignInFailure } from "@/lib/authLink";
import { AUTH_TEXT, authProblem, MIN_PASSWORD, oauthProviders, signUpHitExisting, validateAuthForm, type AuthMode, type AuthProblem } from "@/lib/authForm";
import s from "./SignIn.module.css";

const EMAIL_KEY = "tierscape.signinEmail";
const PROVIDERS = oauthProviders({ google: process.env.NEXT_PUBLIC_AUTH_GOOGLE, apple: process.env.NEXT_PUBLIC_AUTH_APPLE });

type Notice = { tone: "warn" | "ok"; text: string; resend?: boolean; switchTo?: AuthMode; forgot?: boolean };

/**
 * Sign in and sign up on one screen, built for a phone: Google or Apple in
 * one tap when they are switched on, otherwise email and a password the
 * phone's password manager fills and saves. Email is the account identity.
 * The first sign in, by any route, creates the company.
 */
export function SignIn() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState<null | "form" | "google" | "apple" | "resend" | "forgot">(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [next, setNext] = useState("/account");
  const [sentTo, setSentTo] = useState<string | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setNext(safeNext(q.get("next")));
    const err = q.get("error") as SignInFailure | null;
    if (err) setNotice({ tone: "warn", text: SIGN_IN_FAILURE_TEXT[err] ?? SIGN_IN_FAILURE_TEXT.link });
    if (q.get("mode") === "signup") setMode("signup");
    try {
      const saved = localStorage.getItem(EMAIL_KEY);
      if (saved) setEmail(saved);
    } catch {}
  }, []);

  /** Links that cannot carry the destination (email confirmation) read it from this cookie in /auth/callback. */
  const remember = () => {
    document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=3600; samesite=lax`;
    try {
      localStorage.setItem(EMAIL_KEY, email.trim());
    } catch {}
  };

  const problem = (p: AuthProblem): Notice => ({
    tone: "warn",
    text: AUTH_TEXT[p],
    resend: p === "not_confirmed",
    switchTo: p === "exists" ? "signin" : undefined,
    forgot: p === "wrong_password",
  });

  async function oauth(provider: "google" | "apple") {
    const db = browserDb();
    if (!db) return setNotice({ tone: "warn", text: "Sign in is not set up yet." });
    setBusy(provider);
    setNotice(null);
    remember();
    const { error } = await db.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?via=oauth&next=${encodeURIComponent(next)}`, ...(provider === "apple" ? { scopes: "name email" } : {}) },
    });
    // On success the browser is already leaving for the provider.
    if (error) {
      console.warn("[tierscape] oauth start failed", { provider, code: error.code, status: error.status });
      setNotice(problem(authProblem(error)));
      setBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const bad = validateAuthForm({ mode, email, password });
    if (bad) return setNotice({ tone: "warn", text: bad });
    const db = browserDb();
    if (!db) return setNotice({ tone: "warn", text: "Sign in is not set up yet." });
    setBusy("form");
    setNotice(null);
    remember();
    const addr = email.trim();
    try {
      if (mode === "signin") {
        const { error } = await db.auth.signInWithPassword({ email: addr, password });
        if (error) return setNotice(problem(authProblem(error)));
        window.location.assign(next);
        return;
      }
      const { data, error } = await db.auth.signUp({ email: addr, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
      if (error) return setNotice(problem(authProblem(error)));
      if (signUpHitExisting(data.user)) return setNotice(problem("exists"));
      // Projects with email confirmation off sign the person straight in.
      if (data.session) return window.location.assign(next);
      setSentTo(addr);
      setPassword("");
    } catch (err) {
      setNotice(problem(authProblem(err as { name?: string; message?: string })));
    } finally {
      setBusy(null);
    }
  }

  async function resend() {
    const db = browserDb();
    if (!db) return;
    setBusy("resend");
    const { error } = await db.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    setBusy(null);
    setNotice(error ? problem(authProblem(error)) : { tone: "ok", text: `We sent a new confirmation link to ${email.trim()}.` });
  }

  async function forgot() {
    const addr = email.trim();
    if (validateAuthForm({ mode: "signin", email: addr, password: "x" })) return setNotice({ tone: "warn", text: "Enter your email above, then tap Forgot password again." });
    const db = browserDb();
    if (!db) return setNotice({ tone: "warn", text: "Sign in is not set up yet." });
    setBusy("forgot");
    const { error } = await db.auth.resetPasswordForEmail(addr, { redirectTo: `${window.location.origin}/auth/reset` });
    setBusy(null);
    // Same answer whether or not the account exists.
    setNotice(error ? problem(authProblem(error)) : { tone: "ok", text: `If ${addr} has an account, a link to set a new password is on its way. Open it on this phone or computer.` });
  }

  const flip = (m: AuthMode) => {
    setMode(m);
    setNotice(null);
  };

  if (sentTo)
    return (
      <main className={s.page}>
        <section className={s.card}>
          <p className="label">Almost there</p>
          <h1 className={s.title}>Check your email</h1>
          <p>Check your email to confirm, then come back and sign in. We sent the link to <strong>{sentTo}</strong>.</p>
          <button className="btn solid" onClick={() => { setSentTo(null); flip("signin"); }}>Back to sign in</button>
          <button className="link small" disabled={busy === "resend"} onClick={resend}>{busy === "resend" ? "Sending" : "Send the email again"}</button>
          {notice && <p className={notice.tone === "ok" ? s.ok : "warn"} role="status">{notice.text}</p>}
        </section>
      </main>
    );

  return (
    <main className={s.page}>
      <section className={s.card}>
        <p className="label">{mode === "signin" ? "Sign in" : "Create your account"}</p>
        <h1 className={s.title}>{mode === "signin" ? "Welcome back." : "Start pricing jobs in a minute."}</h1>

        {PROVIDERS.length > 0 && (
          <>
            <div className={s.providers}>
              {PROVIDERS.includes("google") && (
                <button type="button" className={s.google} disabled={!!busy} onClick={() => oauth("google")}>
                  <GoogleG />
                  <span>{busy === "google" ? "Opening Google" : "Continue with Google"}</span>
                </button>
              )}
              {PROVIDERS.includes("apple") && (
                <button type="button" className={s.apple} disabled={!!busy} onClick={() => oauth("apple")}>
                  <AppleLogo />
                  <span>{busy === "apple" ? "Opening Apple" : "Continue with Apple"}</span>
                </button>
              )}
            </div>
            <div className={s.or} role="separator"><span>or</span></div>
          </>
        )}

        <form className={s.form} onSubmit={submit} noValidate>
          <label className="field">
            <span className="label">Email</span>
            <input className="input big" type="email" name="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourcompany.com" />
          </label>
          <label className="field">
            <span className="label">Password</span>
            <span className={s.pw}>
              <input
                className="input big"
                type={show ? "text" : "password"}
                name="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={mode === "signup" ? MIN_PASSWORD : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? `At least ${MIN_PASSWORD} characters` : ""}
              />
              <button type="button" className={s.eye} onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
                <Eye open={show} />
              </button>
            </span>
          </label>
          {mode === "signin" && (
            <button type="button" className={`link small ${s.forgot}`} disabled={busy === "forgot"} onClick={forgot}>{busy === "forgot" ? "Sending" : "Forgot password?"}</button>
          )}
          <button className={`btn solid ${s.submit}`} disabled={busy === "form"}>{busy === "form" ? (mode === "signin" ? "Signing in" : "Creating your account") : mode === "signin" ? "Sign in" : "Create account"}</button>
        </form>

        {notice && (
          <div className={notice.tone === "ok" ? s.ok : s.warn} role={notice.tone === "ok" ? "status" : "alert"}>
            <p>{notice.text}</p>
            {notice.resend && <button className="link small" disabled={busy === "resend"} onClick={resend}>{busy === "resend" ? "Sending" : "Send the confirmation email again"}</button>}
            {notice.switchTo && <button className="link small" onClick={() => flip(notice.switchTo!)}>Sign in instead</button>}
            {notice.forgot && <button className="link small" onClick={forgot}>Reset my password</button>}
          </div>
        )}

        <p className={s.switch}>
          {mode === "signin" ? "New to TierScape? " : "Already have an account? "}
          <button type="button" className="link" onClick={() => flip(mode === "signin" ? "signup" : "signin")}>{mode === "signin" ? "Create account" : "Sign in"}</button>
        </p>
        {mode === "signup" && <p className="small muted">Your first sign in creates your company account, and you become its owner.</p>}
      </section>
    </main>
  );
}

/** Google's multicolour G, per Google's sign in branding guidelines. */
function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** The Apple logo, white on the black button, per Apple's sign in guidelines. */
function AppleLogo() {
  return (
    <svg width="17" height="20" viewBox="0 0 17 20" aria-hidden="true">
      <path fill="#fff" d="M14.06 10.62c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.19-1.73-1.36-.14-2.65.8-3.34.8-.69 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.19-1.54 2.67-.39 6.62 1.11 8.79.73 1.06 1.6 2.25 2.75 2.21 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.71.71 2.88.69 1.19-.02 1.94-1.08 2.66-2.14.84-1.23 1.19-2.42 1.21-2.48-.03-.01-2.31-.89-2.32-3.55zM11.87 4.15c.61-.74 1.02-1.76.91-2.78-.88.04-1.94.59-2.57 1.32-.56.65-1.06 1.69-.93 2.69.98.08 1.98-.5 2.59-1.23z" />
    </svg>
  );
}

function Eye({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {!open && <path d="M4 20 20 4" />}
    </svg>
  );
}
