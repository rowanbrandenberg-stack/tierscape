import { describe, expect, it } from "vitest";
import { AUTH_TEXT, authProblem, oauthProviders, signUpHitExisting, validateAuthForm, validateNewPassword } from "./authForm";

describe("sign in form", () => {
  it("checks the email and password before sending", () => {
    expect(validateAuthForm({ mode: "signin", email: "", password: "x" })).toMatch(/Enter your email/);
    expect(validateAuthForm({ mode: "signin", email: "bob@", password: "x" })).toMatch(/Check your email/);
    expect(validateAuthForm({ mode: "signin", email: "bob@site.com", password: "" })).toMatch(/Enter your password/);
    // Sign in accepts any existing password; only new accounts need 8.
    expect(validateAuthForm({ mode: "signin", email: " bob@site.com ", password: "short" })).toBeNull();
    expect(validateAuthForm({ mode: "signup", email: "bob@site.com", password: "short12" })).toMatch(/at least 8/);
    expect(validateAuthForm({ mode: "signup", email: "bob@site.com", password: "longenough" })).toBeNull();
  });

  it("checks a new password and its confirmation", () => {
    expect(validateNewPassword("short", "short")).toMatch(/at least 8/);
    expect(validateNewPassword("longenough", "longenougH")).toMatch(/do not match/);
    expect(validateNewPassword("longenough", "longenough")).toBeNull();
  });
});

describe("Supabase errors become plain words", () => {
  it("maps codes, names and statuses, and never passes raw text through", () => {
    expect(authProblem({ code: "invalid_credentials", message: "Invalid login credentials", status: 400 })).toBe("wrong_password");
    expect(authProblem({ code: "email_not_confirmed", status: 400 })).toBe("not_confirmed");
    expect(authProblem({ code: "user_already_exists", status: 422 })).toBe("exists");
    expect(authProblem({ code: "email_exists" })).toBe("exists");
    expect(authProblem({ code: "weak_password" })).toBe("weak_password");
    expect(authProblem({ code: "over_email_send_rate_limit", status: 429 })).toBe("rate_limit");
    expect(authProblem({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toBe("network");
    expect(authProblem({ message: "Load failed" })).toBe("network");
    expect(authProblem({ code: "same_password" })).toBe("same_password");
    expect(authProblem({ code: "something_new", message: "Database error saving new user" })).toBe("unknown");
    expect(authProblem(null)).toBe("unknown");
    for (const t of Object.values(AUTH_TEXT)) expect(t).not.toMatch(/supabase|auth|error/i);
  });

  it("treats an identity-less sign up as an existing account", () => {
    expect(signUpHitExisting({ identities: [] })).toBe(true);
    expect(signUpHitExisting({ identities: [{}] })).toBe(false);
    expect(signUpHitExisting(null)).toBe(false);
  });

  it("shows a provider only when it is switched on", () => {
    expect(oauthProviders({})).toEqual([]);
    expect(oauthProviders({ google: "1" })).toEqual(["google"]);
    expect(oauthProviders({ google: "1", apple: "1" })).toEqual(["google", "apple"]);
    expect(oauthProviders({ google: "true", apple: "0" })).toEqual([]);
  });
});

describe("company name onboarding", () => {
  it("asks every new company the same way, whatever the sign in route", async () => {
    const { needsCompanyName } = await import("@/components/account/CompanyName");
    const { defaultSettings } = await import("./settings");
    const sample = defaultSettings().profile.company;
    // An Apple user behind a private relay address has no usable name from the provider: still asked.
    expect(needsCompanyName({ signedIn: true, hasCompany: true, ready: true, profileCompany: sample })).toBe(true);
    expect(needsCompanyName({ signedIn: true, hasCompany: true, ready: true, profileCompany: "  " })).toBe(true);
    expect(needsCompanyName({ signedIn: true, hasCompany: true, ready: true, profileCompany: "Pine Ridge Landscapes" })).toBe(false);
    expect(needsCompanyName({ signedIn: false, hasCompany: false, ready: false, profileCompany: sample })).toBe(false);
    expect(needsCompanyName({ signedIn: true, hasCompany: false, ready: false, profileCompany: sample })).toBe(false);
  });
});
