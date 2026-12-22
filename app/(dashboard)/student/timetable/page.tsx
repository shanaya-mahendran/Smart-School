"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Loader2 } from "lucide-react";
import { TimetableGrid, TimetableSlotData } from "@/components/timetable/TimetableGrid";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getTimetableForClass } from "@/actions/timetable";

export default function StudentTimetablePage() {
  const [slots, setSlots] = useState<TimetableSlotData[]>([]);
  const [className, setClassName] = useState("");
  const [noClass, setNoClass] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      if (user && user.role === "STUDENT" && user.studentProfile?.classId) {
        const targetClassId = user.studentProfile.classId;
        if (user.studentProfile.class) setClassName(user.studentProfile.class.name);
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
      } else {
        setNoClass(true);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading my schedule...
      </div>
    );
  }

  if (noClass) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" /> My Class Schedule
          </h1>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          No class is linked to this student account yet. Please contact the school office.
        </div>
      </div>
    );
  }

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

      <TimetableGrid classNameTitle={className} slots={slots} isAdminOrTeacher={false} />
    </div>
  );
}
