import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { userDb } from "@/server/supabase";
import { safeNext, signInFailure, NEXT_COOKIE } from "@/lib/authLink";

const OTP_TYPES: EmailOtpType[] = ["email", "magiclink", "signup", "recovery", "invite", "email_change"];

/**
 * The email link lands here. Two kinds of link:
 * - token_hash (the email template links here with the hash): verified on the
 *   server, so it works whichever browser or mail app opens it.
 * - code (Supabase's default PKCE link): only the browser that asked for the
 *   link holds the verifier, so opening it in a mail app's own browser fails.
 * Failures go back to sign in with the reason, and the reason is logged.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const jar = req.headers.get("cookie") ?? "";
  const cookieNext = decodeURIComponent(jar.match(new RegExp(`(?:^|; )${NEXT_COOKIE}=([^;]*)`))?.[1] ?? "");
  const dest = safeNext(u.searchParams.get("next") ?? cookieNext);
  // Google and Apple come back here too; their failures (often a cancelled consent screen) read differently from an email link's.
  const oauth = u.searchParams.get("via") === "oauth";
  const fail = (reason: ReturnType<typeof signInFailure>, detail: string) => {
    if (oauth) reason = "oauth";
    console.warn("[tierscape] sign in link failed", { reason, detail: detail.slice(0, 160) });
    const r = NextResponse.redirect(new URL(`/signin?error=${reason}&next=${encodeURIComponent(dest)}`, u.origin));
    return r;
  };
  const done = () => {
    const r = NextResponse.redirect(new URL(dest, u.origin));
    r.cookies.set(NEXT_COOKIE, "", { path: "/", maxAge: 0 });
    return r;
  };

  // Supabase reports a used or expired link in the query before we try anything.
  const upstream = u.searchParams.get("error_code") ?? u.searchParams.get("error");
  if (upstream) return fail(signInFailure(upstream), `${upstream}: ${u.searchParams.get("error_description") ?? ""}`);

  const db = await userDb();
  const tokenHash = u.searchParams.get("token_hash");
  const type = u.searchParams.get("type") as EmailOtpType | null;
  if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await db.auth.verifyOtp({ token_hash: tokenHash, type });
    return error ? fail(signInFailure(error.code ?? error.message), `${error.name} ${error.code ?? ""} ${error.message}`) : done();
  }

  const code = u.searchParams.get("code");
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    return error ? fail(signInFailure(error.code ?? error.name ?? error.message), `${error.name} ${error.code ?? ""} ${error.message}`) : done();
  }
  return fail("link", "no code or token in the link");
}
