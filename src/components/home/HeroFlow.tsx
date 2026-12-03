import Image from "next/image";
import s from "./HeroFlow.module.css";

/**
 * The homepage example: one yard photo becomes Simple, Standard and Premium,
 * and the client picks one in a proposal. The pictures are example renders
 * made in TierScape; the figures are examples, labelled so nobody mistakes
 * them for a real job.
 */
const SIZES = "(max-width: 520px) 34vw, (max-width: 1100px) 30vw, 260px";

const OPTIONS: { kind: "simple" | "standard" | "premium"; label: string; alt: string; name: string; price: string; line: string; featured?: boolean }[] = [
  { kind: "simple", label: "Simple", alt: "Simple: gray paver patio", name: "Concrete paver patio", price: "$6,480", line: "Same base and compaction, plainer pavers" },
  { kind: "standard", label: "Standard", alt: "Standard: tan pavers with a dark border", name: "Paver patio with border", price: "$8,950", line: "Exactly what the client asked for", featured: true },
  { kind: "premium", label: "Premium", alt: "Premium: flagstone style patio with a border, shrubs and path lights", name: "Flagstone, bed and lights", price: "$12,400", line: "+$1,950 flagstone · +$1,500 bed and lights" },
];

export function HeroFlow() {
  return (
    <figure className={s.flow} aria-label="Example: a yard photo becomes three priced options and a proposal">
      <div className={s.head}>
        <span className={s.example}>Example</span>
        <span className="small muted">Example figures, not a real job</span>
      </div>
      <ol className={s.steps}>
        <li className={s.photo}>
          <span className="label">1 · Your photo</span>
          <div className={s.frame}>
            <Image src="/examples/example-before.webp" alt="Backyard before: bare dirt and weeds outside the back door" fill priority sizes="(max-width: 520px) 70vw, 260px" />
          </div>
          <p className="small">&ldquo;Can you put a patio by the back door?&rdquo;</p>
        </li>
        <li className={s.options}>
          <span className="label">2 · Three ways to build it</span>
          <div className={s.cards}>
            {OPTIONS.map((o) => (
              <div key={o.kind} className={o.featured ? `${s.card} ${s.featured}` : s.card}>
                <div className={s.frame}>
                  <Image src={`/examples/example-${o.kind}.webp`} alt={o.alt} fill loading="lazy" sizes={SIZES} />
                </div>
                <div className={s.cardBody}>
                  <span className={s.tier}>{o.label}</span>
                  <strong className={s.price}>{o.price}</strong>
                  <span className={s.line}>{o.line}</span>
                </div>
              </div>
            ))}
          </div>
          <p className={`small muted ${s.note}`}>Example renders made in Tierscape.</p>
        </li>
        <li className={s.proposal}>
          <span className="label">3 · One link to the client</span>
          <div className={s.doc}>
            <span className="small muted">Proposal</span>
            <strong>Paver patio with border</strong>
            <span className={s.picked}>Standard · chosen</span>
            <span className="small">Signed · 50% deposit paid</span>
          </div>
        </li>
      </ol>
      <figcaption className="small muted">
        Concept pictures in TierScape are edited from your own photo, keep its angle and light, and are marked as concepts. You check every price and picture before the client sees anything.
      </figcaption>
    </figure>
  );
}
