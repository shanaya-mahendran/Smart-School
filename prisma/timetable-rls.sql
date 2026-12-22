-- Row Level Security for the timetable redesign tables.
-- Enable RLS and remove public/anon access. The app uses server-side Prisma.
-- Draft rows are never readable through the anon key because no permissive policy exists.

ALTER TABLE "Room" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WeekConfig" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Period" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SubjectRequirement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CombinedClass" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CombinedClassClass" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherAssignment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherWorkload" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TeacherAvailability" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TimetableVersion" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lesson" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LessonClass" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE "Room" FROM PUBLIC;
REVOKE ALL ON TABLE "WeekConfig" FROM PUBLIC;
REVOKE ALL ON TABLE "Period" FROM PUBLIC;
REVOKE ALL ON TABLE "SubjectRequirement" FROM PUBLIC;
REVOKE ALL ON TABLE "CombinedClass" FROM PUBLIC;
REVOKE ALL ON TABLE "CombinedClassClass" FROM PUBLIC;
REVOKE ALL ON TABLE "TeacherAssignment" FROM PUBLIC;
REVOKE ALL ON TABLE "TeacherWorkload" FROM PUBLIC;
REVOKE ALL ON TABLE "TeacherAvailability" FROM PUBLIC;
REVOKE ALL ON TABLE "TimetableVersion" FROM PUBLIC;
REVOKE ALL ON TABLE "Lesson" FROM PUBLIC;
REVOKE ALL ON TABLE "LessonClass" FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "Room", "WeekConfig", "Period", "SubjectRequirement", "CombinedClass",
      "CombinedClassClass", "TeacherAssignment", "TeacherWorkload", "TeacherAvailability",
      "TimetableVersion", "Lesson", "LessonClass" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "Room", "WeekConfig", "Period", "SubjectRequirement", "CombinedClass",
      "CombinedClassClass", "TeacherAssignment", "TeacherWorkload", "TeacherAvailability",
      "TimetableVersion", "Lesson", "LessonClass" FROM authenticated;
  END IF;
END $$;
