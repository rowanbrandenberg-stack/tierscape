"use client";
import { uid } from "@/lib/jobs";
import { round1 } from "@/lib/geometry";
import { toPlan } from "@/lib/projection";
import type { LikelyUtility } from "@/lib/types";
import { api } from "./api";
import { useEditor } from "./editor";

/**
 * Fill the likely utilities layer from public utility maps. Items from older
 * jobs that came from another source are kept.
 */
export async function findLikelyUtilities(): Promise<{ found: number; errors: string[] }> {
  const job = useEditor.getState().job!;
  const origin = job.site.origin;
  if (!origin) return { found: 0, errors: ["Public maps need a real address."] };
  try {
    const r = await api.publicUtilities({ lat: origin.lat, lon: origin.lon, radiusM: Math.max(120, Math.hypot(job.site.extent.w, job.site.extent.h) * 0.3048) });
    const found: LikelyUtility[] = r.features.map((f) => ({ id: uid("lk"), type: f.type, pts: f.pts.map((p) => round1(toPlan(origin, p))), label: f.label, source: "public", overhead: f.overhead || undefined }));
    useEditor.getState().commit((j) => {
      j.likely = [...(j.likely ?? []).filter((l) => l.source !== "public"), ...found];
    });
    return { found: found.length, errors: [] };
  } catch (e) {
    return { found: 0, errors: [`Public maps: ${e instanceof Error ? e.message : "unavailable"}`] };
  }
}
