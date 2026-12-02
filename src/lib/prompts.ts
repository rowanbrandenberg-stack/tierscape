/**
 * Every AI instruction Tierscape uses, shared by the server (API keys) and
 * manual mode (the contractor pastes it into their own Claude or ChatGPT),
 * so both give the same answer shape.
 */

/** Pull the JSON out of a model reply, with or without a code fence or chatter around it. */
export function parseJsonReply<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
  const start = Math.min(...["{", "["].map((c) => (text.indexOf(c) < 0 ? Infinity : text.indexOf(c))));
  const raw = fenced ?? (Number.isFinite(start) ? text.slice(start) : text);
  return JSON.parse(raw.trim().replace(/[^}\]]*$/, "")) as T;
}

/* ---------- plant growth ---------- */

export const estimatePrompt = (location: string, plants: { name: string; kind: string }[]) =>
  `You are a horticulture reference for a landscape contractor. Job location: ${location}.\n` +
  "For each plant below, estimate its realistic size 10 years after planting in that specific location. Account for elevation, growing season length, winter lows, summer heat, rainfall and typical soil there, so the same plant can come out a different size in a different place. If a plant is unlikely to survive there, say so in the note.\n" +
  'Reply with only a JSON array, one object per plant in the same order: {"name": string, "height_ft": number, "spread_ft": number, "note": string}. Keep each note under 20 words and use no hyphens or dashes.\n\nPlants:\n' +
  plants.slice(0, 40).map((p, i) => `${i + 1}. ${p.name.slice(0, 80)} (${p.kind})`).join("\n");

export type Estimate = { name: string; height_ft: number; spread_ft: number; note: string };
export const normEstimates = (r: unknown): Estimate[] =>
  (Array.isArray(r) ? r : []).filter((x) => x && Number.isFinite(Number(x.height_ft)) && Number.isFinite(Number(x.spread_ft))).map((x) => ({ name: String(x.name ?? ""), height_ft: Number(x.height_ft), spread_ft: Number(x.spread_ft), note: String(x.note ?? "").slice(0, 200) }));

/* ---------- where a photo was taken ---------- */

export const LOCATE_PROMPT =
  "Image 1 is a top down plan of one property with north at the top. A grid splits it into columns A to J from left to right and rows 1 to 10 from top to bottom. Colored outlines are planned work areas with labels.\n" +
  "Image 2 is a photo taken at ground level somewhere on this property.\n" +
  "Work out where the photographer stood and which way the camera pointed. Match what is in the photo to the plan: the house walls and roof line, fences, driveway, sidewalk and street, trees, sheds and any paving.\n" +
  'Reply with only JSON: {"x_pct": number, "y_pct": number, "facing_deg": number, "confidence": "high" or "medium" or "low", "reason": string}. x_pct runs 0 to 100 from the left edge, y_pct 0 to 100 from the top edge. facing_deg is the compass direction the camera points: 0 north, 90 east, 180 south, 270 west. Keep the reason under 25 words and use no hyphens or dashes.';

export type Located = { xPct: number; yPct: number; facingDeg: number; confidence: string; reason: string };
export function normLocate(r: { x_pct?: unknown; y_pct?: unknown; facing_deg?: unknown; confidence?: unknown; reason?: unknown }): Located | null {
  if (![r.x_pct, r.y_pct, r.facing_deg].every((n) => Number.isFinite(Number(n)))) return null;
  return { xPct: Number(r.x_pct), yPct: Number(r.y_pct), facingDeg: Number(r.facing_deg), confidence: String(r.confidence ?? "low"), reason: String(r.reason ?? "").slice(0, 200) };
}
