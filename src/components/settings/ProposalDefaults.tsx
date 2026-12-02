"use client";
import { useSettings } from "@/client/settingsStore";
import { DEFAULT_WARRANTY, depositPctOf } from "@/lib/settings";
import s from "./settings.module.css";

const n = (v: string) => {
  const x = Number.parseFloat(v);
  return Number.isFinite(x) && x >= 0 ? x : 0;
};

/** What every proposal starts with: the deposit at signing and the warranty the homeowner agrees to. */
export function ProposalDefaults() {
  const { pricing, setPricing, profile, setProfile } = useSettings();
  return (
    <section id="proposal" className={s.section} aria-labelledby="proposal-h">
      <div className={s.aside}>
        <h2 id="proposal-h" className="head">Proposal terms</h2>
        <p className="small muted">Used on every proposal you send.</p>
      </div>
      <div className={s.content}>
        <div className="field" style={{ maxWidth: 260 }}>
          <label className="label" htmlFor="dep">Deposit at signing, %</label>
          <input id="dep" className={`input num ${s.numIn}`} type="number" min={0} max={100} step={5} value={depositPctOf(pricing)} onChange={(e) => setPricing((p) => void (p.depositPct = Math.min(100, n(e.target.value))))} />
          <span className="small muted">Used for split terms. The balance is due on completion.</span>
        </div>
        <div className="field">
          <label className="label" htmlFor="warranty">Warranty terms</label>
          <textarea id="warranty" className="input" rows={4} maxLength={1500} value={profile.warranty ?? ""} onChange={(e) => setProfile({ warranty: e.target.value })} />
          <span className="small muted">
            The homeowner agrees to these when they sign.{" "}
            {profile.warranty === DEFAULT_WARRANTY ? "This is still the starting text: make sure it is what you offer." : ""}
          </span>
        </div>
      </div>
    </section>
  );
}
