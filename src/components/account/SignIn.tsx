"use client";
import { useEffect, useState } from "react";
import { browserDb } from "@/client/supabase";
import { NEXT_COOKIE, safeNext, SIGN_IN_FAILURE_TEXT, type SignInFailure } from "@/lib/authLink";
import s from "./Account.module.css";

const EMAIL_KEY = "tierscape.signinEmail";

/**
 * Email sign in, no passwords. The email has a link and, once the template
 * includes it, a code. The code is typed into this browser, so it works even
 * when the link opens in a mail app's own browser. The first sign in creates
 * your company.
 */
export function SignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "verifying" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const [next, setNext] = useState("/account");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setNext(safeNext(q.get("next")));
    const err = q.get("error") as SignInFailure | null;
    if (err) setMsg(SIGN_IN_FAILURE_TEXT[err] ?? SIGN_IN_FAILURE_TEXT.link);
    try {
      const saved = localStorage.getItem(EMAIL_KEY);
      if (saved) setEmail(saved);
      // Back from a link that failed: the code box is the quickest way in.
      if (saved && err) setState("sent");
    } catch {}
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const db = browserDb();
    if (!db) return setMsg("Sign in is not set up yet.");
    setState("sending");
    setMsg(null);
    const addr = email.trim();
    try {
      localStorage.setItem(EMAIL_KEY, addr);
    } catch {}
    // Remember where to return for links that cannot carry it.
    document.cookie = `${NEXT_COOKIE}=${encodeURIComponent(next)}; path=/; max-age=3600; samesite=lax`;
    const { error } = await db.auth.signInWithOtp({ email: addr, options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
    if (error) {
      setState("error");
      setMsg(error.message.toLowerCase().includes("rate") ? "Too many sign in emails just now. Wait a minute and try again." : "Could not send the link. Check the address and try again.");
    } else setState("sent");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    const db = browserDb();
    if (!db) return setMsg("Sign in is not set up yet.");
    const token = code.replace(/\D/g, "");
    if (token.length < 6) return setMsg("Enter the code from the email.");
    setState("verifying");
    setMsg(null);
    const { error } = await db.auth.verifyOtp({ email: email.trim(), token, type: "email" });
    if (error) {
      console.warn("[tierscape] sign in code failed", { name: error.name, code: error.code });
      setState("sent");
      setMsg(error.code === "otp_expired" || /expired|invalid/i.test(error.message) ? "That code is wrong or has expired. Check the newest email, or send a new one." : "That code did not work. Send a new one and try again.");
      return;
    }
    window.location.assign(next);
  }

  const sent = state === "sent" || state === "verifying";

  return (
    <main className={s.page}>
      <section className={s.signin}>
        <p className="label">Sign in</p>
        <h1 className={s.title}>Your jobs, on every device.</h1>
        {sent ? (
          <div className="stack">
            <p>
              We emailed <strong>{email}</strong>. Open the link on this phone or computer, in this browser. If the email shows a code, you can type it here instead, which works even when the link opens inside your mail app.
            </p>
            <form className="stack" onSubmit={verify}>
              <label className="field">
                <span className="label">Code from the email</span>
                <input className="input big num" inputMode="numeric" autoComplete="one-time-code" maxLength={10} value={code} onChange={(e) => setCode(e.target.value)} placeholder="123456" />
              </label>
              <button className="btn solid" disabled={state === "verifying" || code.replace(/\D/g, "").length < 6}>{state === "verifying" ? "Checking" : "Sign in with the code"}</button>
            </form>
            <p className="small">
              Wrong address or no email after a minute?{" "}
              <button className="link" type="button" onClick={() => { setState("idle"); setCode(""); setMsg(null); }}>Send a new one</button>
            </p>
          </div>
        ) : (
          <form className="stack" onSubmit={send}>
            <label className="field">
              <span className="label">Work email</span>
              <input className="input big" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yourcompany.com" />
            </label>
            <button className="btn solid" disabled={state === "sending" || !email.includes("@")}>{state === "sending" ? "Sending" : "Email me a sign in link"}</button>
            <p className="small">No password. First time here? This creates your company account, and you become its owner.</p>
          </form>
        )}
        {msg && <p className="warn" role="alert">{msg}</p>}
      </section>
    </main>
  );
}
