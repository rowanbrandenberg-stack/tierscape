"use client";
import { useEffect } from "react";
import { useMounted } from "@/client/useMounted";
import { ProfileSettings } from "./ProfileSettings";
import { PriceBook } from "./PriceBook";
import { Connections } from "./Connections";
import { EstimatingRules } from "./EstimatingRules";
import { PaymentsSettings } from "./PaymentsSettings";
import { ProposalDefaults } from "./ProposalDefaults";
import { Readiness } from "../proposal/Readiness";
import s from "./settings.module.css";

/** Settings in the order a contractor sets up: who you are, what work costs you, what proposals say, then the plumbing. */
const GROUPS = [
  { id: "company", title: "Company and branding", blurb: "Your name, license, contact details, logo and colors, on every proposal." },
  { id: "estimating", title: "Estimating rates and pricing", blurb: "Crew cost, margin, overhead and the rate book every price is built from." },
  { id: "proposals", title: "Proposal defaults", blurb: "Deposit, warranty and how clients pay." },
  { id: "advanced", title: "Advanced and integrations", blurb: "Connected services and what this server has set up." },
] as const;

export function SettingsView() {
  const mounted = useMounted();
  // Sections render after mount, so a link like /settings#proposal has to be scrolled to by hand.
  useEffect(() => {
    if (mounted && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, [mounted]);
  const body: Record<(typeof GROUPS)[number]["id"], React.ReactNode> = {
    company: <ProfileSettings />,
    estimating: <><PriceBook /><EstimatingRules /></>,
    proposals: <><ProposalDefaults /><PaymentsSettings /></>,
    advanced: <Connections />,
  };
  return (
    <main className="page">
      <header className={s.top}>
        <p className="label">Settings</p>
        <h1 className="title">Your company, your prices.</h1>
        <nav className={s.jump} aria-label="Settings sections">
          {GROUPS.map((g) => <a key={g.id} href={`#${g.id}`}>{g.title}</a>)}
        </nav>
      </header>
      {mounted && (
        <div className={s.sections}>
          <Readiness />
          {GROUPS.map((g) => (
            <div key={g.id} id={g.id} className={s.group} aria-labelledby={`${g.id}-g`}>
              <div className={s.groupHead}>
                <h2 id={`${g.id}-g`} className={s.groupTitle}>{g.title}</h2>
                <p className="small muted">{g.blurb}</p>
              </div>
              {body[g.id]}
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
