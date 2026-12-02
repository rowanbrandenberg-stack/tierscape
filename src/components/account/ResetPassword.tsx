"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { EmailOtpType } from "@supabase/supabase-js";
import { browserDb } from "@/client/supabase";
import { AUTH_TEXT, authProblem, MIN_PASSWORD, validateNewPassword } from "@/lib/authForm";
import s from "./SignIn.module.css";

/**
 * The page the "Forgot password?" email opens. The link brings a recovery
 * session (a ?code= link, or a token_hash link if the email template uses
 * one); with it the person sets a new password and goes on into the app.
 */
export function ResetPassword() {
  const [state, setState] = useState<"checking" | "ready" | "saving" | "done" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    const db = browserDb();
    if (!db) return setState("invalid");
    const q = new URLSearchParams(window.location.search);
    (async () => {
      try {
        const code = q.get("code");
        const tokenHash = q.get("token_hash");
        if (q.get("error") || q.get("error_code")) return setState("invalid");
        // The browser client may already have traded the code on load; only trade it if there is no session yet.
        let { data } = await db.auth.getSession();
        if (!data.session && code) {
          const r = await db.auth.exchangeCodeForSession(code);
          if (r.error) console.warn("[tierscape] reset link failed", { code: r.error.code });
          data = (await db.auth.getSession()).data;
        }
        if (!data.session && tokenHash) {
          const r = await db.auth.verifyOtp({ token_hash: tokenHash, type: (q.get("type") as EmailOtpType) || "recovery" });
          if (r.error) console.warn("[tierscape] reset link failed", { code: r.error.code });
          data = (await db.auth.getSession()).data;
        }
        if (code || tokenHash) window.history.replaceState(null, "", "/auth/reset");
        setState(data.session ? "ready" : "invalid");
      } catch {
        setState("invalid");
      }
    })();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = validateNewPassword(password, confirm);
    if (bad) return setMsg(bad);
    const db = browserDb();
    if (!db) return;
    setState("saving");
    setMsg(null);
    const { error } = await db.auth.updateUser({ password });
    if (error) {
      setState("ready");
      return setMsg(AUTH_TEXT[authProblem(error)]);
    }
    setState("done");
    setTimeout(() => window.location.assign("/"), 1200);
  }

  return (
    <main className={s.page}>
      <section className={s.card}>
        <p className="label">Password</p>
        <h1 className={s.title}>Set a new password</h1>
        {state === "checking" && <p className="muted" role="status">Checking your link…</p>}
        {state === "invalid" && (
          <>
            <p>That link has expired, was already used, or opened in a different browser from the one you asked for it in.</p>
            <Link className="btn solid" href="/signin">Back to sign in</Link>
            <p className="small muted">Tap Forgot password? there for a new link, and open it on the same phone or computer.</p>
          </>
        )}
        {(state === "ready" || state === "saving") && (
          <form className={s.form} onSubmit={save} noValidate>
            <label className="field">
              <span className="label">New password</span>
              <span className={s.pw}>
                <input className="input big" type={show ? "text" : "password"} name="new-password" autoComplete="new-password" minLength={MIN_PASSWORD} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={`At least ${MIN_PASSWORD} characters`} />
                <button type="button" className={s.eye} onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            <label className="field">
              <span className="label">Type it again</span>
              <input className="input big" type={show ? "text" : "password"} name="confirm-password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
            <button className={`btn solid ${s.submit}`} disabled={state === "saving"}>{state === "saving" ? "Saving" : "Save and continue"}</button>
          </form>
        )}
        {state === "done" && <p className={s.ok} role="status">Your new password is saved. Taking you to your jobs.</p>}
        {msg && <p className="warn" role="alert">{msg}</p>}
      </section>
    </main>
  );
}
