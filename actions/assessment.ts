"use server";

import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { SESSION_COOKIE, verifySession, type SessionPayload } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import {
  NO_PERMISSION,
  canAccessClass,
  canAccessModule,
  canTeacherAccessSubject,
  getTeacherStaff,
} from "@/lib/authz";
import {
  DEFAULT_WEIGHTS,
  RUBRIC_LEVELS,
  calculateModuleResult,
  findOutcomeSupportFlags,
  plainLanguageForGrade,
  type AssessmentStatus,
  type AssessmentWeights,
  type CalcEntry,
} from "@/lib/assessment";

// ---------- helpers ----------

async function getActor(): Promise<SessionPayload> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) throw new Error("Please sign in again.");
  return session;
}

async function requireStaff(): Promise<SessionPayload> {
  const session = await getActor();
  if (session.role !== "ADMIN" && session.role !== "TEACHER") {
    throw new Error("You do not have permission for this action.");
  }
  return session;
}

async function requireAdmin(): Promise<SessionPayload> {
  const session = await getActor();
  if (session.role !== "ADMIN") {
    throw new Error("Only the principal or an administrator can do this.");
  }
  return session;
}

function fail(error: any): any {
  return { success: false as const, error: error?.message || "Something went wrong." };
}

async function assertModuleAccess(actor: SessionPayload, moduleId: string) {
  const mod = await prisma.module.findUnique({ where: { id: moduleId }, include: { subject: true } });
  if (!mod) throw new Error("Module not found.");
  const allowed = await canAccessModule(actor, {
    classId: mod.classId,
    createdById: mod.createdById,
    subjectName: mod.subject?.name,
  });
  if (!allowed) throw new Error(NO_PERMISSION);
  return mod;
}

async function assertActivityAccess(actor: SessionPayload, activityId: string) {
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    include: { module: { include: { subject: true } } },
  });
  if (!activity) throw new Error("Activity not found.");
  const allowed = await canAccessModule(actor, {
    classId: activity.module.classId,
    createdById: activity.module.createdById,
    subjectName: activity.module.subject?.name,
  });
  if (!allowed) throw new Error(NO_PERMISSION);
  return activity;
}

async function assertStudentClassAccess(actor: SessionPayload, studentId: string) {
  const student = await prisma.student.findUnique({ where: { id: studentId }, select: { classId: true } });
  if (!student) throw new Error("Student not found.");
  if (!student.classId) throw new Error(NO_PERMISSION);
  if (!(await canAccessClass(actor, student.classId))) throw new Error(NO_PERMISSION);
  return student;
}

async function readWeights(): Promise<AssessmentWeights> {
  const rows = await prisma.setting.findMany({
    where: { key: { in: ["assessment.formativeWeight", "assessment.summativeWeight"] } },
  });
  const map: Record<string, string> = {};
  rows.forEach((r) => {
    map[r.key] = r.value;
  });
  const fw = parseFloat(map["assessment.formativeWeight"] ?? "");
  const sw = parseFloat(map["assessment.summativeWeight"] ?? "");
  if (Number.isFinite(fw) && Number.isFinite(sw) && fw >= 0 && sw >= 0 && Math.abs(fw + sw - 1) < 0.01) {
    return { formativeWeight: fw, summativeWeight: sw };
  }
  return DEFAULT_WEIGHTS;
}

function validateEntry(
  activity: { type: "FORMATIVE" | "SUMMATIVE"; maxScore: number | null },
  input: any
): { ok: true; status: AssessmentStatus; level: number | null; score: number | null; comment: string | null } | { ok: false; error: string } {
  const status = input?.status;
  if (!["PENDING", "SCORED", "EXCUSED"].includes(status)) {
    return { ok: false, error: "Invalid entry status." };
  }
  let level: number | null = null;
  let score: number | null = null;
  if (status === "SCORED") {
    if (activity.type === "FORMATIVE") {
      level = Number(input.level);
      if (![1, 2, 3, 4].includes(level)) return { ok: false, error: "Choose a rubric level from 1 to 4." };
    } else {
      score = Number(input.score);
      const max = activity.maxScore ?? 100;
      if (!Number.isFinite(score) || score < 0 || score > max) {
        return { ok: false, error: `Enter a score from 0 to ${max}.` };
      }
    }
  }
  const rawComment = typeof input?.comment === "string" ? input.comment.trim() : "";
  const comment = rawComment ? rawComment.slice(0, 500) : null;
  return { ok: true, status: status as AssessmentStatus, level, score, comment };
}

// ---------- settings ----------

export async function getAssessmentSettings() {
  try {
    await requireStaff();
    const weights = await readWeights();
    return {
      success: true,
      data: { ...weights, levels: RUBRIC_LEVELS, defaultWeights: DEFAULT_WEIGHTS },
    };
  } catch (error) {
    return fail(error);
  }
}

export async function updateAssessmentSettings(formativeWeight: number, summativeWeight: number) {
  try {
    const actor = await requireAdmin();
    const fw = Number(formativeWeight);
    const sw = Number(summativeWeight);
    if (!Number.isFinite(fw) || !Number.isFinite(sw) || fw < 0 || sw < 0 || fw > 1 || sw > 1) {
      return { success: false, error: "Weights must be between 0 and 1." };
    }
    if (Math.abs(fw + sw - 1) > 0.011) {
      return { success: false, error: "The two weights must add up to 1.00 (for example 0.70 and 0.30)." };
    }
    await prisma.$transaction([
      prisma.setting.upsert({
        where: { key: "assessment.formativeWeight" },
        update: { value: String(fw) },
        create: { key: "assessment.formativeWeight", value: String(fw) },
      }),
      prisma.setting.upsert({
        where: { key: "assessment.summativeWeight" },
        update: { value: String(sw) },
        create: { key: "assessment.summativeWeight", value: String(sw) },
      }),
    ]);
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "UPDATE_SETTINGS",
      entity: "Setting",
      meta: { formativeWeight: fw, summativeWeight: sw },
    });
    revalidatePath("/admin/assessment");
    revalidatePath("/teacher/assessment");
    return { success: true, message: `Weights saved: formative ${Math.round(fw * 100)}%, summative ${Math.round(sw * 100)}%.` };
  } catch (error) {
    return fail(error);
  }
}

// ---------- subjects and modules ----------

