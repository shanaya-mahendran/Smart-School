import { afterAll, beforeEach, describe, expect, it } from "@jest/globals";
import { createNotice, deleteNotice, getAdminNotices, getMyNotices } from "@/actions/notices";
import { actAs, actAsNobody, prisma, uniqueSuffix } from "../helpers/db";
import { IDS, NAMES } from "../helpers/fixtures";

describe("notices validation, targeting and audit logs", () => {
  beforeEach(() => {
    actAsNobody();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("validates notice title, body and class", async () => {
    await actAs("admin");
    const shortTitle = await createNotice({ title: "A", body: "Valid body text" });
    expect(shortTitle).toMatchObject({ success: false, error: "Notice title is too short." });
    const shortBody = await createNotice({ title: "Valid Title", body: "x" });
    expect(shortBody).toMatchObject({ success: false, error: "Notice text is too short." });
    const badClass = await createNotice({ title: "Valid Title", body: "Valid body text", classId: "missing-class" });
    expect(badClass).toMatchObject({ success: false, error: "Selected class does not exist." });
  });

  it("creates a trimmed class-targeted notice, audits it, and deletes it with an audit log", async () => {
    const title = `Trimmed Notice ${uniqueSuffix()}`;
    await actAs("admin");
    const created = await createNotice({
      title: `  ${title}  `,
      body: "  Trimmed body for students in class 6A.  ",
      audienceRole: "STUDENT",
      classId: IDS.class6A,
    });
    const notice = created.data as any;
    try {
      expect(created.success).toBe(true);
      expect(notice).toMatchObject({
        title,
        body: "Trimmed body for students in class 6A.",
        audienceRole: "STUDENT",
        classId: IDS.class6A,
        createdById: IDS.userAdmin,
        createdByName: NAMES.admin,
      });
      expect(await prisma.auditLog.findFirst({ where: { action: "CREATE_NOTICE", entityId: notice.id } })).toBeTruthy();

      // Visible to a student in class 6A, not to a student in 6B or to a parent.
      await actAs("studentAarav");
      expect((await getMyNotices()).data as any[]).toEqual(expect.arrayContaining([expect.objectContaining({ id: notice.id })]));
      await actAs("studentDevika");
      expect(((await getMyNotices()).data as any[]).map((n) => n.id)).not.toContain(notice.id);
      await actAs("parentA");
      expect(((await getMyNotices()).data as any[]).map((n) => n.id)).not.toContain(notice.id);

      // Admin notice list includes the class relation.
      await actAs("admin");
      const adminList = await getAdminNotices();
      const listed = (adminList.data as any[]).find((n) => n.id === notice.id);
      expect(listed?.class?.name).toBe("Grade 6 - A Test");

      const deleted = await deleteNotice(notice.id);
      expect(deleted.success).toBe(true);
      expect(await prisma.notice.findUnique({ where: { id: notice.id } })).toBeNull();
      expect(await prisma.auditLog.findFirst({ where: { action: "DELETE_NOTICE", entityId: notice.id } })).toBeTruthy();
    } finally {
      await prisma.notice.deleteMany({ where: { id: notice.id } });
      await prisma.auditLog.deleteMany({ where: { entityId: notice.id } });
    }
  });

  it("rejects deleting a missing notice", async () => {
    await actAs("admin");
    const res = await deleteNotice("missing-notice-id");
    expect(res).toMatchObject({ success: false, error: "Notice not found." });
  });

  it("returns no admin notice list, create or delete permission to non-admin roles", async () => {
    for (const key of ["teacherA", "studentAarav", "studentDevika", "parentA", "parentUnlinked"] as const) {
      await actAs(key);
      expect((await getAdminNotices()).success).toBe(false);
      expect((await createNotice({ title: "Denied Notice", body: "Denied body text" })).success).toBe(false);
      expect((await deleteNotice(IDS.noticeGeneral)).success).toBe(false);
    }
    // The general notice must still exist after denied deletes.
    expect(await prisma.notice.findUnique({ where: { id: IDS.noticeGeneral } })).toBeTruthy();
  });
});
