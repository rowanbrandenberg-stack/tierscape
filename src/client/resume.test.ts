import { beforeEach, describe, expect, it } from "vitest";
import { pendingResume, setResume, signInToResume, takeResume } from "./resume";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  globalThis.localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), clear: () => mem.clear(), key: () => null, length: 0 } as Storage;
});

describe("resuming a draft through sign in", () => {
  it("runs once, only for the same job, and only while recent", () => {
    const now = Date.UTC(2026, 11, 2, 12);
    setResume("job_a", "draft", now);
    expect(pendingResume("job_b", now)).toBeNull();
    expect(takeResume("job_a", now + 60_000)?.jobId).toBe("job_a");
    expect(takeResume("job_a", now + 60_000)).toBeNull();
    setResume("job_a", "draft", now);
    expect(pendingResume("job_a", now + 25 * 3_600_000)).toBeNull();
  });
  it("sign in comes back to the job", () => {
    expect(signInToResume("job_a")).toBe("/signin?next=%2Fjobs%2Fjob_a%3Fresume%3Ddraft");
  });
});
