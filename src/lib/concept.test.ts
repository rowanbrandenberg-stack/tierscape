import { describe, expect, it } from "vitest";
import { adoptDraft, conceptRenderPrompt, DRAFT_SYSTEM, DraftInvalid, DraftSchema, draftPrompt, emptyConcept, optionPrompt, TIER_LABEL, tierProblems, type DraftOutput } from "./concept";
import { DEFAULT_RATES } from "./estimate";

/**
 * TEST FIXTURE ONLY. A hand written stand in for a model reply, used to check
 * validation and adoption. It is never shown as AI output in the app.
 */
const opt = (tier: "basic" | "standard" | "premium", extra: Partial<DraftOutput["options"][number]> = {}) => ({
  tier,
  name: `${tier} patio`,
  summary: "Summary",
  prep_note: "Prep differs",
  includes: ["Relay pavers"],
  excludes: tier === "basic" ? ["Plain concrete pavers instead of tumbled stone"] : [],
  limitations: tier === "basic" ? ["Fewer colours to choose from"] : [],
  benefits: ["Looks tidy"],
  crew_steps: ["Lift pavers"],
  items: [
    { label: "Road base", kind: "material" as const, basis: "area" as const, rate: 0.02, unit: "ton", rate_key: "road_base", unit_cost_estimate: 999, waste_pct: 10, work_package: "prep" as const },
    { label: "Mystery stone", kind: "material" as const, basis: "area" as const, rate: 1, unit: "sq ft", rate_key: null, unit_cost_estimate: 7, waste_pct: 5, work_package: "materials" as const },
  ],
  visual_change: "New paver surface",
  visual_keep: "House and deck",
  upgrades: tier === "premium" ? [{ name: "Natural stone surface", item_labels: ["Mystery stone"] }] : [],
  ...extra,
});
const FIXTURE: DraftOutput = {
  observations: [{ text: "Reddish square pavers border a bare area", basis: "visible" }],
  assumptions: ["Existing sand is not compacted"],
  questions: [{ question: "Is there a downspout here?", why: "Drainage changes the base" }],
  size_estimate: { low_sqft: 100, high_sqft: 140, edge_ft: 44, basis: "12 in pavers" },
  options: [opt("basic"), opt("standard"), opt("premium")],
};

