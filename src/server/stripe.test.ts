import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkoutReturn, verifyStripeSignature } from "./stripe";

describe("Stripe webhook signatures", () => {
  const secret = "whsec_test";
  const body = '{"id":"evt_1"}';
  const sign = (t: number, b = body) => `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${b}`).digest("hex")}`;
  it("accepts a fresh, correct signature", () => {
    expect(verifyStripeSignature(body, sign(1000), secret, 1000)).toBe(true);
  });
  it("rejects tampered bodies, wrong secrets, old timestamps and missing headers", () => {
    expect(verifyStripeSignature('{"id":"evt_2"}', sign(1000), secret, 1000)).toBe(false);
    expect(verifyStripeSignature(body, sign(1000), "whsec_other", 1000)).toBe(false);
    expect(verifyStripeSignature(body, sign(1000), secret, 1000 + 301)).toBe(false);
    expect(verifyStripeSignature(body, null, secret, 1000)).toBe(false);
  });
});

describe("Checkout return", () => {
  it("goes back to the job being drafted, only on this site", () => {
    const r = checkoutReturn("https://app.test", "/jobs/job_1");
    expect(r.success).toBe("https://app.test/account?checkout=done&next=%2Fjobs%2Fjob_1");
    expect(r.cancel).toBe("https://app.test/jobs/job_1?checkout=cancelled");
    for (const bad of ["//evil.test", "https://evil.test", "/\\evil.test", null]) {
      expect(checkoutReturn("https://app.test", bad)).toEqual({ success: "https://app.test/account?checkout=done", cancel: "https://app.test/pricing?checkout=cancelled", key: "" });
    }
  });
});
