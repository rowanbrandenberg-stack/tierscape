/**
 * A draft the contractor asked for before they could run it (signed out, or no
 * plan yet). It survives the sign in round trip and checkout in localStorage,
 * and runs once when they come back to that job able to draft. It never runs
 * anything by itself: the job screen checks the server's verdict first.
 */
const KEY = "tierscape.resume";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export interface Resume {
  jobId: string;
  action: "draft";
  at: number;
}

const store = (): Storage | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

export function setResume(jobId: string, action: Resume["action"] = "draft", now = Date.now()) {
  try {
    store()?.setItem(KEY, JSON.stringify({ jobId, action, at: now } satisfies Resume));
  } catch {
    // Storage off: the contractor taps Draft again after signing in.
  }
}

/** The waiting action for this job, if it is recent. */
export function pendingResume(jobId: string, now = Date.now()): Resume | null {
  try {
    const r = JSON.parse(store()?.getItem(KEY) ?? "null") as Resume | null;
    if (!r || r.jobId !== jobId || r.action !== "draft" || !(now - r.at < MAX_AGE_MS) || r.at > now + 60_000) return null;
    return r;
  } catch {
    return null;
  }
}

/** Take the waiting action for this job so it runs once. */
export function takeResume(jobId: string, now = Date.now()): Resume | null {
  const r = pendingResume(jobId, now);
  if (r) clearResume();
  return r;
}

export function clearResume() {
  try {
    store()?.removeItem(KEY);
  } catch {}
}

/** Where to send someone to sign in so they land back on this job. */
export const signInToResume = (jobId: string) => `/signin?next=${encodeURIComponent(`/jobs/${jobId}?resume=draft`)}`;
