import { PrismaClient, Role, Gender, DayOfWeek, ExamType, FeeType, InvoiceStatus, PaymentMethod } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Smart School Management System database...");

  // 1. Clear existing data
  await prisma.parentChild.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.invoice.deleteMany();
  await prisma.feeStructure.deleteMany();
  await prisma.scholarship.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.grade.deleteMany();
  await prisma.exam.deleteMany();
  await prisma.timetable.deleteMany();
  await prisma.student.deleteMany();
  await prisma.class.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.user.deleteMany();

  // 2. Create Admin User
  const adminPassword = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || "", 10);
  if (!process.env.SEED_ADMIN_PASSWORD) throw new Error("SEED_ADMIN_PASSWORD is required");
  const adminUser = await prisma.user.create({
    data: {
      name: "Principal Admin",
      email: "admin@ssms.edu",
      password: adminPassword,
      role: Role.ADMIN,
    },
  });
  console.log("✅ Created Admin User: admin@ssms.edu");

  // 3. Create Teachers (Staff)
  const teacherPassword = await bcrypt.hash(process.env.SEED_TEACHER_PASSWORD || "", 10);
  if (!process.env.SEED_TEACHER_PASSWORD) throw new Error("SEED_TEACHER_PASSWORD is required");

  const teacher1User = await prisma.user.create({
    data: {
      name: "Dr. Alan Turing",
      email: "alan.turing@ssms.edu",
      password: teacherPassword,
      role: Role.TEACHER,
    },
  });

  const staff1 = await prisma.staff.create({
    data: {
      userId: teacher1User.id,
      staffId: "EMP-2026-001",
      department: "Mathematics & Computer Science",
      designation: "Senior Lead Teacher",
      dateOfJoining: new Date("2020-01-15"),
      qualifications: "Ph.D. Computer Science",
      specialization: "Discrete Mathematics & Algorithms",
    },
  });

  const teacher2User = await prisma.user.create({
    data: {
      name: "Prof. Richard Feynman",
      email: "richard.feynman@ssms.edu",
      password: teacherPassword,
      role: Role.TEACHER,
    },
  });

  const staff2 = await prisma.staff.create({
    data: {
      userId: teacher2User.id,
      staffId: "EMP-2026-002",
      department: "Physics",
      designation: "Head of Science Department",
      dateOfJoining: new Date("2021-08-01"),
      qualifications: "Ph.D. Theoretical Physics",
      specialization: "Quantum Electrodynamics",
    },
  });

  console.log("✅ Created 2 Staff Members");

  // 4. Create Classes
  const classA = await prisma.class.create({
    data: {
      name: "Grade 10 - A",
      academicYear: "2026-2027",
      roomNumber: "Room 102",
      capacity: 40,
      classTeacherId: staff1.id,
    },
  });

  const classB = await prisma.class.create({
    data: {
      name: "Grade 10 - B",
      academicYear: "2026-2027",
      roomNumber: "Room 104",
      capacity: 40,
      classTeacherId: staff2.id,
    },
  });

  console.log("✅ Created Classes Grade 10-A and Grade 10-B");

  // 5. Create Students
  const studentPassword = await bcrypt.hash(process.env.SEED_STUDENT_PASSWORD || "", 10);
  if (!process.env.SEED_STUDENT_PASSWORD) throw new Error("SEED_STUDENT_PASSWORD is required");

  const aliceUser = await prisma.user.create({
    data: {
      name: "Alice Johnson",
      email: "alice.johnson@ssms.edu",
      password: studentPassword,
      role: Role.STUDENT,
    },
  });

  const aliceStudent = await prisma.student.create({
    data: {
      userId: aliceUser.id,
      dateOfBirth: new Date("2010-05-14"),
      gender: Gender.FEMALE,
      address: "123 Academic Way, Innovation City",
      emergencyContact: "+1-555-0199",
      guardianName: "Robert Johnson",
      guardianPhone: "+1-555-0192",
      classId: classA.id,
    },
  });

  const bobUser = await prisma.user.create({
    data: {
      name: "Bob Smith",
      email: "bob.smith@ssms.edu",
      password: studentPassword,
      role: Role.STUDENT,
    },
  });

  const bobStudent = await prisma.student.create({
    data: {
      userId: bobUser.id,
      dateOfBirth: new Date("2010-09-22"),
      gender: Gender.MALE,
      address: "456 Science Blvd, Tech Hub",
      emergencyContact: "+1-555-0149",
      guardianName: "Sarah Smith",
      guardianPhone: "+1-555-0144",
      classId: classA.id,
    },
  });

  console.log("✅ Created Students: Alice Johnson & Bob Smith");

  // 5b. Create Parent User linked to Alice Johnson
  const parentPassword = await bcrypt.hash(process.env.SEED_PARENT_PASSWORD || "", 10);
  if (!process.env.SEED_PARENT_PASSWORD) throw new Error("SEED_PARENT_PASSWORD is required");
  const parentUser = await prisma.user.create({
    data: {
      name: "Robert Johnson",
      email: "robert.johnson@ssms.edu",
      password: parentPassword,
      role: Role.PARENT,
    },
  });

  await prisma.parentChild.create({
    data: {
      parentId: parentUser.id,
      studentId: aliceStudent.id,
      relationship: "Father",
    },
  });
  console.log("✅ Created Parent User: robert.johnson@ssms.edu (linked to Alice Johnson)");

  // 6. Create Timetable Slots
  await prisma.timetable.createMany({
    data: [
      {
        classId: classA.id,
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: "08:00 AM",
        endTime: "08:45 AM",
        subjectName: "Mathematics",
        teacherId: staff1.id,
      },
      {
        classId: classA.id,
        dayOfWeek: DayOfWeek.MONDAY,
        startTime: "09:00 AM",
        endTime: "09:45 AM",
        subjectName: "Physics",
        teacherId: staff2.id,
      },
    ],
  });
  console.log("✅ Created Timetable Slots");

  // 7. Create Fee Structure & Invoices
  const feeStruct = await prisma.feeStructure.create({
    data: {
      classId: classA.id,
      feeType: FeeType.TUITION,
      amount: 500,
      dueDate: 10,
    },
  });

  const invAlice = await prisma.invoice.create({
    data: {
      invoiceNumber: "INV-2026-00101",
      studentId: aliceStudent.id,
      dueDate: new Date("2026-09-10"),
      totalAmount: 400,
      discount: 100,
      status: InvoiceStatus.PAID,
      feeStructureId: feeStruct.id,
    },
  });

  await prisma.payment.create({
    data: {
      invoiceId: invAlice.id,
      amountPaid: 400,
      method: PaymentMethod.ONLINE,
      transactionId: "TXN-99887766",
      receivedBy: adminUser.id,
    },
  });

  console.log("✅ Created Fee Structures and Paid Invoice for Alice");

  // 8. Exams, Grades, Attendance and Scholarship (so all portals show data)
  const exam = await prisma.exam.create({
    data: {
      title: "Mid-Term Mathematics 2026",
      classId: classA.id,
      subject: "Mathematics",
      examDate: new Date("2026-10-15"),
      maxMarks: 100,
      passingMarks: 40,
      type: ExamType.MID_TERM,
      createdById: staff1.id,
    },
  });

  await prisma.grade.createMany({
    data: [
      { studentId: aliceStudent.id, examId: exam.id, marksObtained: 92, grade: "A+", remarks: "Excellent work" },
      { studentId: bobStudent.id, examId: exam.id, marksObtained: 78, grade: "B", remarks: "Good effort" },
    ],
  });

  await prisma.attendance.createMany({
    data: [
      { studentId: aliceStudent.id, date: new Date("2026-12-14"), status: "PRESENT" },
      { studentId: aliceStudent.id, date: new Date("2026-12-15"), status: "PRESENT" },
      { studentId: aliceStudent.id, date: new Date("2026-12-16"), status: "PRESENT" },
      { studentId: aliceStudent.id, date: new Date("2026-12-17"), status: "ABSENT", remark: "Medical appointment" },
      { studentId: aliceStudent.id, date: new Date("2026-12-18"), status: "PRESENT" },
      { studentId: bobStudent.id, date: new Date("2026-12-14"), status: "PRESENT" },
      { studentId: bobStudent.id, date: new Date("2026-12-15"), status: "LATE", remark: "Bus delay" },
    ],
  });

  await prisma.scholarship.create({
    data: {
      studentId: aliceStudent.id,
      name: "Merit Excellence Grant",
      amount: 100,
      type: "MERIT",
      validUntil: new Date("2027-06-30"),
      isActive: true,
    },
  });

  console.log("✅ Created Exam, Grades, Attendance and Scholarship");

  // 9. Module-based assessment demo (Proposal Phase 1)
  await prisma.setting.createMany({
    data: [
      { key: "assessment.formativeWeight", value: "0.7" },
      { key: "assessment.summativeWeight", value: "0.3" },
    ],
  });

  const mathSubject = await prisma.subject.create({
    data: { name: "Mathematics", code: "MATH", gradeLevel: 10 },
  });

  const module1 = await prisma.module.create({
    data: {
      subjectId: mathSubject.id,
      classId: classA.id,
      title: "Numbers and Algebra",
      term: "Term 1",
      createdById: adminUser.id,
    },
  });

  const lo1 = await prisma.learningOutcome.create({
    data: { moduleId: module1.id, code: "LO1", description: "Identifies place value up to millions", orderIndex: 0 },
  });
  const lo2 = await prisma.learningOutcome.create({
    data: { moduleId: module1.id, code: "LO2", description: "Solves simple linear equations", orderIndex: 1 },
  });
  const lo3 = await prisma.learningOutcome.create({
    data: { moduleId: module1.id, code: "LO3", description: "Explains reasoning with examples", orderIndex: 2 },
  });

  const act1 = await prisma.activity.create({
    data: {
      moduleId: module1.id,
      title: "Class worksheet: place value",
      type: "FORMATIVE",
      activityDate: new Date("2026-12-01"),
      createdById: staff1.id,
      outcomes: { create: [{ outcomeId: lo1.id }] },
    },
  });
  const act2 = await prisma.activity.create({
    data: {
      moduleId: module1.id,
      title: "Group task: number patterns",
      type: "FORMATIVE",
      activityDate: new Date("2026-12-03"),
      createdById: staff1.id,
      outcomes: { create: [{ outcomeId: lo1.id }, { outcomeId: lo2.id }] },
    },
  });
  const act3 = await prisma.activity.create({
    data: {
      moduleId: module1.id,
      title: "Oral explanation of reasoning",
      type: "FORMATIVE",
      activityDate: new Date("2026-12-05"),
      createdById: staff1.id,
      outcomes: { create: [{ outcomeId: lo3.id }] },
    },
  });
  const summativeAct = await prisma.activity.create({
    data: {
      moduleId: module1.id,
      title: "End-of-module test",
      type: "SUMMATIVE",
      activityDate: new Date("2026-12-10"),
      maxScore: 100,
      createdById: staff1.id,
      outcomes: { create: [{ outcomeId: lo1.id }, { outcomeId: lo2.id }, { outcomeId: lo3.id }] },
    },
  });

  await prisma.assessmentEntry.createMany({
    data: [
      // Alice: strong evidence
      { activityId: act1.id, studentId: aliceStudent.id, status: "SCORED", level: 4, comment: "Confident with place value", updatedById: staff1.userId },
      { activityId: act2.id, studentId: aliceStudent.id, status: "SCORED", level: 3 },
      { activityId: act3.id, studentId: aliceStudent.id, status: "SCORED", level: 4 },
      { activityId: summativeAct.id, studentId: aliceStudent.id, status: "SCORED", score: 88 },
      // Bob: beginning level across two LO1 activities -> early support prompt
      { activityId: act1.id, studentId: bobStudent.id, status: "SCORED", level: 1, comment: "Needs help reading large numbers" },
      { activityId: act2.id, studentId: bobStudent.id, status: "SCORED", level: 1 },
      { activityId: act3.id, studentId: bobStudent.id, status: "SCORED", level: 2 },
      { activityId: summativeAct.id, studentId: bobStudent.id, status: "SCORED", score: 46 },
    ],
  });

  await prisma.supportNote.create({
    data: {
      studentId: bobStudent.id,
      moduleId: module1.id,
      outcomeId: lo1.id,
      note: "Bob needs help with place value in large numbers.",
      action: "Small group practice twice a week; check again next activity.",
      createdById: staff1.userId,
      createdByName: "Dr. Alan Turing",
    },
  });

  await prisma.notice.create({
    data: {
      title: "Welcome to the new term",
      body: "School reopens for Term 1 on 5 January 2027. Module results will be shared with parents after teachers release them.",
      createdById: adminUser.id,
      createdByName: "Principal Admin",
    },
  });

  console.log("✅ Created Module-based assessment demo data");
  console.log("🎉 Seeding completed successfully!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
