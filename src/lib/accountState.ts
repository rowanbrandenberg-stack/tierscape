import type { Access } from "./billing/core";
import { FOUNDING, PLANS, TRIAL, type Cadence, type PlanKey } from "./billing/plans";

/** The parts of /api/account/me the account summary reads. Kept here so the rules can be tested without React. */
export interface AccountFacts {
  accounts: boolean;
  checkout: boolean;
  signedIn: boolean;
  canManageBilling?: boolean;
  founding?: { remaining: number | null };
  foundingUsed?: boolean;
  company?: { trialStartedAt: number | null } | null;
  access?: Access;
  subscription?: { plan: PlanKey; cadence: Cadence; status: string; periodEnd: number; cancelAtPeriodEnd: boolean; founding: { left: number } | null } | null;
  nextCharge?: { at: number; amount: number } | null;
  usage?: { images: { used: number; allowance: number; resetsAt: number | null }; ai?: { used: number; limit: number; resetsAt: number } };
}

export type NextAction =
  | { kind: "link"; title: string; detail: string; href: string; cta: string }
  | { kind: "trial" | "portal" | "keep"; title: string; detail: string; cta: string }
  | { kind: "none"; title: string; detail: string };

const DAY = 86_400_000;
export const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** One line for where the plan stands. */
export function planLine(m: AccountFacts): { name: string; status: string; tone: "ok" | "warn" | "off" } {
  const a = m.access;
  const sub = m.subscription;
  const live = !!sub && ["active", "past_due", "trialing"].includes(sub.status);
  if (live && sub!.status === "past_due") return { name: PLANS[sub!.plan].name, status: "Payment failed. Update your card to keep creating work.", tone: "warn" };
  if (live && sub!.cancelAtPeriodEnd) return { name: PLANS[sub!.plan].name, status: `Ends ${day(sub!.periodEnd)}. Keep it any time before then.`, tone: "warn" };
  if (live) {
    const founding = sub!.founding && sub!.founding.left > 0 ? ` Founding price for ${sub!.founding.left} more paid ${sub!.founding.left === 1 ? "month" : "months"}.` : "";
    return { name: PLANS[sub!.plan].name, status: `Active, billed ${sub!.cadence === "annual" ? "annually" : "monthly"}.${founding}`, tone: "ok" };
  }
  if (a?.mode === "trial") return { name: "Pro trial", status: `Free until ${day(a.trialEndsAt!)}. Nothing is charged when it ends.`, tone: "ok" };
  if (m.company?.trialStartedAt) return { name: "No plan", status: "Your trial has ended. Your work stays viewable and exportable.", tone: "off" };
  return { name: "No plan", status: `The ${TRIAL.days} day Pro trial is free and needs no card.`, tone: "off" };
}

/** The single most useful next step for this account. */
export function nextAction(m: AccountFacts, now = Date.now()): NextAction {
  if (!m.accounts) return { kind: "none", title: "Accounts are not open yet", detail: "Your work is saved in this browser, and nothing is being charged." };
  if (!m.signedIn) return { kind: "link", title: "Sign in to keep your work", detail: "Your jobs are only in this browser until you sign in.", href: "/signin?next=/account", cta: "Sign in" };
  if (!m.company || !m.access) return { kind: "none", title: "Setting up your company", detail: "This takes a moment after your first sign in." };
  const a = m.access;
  const sub = m.subscription;
  const owner = !!m.canManageBilling;
  const ownerOnly = (t: string): NextAction => ({ kind: "none", title: t, detail: "Ask your company owner or billing admin." });
  if (sub?.status === "past_due") return owner ? { kind: "portal", title: "Update your payment method", detail: "Your last payment failed. You can keep working while Stripe retries.", cta: "Update card" } : ownerOnly("A payment failed");
  if (sub && sub.cancelAtPeriodEnd && ["active", "trialing"].includes(sub.status))
    return owner ? { kind: "keep", title: `Your plan ends ${day(sub.periodEnd)}`, detail: "Keep it and nothing changes.", cta: "Keep my plan" } : ownerOnly(`The plan ends ${day(sub.periodEnd)}`);
  if (a.mode === "trial" && a.trialEndsAt && a.trialEndsAt - now <= 3 * DAY)
    return owner && m.checkout ? { kind: "link", title: `Your trial ends ${day(a.trialEndsAt)}`, detail: m.founding?.remaining === 0 || m.foundingUsed ? "Choose Pro to keep drafting." : `Choose Pro to keep drafting. The founding price is $${FOUNDING.price}/month for ${FOUNDING.periods} months while places last.`, href: "/pricing", cta: "Choose a plan" } : { kind: "none", title: `Your trial ends ${day(a.trialEndsAt)}`, detail: "Nothing is charged when it ends." };
  if (!a.canCreate) {
    if (!owner) return ownerOnly("Your company needs a plan to create work");
    if (!m.company.trialStartedAt) return { kind: "trial", title: `Start the free ${TRIAL.days} day Pro trial`, detail: "No card. Draft a real job from a photo.", cta: "Start the trial" };
    return m.checkout ? { kind: "link", title: "Choose a plan to keep creating work", detail: "Your jobs stay viewable and exportable meanwhile.", href: "/pricing", cta: "See plans" } : { kind: "none", title: "Paid plans open soon", detail: "Your jobs stay viewable and exportable meanwhile." };
  }
  const img = m.usage?.images;
  if (img && img.allowance > 0 && img.used >= img.allowance) return { kind: "link", title: "Concept pictures used up", detail: img.resetsAt ? `More on ${day(img.resetsAt)}. Drafting still works.` : "Drafting still works.", href: "/", cta: "Start a job" };
  return { kind: "link", title: "Start a job", detail: "From a yard photo or an address.", href: "/", cta: "New job" };
}

/** Usage meters, only for allowances the plan actually has. */
export function meters(m: AccountFacts): { label: string; used: number; limit: number; left: number; resets: string }[] {
  const out = [];
  const ai = m.usage?.ai;
  if (ai && ai.limit > 0) out.push({ label: "AI drafts and rewrites today", used: ai.used, limit: ai.limit, left: Math.max(0, ai.limit - ai.used), resets: "Resets at midnight UTC" });
  const img = m.usage?.images;
  if (img && img.allowance > 0)
    out.push({ label: m.access?.mode === "trial" ? "Concept pictures in the trial" : "Concept pictures this month", used: img.used, limit: img.allowance, left: Math.max(0, img.allowance - img.used), resets: img.resetsAt ? `Resets ${day(img.resetsAt)}` : "For the whole trial" });
  return out;
}
