import { describe, expect, it, vi } from "vitest";
import { startNotice, startPhotoJob, StartError, type StartDeps } from "./photoStart";
import { PhotoStoreError } from "./photoStore";

const photo = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
const input = { request: "Install a 10 × 13 ft paver patio", notes: "", address: "", photo };
const deps = (over: Partial<StartDeps> = {}): StartDeps => ({
  savePhoto: vi.fn(async () => ({ place: "device" as const, error: null })),
  saveJob: vi.fn(),
  canUpload: false,
  upload: vi.fn(async () => ({ photoId: "ph_1" })),
  ...over,
});
const tabOnly = async () => ({ place: "tab" as const, error: new PhotoStoreError("x", "write", { name: "UnknownError", message: "Blob" }) });

describe("starting a photo job", () => {
  it("keeps the photo under the job's key before saving the job, and carries the request", async () => {
    const d = deps();
    const r = await startPhotoJob(input, d, null);
    expect(d.savePhoto).toHaveBeenCalledWith(`concept:${r.job.id}`, photo);
    expect(d.saveJob).toHaveBeenCalledWith(r.job);
    expect(r.job.concept?.request).toBe("Install a 10 × 13 ft paver patio");
    expect(r).toMatchObject({ photo: "device", jobInTabOnly: false });
  });

  it("a retry reuses the same job instead of making another", async () => {
    const first = await startPhotoJob(input, deps(), null);
    const again = await startPhotoJob({ ...input, request: "Install a 10 × 13 ft paver patio with a border" }, deps(), first.job);
    expect(again.job.id).toBe(first.job.id);
    expect(again.job.concept?.request).toContain("border");
  });

  it("signed in: a photo the browser will not store goes to the account instead", async () => {
    const d = deps({ savePhoto: tabOnly, canUpload: true });
    const r = await startPhotoJob(input, d, null);
    expect(d.upload).toHaveBeenCalledTimes(1);
    expect(r.photo).toBe("account");
    expect(r.job.concept?.photoId).toBe("ph_1");
  });

  it("an upload failure is reported as an upload failure, not a device storage one", async () => {
    const d = deps({ savePhoto: tabOnly, canUpload: true, upload: vi.fn(async () => Promise.reject(new Error("Sign in first."))) });
    const e = await startPhotoJob(input, d, null).catch((x) => x);
    expect(e).toBeInstanceOf(StartError);
    expect(e).toMatchObject({ step: "upload", detail: "UnknownError" });
    expect(e.message).toContain("Sign in first.");
    expect(d.saveJob).not.toHaveBeenCalled();
  });

  it("signed out with no storage: continues for this tab and warns before sign in would lose it", async () => {
    const r = await startPhotoJob(input, deps({ savePhoto: tabOnly }), null);
    expect(r.photo).toBe("tab");
    expect(startNotice(r, false)).toMatch(/private browsing/);
  });

  it("a full localStorage does not block the job in this tab", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const r = await startPhotoJob(input, deps({ saveJob: () => { throw new DOMException("full", "QuotaExceededError"); } }), null);
    expect(r.jobInTabOnly).toBe(true);
    expect(startNotice(r, false)).toMatch(/storage is full/);
  });
});
