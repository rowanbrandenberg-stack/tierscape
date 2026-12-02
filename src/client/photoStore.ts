/**
 * Site photos live in IndexedDB: they are too large for localStorage and are
 * never part of undo history.
 *
 * Photos are stored as bytes plus a type, never as a Blob. WebKit (Safari on
 * iPhone and iPad, and some in-app browsers) refuses Blob values in IndexedDB
 * with "UnknownError: Error preparing Blob/File data to be stored in object
 * store", while ArrayBuffers store fine everywhere. Older records saved as
 * Blobs by desktop browsers still read back.
 *
 * Every photo is also kept in memory for the life of the tab, so a browser
 * that cannot store photos at all (storage turned off, some private modes)
 * still carries the photo to the next screen. `photoPlace` says where a photo
 * actually lives so the interface can be honest about it.
 */
const DB = "tierscape";
const STORE = "photos";
const OPEN_TIMEOUT_MS = 5000;

type Stored = { type: string; bytes: ArrayBuffer } | Blob;
export type PhotoPlace = "device" | "tab" | "missing";

/** A storage failure with the step that failed, for honest messages and diagnostics. */
export class PhotoStoreError extends Error {
  constructor(
    message: string,
    readonly step: "unavailable" | "open" | "write" | "read",
    readonly cause?: { name: string; message: string },
  ) {
    super(message);
    this.name = "PhotoStoreError";
  }
}

const memory = new Map<string, Blob>();
const persisted = new Set<string>();

const describe = (e: unknown) => (e && typeof e === "object" && "name" in e ? { name: String((e as { name: unknown }).name), message: String((e as { message?: unknown }).message ?? "").slice(0, 200) } : { name: "Error", message: String(e).slice(0, 200) });

let dbP: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbP) return dbP;
  dbP = new Promise<IDBDatabase>((ok, no) => {
    let idb: IDBFactory | undefined;
    try {
      idb = globalThis.indexedDB;
    } catch (e) {
      return no(new PhotoStoreError("This browser does not allow saving photos.", "unavailable", describe(e)));
    }
    if (!idb) return no(new PhotoStoreError("This browser does not allow saving photos.", "unavailable"));
    let r: IDBOpenDBRequest;
    try {
      r = idb.open(DB, 1);
    } catch (e) {
      return no(new PhotoStoreError("This browser does not allow saving photos.", "unavailable", describe(e)));
    }
    // Some mobile browsers never answer an open; do not wait forever.
    const t = setTimeout(() => no(new PhotoStoreError("Photo storage did not respond.", "open", { name: "Timeout", message: `No answer in ${OPEN_TIMEOUT_MS} ms` })), OPEN_TIMEOUT_MS);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
    };
    r.onsuccess = () => {
      clearTimeout(t);
      const db = r.result;
      db.onversionchange = () => {
        db.close();
        dbP = null;
      };
      ok(db);
    };
    r.onerror = () => {
      clearTimeout(t);
      no(new PhotoStoreError("Photo storage could not be opened.", "open", describe(r.error)));
    };
    r.onblocked = () => {
      clearTimeout(t);
      no(new PhotoStoreError("Photo storage is busy in another tab. Close other TierScape tabs and try again.", "open", { name: "Blocked", message: "open blocked" }));
    };
  }).catch((e) => {
    dbP = null;
    throw e;
  });
  return dbP;
}

/** Runs one request and resolves only when its transaction has committed. */
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  const step = mode === "readwrite" ? "write" : "read";
  return new Promise<T>((ok, no) => {
    let req: IDBRequest<T>;
    let tx: IDBTransaction;
    try {
      tx = db.transaction(STORE, mode);
      req = fn(tx.objectStore(STORE));
    } catch (e) {
      return no(new PhotoStoreError("The photo could not be stored in this browser.", step, describe(e)));
    }
    const fail = (e: unknown) => no(new PhotoStoreError(step === "write" ? "The photo could not be stored in this browser." : "The photo could not be read back.", step, describe(e)));
    tx.oncomplete = () => ok(req.result);
    tx.onabort = () => fail(tx.error ?? req.error);
    tx.onerror = () => fail(req.error ?? tx.error);
  });
}

async function toRecord(blob: Blob): Promise<Stored> {
  return { type: blob.type || "image/jpeg", bytes: await blob.arrayBuffer() };
}

function fromRecord(v: unknown): Blob | undefined {
  if (!v) return undefined;
  if (v instanceof Blob) return v;
  const r = v as { type?: unknown; bytes?: unknown };
  if (r.bytes instanceof ArrayBuffer) return new Blob([r.bytes], { type: typeof r.type === "string" ? r.type : "image/jpeg" });
  return undefined;
}

/**
 * Keep a photo. Always succeeds for this tab; resolves with where it is kept,
 * and with the storage error when the device copy failed.
 */
export async function savePhoto(id: string, blob: Blob): Promise<{ place: Exclude<PhotoPlace, "missing">; error: PhotoStoreError | null }> {
  memory.set(id, blob);
  try {
    const rec = await toRecord(blob);
    await run("readwrite", (s) => s.put(rec, id));
    persisted.add(id);
    return { place: "device", error: null };
  } catch (e) {
    const err = e instanceof PhotoStoreError ? e : new PhotoStoreError("The photo could not be stored in this browser.", "write", describe(e));
    persisted.delete(id);
    // Diagnostics only: the step and the browser's error name, never the photo or job details.
    console.warn("[tierscape] photo storage failed", { step: err.step, name: err.cause?.name ?? err.name, message: err.cause?.message ?? err.message });
    return { place: "tab", error: err };
  }
}

/** Keep a photo on the device, or throw. For callers that must not continue without it. */
export async function putPhoto(id: string, blob: Blob): Promise<void> {
  const r = await savePhoto(id, blob);
  if (r.error) throw r.error;
}

export async function getPhoto(id: string): Promise<Blob | undefined> {
  const hit = memory.get(id);
  if (hit) return hit;
  const v = await run<unknown>("readonly", (s) => s.get(id));
  const b = fromRecord(v);
  if (b) {
    memory.set(id, b);
    persisted.add(id);
  }
  return b;
}

/** Where a photo is: saved on the device, only in this tab (lost on reload), or not here at all. */
export async function photoPlace(id: string): Promise<PhotoPlace> {
  if (persisted.has(id)) return "device";
  const inTab = memory.has(id);
  try {
    const v = fromRecord(await run<unknown>("readonly", (s) => s.get(id)));
    if (v) {
      persisted.add(id);
      return "device";
    }
  } catch {
    // Storage unavailable: fall through.
  }
  return inTab ? "tab" : "missing";
}

export async function deletePhoto(id: string): Promise<void> {
  memory.delete(id);
  persisted.delete(id);
  await run("readwrite", (s) => s.delete(id));
}

/** Test hook: forget the in-memory copies and the open connection. */
export function __resetPhotoStoreForTests() {
  memory.clear();
  persisted.clear();
  dbP = null;
}
