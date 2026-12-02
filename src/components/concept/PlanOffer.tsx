"use client";
import { useState } from "react";
import Link from "next/link";
import { useAccount } from "@/client/account";
import { setResume } from "@/client/resume";
import { FOUNDING, PLANS, TRIAL } from "@/lib/billing/plans";
import s from "./PlanOffer.module.css";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

/** The trial terms exactly as the server enforces them. Kept in one place so the offer cannot drift from the rules. */
export function trialTerms(): string {
  return `${TRIAL.days} days of Pro, no card. ${TRIAL.activeJobs === 1 ? "One active job" : `${TRIAL.activeJobs} active jobs`} and ${TRIAL.images} concept pictures. Nothing is charged when it ends, and your work stays.`;
}

/**
 * Shown only when drafting is blocked by the plan. Leads with Pro, offers the
 * free trial as the second choice, and comes back to this job either way:
 * after the trial starts, or after Stripe confirms payment.
 */
export function PlanOffer({ jobId, reason, onActivated }: { jobId: string; reason: "plan" | "plan_feature"; onActivated: () => void }) {
  const me = useAccount((x) => x.me);
  const refresh = useAccount((x) => x.refresh);
  const [busy, setBusy] = useState<"buy" | "trial" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pro = PLANS.pro;
  const owner = !!me?.canManageBilling;
  const checkout = !!me?.checkout;
  const founding = checkout && !me?.foundingUsed && me?.founding?.remaining !== 0;
  const trialOpen = !me?.company?.trialStartedAt && reason === "plan";
  const back = `/jobs/${jobId}`;

  async function buy() {
    setBusy("buy");
    setErr(null);
    setResume(jobId);
    try {
      const r = await fetch("/api/billing/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "pro", cadence: "monthly", founding, next: back }) });
      const j = (await r.json()) as { url?: string; message?: string };
      if (!r.ok || !j.url) throw new Error(j.message ?? "Checkout could not start.");
      window.location.href = j.url;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Checkout could not start.");
      setBusy(null);
    }
  }

  async function trial() {
    setBusy("trial");
    setErr(null);
    setResume(jobId);
    try {
      const r = await fetch("/api/billing/trial", { method: "POST" });
      const j = (await r.json().catch(() => ({}))) as { message?: string };
      if (!r.ok) throw new Error(j.message ?? "The trial could not start.");
      await refresh();
      onActivated();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "The trial could not start.");
      setBusy(null);
    }
  }

  if (!owner)
    return (
      <div className={s.offer} role="note">
        <strong>{reason === "plan_feature" ? "Drafting from a photo is on Pro and Team" : "Your company needs a plan to draft"}</strong>
        <p className="small">Only your company owner can start a plan or the trial. Your photo and notes stay on this job.</p>
      </div>
    );

  return (
    <div className={s.offer} role="note" aria-labelledby="offer-h">
      <p className="label" id="offer-h">{reason === "plan_feature" ? "Drafting from a photo is on Pro" : "Draft this job on Pro"}</p>
      <div className={s.main}>
        <div>
          <span className={s.name}>Pro</span>
          {founding ? (
            <p className={s.price}><span className="num">{usd(FOUNDING.price)}</span> a month for your first {FOUNDING.periods} months, then {usd(FOUNDING.standard)}. Founding price, limited places.</p>
          ) : (
            <p className={s.price}><span className="num">{usd(pro.monthly)}</span> a month, or {usd(pro.annual)} a year.</p>
          )}
          <p className="small">{pro.outcome}</p>
        </div>
        {reason === "plan_feature" ? (
          <Link className="btn solid" href="/account">Change to Pro in your account</Link>
        ) : checkout ? (
          <button className="btn solid" disabled={!!busy} onClick={buy}>{busy === "buy" ? "Opening checkout" : founding ? "Choose Pro at the founding price" : "Choose Pro"}</button>
        ) : (
          <span className="small muted">Paid checkout is not open yet.</span>
        )}
      </div>
      {checkout && reason === "plan" && <p className="small muted">Prices in USD, tax shown at checkout. You come back to this job and the draft starts once Stripe confirms payment.</p>}
      {trialOpen && (
        <div className={s.trial}>
          <div>
            <strong>Or try Pro free</strong>
            <p className="small">{trialTerms()}</p>
          </div>
          <button className="btn quiet" disabled={!!busy} onClick={trial}>{busy === "trial" ? "Starting" : `Start the ${TRIAL.days} day trial`}</button>
        </div>
      )}
      <p className="small muted">Your photo and notes stay on this job. <Link href={`/pricing?next=${encodeURIComponent(back)}`} onClick={() => setResume(jobId)}>Compare all plans</Link></p>
      {err && <p className="warn" role="alert">{err}</p>}
    </div>
  );
}
