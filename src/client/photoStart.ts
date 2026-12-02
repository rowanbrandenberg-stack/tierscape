import { photoJob } from "@/lib/jobs";
import type { Job } from "@/lib/types";
import type { PhotoPlace, PhotoStoreError } from "./photoStore";

/**
 * Starting a photo job, step by step, so each failure says what actually
 * failed: keeping the photo on this device, saving the job, or uploading the
 * photo to the account. Nothing navigates until the photo is kept somewhere
 * the next screen can read it, and a retry reuses the same job instead of
 * making another one.
 */

export type StartStep = "photo" | "job" | "upload";

export class StartError extends Error {
  constructor(
    message: string,
    readonly step: StartStep,
    readonly detail: string | null = null,
  ) {
    super(message);
    this.name = "StartError";
  }
}

export interface StartInput {
  request: string;
  notes: string;
  address: string;
  photo: Blob;
}

export interface StartDeps {
  savePhoto: (id: string, blob: Blob) => Promise<{ place: Exclude<PhotoPlace, "missing">; error: PhotoStoreError | null }>;
  /** Saves the job in this browser. May throw when storage is full or turned off; the job still exists for this tab. */
  saveJob: (job: Job) => void;
  /** Signed in with a company, so the photo can be kept in the account when the device cannot keep it. */
  canUpload: boolean;
  upload: (job: Job, photo: Blob) => Promise<{ photoId: string }>;
}

export interface Started {
  job: Job;
  /** device: survives reloads and sign in. account: saved privately to the account. tab: only until this tab closes or reloads. */
  photo: "device" | "account" | "tab";
  /** The job itself could not be saved in this browser, only kept for this tab. */
  jobInTabOnly: boolean;
}

/** The concept photo key for a job. */
export const conceptPhotoKey = (jobId: string) => `concept:${jobId}`;

export async function startPhotoJob(input: StartInput, deps: StartDeps, existing: Job | null): Promise<Started> {
  // A retry keeps the same job: only the words can have changed.
  const job = existing ? structuredClone(existing) : photoJob(input.request, input.address, input.notes);
  if (existing) {
    const fresh = photoJob(input.request, input.address, input.notes);
    job.name = fresh.name;
    job.site = { ...job.site, address: fresh.site.address };
    job.concept = { ...job.concept!, request: fresh.concept!.request, notes: fresh.concept!.notes };
  }

  const kept = await deps.savePhoto(conceptPhotoKey(job.id), input.photo);
  let photo: Started["photo"] = kept.place;
  if (kept.place === "tab" && deps.canUpload && !job.concept!.photoId) {
    try {
      const { photoId } = await deps.upload(job, input.photo);
      job.concept = { ...job.concept!, photoId };
      photo = "account";
    } catch (e) {
      const why = e instanceof Error ? e.message : "The upload failed.";
      throw new StartError(`This browser would not store the photo, and uploading it to your account failed: ${why}`, "upload", kept.error?.cause?.name ?? null);
    }
  } else if (job.concept!.photoId) {
    photo = "account";
  }

  let jobInTabOnly = false;
  try {
    deps.saveJob(job);
  } catch (e) {
    jobInTabOnly = true;
    const name = e && typeof e === "object" && "name" in e ? String((e as { name: unknown }).name) : "Error";
    console.warn("[tierscape] job storage failed", { step: "job", name });
  }
  return { job, photo, jobInTabOnly };
}

/** What to tell the contractor about where the photo is, or null when all is well. */
export function startNotice(s: Pick<Started, "photo" | "jobInTabOnly">, signedIn: boolean): string | null {
  if (s.photo === "tab")
    return signedIn
      ? "This browser would not store the photo, so it is only kept while this tab stays open. Draft now, or add the photo again if you reload."
      : "This browser would not store the photo (private browsing or storage turned off), so it is only kept while this tab stays open. Signing in opens a new page and would lose it: switch off private browsing, or sign in first and then add the photo.";
  if (s.jobInTabOnly) return "This browser's storage is full or turned off, so the job is only kept while this tab stays open. Sign in to keep it in your account.";
  return null;
}
