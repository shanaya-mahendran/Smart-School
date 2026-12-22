// Test data for the separate test database. All names and data are invented.
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const fixtures = JSON.parse(fs.readFileSync(path.resolve("tests/test-fixtures.json"), "utf8"));
const { ids, names, emails, password } = fixtures;
const prisma = new PrismaClient();

const hash = await bcrypt.hash(password, 10);
const now = new Date("2026-11-10T08:00:00.000Z");

async function main() {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "LessonClass","Lesson","TimetableVersion","TeacherAvailability","TeacherWorkload","TeacherAssignment","CombinedClassClass","CombinedClass","SubjectRequirement","Period","WeekConfig","Room","AssessmentConflict","AssessmentEntry","ActivityOutcome","ModuleResult","SupportNote","Notice","AuditLog","Setting","LearningOutcome","Activity","Module","Subject","ParentChild","Grade","Exam","Timetable","FeeStructure","Invoice","Payment","Scholarship","Attendance","Student","Staff","Class","User" RESTART IDENTITY CASCADE'
  );

  await prisma.user.createMany({
    data: [
      { id: ids.userAdmin, name: names.admin, email: emails.admin, password: hash, role: "ADMIN" },
      { id: ids.userTeacherA, name: names.teacherA, email: emails.teacherA, password: hash, role: "TEACHER" },
      { id: ids.userTeacherB, name: names.teacherB, email: emails.teacherB, password: hash, role: "TEACHER" },
      { id: ids.userStudentAarav, name: names.studentAarav, email: emails.studentAarav, password: hash, role: "STUDENT" },
      { id: ids.userStudentBhavya, name: names.studentBhavya, email: emails.studentBhavya, password: hash, role: "STUDENT" },
      { id: ids.userStudentChathura, name: names.studentChathura, email: emails.studentChathura, password: hash, role: "STUDENT" },
      { id: ids.userStudentDevika, name: names.studentDevika, email: emails.studentDevika, password: hash, role: "STUDENT" },
      { id: ids.userStudentEshan, name: names.studentEshan, email: emails.studentEshan, password: hash, role: "STUDENT" },
      { id: ids.userParentA, name: names.parentA, email: emails.parentA, password: hash, role: "PARENT" },
      { id: ids.userParentUnlinked, name: names.parentUnlinked, email: emails.parentUnlinked, password: hash, role: "PARENT" },
    ],
  });

  await prisma.staff.createMany({
    data: [
      {
        id: ids.staffTeacherA,
        userId: ids.userTeacherA,
        staffId: "TST-EMP-001",
        department: "Mathematics Test Department",
        designation: "Test Teacher",
        dateOfJoining: new Date("2024-01-15"),
      },
      {
        id: ids.staffTeacherB,
        userId: ids.userTeacherB,
        staffId: "TST-EMP-002",
        department: "Science Test Department",
        designation: "Test Teacher",
        dateOfJoining: new Date("2024-01-15"),
      },
    ],
  });

  await prisma.class.createMany({
    data: [
      { id: ids.class6A, name: "Grade 6 - A Test", academicYear: "2026-TEST", roomNumber: "T-01", capacity: 40, classTeacherId: ids.staffTeacherA },
      { id: ids.class6B, name: "Grade 6 - B Test", academicYear: "2026-TEST", roomNumber: "T-02", capacity: 40, classTeacherId: ids.staffTeacherB },
    ],
  });

  const studentRows = [
    { id: ids.studentAarav, userId: ids.userStudentAarav, classId: ids.class6A, gender: "MALE", guardianName: names.parentA, guardianPhone: "+94-000-000-0001" },
    { id: ids.studentBhavya, userId: ids.userStudentBhavya, classId: ids.class6A, gender: "FEMALE", guardianName: "Invented Guardian Two", guardianPhone: "+94-000-000-0002" },
    { id: ids.studentChathura, userId: ids.userStudentChathura, classId: ids.class6A, gender: "MALE", guardianName: "Invented Guardian Three", guardianPhone: "+94-000-000-0003" },
    { id: ids.studentDevika, userId: ids.userStudentDevika, classId: ids.class6B, gender: "FEMALE", guardianName: "Invented Guardian Four", guardianPhone: "+94-000-000-0004" },
    { id: ids.studentEshan, userId: ids.userStudentEshan, classId: ids.class6B, gender: "MALE", guardianName: "Invented Guardian Five", guardianPhone: "+94-000-000-0005" },
  ];
  await prisma.student.createMany({
    data: studentRows.map((s) => ({
      ...s,
      dateOfBirth: new Date("2014-05-12"),
      address: "Invented Test Address",
      emergencyContact: "+94-000-000-0099",
    })),
  });

  await prisma.parentChild.create({
    data: { parentId: ids.userParentA, studentId: ids.studentAarav, relationship: "Guardian" },
  });

  await prisma.subject.create({
    data: { id: ids.subjectMath, name: "Mathematics Test", code: "MATH6-T", gradeLevel: 6 },
  });

  await prisma.module.createMany({
    data: [
      { id: ids.moduleRelease, subjectId: ids.subjectMath, classId: ids.class6A, title: "Test Fractions Release", term: "Term 1 Test", createdById: ids.staffTeacherA },
      { id: ids.moduleScore, subjectId: ids.subjectMath, classId: ids.class6A, title: "Test Decimals Scoring", term: "Term 1 Test", createdById: ids.staffTeacherA },
      { id: ids.moduleOffline, subjectId: ids.subjectMath, classId: ids.class6A, title: "Test Offline Practice", term: "Term 1 Test", createdById: ids.staffTeacherA },
      { id: ids.moduleConflict, subjectId: ids.subjectMath, classId: ids.class6A, title: "Test Conflict Practice", term: "Term 1 Test", createdById: ids.staffTeacherA },
      { id: ids.moduleMobile, subjectId: ids.subjectMath, classId: ids.class6B, title: "Test Mobile Shapes", term: "Term 1 Test", createdById: ids.staffTeacherB },
      { id: ids.moduleUnassigned, subjectId: ids.subjectMath, classId: ids.class6A, title: "Test Unassigned Class Module", term: "Term 1 Test", createdById: ids.userAdmin },
    ],
  });

  const outcomes = [
    { id: "lo-test-frac-1", moduleId: ids.moduleRelease, code: "LO1", description: "Find equivalent fractions", orderIndex: 0 },
    { id: "lo-test-frac-2", moduleId: ids.moduleRelease, code: "LO2", description: "Compare fractions", orderIndex: 1 },
    { id: "lo-test-score-1", moduleId: ids.moduleScore, code: "LO1", description: "Read decimal places", orderIndex: 0 },
    { id: "lo-test-offline-1", moduleId: ids.moduleOffline, code: "LO1", description: "Solve starter problems", orderIndex: 0 },
    { id: "lo-test-conflict-1", moduleId: ids.moduleConflict, code: "LO1", description: "Explain number patterns", orderIndex: 0 },
    { id: "lo-test-mobile-1", moduleId: ids.moduleMobile, code: "LO1", description: "Identify basic shapes", orderIndex: 0 },
    { id: "lo-test-unassigned-1", moduleId: ids.moduleUnassigned, code: "LO1", description: "Unassigned class outcome", orderIndex: 0 },
  ];
  await prisma.learningOutcome.createMany({ data: outcomes });

  await prisma.activity.createMany({
    data: [
      { id: ids.activityReleaseF1, moduleId: ids.moduleRelease, title: "Test Worksheet 1", type: "FORMATIVE", activityDate: new Date("2026-09-01"), createdById: ids.staffTeacherA },
      { id: ids.activityReleaseF2, moduleId: ids.moduleRelease, title: "Test Worksheet 2", type: "FORMATIVE", activityDate: new Date("2026-09-08"), createdById: ids.staffTeacherA },
      { id: ids.activityReleaseS1, moduleId: ids.moduleRelease, title: "Test End of Module Test", type: "SUMMATIVE", activityDate: new Date("2026-09-15"), maxScore: 100, createdById: ids.staffTeacherA },
      { id: ids.activityScoreForm, moduleId: ids.moduleScore, title: "Test Formative Check", type: "FORMATIVE", activityDate: new Date("2026-09-02"), createdById: ids.staffTeacherA },
      { id: ids.activityScoreSum, moduleId: ids.moduleScore, title: "Test Summative Check", type: "SUMMATIVE", activityDate: new Date("2026-09-20"), maxScore: 50, createdById: ids.staffTeacherA },
      { id: ids.activityOfflineForm, moduleId: ids.moduleOffline, title: "Test Offline Exit Ticket", type: "FORMATIVE", activityDate: new Date("2026-09-03"), createdById: ids.staffTeacherA },
      { id: ids.activityConflictForm, moduleId: ids.moduleConflict, title: "Test Conflict Activity", type: "FORMATIVE", activityDate: new Date("2026-09-04"), createdById: ids.staffTeacherA },
      { id: ids.activityMobileForm, moduleId: ids.moduleMobile, title: "Test Mobile Formative", type: "FORMATIVE", activityDate: new Date("2026-09-05"), createdById: ids.staffTeacherB },
      { id: ids.activityUnassignedForm, moduleId: ids.moduleUnassigned, title: "Test Unassigned Activity", type: "FORMATIVE", activityDate: new Date("2026-09-06"), createdById: ids.userAdmin },
    ],
  });

  await prisma.activityOutcome.createMany({
    data: [
      { activityId: ids.activityReleaseF1, outcomeId: "lo-test-frac-1" },
      { activityId: ids.activityReleaseF2, outcomeId: "lo-test-frac-1" },
      { activityId: ids.activityReleaseF2, outcomeId: "lo-test-frac-2" },
      { activityId: ids.activityScoreForm, outcomeId: "lo-test-score-1" },
      { activityId: ids.activityOfflineForm, outcomeId: "lo-test-offline-1" },
      { activityId: ids.activityConflictForm, outcomeId: "lo-test-conflict-1" },
      { activityId: ids.activityMobileForm, outcomeId: "lo-test-mobile-1" },
      { activityId: ids.activityUnassignedForm, outcomeId: "lo-test-unassigned-1" },
    ],
  });

  const entries = [
    { activityId: ids.activityReleaseF1, studentId: ids.studentAarav, status: "SCORED", level: 4, comment: "Release entry one" },
    { activityId: ids.activityReleaseF2, studentId: ids.studentAarav, status: "SCORED", level: 3, comment: "Release entry two" },
    { activityId: ids.activityReleaseS1, studentId: ids.studentAarav, status: "SCORED", score: 80, comment: "Release summative" },
    { activityId: ids.activityReleaseF1, studentId: ids.studentBhavya, status: "SCORED", level: 3 },
    { activityId: ids.activityReleaseF2, studentId: ids.studentBhavya, status: "SCORED", level: 3 },
    { activityId: ids.activityReleaseS1, studentId: ids.studentBhavya, status: "SCORED", score: 70 },
    { activityId: ids.activityReleaseF1, studentId: ids.studentChathura, status: "SCORED", level: 1 },
    { activityId: ids.activityReleaseF2, studentId: ids.studentChathura, status: "SCORED", level: 1 },
    { activityId: ids.activityReleaseS1, studentId: ids.studentChathura, status: "SCORED", score: 40 },
    { activityId: ids.activityConflictForm, studentId: ids.studentAarav, status: "SCORED", level: 3, comment: "Server value" },
  ];
  await prisma.assessmentEntry.createMany({ data: entries });

  await prisma.assessmentConflict.create({
    data: {
      id: ids.conflictAarav,
      activityId: ids.activityConflictForm,
      studentId: ids.studentAarav,
      localStatus: "SCORED",
      localLevel: 2,
      localComment: "Offline local",
      serverStatus: "SCORED",
      serverLevel: 3,
      serverComment: "Server value",
    },
  });

  await prisma.moduleResult.createMany({
    data: [
      {
        moduleId: ids.moduleRelease,
        studentId: ids.studentAarav,
        formativeAverage: 87.5,
        summativeScore: 80,
        rawTotal: 85.3,
        finalGrade: "A",
        status: "SUBMITTED",
        submittedAt: now,
      },
      {
        moduleId: ids.moduleRelease,
        studentId: ids.studentBhavya,
        formativeAverage: 75,
        summativeScore: 70,
        rawTotal: 73.5,
        finalGrade: "B",
        status: "SUBMITTED",
        submittedAt: now,
      },
      {
        moduleId: ids.moduleRelease,
        studentId: ids.studentChathura,
        formativeAverage: 25,
        summativeScore: 40,
        rawTotal: 29.5,
        finalGrade: "F",
        status: "SUBMITTED",
        submittedAt: now,
        flagged: true,
        flagReason: "Outcome LO1: beginning level on 2 activities. Offer support and check again. | Attendance is 50% and affects the evidence available.",
      },
    ],
  });

  await prisma.exam.create({
    data: {
      id: ids.examMath,
      title: "Test Mathematics Mid Term",
      classId: ids.class6A,
      subject: "Mathematics Test",
      examDate: new Date("2026-10-15"),
      maxMarks: 100,
      passingMarks: 40,
      type: "MID_TERM",
      createdById: ids.staffTeacherA,
    },
  });
  await prisma.grade.createMany({
    data: [
      { studentId: ids.studentAarav, examId: ids.examMath, marksObtained: 85, grade: "A", remarks: "Invented test remark" },
      { studentId: ids.studentBhavya, examId: ids.examMath, marksObtained: 65, grade: "C" },
    ],
  });

  const attendance = [];
  const aaravStatuses = ["PRESENT", "PRESENT", "PRESENT", "PRESENT", "ABSENT"];
  aaravStatuses.forEach((status, i) => {
    attendance.push({
      studentId: ids.studentAarav,
      date: new Date(`2026-11-0${i + 2}T00:00:00.000Z`),
      status,
      remark: status === "ABSENT" ? "Invented test absence" : null,
    });
  });
  for (let i = 2; i <= 6; i++) {
    attendance.push({
      studentId: ids.studentBhavya,
      date: new Date(`2026-11-0${i}T00:00:00.000Z`),
      status: "PRESENT",
    });
  }
  attendance.push(
    { studentId: ids.studentChathura, date: new Date("2026-11-02T00:00:00.000Z"), status: "PRESENT" },
    { studentId: ids.studentChathura, date: new Date("2026-11-03T00:00:00.000Z"), status: "ABSENT", remark: "Invented absence" }
  );
  await prisma.attendance.createMany({ data: attendance });

  await prisma.timetable.createMany({
    data: [
      { classId: ids.class6A, dayOfWeek: "MONDAY", startTime: "08:00", endTime: "09:00", subjectName: "Mathematics Test", teacherId: ids.staffTeacherA },
      { classId: ids.class6B, dayOfWeek: "MONDAY", startTime: "09:00", endTime: "10:00", subjectName: "Science Test", teacherId: ids.staffTeacherB },
    ],
  });

  await prisma.feeStructure.create({
    data: { id: ids.feeStructure6A, classId: ids.class6A, feeType: "TUITION", amount: 5000, dueDate: 15 },
  });
  await prisma.scholarship.create({
    data: {
      studentId: ids.studentBhavya,
      name: "Invented Test Scholarship",
      amount: 1000,
      type: "NEED_BASED",
      validUntil: new Date("2027-12-31"),
      isActive: true,
    },
  });
  await prisma.invoice.create({
    data: {
      id: ids.invoiceAarav,
      invoiceNumber: "TST-INV-00001",
      studentId: ids.studentAarav,
      issueDate: new Date("2026-11-01"),
      dueDate: new Date("2027-01-15"),
      totalAmount: 5000,
      discount: 0,
      status: "UNPAID",
      feeStructureId: ids.feeStructure6A,
    },
  });

  await prisma.notice.createMany({
    data: [
      { id: ids.noticeGeneral, title: "Test General Notice", body: "This is a general test notice for all users.", audienceRole: null, classId: null, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-01T08:00:00.000Z") },
      { id: ids.noticeParent6A, title: "Test Parent Class 6A Notice", body: "This test notice is for parents of Grade 6A.", audienceRole: "PARENT", classId: ids.class6A, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-02T08:00:00.000Z") },
      { id: ids.noticeParent6B, title: "Test Parent Class 6B Notice", body: "This test notice is for parents of Grade 6B.", audienceRole: "PARENT", classId: ids.class6B, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-03T08:00:00.000Z") },
      { id: ids.noticeStudent6A, title: "Test Student Class 6A Notice", body: "This test notice is for students of Grade 6A.", audienceRole: "STUDENT", classId: ids.class6A, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-04T08:00:00.000Z") },
      { id: ids.noticeTeacher, title: "Test Teacher Notice", body: "This test notice is for teachers.", audienceRole: "TEACHER", classId: null, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-05T08:00:00.000Z") },
      { id: ids.noticeAdmin, title: "Test Admin Notice", body: "This test notice is for administrators.", audienceRole: "ADMIN", classId: null, createdById: ids.userAdmin, createdByName: names.admin, publishedAt: new Date("2026-11-06T08:00:00.000Z") },
    ],
  });

  await prisma.setting.createMany({
    data: [
      { key: "assessment.formativeWeight", value: "0.7" },
      { key: "assessment.summativeWeight", value: "0.3" },
    ],
  });

  console.log("Seeded invented test data into the test database.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
