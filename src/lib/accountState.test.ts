import { describe, expect, it } from "vitest";
import { meters, nextAction, planLine, type AccountFacts } from "./accountState";
import type { Access } from "./billing/core";

const NOW = Date.UTC(2026, 11, 2, 12);
const DAY = 86_400_000;
const acc = (x: Partial<Access>): Access => ({ mode: "none", plan: null, features: [], canCreate: false, activeJobLimit: null, estimators: 0, trialEndsAt: null, images: { allowance: 0, window: "none", resetsAt: null }, notice: null, ...x } as Access);
const base: AccountFacts = { accounts: true, checkout: true, signedIn: true, canManageBilling: true, company: { trialStartedAt: null } };

describe("account next action", () => {
  it("covers signed out, setting up and accounts not open", () => {
    expect(nextAction({ ...base, accounts: false }).kind).toBe("none");
    expect(nextAction({ ...base, signedIn: false })).toMatchObject({ kind: "link", href: "/signin?next=/account" });
    expect(nextAction({ ...base, company: null }).title).toMatch(/Setting up/);
  });

  it("offers the trial once, then plans; never to someone who cannot buy", () => {
    expect(nextAction({ ...base, access: acc({ mode: "none" }) }).kind).toBe("trial");
    expect(nextAction({ ...base, company: { trialStartedAt: NOW - 20 * DAY }, access: acc({ mode: "readonly" }) })).toMatchObject({ kind: "link", href: "/pricing" });
    expect(nextAction({ ...base, canManageBilling: false, access: acc({ mode: "none" }) }).detail).toMatch(/owner/);
  });

  it("warns near the end of the trial without inventing charges", () => {
    const trial = acc({ mode: "trial", canCreate: true, trialEndsAt: NOW + 2 * DAY });
    expect(nextAction({ ...base, company: { trialStartedAt: NOW }, access: trial }, NOW).title).toMatch(/trial ends/);
    expect(planLine({ ...base, company: { trialStartedAt: NOW }, access: trial }).status).toMatch(/Nothing is charged/);
  });

  it("puts a failed payment and a pending cancel first", () => {
    const paid = acc({ mode: "grace", canCreate: true });
    const sub = { plan: "pro" as const, cadence: "monthly" as const, status: "past_due", periodEnd: NOW + 10 * DAY, cancelAtPeriodEnd: false, founding: null };
    expect(nextAction({ ...base, access: paid, subscription: sub }).kind).toBe("portal");
    expect(nextAction({ ...base, access: acc({ mode: "paid", canCreate: true }), subscription: { ...sub, status: "active", cancelAtPeriodEnd: true } }).kind).toBe("keep");
    expect(nextAction({ ...base, access: acc({ mode: "paid", canCreate: true }), subscription: { ...sub, status: "active" } })).toMatchObject({ title: "Start a job" });
  });
});

describe("usage meters", () => {
  it("show what is left and when it resets, only for allowances the plan has", () => {
    const m = meters({ ...base, access: acc({ mode: "paid" }), usage: { images: { used: 12, allowance: 30, resetsAt: Date.UTC(2026, 11, 19, 12) }, ai: { used: 5, limit: 40, resetsAt: NOW } } });
    expect(m.map((x) => [x.label, x.left])).toEqual([["AI drafts and rewrites today", 35], ["Concept pictures this month", 18]]);
    expect(m[1].resets).toMatch(/December 19, 2026/);
    expect(meters({ ...base, access: acc({ mode: "trial" }), usage: { images: { used: 3, allowance: 3, resetsAt: null } } })[0]).toMatchObject({ left: 0, resets: "For the whole trial" });
    expect(meters({ ...base, usage: { images: { used: 0, allowance: 0, resetsAt: null }, ai: { used: 0, limit: 0, resetsAt: NOW } } })).toEqual([]);
  });
});
