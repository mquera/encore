// Recorded lives are stored as Blobs in IndexedDB, keyed by the live id.

const DB = "encore-videos";
const STORE = "videos";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveVideo(id: string, blob: Blob): Promise<boolean> {
  try {
    await tx("readwrite", (s) => s.put(blob, id));
    return true;
  } catch {
    return false;
  }
}

export async function getVideo(id: string): Promise<Blob | undefined> {
  try {
    return await tx<Blob | undefined>("readonly", (s) => s.get(id));
  } catch {
    return undefined;
  }
}

export async function deleteVideo(id: string): Promise<void> {
  try {
    await tx("readwrite", (s) => s.delete(id));
  } catch {
    // nothing to clean up
  }
}

/** Opens the iOS share sheet ("Save video") when possible, otherwise downloads. */
export async function shareVideo(blob: Blob, name: string) {
  const ext = blob.type.includes("mp4") ? "mp4" : "webm";
  return shareFile(blob, `${name}.${ext}`);
}

export async function shareFile(blob: Blob, fileName: string) {
  const file = new File([blob], fileName, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch {
      // user cancelled; fall through to download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
