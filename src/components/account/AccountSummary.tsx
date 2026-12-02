"use client";
import { useState } from "react";
import Link from "next/link";
import { useAccount } from "@/client/account";
import { meters, nextAction, planLine } from "@/lib/accountState";
import { usd } from "@/lib/billing/plans";
import s from "./AccountSummary.module.css";

async function post<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const j = (await r.json().catch(() => ({}))) as T & { message?: string };
  if (!r.ok) throw new Error(j.message ?? "Something went wrong.");
  return j;
}

/**
 * The top of the account page: where the plan stands, what is left to use and
 * when it resets, and the one thing to do next. Every figure comes from the
 * server's own account answer.
 */
export function AccountSummary() {
  const me = useAccount((x) => x.me);
  const checked = useAccount((x) => x.checked);
  const refresh = useAccount((x) => x.refresh);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!checked)
    return (
      <section className={s.summary} aria-busy="true" aria-label="Loading your account">
        <div className={`${s.plan} ${s.skeleton}`} />
        <div className={`${s.next} ${s.skeleton}`} />
      </section>
    );
  if (!me)
    return (
      <section className={s.summary} role="alert">
        <div className={s.next}>
          <span className="label">Account</span>
          <strong className={s.nextTitle}>Your account could not be loaded</strong>
          <p className="small">Check your connection. Your jobs in this browser are safe.</p>
          <button className="btn solid" onClick={() => void refresh()}>Try again</button>
        </div>
      </section>
    );

  const act = nextAction(me);
  const plan = me.signedIn && me.company && me.access ? planLine(me) : null;
  const ms = meters(me);

  async function doAction() {
    setBusy(true);
    setErr(null);
    try {
      if (act.kind === "trial") await post("/api/billing/trial");
      if (act.kind === "keep") await post("/api/billing/change", { step: "confirm", to: "reactivate" });
      if (act.kind === "portal") {
        const r = await post<{ url: string }>("/api/billing/portal");
        window.location.href = r.url;
        return;
      }
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={s.summary} aria-label="Plan, usage and next step">
      {plan && (
        <div className={s.plan} data-tone={plan.tone}>
          <span className={s.kicker}>Your plan</span>
          <strong className={s.planName}>{plan.name}</strong>
          <p>{plan.status}</p>
          {me.nextCharge && <p className={s.charge}>Next charge <span className="num">{usd(me.nextCharge.amount)}</span> on {new Date(me.nextCharge.at).toLocaleDateString("en-US", { month: "long", day: "numeric" })}, plus any sales tax.</p>}
          {ms.length > 0 && (
            <ul className={s.meters}>
              {ms.map((m) => (
                <li key={m.label}>
                  <div className={s.meterHead}>
                    <span>{m.label}</span>
                    <span className="num">{m.left} of {m.limit} left</span>
                  </div>
                  <div className={s.bar} role="meter" aria-label={m.label} aria-valuemin={0} aria-valuemax={m.limit} aria-valuenow={m.used}>
                    <span style={{ width: `${Math.min(100, (m.used / m.limit) * 100)}%` }} />
                  </div>
                  <span className={s.reset}>{m.resets}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div className={s.next}>
        <span className="label">Next</span>
        <strong className={s.nextTitle}>{act.title}</strong>
        <p className="small">{act.detail}</p>
        {act.kind === "link" && <Link className="btn solid" href={act.href}>{act.cta}</Link>}
        {(act.kind === "trial" || act.kind === "keep" || act.kind === "portal") && (
          <button className="btn solid" disabled={busy} onClick={doAction}>{busy ? "Working" : act.cta}</button>
        )}
        {err && <p className="warn" role="alert">{err}</p>}
      </div>
    </section>
  );
}

