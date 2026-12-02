"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { useAccount } from "@/client/account";
import { useSettings } from "@/client/settingsStore";
import { defaultSettings } from "@/lib/settings";
import s from "./CompanyName.module.css";

const SAMPLE = defaultSettings().profile.company;

/** True when a signed in company still has no real name: the same step for email, Google and Apple sign ins. */
export function needsCompanyName(p: { signedIn: boolean; hasCompany: boolean; ready: boolean; profileCompany: string }): boolean {
  return p.signedIn && p.hasCompany && p.ready && (!p.profileCompany.trim() || p.profileCompany.trim() === SAMPLE);
}

/**
 * Onboarding asks for the company name itself. Providers are never relied on
 * for it: Apple may hide the email behind a relay and only sends a name once.
 */
export function CompanyName() {
  const me = useAccount((x) => x.me);
  const cloud = useAccount((x) => x.cloud);
  const company = useSettings((x) => x.profile.company);
  const setProfile = useSettings((x) => x.setProfile);
  const path = usePathname();
  const [name, setName] = useState("");
  const [later, setLater] = useState(false);
  const show = !later && !path.startsWith("/p/") && !path.startsWith("/auth/") && needsCompanyName({ signedIn: !!me?.signedIn, hasCompany: !!me?.company, ready: cloud === "ready", profileCompany: company });
  if (!show) return null;

  function save(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim().slice(0, 120);
    if (!n) return;
    // Saved with the profile; the settings sync renames the company on the server too.
    setProfile({ company: n });
    void useAccount.getState().refresh();
  }

  return (
    <aside className={s.bar} aria-labelledby="company-name-h">
      <form className={s.form} onSubmit={save}>
        <label className={s.label} htmlFor="company-name" id="company-name-h">What is your company called? It goes on your proposals.</label>
        <div className={s.row}>
          <input id="company-name" className="input" name="organization" autoComplete="organization" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="Pine Ridge Landscapes" />
          <button className="btn solid" disabled={!name.trim()}>Save</button>
          <button type="button" className="link small" onClick={() => setLater(true)}>Later</button>
        </div>
      </form>
    </aside>
  );
}