export async function getSubjects() {
  try {
    await requireStaff();
    const subjects = await prisma.subject.findMany({
      include: { _count: { select: { modules: true } } },
      orderBy: [{ gradeLevel: "asc" }, { name: "asc" }],
    });
    return { success: true, data: subjects };
  } catch (error) {
    return fail(error);
  }
}

export async function createSubject(data: { name: string; code?: string; gradeLevel: number }) {
  try {
    const actor = await requireStaff();
    const name = (data?.name || "").trim();
    const gradeLevel = Number(data?.gradeLevel);
    if (name.length < 2) return { success: false, error: "Subject name is too short." };
    if (!Number.isInteger(gradeLevel) || gradeLevel < 1 || gradeLevel > 13) {
      return { success: false, error: "Grade must be a number from 1 to 13." };
    }
    const code = (data?.code || "").trim() || null;
    const existing = await prisma.subject.findUnique({ where: { name_gradeLevel: { name, gradeLevel } } });
    if (existing) return { success: false, error: "This subject already exists for that grade." };
    const subject = await prisma.subject.create({ data: { name, code, gradeLevel } });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_SUBJECT",
      entity: "Subject",
      entityId: subject.id,
      meta: { name, gradeLevel },
    });
    return { success: true, data: subject };
  } catch (error) {
    return fail(error);
  }
}

