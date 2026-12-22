"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Clock, Loader2, BookOpen, Building2 } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getTeacherTimetable } from "@/actions/timetable";
import { getStaffList } from "@/actions/staff";

export default function TeacherTimetablePage() {
  const [timetable, setTimetable] = useState<any[]>([]);
  const [teacherName, setTeacherName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      let targetTeacherId = "";
      if (user && user.role === "TEACHER" && user.staffProfile) {
        targetTeacherId = user.staffProfile.id;
        setTeacherName(user.name);
      } else {
        const res = await getStaffList();
        if (res.success && (res.data as any).length > 0) {
          const t = (res.data as any).find((s: any) => s.user.role === "TEACHER") || (res.data as any)[0];
          targetTeacherId = t.id;
          setTeacherName(t.user.name);
        }
      }

      if (targetTeacherId) {
        const ttRes = await getTeacherTimetable(targetTeacherId);
        if (ttRes.success) setTimetable(ttRes.data as any);
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400" /> Teaching Schedule & Classroom Assignments
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Weekly academic schedule for <strong className="text-emerald-400">{teacherName || "Faculty Teacher"}</strong>.
          </p>
        </div>
      </div>

      {/* Organized Timetable Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-400" /> Loading teaching schedule...
          </div>
        ) : timetable.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No assigned classes in schedule.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-4">Day of Week</th>
                  <th className="p-4">Time Slot</th>
                  <th className="p-4">Subject</th>
                  <th className="p-4">Assigned Class Section</th>
                  <th className="p-4">Classroom Location</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {timetable.map((slot) => (
                  <tr key={slot.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 font-bold text-emerald-400">{slot.dayOfWeek}</td>
                    <td className="p-4 font-mono text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" /> {slot.startTime} - {slot.endTime}
                      </span>
                    </td>
                    <td className="p-4 font-semibold text-white">
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-400" /> {slot.subjectName}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="bg-indigo-950/80 text-indigo-300 border border-indigo-800/40 px-3 py-1 rounded-lg font-bold">
                        {slot.class.name}
                      </span>
                    </td>
                    <td className="p-4 text-slate-300 font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-emerald-400" /> {slot.class.roomNumber || "Room 102"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
