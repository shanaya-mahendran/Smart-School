"use client";

import React, { useState, useEffect } from "react";
import { Calendar, Clock, Loader2, BookOpen, Building2, Download } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getPublishedTeacherTimetable } from "@/actions/timetable";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export default function TeacherTimetablePage() {
  const [snapshot, setSnapshot] = useState<any>(null);
  const [teacherName, setTeacherName] = useState("");
  const [staffId, setStaffId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user: any) => {
      if (user && user.role === "TEACHER" && user.staffProfile) {
        setTeacherName(user.name);
        setStaffId(user.staffProfile.id);
        const res = await getPublishedTeacherTimetable(user.staffProfile.id);
        if (res.success) setSnapshot((res.data as any).snapshot);
        else setError((res as any).error || "No published timetable found.");
      } else {
        setError("No staff profile is linked to this account.");
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-400" /> My Published Timetable
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {teacherName ? `Published schedule for ${teacherName}.` : "Published schedule."}
          </p>
        </div>
        {staffId && (
          <a href={`/api/timetable/teacher/${staffId}/pdf`} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">
            <Download className="w-4 h-4" /> Download my PDF
          </a>
        )}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-400" /> Loading teaching schedule...
          </div>
        ) : error ? (
          <div className="text-center py-16 text-slate-400">{error}</div>
        ) : snapshot ? (
          <>
            <div className="px-4 py-3 border-b border-slate-800 text-xs text-slate-300">
              {snapshot.term} — version {snapshot.versionNumber}. Published {new Date(snapshot.publishedAt).toLocaleDateString()}.
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4">Day</th>
                    <th className="p-4">Time</th>
                    <th className="p-4">Subject</th>
                    <th className="p-4">Class</th>
                    <th className="p-4">Room</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {snapshot.lessons.map((slot: any) => {
                    const start = snapshot.periods.find((p: any) => p.dayIndex === slot.dayIndex && p.periodIndex === slot.periodIndex);
                    const end = snapshot.periods.find((p: any) => p.dayIndex === slot.dayIndex && p.periodIndex === slot.periodIndex + slot.length - 1);
                    return (
                      <tr key={slot.id}>
                        <td className="p-4 font-bold text-emerald-400">{DAYS[slot.dayIndex]}</td>
                        <td className="p-4 font-mono"><Clock className="w-3 h-3 inline mr-1" />{start?.startTime} - {end?.endTime}</td>
                        <td className="p-4 font-semibold text-white"><BookOpen className="w-3.5 h-3.5 inline mr-1 text-indigo-400" />{slot.subjectName}{slot.length === 2 ? " (double)" : ""}</td>
                        <td className="p-4">{slot.classNames.join(" + ")}</td>
                        <td className="p-4"><Building2 className="w-3.5 h-3.5 inline mr-1 text-emerald-400" />{slot.roomName || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="text-center py-16 text-slate-400">No published timetable found.</div>
        )}
      </div>
    </div>
  );
}
