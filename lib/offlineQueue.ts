// Small IndexedDB queue for offline score entries (Proposal requirement 10: offline use).
// Only runs in the browser.

export interface PendingEntry {
  clientId: string;
  activityId: string;
  studentId: string;
  studentName: string;
  status: "PENDING" | "SCORED" | "EXCUSED";
  level: number | null;
  score: number | null;
  comment: string | null;
  knownUpdatedAt: string | null;
  queuedAt: string;
}

const DB_NAME = "ssms-offline";
const DB_VERSION = 1;
const STORE = "pendingEntries";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Offline storage is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: "clientId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function queueEntry(record: PendingEntry): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(record);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function getQueuedEntries(): Promise<PendingEntry[]> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readonly");
    const request = tx.objectStore(STORE).getAll();
    const items = await new Promise<PendingEntry[]>((resolve, reject) => {
      request.onsuccess = () => resolve((request.result as PendingEntry[]) || []);
      request.onerror = () => reject(request.error);
    });
    return items.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
  } finally {
    db.close();
  }
}

export async function deleteQueuedEntry(clientId: string): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(clientId);
    await txDone(tx);
  } finally {
    db.close();
  }
}

export async function clearQueue(): Promise<void> {
  const db = await openDb();
  try {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).clear();
    await txDone(tx);
  } finally {
    db.close();
  }
}
