// @vitest-environment node
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetPhotoStoreForTests, getPhoto, photoPlace, putPhoto, savePhoto } from "./photoStore";

const realPut = IDBObjectStore.prototype.put;
const jpeg = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])], { type: "image/jpeg" });
const bytes = async (b: Blob | undefined) => Array.from(new Uint8Array(await b!.arrayBuffer()));

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  __resetPhotoStoreForTests();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => {
  IDBObjectStore.prototype.put = realPut;
  vi.restoreAllMocks();
});

describe("photo storage on iPhone Safari", () => {
  it("stores the photo even where the browser refuses Blob values in IndexedDB (the WebKit bug behind the mobile failure)", async () => {
    // What WebKit does: a Blob put fails with UnknownError, an ArrayBuffer put works.
    IDBObjectStore.prototype.put = function (v: unknown, k?: IDBValidKey) {
      if (v instanceof Blob) throw new DOMException("Error preparing Blob/File data to be stored in object store", "UnknownError");
      return realPut.call(this, v, k);
    };
    const r = await savePhoto("concept:job1", jpeg());
    expect(r).toEqual({ place: "device", error: null });
    __resetPhotoStoreForTests(); // a reload: only the device copy is left
    const back = await getPhoto("concept:job1");
    expect(back?.type).toBe("image/jpeg");
    expect(await bytes(back)).toEqual(await bytes(jpeg()));
    expect(await photoPlace("concept:job1")).toBe("device");
  });

  it("keeps the photo for the tab when storage is unavailable, and says so", async () => {
    // @ts-expect-error simulate a browser with IndexedDB switched off
    globalThis.indexedDB = undefined;
    const r = await savePhoto("concept:job2", jpeg());
    expect(r.place).toBe("tab");
    expect(r.error?.step).toBe("unavailable");
    expect(await bytes(await getPhoto("concept:job2"))).toEqual(await bytes(jpeg()));
    expect(await photoPlace("concept:job2")).toBe("tab");
    __resetPhotoStoreForTests();
    expect(await photoPlace("concept:job2")).toBe("missing");
  });

  it("reports a failed write with its step and the browser's error name, and putPhoto rejects", async () => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };
    const r = await savePhoto("concept:job3", jpeg());
    expect(r.place).toBe("tab");
    expect(r.error).toMatchObject({ step: "write", cause: { name: "QuotaExceededError" } });
    await expect(putPhoto("concept:job3", jpeg())).rejects.toMatchObject({ step: "write" });
  });

  it("reads records stored as bytes by another tab", async () => {
    const db = await new Promise<IDBDatabase>((ok) => {
      const r = indexedDB.open("tierscape", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("photos");
      r.onsuccess = () => ok(r.result);
    });
    await new Promise((ok) => {
      const t = db.transaction("photos", "readwrite");
      t.objectStore("photos").put({ type: "image/png", bytes: new Uint8Array([9, 9]).buffer }, "old");
      t.oncomplete = ok;
    });
    db.close();
    expect(await bytes(await getPhoto("old"))).toEqual([9, 9]);
  });
});
