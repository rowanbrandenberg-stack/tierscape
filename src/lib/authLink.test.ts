import { describe, expect, it } from "vitest";
import { safeNext, signInFailure } from "./authLink";

describe("sign in links", () => {
  it("a link opened in another browser is told apart from an expired one", () => {
    // supabase-js when the PKCE verifier cookie is missing (mail app browser).
    expect(signInFailure("pkce_code_verifier_not_found")).toBe("other_browser");
    expect(signInFailure("AuthPKCECodeVerifierMissingError")).toBe("other_browser");
    expect(signInFailure("bad_code_verifier")).toBe("other_browser");
    expect(signInFailure("flow_state_not_found")).toBe("other_browser");
    expect(signInFailure("otp_expired")).toBe("expired");
    expect(signInFailure("access_denied")).toBe("expired");
    expect(signInFailure("something_else")).toBe("link");
  });
  it("only returns to paths on this site", () => {
    expect(safeNext("/jobs/job_1?resume=draft")).toBe("/jobs/job_1?resume=draft");
    expect(safeNext("//evil.example")).toBe("/account");
    expect(safeNext("/\\evil.example")).toBe("/account");
    expect(safeNext("https://evil.example")).toBe("/account");
    expect(safeNext(null)).toBe("/account");
  });
});
