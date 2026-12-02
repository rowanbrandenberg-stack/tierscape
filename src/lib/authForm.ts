/** Email and password sign in: what the form checks before sending, and how Supabase's answers read to a contractor. */

export type AuthMode = "signin" | "signup";
export const MIN_PASSWORD = 8;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** The problem with the form as typed, or null when it can be sent. */
export function validateAuthForm(f: { mode: AuthMode; email: string; password: string }): string | null {
  const email = f.email.trim();
  if (!email) return "Enter your email.";
  if (!EMAIL.test(email)) return "Check your email address. It should look like you@yourcompany.com.";
  if (!f.password) return f.mode === "signup" ? "Choose a password." : "Enter your password.";
  if (f.mode === "signup" && f.password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  return null;
}

/** A new password on the reset page. */
export function validateNewPassword(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  if (password !== confirm) return "The two passwords do not match.";
  return null;
}

export type AuthProblem = "wrong_password" | "not_confirmed" | "exists" | "weak_password" | "rate_limit" | "network" | "same_password" | "signups_off" | "bad_email" | "unknown";

/** Supabase errors carry a code, a status and a name; any of them may be missing. Raw text is never shown. */
export function authProblem(e: { code?: string | null; status?: number | null; name?: string | null; message?: string | null } | null | undefined): AuthProblem {
  if (!e) return "unknown";
  const code = (e.code ?? "").toLowerCase();
  const msg = (e.message ?? "").toLowerCase();
  const name = e.name ?? "";
  if (name === "AuthRetryableFetchError" || e.status === 0 || /failed to fetch|network|load failed|fetch failed/.test(msg)) return "network";
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "wrong_password";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "not_confirmed";
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) return "exists";
  if (code === "weak_password" || msg.includes("password should")) return "weak_password";
  if (code === "same_password") return "same_password";
  if (code.startsWith("over_") || e.status === 429 || msg.includes("rate limit")) return "rate_limit";
  if (code === "signup_disabled" || code === "email_provider_disabled") return "signups_off";
  if (code === "email_address_invalid" || code === "validation_failed") return "bad_email";
  return "unknown";
}

export const AUTH_TEXT: Record<AuthProblem, string> = {
  wrong_password: "That email and password do not match. Try again, or reset your password.",
  not_confirmed: "Confirm your email first. Open the link we sent you, then sign in.",
  exists: "There is already an account with this email. Sign in instead.",
  weak_password: `That password is too easy to guess. Use at least ${MIN_PASSWORD} characters with a mix of letters and numbers.`,
  rate_limit: "Too many tries just now. Wait a minute and try again.",
  network: "Could not reach TierScape. Check your connection and try again.",
  same_password: "That is your current password. Choose a new one.",
  signups_off: "New accounts are not open right now.",
  bad_email: "Check your email address and try again.",
  unknown: "Something went wrong. Try again in a moment.",
};

/**
 * Supabase answers a sign up for an email that already has a confirmed
 * account with a user that has no identities, instead of an error, so it
 * does not reveal who has an account. Treat that as "account exists".
 */
export const signUpHitExisting = (user: { identities?: unknown[] | null } | null | undefined) => !!user && Array.isArray(user.identities) && user.identities.length === 0;

/** Providers shown on the sign in screen, switched on per deployment once they are configured in Supabase. */
export function oauthProviders(env: { google?: string; apple?: string }): ("google" | "apple")[] {
  const out: ("google" | "apple")[] = [];
  if (env.google === "1") out.push("google");
  if (env.apple === "1") out.push("apple");
  return out;
}