describe("adopting a draft", () => {
  it("matches the schema the model is held to", () => {
    expect(DraftSchema.safeParse(FIXTURE).success).toBe(true);
  });

  it("uses the contractor's rate book cost, keeps unmatched costs flagged as estimates", () => {
    const c = adoptDraft(FIXTURE, emptyConcept("Fix this patio"), DEFAULT_RATES, "test-model");
    expect(c.options.map((o) => o.tier)).toEqual(["basic", "standard", "premium"]);
    const [base, mystery] = c.options[1].items;
    expect(base.unitCost).toBe(38);
    expect(base.costSource).toBe("rate_book");
    expect(mystery.unitCost).toBe(7);
    expect(mystery.costSource).toBe("ai_estimate");
    expect(mystery.reviewed).toBe(false);
  });

  it("keeps a photo guess as an unconfirmed estimate", () => {
    const c = adoptDraft(FIXTURE, emptyConcept(), DEFAULT_RATES, "m");
    expect(c.measurement).toMatchObject({ areaSqft: 120, edgeFt: 44, source: "photo_estimate", confirmed: false });
    expect(c.sizeGuess).toMatchObject({ lowSqft: 100, highSqft: 140 });
  });

  it("never overwrites a size the contractor entered", () => {
    const prev = { ...emptyConcept(), measurement: { areaSqft: 96, edgeFt: 40, source: "contractor" as const, confirmed: true, note: "" } };
    expect(adoptDraft(FIXTURE, prev, DEFAULT_RATES, "m").measurement.areaSqft).toBe(96);
  });

  it("refuses a draft missing an option or a Simple option that hides how it differs", () => {
    expect(() => adoptDraft({ ...FIXTURE, options: FIXTURE.options.slice(0, 2) }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(DraftInvalid);
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic", { excludes: [], limitations: [] }), opt("standard"), opt("premium")] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/differs from Standard/);
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic", { items: [] }), opt("standard"), opt("premium")] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/no line items/);
  });

  it("Simple never drops the preparation Standard needs", () => {
    const stone = opt("basic").items[1];
    // No preparation at all.
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic", { items: [stone] }), opt("standard"), opt("premium")] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/preparation Standard includes/);
    // Preparation, but not the base Standard uses.
    const grading = { ...opt("basic").items[0], label: "Rough grading", rate_key: null };
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic", { items: [grading, stone] }), opt("standard"), opt("premium")] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/drops preparation Standard needs: Road base/);
  });

  it("every Premium upgrade is tied to a line that prices it", () => {
    const c = adoptDraft(FIXTURE, emptyConcept(), DEFAULT_RATES, "m");
    const premium = c.options[2];
    expect(premium.upgrades).toHaveLength(1);
    expect(premium.items.find((it) => it.id === premium.upgrades![0].itemIds[0])?.label).toBe("Mystery stone");
    expect(c.options[0].upgrades).toBeUndefined();
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic"), opt("standard"), opt("premium", { upgrades: [] })] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/does not list its upgrades/);
    expect(() => adoptDraft({ ...FIXTURE, options: [opt("basic"), opt("standard"), opt("premium", { upgrades: [{ name: "Fire pit", item_labels: ["Fire pit kit"] }] })] }, emptyConcept(), DEFAULT_RATES, "m")).toThrow(/Fire pit" has no line item/);
  });

  it("flags an upgrade whose line the contractor later deleted", () => {
    const c = adoptDraft(FIXTURE, emptyConcept(), DEFAULT_RATES, "m");
    expect(tierProblems(c.options)).toEqual([]);
    const premium = { ...c.options[2], items: c.options[2].items.filter((it) => it.label !== "Mystery stone") };
    expect(tierProblems([c.options[0], c.options[1], premium])).toEqual(['The Premium upgrade "Natural stone surface" no longer has a line pricing it.']);
  });

  it("keeps answered questions and asks no more than three new ones", () => {
    const prev = { ...emptyConcept(), questions: [{ id: "q1", question: "Old", why: "", answer: "Yes" }] };
    const raw = { ...FIXTURE, questions: Array.from({ length: 6 }, (_, i) => ({ question: `Q${i}`, why: "w" })) };
    const c = adoptDraft(raw, prev, DEFAULT_RATES, "m");
    expect(c.questions[0].answer).toBe("Yes");
    expect(c.questions.filter((q) => !q.answer)).toHaveLength(3);
  });

  it("a new draft clears the contractor's earlier review", () => {
    const prev = { ...emptyConcept(), review: { scopes: true, preliminary: true } };
    expect(adoptDraft(FIXTURE, prev, DEFAULT_RATES, "m").review).toEqual({ scopes: false, preliminary: false });
  });
});

describe("instructions", () => {
  it("passes a contractor measurement and the rate book to the model", () => {
    const p = draftPrompt({ request: "Fix patio", notes: "Play sand, no base", location: null, answers: [], measurement: { areaSqft: 96, edgeFt: 40, source: "contractor", confirmed: true, note: "" }, laborRate: 60, crewSize: 2, experience: "", rates: DEFAULT_RATES });
    expect(p).toContain("96 sq ft");
    expect(p).toContain("road_base |");
    expect(p).toContain("Play sand, no base");
  });

  it("names the options and their roles: Standard is the request, Simple keeps the prep, Premium prices upgrades", () => {
    expect(TIER_LABEL.basic).toBe("Simple");
    expect(DRAFT_SYSTEM).toMatch(/Standard\) is the anchor: exactly what the client asked for/);
    expect(DRAFT_SYSTEM).toMatch(/never cuts necessary preparation, base, compaction, drainage or structure/);
    expect(DRAFT_SYSTEM).toMatch(/Every upgrade must be priced/);
    expect(DRAFT_SYSTEM).not.toMatch(/what preparation it skips/);
  });

  it("a Simple rewrite is told which preparation to keep", () => {
    const c = adoptDraft(FIXTURE, emptyConcept("Fix patio"), DEFAULT_RATES, "m");
    const ctx = { request: "Fix patio", notes: "", location: null, answers: [], measurement: null, laborRate: 60, crewSize: 2, experience: "", rates: DEFAULT_RATES };
    expect(optionPrompt(ctx, c, "basic", "cheaper")).toContain("- Road base (road_base)");
    expect(optionPrompt(ctx, c, "premium", "more")).not.toContain("Simple must keep");
  });

  it("Premium pictures show only the priced upgrades", () => {
    const p = conceptRenderPrompt({ name: "x", visual: { change: "Stone patio", keep: "House" }, upgrades: [{ name: "Natural stone surface", itemIds: ["a"] }] }, "Fix patio");
    expect(p).toContain("The only upgrades to show are: Natural stone surface.");
    expect(conceptRenderPrompt({ name: "x", visual: { change: "Pavers", keep: "" } }, "r")).not.toContain("only upgrades");
  });

  it("render instructions keep the viewpoint and surroundings", () => {
    const p = conceptRenderPrompt({ name: "x", visual: { change: "New pavers", keep: "Stone house" } }, "Fix patio");
    expect(p).toMatch(/exact camera position/);
    expect(p).toContain("Change only this: New pavers");
    expect(p).toContain("Stone house");
  });
});