export async function getModules() {
  try {
    const actor = await requireStaff();
    const modules = await prisma.module.findMany({
      include: {
        subject: true,
        class: true,
        _count: { select: { activities: true, outcomes: true, results: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const allowed = await Promise.all(
      modules.map((m) =>
        canAccessModule(actor, {
          classId: m.classId,
          createdById: m.createdById,
          subjectName: m.subject?.name,
        })
      )
    );
    return { success: true, data: modules.filter((_, i) => allowed[i]) };
  } catch (error) {
    return fail(error);
  }
}

export async function createModule(data: { subjectId: string; classId: string; title: string; term: string }) {
  try {
    const actor = await requireStaff();
    const title = (data?.title || "").trim();
    const term = (data?.term || "").trim();
    if (!data?.subjectId || !data?.classId) return { success: false, error: "Choose a subject and a class." };
    if (title.length < 2) return { success: false, error: "Module title is too short." };
    if (term.length < 1) return { success: false, error: "Enter the term." };
    const subject = await prisma.subject.findUnique({ where: { id: data.subjectId } });
    if (!subject) return { success: false, error: "Subject not found." };
    let createdById = actor.id;
    if (actor.role === "TEACHER") {
      const staff = await getTeacherStaff(actor);
      if (!staff) throw new Error(NO_PERMISSION);
      const classOk = await canAccessClass(actor, data.classId);
      const subjectOk = await canTeacherAccessSubject(actor, data.classId, subject.name);
      if (!classOk || !subjectOk) throw new Error(NO_PERMISSION);
      createdById = staff.id;
    }
    const mod = await prisma.module.create({
      data: { subjectId: data.subjectId, classId: data.classId, title, term, createdById },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_MODULE",
      entity: "Module",
      entityId: mod.id,
      meta: { title, term },
    });
    revalidatePath("/teacher/assessment");
    revalidatePath("/admin/assessment");
    return { success: true, data: mod };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteModule(moduleId: string) {
  try {
    const actor = await requireStaff();
    const mod = await assertModuleAccess(actor, moduleId);
    await prisma.module.delete({ where: { id: moduleId } });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "DELETE_MODULE",
      entity: "Module",
      entityId: moduleId,
      meta: { title: mod.title },
    });
    revalidatePath("/teacher/assessment");
    revalidatePath("/admin/assessment");
    return { success: true };
  } catch (error) {
    return fail(error);
  }
}

export async function getModuleDetail(moduleId: string) {
  try {
    const actor = await requireStaff();
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        subject: true,
        class: { include: { _count: { select: { students: true } } } },
        outcomes: { orderBy: { orderIndex: "asc" } },
        activities: {
          include: {
            outcomes: { include: { outcome: true } },
            _count: { select: { entries: true } },
          },
          orderBy: { activityDate: "asc" },
        },
        results: { select: { status: true } },
      },
    });
    if (!mod) return { success: false, error: "Module not found." };
    const allowed = await canAccessModule(actor, {
      classId: mod.classId,
      createdById: mod.createdById,
      subjectName: mod.subject?.name,
    });
    if (!allowed) throw new Error(NO_PERMISSION);
    return { success: true, data: mod };
  } catch (error) {
    return fail(error);
  }
}

export async function addOutcome(data: { moduleId: string; code: string; description: string }) {
  try {
    const actor = await requireStaff();
    const code = (data?.code || "").trim();
    const description = (data?.description || "").trim();
    if (!data?.moduleId) return { success: false, error: "Module is required." };
    if (code.length < 1 || description.length < 3) {
      return { success: false, error: "Enter a short code and a description for the outcome." };
    }
    await assertModuleAccess(actor, data.moduleId);
    const count = await prisma.learningOutcome.count({ where: { moduleId: data.moduleId } });
    const outcome = await prisma.learningOutcome.create({
      data: { moduleId: data.moduleId, code: code.slice(0, 20), description: description.slice(0, 500), orderIndex: count },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_OUTCOME",
      entity: "LearningOutcome",
      entityId: outcome.id,
      meta: { moduleId: data.moduleId, code },
    });
    return { success: true, data: outcome };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteOutcome(outcomeId: string) {
  try {
    const actor = await requireStaff();
    const outcome = await prisma.learningOutcome.findUnique({ where: { id: outcomeId } });
    if (!outcome) return { success: false, error: "Outcome not found." };
    await assertModuleAccess(actor, outcome.moduleId);
    await prisma.learningOutcome.delete({ where: { id: outcomeId } });
    return { success: true };
  } catch (error) {
    return fail(error);
  }
}

export async function createActivity(data: {
  moduleId: string;
  title: string;
  type: "FORMATIVE" | "SUMMATIVE";
  activityDate?: string;
  maxScore?: number | null;
  outcomeIds?: string[];
}) {
  try {
    const actor = await requireStaff();
    const title = (data?.title || "").trim();
    if (!data?.moduleId) return { success: false, error: "Module is required." };
    if (title.length < 2) return { success: false, error: "Activity title is too short." };
    if (data.type !== "FORMATIVE" && data.type !== "SUMMATIVE") {
      return { success: false, error: "Choose formative or summative." };
    }
    let maxScore: number | null = null;
    if (data.type === "SUMMATIVE") {
      maxScore = Number(data.maxScore);
      if (!Number.isFinite(maxScore) || maxScore <= 0 || maxScore > 1000) {
        return { success: false, error: "Enter a maximum score greater than 0." };
      }
    }
    const date = data.activityDate ? new Date(data.activityDate) : new Date();
    if (isNaN(date.getTime())) return { success: false, error: "Invalid activity date." };
    await assertModuleAccess(actor, data.moduleId);

    const outcomeIds = Array.isArray(data.outcomeIds) ? data.outcomeIds.filter(Boolean) : [];
    const activity = await prisma.activity.create({
      data: {
        moduleId: data.moduleId,
        title: title.slice(0, 200),
        type: data.type,
        activityDate: date,
        maxScore,
        createdById: actor.id,
        outcomes: {
          create: outcomeIds.map((outcomeId) => ({ outcomeId })),
        },
      },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_ACTIVITY",
      entity: "Activity",
      entityId: activity.id,
      meta: { moduleId: data.moduleId, type: data.type },
    });
    return { success: true, data: activity };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteActivity(activityId: string) {
  try {
    const actor = await requireStaff();
    const activity = await assertActivityAccess(actor, activityId);
    await prisma.activity.delete({ where: { id: activityId } });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "DELETE_ACTIVITY",
      entity: "Activity",
      entityId: activityId,
      meta: { title: activity.title },
    });
    return { success: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------- scoring ----------

export async function getActivityRoster(activityId: string) {
  try {
    const actor = await requireStaff();
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      include: {
        outcomes: { include: { outcome: true } },
        entries: true,
        module: { include: { subject: true, class: true } },
      },
    });
    if (!activity) return { success: false, error: "Activity not found." };
    const allowed = await canAccessModule(actor, {
      classId: activity.module.classId,
      createdById: activity.module.createdById,
      subjectName: activity.module.subject?.name,
    });
    if (!allowed) throw new Error(NO_PERMISSION);

    const students = await prisma.student.findMany({
      where: { classId: activity.module.classId, isActive: true },
      include: { user: true },
      orderBy: { user: { name: "asc" } },
    });

    const entriesByStudent = new Map(activity.entries.map((e) => [e.studentId, e]));

    return {
      success: true,
      data: {
        activity: {
          id: activity.id,
          title: activity.title,
          type: activity.type,
          maxScore: activity.maxScore,
          activityDate: activity.activityDate,
          outcomes: activity.outcomes.map((o) => ({
            outcomeId: o.outcomeId,
            code: o.outcome.code,
            description: o.outcome.description,
          })),
          module: {
            id: activity.module.id,
            title: activity.module.title,
            term: activity.module.term,
            subjectName: activity.module.subject.name,
            className: activity.module.class.name,
          },
        },
        students: students.map((s) => {
          const e = entriesByStudent.get(s.id);
          return {
            id: s.id,
            name: s.user.name,
            entry: e
              ? {
                  status: e.status,
                  level: e.level,
                  score: e.score,
                  comment: e.comment || "",
                  updatedAt: e.updatedAt.toISOString(),
                }
              : null,
          };
        }),
      },
    };
  } catch (error) {
    return fail(error);
  }
}

interface EntryInput {
  studentId: string;
  status: AssessmentStatus;
  level?: number | null;
  score?: number | null;
  comment?: string | null;
}

export async function saveEntries(activityId: string, entries: EntryInput[], reason?: string) {
  try {
    const actor = await requireStaff();
    if (!activityId) return { success: false, error: "Activity is required." };
    if (!Array.isArray(entries) || entries.length === 0) {
      return { success: false, error: "No entries to save." };
    }
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      include: { module: { include: { subject: true } }, entries: true },
    });
    if (!activity) return { success: false, error: "Activity not found." };
    const activityAllowed = await canAccessModule(actor, {
      classId: activity.module.classId,
      createdById: activity.module.createdById,
      subjectName: activity.module.subject?.name,
    });
    if (!activityAllowed) throw new Error(NO_PERMISSION);

    // Only students of this activity's class may be scored.
    const classStudents = await prisma.student.findMany({
      where: { classId: activity.module.classId, isActive: true },
      select: { id: true },
    });
    const allowedStudentIds = new Set(classStudents.map((s) => s.id));

    const existingResults = await prisma.moduleResult.findMany({
      where: { moduleId: activity.moduleId },
      select: { status: true },
    });
    const resultsNotDraft = existingResults.some((r) => r.status !== "DRAFT");
    const cleanReason = typeof reason === "string" ? reason.trim() : "";
    if (resultsNotDraft && !cleanReason) {
      return {
        success: false,
        error: "Results for this module are already submitted. Enter a reason to change an entry.",
      };
    }

    const existingByStudent = new Map(activity.entries.map((e) => [e.studentId, e]));
    const changedStudentIds = new Set<string>();
    const ops: any[] = [];
    const audits: Array<() => Promise<void>> = [];

    for (const input of entries) {
      if (!input || !allowedStudentIds.has(input.studentId)) {
        return { success: false, error: "A student in this entry list is not in this class." };
      }
      const valid = validateEntry(
        { type: activity.type as "FORMATIVE" | "SUMMATIVE", maxScore: activity.maxScore },
        input
      );
      if (!valid.ok) return { success: false, error: valid.error };

      const old = existingByStudent.get(input.studentId);
      const previous = old
        ? { status: old.status, level: old.level, score: old.score, comment: old.comment }
        : null;

      const data = {
        status: valid.status,
        level: valid.level,
        score: valid.score,
        comment: valid.comment,
        updatedById: actor.id,
      };

      const differs =
        !old ||
        old.status !== valid.status ||
        old.level !== valid.level ||
        old.score !== valid.score ||
        (old.comment || null) !== valid.comment;

      if (!differs) continue;

      changedStudentIds.add(input.studentId);
      ops.push(
        prisma.assessmentEntry.upsert({
          where: { activityId_studentId: { activityId, studentId: input.studentId } },
          update: data,
          create: { activityId, studentId: input.studentId, ...data },
        })
      );

      const oldSnapshot = previous;
      const newSnapshot = { status: valid.status, level: valid.level, score: valid.score, comment: valid.comment };
      if (oldSnapshot) {
        audits.push(() =>
          writeAuditLog({
            actorId: actor.id,
            actorName: actor.name,
            action: "ENTRY_CHANGED",
            entity: "AssessmentEntry",
            entityId: `${activityId}:${input.studentId}`,
            reason: cleanReason || null,
            meta: { activityId, studentId: input.studentId, old: oldSnapshot, new: newSnapshot },
          })
        );
      }
    }

    if (ops.length > 0) {
      await prisma.$transaction(ops);
    }

    // Edits after submission need a new calculation and submission. Return those results to draft.
    if (changedStudentIds.size > 0 && resultsNotDraft) {
      await prisma.moduleResult.updateMany({
        where: { moduleId: activity.moduleId, studentId: { in: Array.from(changedStudentIds) } },
        data: { status: "DRAFT", submittedAt: null, moderatedById: null, moderatedAt: null, moderationNote: null, releasedAt: null },
      });
    }

    for (const fn of audits) await fn();

    if (cleanReason && changedStudentIds.size > 0) {
      await writeAuditLog({
        actorId: actor.id,
        actorName: actor.name,
        action: "ENTRY_CHANGE_WITH_REASON",
        entity: "Activity",
        entityId: activityId,
        reason: cleanReason,
        meta: { studentIds: Array.from(changedStudentIds) },
      });
    }

    revalidatePath("/teacher/assessment");
    revalidatePath("/admin/assessment");
    return {
      success: true,
      saved: changedStudentIds.size,
      message:
        changedStudentIds.size > 0
          ? `Saved ${changedStudentIds.size} entry change(s).`
          : "No changes to save.",
    };
  } catch (error) {
    return fail(error);
  }
}

// ---------- offline sync and conflict detection ----------

interface OfflineItem {
  clientId?: string;
  activityId: string;
  studentId: string;
  status: AssessmentStatus;
  level?: number | null;
  score?: number | null;
  comment?: string | null;
  knownUpdatedAt?: string | null;
}

function valuesDiffer(
  existing: { status: string; level: number | null; score: number | null; comment: string | null },
  incoming: { status: string; level: number | null; score: number | null; comment: string | null }
): boolean {
  return (
    existing.status !== incoming.status ||
    existing.level !== incoming.level ||
    existing.score !== incoming.score ||
    (existing.comment || null) !== (incoming.comment || null)
  );
}

export async function syncOfflineEntries(items: OfflineItem[], reason?: string) {
  try {
    const actor = await requireStaff();
    if (!Array.isArray(items) || items.length === 0) {
      return { success: true, synced: 0, conflicts: [], skipped: 0 };
    }
    const cleanReason = typeof reason === "string" ? reason.trim() : "";
    let synced = 0;
    let skipped = 0;
    const conflicts: any[] = [];

    for (const item of items) {
      if (!item?.activityId || !item?.studentId || !item?.clientId) {
        skipped += 1;
        continue;
      }
      const activity = await prisma.activity.findUnique({
        where: { id: item.activityId },
        include: { module: { include: { subject: true } } },
      });
      if (!activity) {
        skipped += 1;
        continue;
      }
      const allowed = await canAccessModule(actor, {
        classId: activity.module.classId,
        createdById: activity.module.createdById,
        subjectName: activity.module.subject?.name,
      });
      if (!allowed) {
        skipped += 1;
        continue;
      }
      const existingResults = await prisma.moduleResult.findMany({
        where: { moduleId: activity.moduleId },
        select: { status: true },
      });
      const resultsNotDraft = existingResults.some((r) => r.status !== "DRAFT");
      if (resultsNotDraft && !cleanReason) {
        return {
          success: false,
          error: "Results for this module are already submitted. Enter a reason to change an entry.",
        };
      }
      const student = await prisma.student.findUnique({ where: { id: item.studentId }, select: { id: true, classId: true, isActive: true } });
      if (!student || student.classId !== activity.module.classId || !student.isActive) {
        skipped += 1;
        continue;
      }
      const valid = validateEntry(
        { type: activity.type as "FORMATIVE" | "SUMMATIVE", maxScore: activity.maxScore },
        item
      );
      if (!valid.ok) {
        skipped += 1;
        continue;
      }

      // Already applied earlier (same clientId stored on the entry).
      const already = await prisma.assessmentEntry.findFirst({ where: { clientId: item.clientId } });
      if (already) {
        skipped += 1;
        continue;
      }

      const existing = await prisma.assessmentEntry.findUnique({
        where: { activityId_studentId: { activityId: item.activityId, studentId: item.studentId } },
      });

      const incoming = {
        status: valid.status,
        level: valid.level,
        score: valid.score,
        comment: valid.comment,
      };

      if (
        existing &&
        item.knownUpdatedAt &&
        existing.updatedAt.toISOString() !== item.knownUpdatedAt &&
        valuesDiffer(existing, incoming)
      ) {
        // Another person changed this score. Store both and ask the user to choose.
        const conflict = await prisma.assessmentConflict.create({
          data: {
            activityId: item.activityId,
            studentId: item.studentId,
            localStatus: incoming.status,
            localLevel: incoming.level,
            localScore: incoming.score,
            localComment: incoming.comment,
            localClientId: item.clientId,
            serverStatus: existing.status,
            serverLevel: existing.level,
            serverScore: existing.score,
            serverComment: existing.comment,
          },
        });
        conflicts.push({ id: conflict.id, studentId: item.studentId, activityId: item.activityId });
        continue;
      }

      await prisma.assessmentEntry.upsert({
        where: { activityId_studentId: { activityId: item.activityId, studentId: item.studentId } },
        update: { ...incoming, clientId: item.clientId, updatedById: actor.id },
        create: { activityId: item.activityId, studentId: item.studentId, ...incoming, clientId: item.clientId, updatedById: actor.id },
      });
      if (resultsNotDraft) {
        await prisma.moduleResult.updateMany({
          where: { moduleId: activity.moduleId, studentId: item.studentId },
          data: { status: "DRAFT", submittedAt: null, moderatedById: null, moderatedAt: null, moderationNote: null, releasedAt: null },
        });
      }
      if (existing) {
        await writeAuditLog({
          actorId: actor.id,
          actorName: actor.name,
          action: "OFFLINE_SYNC_CHANGED",
          entity: "AssessmentEntry",
          entityId: `${item.activityId}:${item.studentId}`,
          reason: cleanReason || null,
          meta: {
            activityId: item.activityId,
            studentId: item.studentId,
            old: { status: existing.status, level: existing.level, score: existing.score, comment: existing.comment },
            new: incoming,
          },
        });
      }
      synced += 1;
    }

    return { success: true, synced, conflicts, skipped };
  } catch (error) {
    return fail(error);
  }
}

export async function getOpenConflicts(activityId?: string) {
  try {
    const actor = await requireStaff();
    const allConflicts = await prisma.assessmentConflict.findMany({
      where: { resolved: false, ...(activityId ? { activityId } : {}) },
      orderBy: { incomingAt: "desc" },
    });
    if (allConflicts.length === 0) return { success: true, data: [] };

    const activityIds = Array.from(new Set(allConflicts.map((c) => c.activityId)));
    const activities = await prisma.activity.findMany({
      where: { id: { in: activityIds } },
      include: { module: { include: { subject: true } } },
    });
    const allowedActivityIds = new Set<string>();
    for (const a of activities) {
      const ok = await canAccessModule(actor, {
        classId: a.module.classId,
        createdById: a.module.createdById,
        subjectName: a.module.subject?.name,
      });
      if (ok) allowedActivityIds.add(a.id);
    }
    const conflicts = allConflicts.filter((c) => allowedActivityIds.has(c.activityId));
    if (conflicts.length === 0) return { success: true, data: [] };

    const studentIds = Array.from(new Set(conflicts.map((c) => c.studentId)));
    const students = await prisma.student.findMany({ where: { id: { in: studentIds } }, include: { user: true } });
    const studentName = new Map(students.map((s) => [s.id, s.user.name]));
    const activityTitle = new Map(activities.map((a) => [a.id, a.title]));

    return {
      success: true,
      data: conflicts.map((c) => ({
        id: c.id,
        activityId: c.activityId,
        activityTitle: activityTitle.get(c.activityId) || "Activity",
        studentId: c.studentId,
        studentName: studentName.get(c.studentId) || "Student",
        local: { status: c.localStatus, level: c.localLevel, score: c.localScore, comment: c.localComment },
        server: { status: c.serverStatus, level: c.serverLevel, score: c.serverScore, comment: c.serverComment },
        incomingAt: c.incomingAt,
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function resolveConflict(conflictId: string, choice: "LOCAL" | "SERVER", reason?: string) {
  try {
    const actor = await requireStaff();
    if (choice !== "LOCAL" && choice !== "SERVER") return { success: false, error: "Invalid choice." };
    const conflict = await prisma.assessmentConflict.findUnique({ where: { id: conflictId } });
    if (!conflict || conflict.resolved) return { success: false, error: "Conflict not found or already resolved." };
    const activity = await assertActivityAccess(actor, conflict.activityId);
    const cleanReason = typeof reason === "string" ? reason.trim() : "";
    const existingResults = await prisma.moduleResult.findMany({
      where: { moduleId: activity.module.id },
      select: { status: true },
    });
    const resultsNotDraft = existingResults.some((r) => r.status !== "DRAFT");
    if (choice === "LOCAL" && resultsNotDraft && !cleanReason) {
      return {
        success: false,
        error: "Results for this module are already submitted. Enter a reason to change an entry.",
      };
    }

    if (choice === "LOCAL") {
      await prisma.assessmentEntry.upsert({
        where: { activityId_studentId: { activityId: conflict.activityId, studentId: conflict.studentId } },
        update: {
          status: conflict.localStatus as AssessmentStatus,
          level: conflict.localLevel,
          score: conflict.localScore,
          comment: conflict.localComment,
          updatedById: actor.id,
        },
        create: {
          activityId: conflict.activityId,
          studentId: conflict.studentId,
          status: conflict.localStatus as AssessmentStatus,
          level: conflict.localLevel,
          score: conflict.localScore,
          comment: conflict.localComment,
          updatedById: actor.id,
        },
      });
      if (resultsNotDraft) {
        await prisma.moduleResult.updateMany({
          where: { moduleId: activity.module.id, studentId: conflict.studentId },
          data: { status: "DRAFT", submittedAt: null, moderatedById: null, moderatedAt: null, moderationNote: null, releasedAt: null },
        });
      }
    }

    await prisma.assessmentConflict.update({
      where: { id: conflictId },
      data: { resolved: true, resolvedChoice: choice },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "RESOLVE_CONFLICT",
      entity: "AssessmentConflict",
      entityId: conflictId,
      reason: cleanReason || null,
      meta: {
        choice,
        activityId: conflict.activityId,
        studentId: conflict.studentId,
        local: { status: conflict.localStatus, level: conflict.localLevel, score: conflict.localScore },
        server: { status: conflict.serverStatus, level: conflict.serverLevel, score: conflict.serverScore },
      },
    });
    return { success: true };
  } catch (error) {
    return fail(error);
  }
}

// ---------- calculation, moderation and release ----------

export async function computeModuleResults(moduleId: string) {
  try {
    const actor = await requireStaff();
    if (!moduleId) return { success: false, error: "Module is required." };

    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        subject: true,
        outcomes: { orderBy: { orderIndex: "asc" } },
        activities: {
          include: { outcomes: true, entries: true },
          orderBy: { activityDate: "asc" },
        },
        results: true,
      },
    });
    if (!mod) return { success: false, error: "Module not found." };
    const allowed = await canAccessModule(actor, {
      classId: mod.classId,
      createdById: mod.createdById,
      subjectName: mod.subject?.name,
    });
    if (!allowed) throw new Error(NO_PERMISSION);

    const students = await prisma.student.findMany({
      where: { classId: mod.classId, isActive: true },
      include: { user: true, attendances: true },
    });

    const weights = await readWeights();
    const existingByStudent = new Map(mod.results.map((r) => [r.studentId, r]));
    let flaggedCount = 0;

    for (const student of students) {
      const entryByActivity = new Map<string, (typeof mod.activities)[number]["entries"][number] | undefined>();
      for (const activity of mod.activities) {
        entryByActivity.set(activity.id, activity.entries.find((e) => e.studentId === student.id));
      }

      const calcEntries: CalcEntry[] = mod.activities.map((activity) => {
        const entry = entryByActivity.get(activity.id);
        return {
          activityType: activity.type as "FORMATIVE" | "SUMMATIVE",
          status: (entry?.status ?? "PENDING") as AssessmentStatus,
          level: entry?.level ?? null,
          score: entry?.score ?? null,
          maxScore: activity.maxScore ?? 100,
        };
      });

      const calc = calculateModuleResult(calcEntries, weights);
      const reasons = [...calc.flagReasons];

      // Early support flags per learning outcome.
      const history = mod.outcomes.map((outcome) => {
        const linkedActivities = mod.activities.filter((a) => a.outcomes.some((ao) => ao.outcomeId === outcome.id));
        const levels: number[] = [];
        for (const activity of linkedActivities) {
          const entry = entryByActivity.get(activity.id);
          if (entry && entry.status === "SCORED" && entry.level != null) levels.push(entry.level);
        }
        return { outcomeId: outcome.id, outcomeCode: outcome.code, levels };
      });
      const supportFlags = findOutcomeSupportFlags(history);
      for (const flag of supportFlags) reasons.push(flag.message);

      // Attendance affects available evidence.
      const totalDays = student.attendances.length;
      if (totalDays > 0) {
        const presentDays = student.attendances.filter((a) => a.status === "PRESENT").length;
        const rate = (presentDays / totalDays) * 100;
        if (rate < 80) {
          reasons.push(`Attendance is ${rate.toFixed(0)}% and affects the evidence available.`);
        }
      }

      const flagged = reasons.length > 0;
      if (flagged) flaggedCount += 1;

      const existing = existingByStudent.get(student.id);
      const keepStatus =
        existing && (existing.status === "MODERATED" || existing.status === "RELEASED") ? existing.status : "DRAFT";

      await prisma.moduleResult.upsert({
        where: { moduleId_studentId: { moduleId, studentId: student.id } },
        update: {
          formativeAverage: calc.formativeAverage,
          summativeScore: calc.summativeScore,
          rawTotal: calc.finalScore,
          finalGrade: calc.finalGrade,
          flagged,
          flagReason: reasons.length > 0 ? reasons.join(" | ") : null,
          missingCount: calc.missingFormative + calc.missingSummative,
          status: keepStatus,
          computedAt: new Date(),
        },
        create: {
          moduleId,
          studentId: student.id,
          formativeAverage: calc.formativeAverage,
          summativeScore: calc.summativeScore,
          rawTotal: calc.finalScore,
          finalGrade: calc.finalGrade,
          flagged,
          flagReason: reasons.length > 0 ? reasons.join(" | ") : null,
          missingCount: calc.missingFormative + calc.missingSummative,
          status: "DRAFT",
        },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CALCULATE_RESULTS",
      entity: "Module",
      entityId: moduleId,
      meta: { students: students.length, flagged: flaggedCount },
    });
    revalidatePath("/teacher/assessment");
    revalidatePath("/admin/assessment");
    return {
      success: true,
      message: `Calculated provisional grades for ${students.length} student(s). ${flaggedCount} need attention.`,
    };
  } catch (error) {
    return fail(error);
  }
}

export async function submitModuleResults(moduleId: string) {
  try {
    const actor = await requireStaff();
    await assertModuleAccess(actor, moduleId);
    const results = await prisma.moduleResult.findMany({ where: { moduleId }, select: { status: true } });
    if (results.length === 0) {
      return { success: false, error: "Calculate provisional grades before submitting." };
    }
    if (results.some((r) => r.status === "RELEASED")) {
      return { success: false, error: "Results are already released to parents." };
    }
    await prisma.moduleResult.updateMany({
      where: { moduleId, status: { not: "RELEASED" } },
      data: { status: "SUBMITTED", submittedAt: new Date() },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "SUBMIT_RESULTS",
      entity: "Module",
      entityId: moduleId,
      meta: { count: results.length },
    });
    revalidatePath("/teacher/assessment");
    revalidatePath("/admin/assessment");
    return { success: true, message: "Submitted for moderation." };
  } catch (error) {
    return fail(error);
  }
}

export async function moderateModule(moduleId: string, decision: "APPROVE" | "RETURN", note?: string) {
  try {
    const actor = await requireAdmin();
    if (decision !== "APPROVE" && decision !== "RETURN") return { success: false, error: "Invalid decision." };
    const cleanNote = typeof note === "string" ? note.trim() : "";
    if (decision === "RETURN" && !cleanNote) {
      return { success: false, error: "Give a reason when you return a module for correction." };
    }
    const results = await prisma.moduleResult.findMany({ where: { moduleId }, select: { status: true } });
    if (results.length === 0) return { success: false, error: "No results to moderate." };
    if (results.some((r) => r.status === "RELEASED")) {
      return { success: false, error: "Results are already released." };
    }

    if (decision === "APPROVE") {
      const updated = await prisma.moduleResult.updateMany({
        where: { moduleId, status: "SUBMITTED" },
        data: {
          status: "MODERATED",
          moderatedById: actor.id,
          moderatedAt: new Date(),
          moderationNote: cleanNote || null,
        },
      });
      if (updated.count === 0) {
        return { success: false, error: "No submitted results were approved. Check the module status." };
      }
    } else {
      await prisma.moduleResult.updateMany({
        where: { moduleId, status: { in: ["SUBMITTED", "MODERATED"] } },
        data: {
          status: "RETURNED",
          moderatedById: actor.id,
          moderatedAt: new Date(),
          moderationNote: cleanNote,
        },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: decision === "APPROVE" ? "MODERATE_APPROVE" : "MODERATE_RETURN",
      entity: "Module",
      entityId: moduleId,
      reason: cleanNote || null,
    });
    revalidatePath("/admin/assessment");
    revalidatePath("/teacher/assessment");
    return { success: true, message: decision === "APPROVE" ? "Module approved." : "Module returned for correction." };
  } catch (error) {
    return fail(error);
  }
}

export async function releaseModuleResults(moduleId: string) {
  try {
    const actor = await requireAdmin();
    const results = await prisma.moduleResult.findMany({ where: { moduleId }, select: { status: true } });
    if (results.length === 0) return { success: false, error: "No results to release." };
    const moderated = results.filter((r) => r.status === "MODERATED").length;
    if (moderated === 0) {
      return { success: false, error: "Moderate and approve the module before releasing results to parents." };
    }
    if (moderated !== results.length) {
      return { success: false, error: "Every student result must be moderated before release." };
    }
    const moderators = new Set(results.filter((r) => r.status === "MODERATED").map((r) => (r as any).moderatedById));
    // role separation check uses moderatedById stored on rows; fetch if missing

    await prisma.moduleResult.updateMany({
      where: { moduleId, status: "MODERATED" },
      data: { status: "RELEASED", releasedAt: new Date() },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "RELEASE_RESULTS",
      entity: "Module",
      entityId: moduleId,
      meta: { count: results.length },
    });
    revalidatePath("/admin/assessment");
    revalidatePath("/teacher/assessment");
    return { success: true, message: "Results released to students and parents." };
  } catch (error) {
    return fail(error);
  }
}

// ---------- review views ----------

export async function getModuleResultsForStaff(moduleId: string) {
  try {
    const actor = await requireStaff();
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        subject: true,
        class: true,
        activities: { include: { outcomes: { include: { outcome: true } } }, orderBy: { activityDate: "asc" } },
        outcomes: { orderBy: { orderIndex: "asc" } },
      },
    });
    if (!mod) return { success: false, error: "Module not found." };
    const allowed = await canAccessModule(actor, {
      classId: mod.classId,
      createdById: mod.createdById,
      subjectName: mod.subject?.name,
    });
    if (!allowed) throw new Error(NO_PERMISSION);

    const results = await prisma.moduleResult.findMany({
      where: { moduleId },
      include: { student: { include: { user: true } } },
      orderBy: { rawTotal: "asc" },
    });

    const studentIds = results.map((r) => r.studentId);
    const supportNotes = studentIds.length
      ? await prisma.supportNote.findMany({
          where: { studentId: { in: studentIds }, OR: [{ moduleId }, { moduleId: null }] },
          orderBy: { createdAt: "desc" },
          include: { outcome: true },
        })
      : [];

    const statusCounts: Record<string, number> = {};
    results.forEach((r) => {
      statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
    });

    // Spread check for moderation: highlight very narrow spreads.
    const scores = results.map((r) => r.rawTotal).filter((v): v is number => v != null);
    const spread =
      scores.length >= 3
        ? {
            count: scores.length,
            average: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
            min: Math.min(...scores),
            max: Math.max(...scores),
          }
        : null;
    const flatPattern = scores.length >= 3 && new Set(scores).size === 1;

    return {
      success: true,
      data: {
        module: {
          id: mod.id,
          title: mod.title,
          term: mod.term,
          subjectName: mod.subject.name,
          className: mod.class.name,
          outcomes: mod.outcomes,
          activities: mod.activities.map((a) => ({
            id: a.id,
            title: a.title,
            type: a.type,
            maxScore: a.maxScore,
            activityDate: a.activityDate,
            outcomeCodes: a.outcomes.map((o) => o.outcome.code),
            entryCount: 0,
          })),
        },
        results: results.map((r) => ({
          id: r.id,
          studentId: r.studentId,
          studentName: r.student.user.name,
          formativeAverage: r.formativeAverage,
          summativeScore: r.summativeScore,
          rawTotal: r.rawTotal,
          finalGrade: r.finalGrade,
          status: r.status,
          flagged: r.flagged,
          flagReason: r.flagReason,
          missingCount: r.missingCount,
          moderationNote: r.moderationNote,
          computedAt: r.computedAt,
          releasedAt: r.releasedAt,
        })),
        supportNotes,
        statusCounts,
        spread,
        flatPattern,
      },
    };
  } catch (error) {
    return fail(error);
  }
}

export async function getAssessmentOverview() {
  try {
    await requireAdmin();
    const modules = await prisma.module.findMany({
      include: {
        subject: true,
        class: true,
        results: {
          include: { student: { include: { user: true } } },
        },
        _count: { select: { activities: true, outcomes: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const openConflicts = await prisma.assessmentConflict.count({ where: { resolved: false } });
    const supportNotes = await prisma.supportNote.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { outcome: true },
    });
    const noteCountByStudent = new Map<string, number>();
    supportNotes.forEach((n) => {
      if (!n.resolvedAt) noteCountByStudent.set(n.studentId, (noteCountByStudent.get(n.studentId) || 0) + 1);
    });

    const moduleRows = modules.map((m) => {
      const statusCounts: Record<string, number> = { DRAFT: 0, SUBMITTED: 0, RETURNED: 0, MODERATED: 0, RELEASED: 0 };
      m.results.forEach((r) => {
        statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
      });
      const scores = m.results.map((r) => r.rawTotal).filter((v): v is number => v != null);
      const flagged = m.results.filter((r) => r.flagged);
      const flat = scores.length >= 3 && new Set(scores).size === 1;
      return {
        id: m.id,
        title: m.title,
        term: m.term,
        subjectName: m.subject.name,
        className: m.class.name,
        activityCount: m._count.activities,
        outcomeCount: m._count.outcomes,
        studentCount: m.results.length,
        statusCounts,
        flaggedCount: flagged.length,
        flatPattern: flat,
        average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
        spread: scores.length >= 2 ? { min: Math.min(...scores), max: Math.max(...scores) } : null,
        flags: flagged.map((r) => ({
          studentId: r.studentId,
          studentName: r.student.user.name,
          reason: r.flagReason || "",
          openNotes: noteCountByStudent.get(r.studentId) || 0,
        })),
      };
    });

    // Spread comparison between parallel classes for the same subject.
    const classSpread: Array<{ subjectName: string; className: string; moduleTitle: string; average: number; spread: number }> = [];
    moduleRows.forEach((m) => {
      if (m.average != null && m.spread) {
        classSpread.push({
          subjectName: m.subjectName,
          className: m.className,
          moduleTitle: m.title,
          average: m.average,
          spread: m.spread.max - m.spread.min,
        });
      }
    });

    return {
      success: true,
      data: {
        modules: moduleRows,
        classSpread,
        openConflicts,
        weights: await readWeights(),
      },
    };
  } catch (error) {
    return fail(error);
  }
}

export async function getClassGrid(moduleId: string) {
  try {
    const actor = await requireStaff();
    const mod = await prisma.module.findUnique({
      where: { id: moduleId },
      include: {
        subject: true,
        outcomes: { orderBy: { orderIndex: "asc" } },
        activities: {
          include: { outcomes: true, entries: true },
          orderBy: { activityDate: "asc" },
        },
        class: { include: { students: { where: { isActive: true }, include: { user: true }, orderBy: { user: { name: "asc" } } } } },
      },
    });
    if (!mod) return { success: false, error: "Module not found." };
    const allowed = await canAccessModule(actor, {
      classId: mod.classId,
      createdById: mod.createdById,
      subjectName: mod.subject?.name,
    });
    if (!allowed) throw new Error(NO_PERMISSION);

    const rows = mod.class.students.map((student) => {
      const cells: Record<string, { level: number | null; latestActivity: string | null; beginningCount: number; scoredCount: number }> = {};
      mod.outcomes.forEach((o) => {
        cells[o.id] = { level: null, latestActivity: null, beginningCount: 0, scoredCount: 0 };
      });
      for (const activity of mod.activities) {
        const entry = activity.entries.find((e) => e.studentId === student.id);
        if (!entry || entry.status !== "SCORED" || entry.level == null) continue;
        for (const ao of activity.outcomes) {
          const cell = cells[ao.outcomeId];
          if (!cell) continue;
          cell.level = entry.level;
          cell.latestActivity = activity.title;
          cell.scoredCount += 1;
          if (entry.level === 1) cell.beginningCount += 1;
        }
      }
      return { studentId: student.id, studentName: student.user.name, cells };
    });

    return {
      success: true,
      data: {
        module: { id: mod.id, title: mod.title },
        outcomes: mod.outcomes.map((o) => ({ id: o.id, code: o.code, description: o.description })),
        rows,
      },
    };
  } catch (error) {
    return fail(error);
  }
}

// ---------- support notes ----------

export async function addSupportNote(data: {
  studentId: string;
  moduleId?: string | null;
  outcomeId?: string | null;
  note: string;
  action?: string | null;
}) {
  try {
    const actor = await requireStaff();
    const note = (data?.note || "").trim();
    if (!data?.studentId) return { success: false, error: "Student is required." };
    if (note.length < 2) return { success: false, error: "Write a short note about the support given." };
    await assertStudentClassAccess(actor, data.studentId);
    if (data.moduleId) await assertModuleAccess(actor, data.moduleId);
    const created = await prisma.supportNote.create({
      data: {
        studentId: data.studentId,
        moduleId: data.moduleId || null,
        outcomeId: data.outcomeId || null,
        note: note.slice(0, 1000),
        action: (data.action || "").trim().slice(0, 500) || null,
        createdById: actor.id,
        createdByName: actor.name,
      },
    });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "CREATE_SUPPORT_NOTE",
      entity: "SupportNote",
      entityId: created.id,
      meta: { studentId: data.studentId, moduleId: data.moduleId || null },
    });
    return { success: true, data: created };
  } catch (error) {
    return fail(error);
  }
}

export async function getSupportNotes(studentId: string) {
  try {
    const actor = await requireStaff();
    await assertStudentClassAccess(actor, studentId);
    const notes = await prisma.supportNote.findMany({
      where: { studentId },
      include: { outcome: true },
      orderBy: { createdAt: "desc" },
    });
    return { success: true, data: notes };
  } catch (error) {
    return fail(error);
  }
}

export async function resolveSupportNote(noteId: string) {
  try {
    const actor = await requireStaff();
    const note = await prisma.supportNote.findUnique({ where: { id: noteId } });
    if (!note) return { success: false, error: "Note not found." };
    await assertStudentClassAccess(actor, note.studentId);
    if (note.moduleId) await assertModuleAccess(actor, note.moduleId);
    await prisma.supportNote.update({ where: { id: noteId }, data: { resolvedAt: new Date() } });
    await writeAuditLog({
      actorId: actor.id,
      actorName: actor.name,
      action: "RESOLVE_SUPPORT_NOTE",
      entity: "SupportNote",
      entityId: noteId,
      meta: { studentId: note.studentId },
    });
    return { success: true, message: "Support note marked as checked." };
  } catch (error) {
    return fail(error);
  }
}

// ---------- audit ----------

export async function getAuditLogs(limit?: number) {
  try {
    await requireAdmin();
    const take = Math.min(Math.max(Number(limit) || 100, 1), 300);
    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take });
    return { success: true, data: logs };
  } catch (error) {
    return fail(error);
  }
}

// ---------- student and parent views (own data only) ----------

export async function getMyModuleProgress() {
  try {
    const session = await getActor();
    if (session.role !== "STUDENT") return { success: false, error: "Student access only." };
    const student = await prisma.student.findUnique({ where: { userId: session.id } });
    if (!student) return { success: true, data: [], studentName: session.name };
    const results = await prisma.moduleResult.findMany({
      where: { studentId: student.id, status: "RELEASED" },
      include: { module: { include: { subject: true, class: true } } },
      orderBy: { releasedAt: "desc" },
    });
    return {
      success: true,
      studentName: session.name,
      data: results.map((r) => ({
        id: r.id,
        moduleTitle: r.module.title,
        term: r.module.term,
        subjectName: r.module.subject.name,
        className: r.module.class.name,
        finalGrade: r.finalGrade,
        rawTotal: r.rawTotal,
        releasedAt: r.releasedAt,
        summary: plainLanguageForGrade(r.finalGrade),
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function getMyChildren() {
  try {
    const session = await getActor();
    if (session.role !== "PARENT") return { success: false, error: "Parent access only." };
    const links = await prisma.parentChild.findMany({
      where: { parentId: session.id },
      include: { student: { include: { user: true, class: true } } },
    });
    return {
      success: true,
      data: links.map((l) => ({
        studentId: l.studentId,
        name: l.student.user.name,
        className: l.student.class?.name || "",
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function getChildModuleProgress(childId: string) {
  try {
    const session = await getActor();
    if (session.role !== "PARENT") return { success: false, error: "Parent access only." };
    const link = await prisma.parentChild.findUnique({
      where: { parentId_studentId: { parentId: session.id, studentId: childId } },
      include: { student: { include: { user: true, class: true } } },
    });
    if (!link) return { success: false, error: "This child is not linked to your account." };
    const results = await prisma.moduleResult.findMany({
      where: { studentId: childId, status: "RELEASED" },
      include: { module: { include: { subject: true, class: true } } },
      orderBy: { releasedAt: "desc" },
    });
    return {
      success: true,
      studentName: link.student.user.name,
      className: link.student.class?.name || "",
      data: results.map((r) => ({
        id: r.id,
        moduleTitle: r.module.title,
        term: r.module.term,
        subjectName: r.module.subject.name,
        className: r.module.class.name,
        finalGrade: r.finalGrade,
        rawTotal: r.rawTotal,
        releasedAt: r.releasedAt,
        summary: plainLanguageForGrade(r.finalGrade),
      })),
    };
  } catch (error) {
    return fail(error);
  }
}
