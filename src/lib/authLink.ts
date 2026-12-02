/** Sign in link helpers shared by the sign in page and the email callback. */

/** Where to go after signing in, remembered for links that cannot carry it (token_hash links from the email template). */
export const NEXT_COOKIE = "ts_next";

/** Only paths on this site; anything else goes to the account. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/account";
}

export type SignInFailure = "other_browser" | "expired" | "link" | "oauth";

/** Turn Supabase's error code into the reason a contractor can act on. */
export function signInFailure(code: string): SignInFailure {
  const c = code.toLowerCase();
  if (c.includes("verifier") || c.includes("pkce") || c === "bad_code_verifier" || c === "flow_state_not_found") return "other_browser";
  if (c.includes("expired") || c.includes("otp_expired") || c === "access_denied" || c.includes("invalid") || c.includes("not_found")) return "expired";
  return "link";
}

export const SIGN_IN_FAILURE_TEXT: Record<SignInFailure, string> = {
  other_browser:
    "That link opened in a different browser from the one you started in, often a mail app's own browser. Sign in here with your email and password instead.",
  expired: "That link has expired or was already used. Sign in with your email and password, or ask for a new link.",
  link: "That link did not work. Sign in with your email and password, or ask for a new link.",
  oauth: "Signing in with Google or Apple did not finish. Try again, or use your email and password.",
};
