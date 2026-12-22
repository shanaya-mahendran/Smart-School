import { beforeEach, describe, expect, it } from "@jest/globals";
import {
  clearQueue,
  deleteQueuedEntry,
  getQueuedEntries,
  queueEntry,
  type PendingEntry,
} from "@/lib/offlineQueue";

function entry(overrides: Partial<PendingEntry> = {}): PendingEntry {
  return {
    clientId: "client-1",
    activityId: "act-1",
    studentId: "stu-1",
    studentName: "Invented Student",
    status: "SCORED",
    level: 3,
    score: null,
    comment: "Test comment",
    knownUpdatedAt: null,
    queuedAt: "2026-11-10T08:00:00.000Z",
    ...overrides,
  };
}

describe("offline IndexedDB queue", () => {
  beforeEach(async () => {
    await clearQueue();
  });

  it("stores queued entries and returns them sorted by queuedAt", async () => {
    await queueEntry(entry({ clientId: "c2", queuedAt: "2026-11-10T08:02:00.000Z", level: 4 }));
    await queueEntry(entry({ clientId: "c1", queuedAt: "2026-11-10T08:01:00.000Z", level: 2 }));
    await queueEntry(entry({ clientId: "c3", queuedAt: "2026-11-10T08:03:00.000Z", level: 1 }));

    const items = await getQueuedEntries();
    expect(items.map((i) => i.clientId)).toEqual(["c1", "c2", "c3"]);
    expect(items[0]).toMatchObject({ level: 2, status: "SCORED", comment: "Test comment" });
  });

  it("replaces an entry with the same clientId instead of duplicating it", async () => {
    await queueEntry(entry({ clientId: "same", level: 2 }));
    await queueEntry(entry({ clientId: "same", level: 4, comment: "Updated offline" }));
    const items = await getQueuedEntries();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ clientId: "same", level: 4, comment: "Updated offline" });
  });

  it("keeps queued entries for different activities and students separately", async () => {
    await queueEntry(entry({ clientId: "a", activityId: "act-1", studentId: "stu-1" }));
    await queueEntry(entry({ clientId: "b", activityId: "act-1", studentId: "stu-2" }));
    await queueEntry(entry({ clientId: "c", activityId: "act-2", studentId: "stu-1" }));
    expect(await getQueuedEntries()).toHaveLength(3);
  });

  it("deletes one queued entry and clears the queue", async () => {
    await queueEntry(entry({ clientId: "c1" }));
    await queueEntry(entry({ clientId: "c2" }));
    await deleteQueuedEntry("c1");
    expect((await getQueuedEntries()).map((e) => e.clientId)).toEqual(["c2"]);
    await clearQueue();
    expect(await getQueuedEntries()).toEqual([]);
  });

  it("supports pending, excused and summative entries", async () => {
    await queueEntry(entry({ clientId: "p", queuedAt: "2026-11-10T08:01:00.000Z", status: "PENDING", level: null }));
    await queueEntry(entry({ clientId: "e", queuedAt: "2026-11-10T08:02:00.000Z", status: "EXCUSED", level: null }));
    await queueEntry(entry({ clientId: "s", queuedAt: "2026-11-10T08:03:00.000Z", status: "SCORED", level: null, score: 42 }));
    const items = await getQueuedEntries();
    expect(items.map((i) => [i.clientId, i.status, i.level, i.score])).toEqual([
      ["p", "PENDING", null, null],
      ["e", "EXCUSED", null, null],
      ["s", "SCORED", null, 42],
    ]);
  });
});
