import Link from "next/link";
import { StartJob } from "@/components/home/StartJob";
import { JobList } from "@/components/home/JobList";
import { HeroFlow } from "@/components/home/HeroFlow";
import s from "./home.module.css";

export default function Home() {
  return (
    <main className="page">
      <div className={s.top}>
        <section className={s.hero}>
          <p className="label">For landscaping contractors</p>
          <h1 className={s.headline}>Show clients three ways to build their project—and a reason to upgrade.</h1>
          <p className={s.lede}>
            Add a photo of the yard and what the client asked for. TierScape drafts a Standard option that is exactly the request, a Simple one that costs less without cutting the prep, and a Premium one with every upgrade priced, from your own rates. You check it, send one link, and the client picks, signs and pays the deposit.
          </p>
          <StartJob />
          <p className="small muted">
            Try it before you sign up: pick a photo and write the request first. You only sign in when TierScape drafts the options. <Link href="/pricing">See plans and the free trial</Link>
          </p>
        </section>
        <HeroFlow />
      </div>
      <JobList />
    </main>
  );
}
