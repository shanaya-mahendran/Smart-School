import fixtures from "../test-fixtures.json";

export const FIX = fixtures;
export const IDS = fixtures.ids;
export const NAMES = fixtures.names;
export const EMAILS = fixtures.emails;
export const TEST_PASSWORD = fixtures.password;

export type FixtureRole = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";

export interface FixtureUser {
  id: string;
  name: string;
  email: string;
  role: FixtureRole;
}

export const FIXTURE_USERS: Record<string, FixtureUser> = {
  admin: { id: IDS.userAdmin, name: NAMES.admin, email: EMAILS.admin, role: "ADMIN" },
  teacherA: { id: IDS.userTeacherA, name: NAMES.teacherA, email: EMAILS.teacherA, role: "TEACHER" },
  teacherB: { id: IDS.userTeacherB, name: NAMES.teacherB, email: EMAILS.teacherB, role: "TEACHER" },
  studentAarav: { id: IDS.userStudentAarav, name: NAMES.studentAarav, email: EMAILS.studentAarav, role: "STUDENT" },
  studentBhavya: { id: IDS.userStudentBhavya, name: NAMES.studentBhavya, email: EMAILS.studentBhavya, role: "STUDENT" },
  studentChathura: { id: IDS.userStudentChathura, name: NAMES.studentChathura, email: EMAILS.studentChathura, role: "STUDENT" },
  studentDevika: { id: IDS.userStudentDevika, name: NAMES.studentDevika, email: EMAILS.studentDevika, role: "STUDENT" },
  studentEshan: { id: IDS.userStudentEshan, name: NAMES.studentEshan, email: EMAILS.studentEshan, role: "STUDENT" },
  parentA: { id: IDS.userParentA, name: NAMES.parentA, email: EMAILS.parentA, role: "PARENT" },
  parentUnlinked: { id: IDS.userParentUnlinked, name: NAMES.parentUnlinked, email: EMAILS.parentUnlinked, role: "PARENT" },
};

export const TRILINGUAL_TEXT = {
  title: "පරීක්ෂණ නිවේදනය / சோதனை அறிவிப்பு / Test Notice",
  body: "මෙය සිංහල පෙළකි. இது தமிழ் உரை. This is English text.",
};
