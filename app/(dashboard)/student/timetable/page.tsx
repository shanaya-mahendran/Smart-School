"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Loader2 } from "lucide-react";
import { TimetableGrid, TimetableSlotData } from "@/components/timetable/TimetableGrid";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getTimetableForClass, getAllClasses } from "@/actions/timetable";

export default function StudentTimetablePage() {
  const [slots, setSlots] = useState<TimetableSlotData[]>([]);
  const [className, setClassName] = useState("Grade 10 - A");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      let targetClassId = "";
      if (user && user.role === "STUDENT" && user.studentProfile?.classId) {
        targetClassId = user.studentProfile.classId;
        if (user.studentProfile.class) setClassName(user.studentProfile.class.name);
      } else {
        const cRes = await getAllClasses();
        if (cRes.success && (cRes.data as any).length > 0) {
          targetClassId = (cRes.data as any)[0].id;
          setClassName((cRes.data as any)[0].name);
        }
      }

      if (targetClassId) {
        const res = await getTimetableForClass(targetClassId);
        if (res.success) {
          const mapped: TimetableSlotData[] = (res.data as any).map((s: any) => ({
            id: s.id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            subjectName: s.subjectName,
            teacherName: s.teacher.user.name,
            teacherId: s.teacherId,
          }));
          setSlots(mapped);
        }
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" /> My Class Schedule
          </h1>
          <p className="text-xs text-slate-400 mt-1">Weekly academic timetable for {className}.</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading my schedule...
        </div>
      ) : (
        <TimetableGrid classNameTitle={className} slots={slots} isAdminOrTeacher={false} />
      )}
    </div>
  );
}
