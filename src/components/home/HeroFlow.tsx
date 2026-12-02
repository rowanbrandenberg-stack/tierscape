import { YardSketch, type Sketch } from "./YardSketch";
import s from "./HeroFlow.module.css";

/**
 * The homepage example: one yard photo becomes Simple, Standard and Premium,
 * and the client picks one in a proposal. Drawn, with example figures, and
 * labelled as such so nobody mistakes it for a real job or a real render.
 */
const OPTIONS: { kind: Sketch; label: string; name: string; price: string; line: string; featured?: boolean }[] = [
  { kind: "simple", label: "Simple", name: "Concrete paver patio", price: "$6,480", line: "Same base and compaction, plainer pavers" },
  { kind: "standard", label: "Standard", name: "Paver patio with border", price: "$8,950", line: "Exactly what the client asked for", featured: true },
  { kind: "premium", label: "Premium", name: "Flagstone, bed and lights", price: "$12,400", line: "+$1,950 flagstone · +$1,500 bed and lights" },
];

export function HeroFlow() {
  return (
    <figure className={s.flow} aria-label="Example: a yard photo becomes three priced options and a proposal">
      <div className={s.head}>
        <span className={s.example}>Example</span>
        <span className="small muted">Illustration with example figures, not a real job</span>
      </div>
      <ol className={s.steps}>
        <li className={s.photo}>
          <span className="label">1 · Your photo</span>
          <div className={s.frame}><YardSketch kind="photo" title="Drawn example of a yard photo: bare soil and weeds by the back door" /></div>
          <p className="small">&ldquo;Can you put a patio by the back door?&rdquo;</p>
        </li>
        <li className={s.options}>
          <span className="label">2 · Three ways to build it</span>
          <div className={s.cards}>
            {OPTIONS.map((o) => (
              <div key={o.kind} className={o.featured ? `${s.card} ${s.featured}` : s.card}>
                <div className={s.frame}><YardSketch kind={o.kind} title={`Drawn example of the ${o.label} concept`} /></div>
                <div className={s.cardBody}>
                  <span className={s.tier}>{o.label}</span>
                  <strong className={s.price}>{o.price}</strong>
                  <span className={s.line}>{o.line}</span>
                </div>
              </div>
            ))}
          </div>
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
