"use client";

import React, { useState, useEffect, useTransition } from "react";
import { ClipboardList, Loader2, CheckCircle, XCircle, Clock, ChevronDown, Calendar, BookOpen, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { getAttendanceByClassAndDate, markAttendance, getTeacherAssignedClassesAndSubjects } from "@/actions/attendance";
import { getLoggedInUserProfile } from "@/actions/auth";

type AssignmentOpt = {
  classId: string;
  className: string;
  subjectName: string;
  roleType: string;
};

type StudentRow = {
  id: string;
  user: { name: string; email: string };
  attendances: { status: string; remark?: string | null }[];
};

const STATUS_OPTIONS = [
  { value: "PRESENT", label: "Present", color: "bg-emerald-600 hover:bg-emerald-500", icon: CheckCircle, badge: "text-emerald-400 bg-emerald-950/80 border-emerald-800/40" },
  { value: "ABSENT", label: "Absent", color: "bg-rose-700 hover:bg-rose-600", icon: XCircle, badge: "text-rose-400 bg-rose-950/80 border-rose-800/40" },
  { value: "LATE", label: "Late", color: "bg-amber-600 hover:bg-amber-500", icon: Clock, badge: "text-amber-400 bg-amber-950/80 border-amber-800/40" },
];

export default function TeacherAttendancePage() {
  const [teacherUser, setTeacherUser] = useState<any>(null);
  const [assignments, setAssignments] = useState<AssignmentOpt[]>([]);
  const [selectedAssignmentIndex, setSelectedAssignmentIndex] = useState(0);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, startTransition] = useTransition();

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      if (user) {
        setTeacherUser(user);
        const aRes = await getTeacherAssignedClassesAndSubjects(user.id);
        if (aRes.success && (aRes.data as any).length > 0) {
          setAssignments(aRes.data as any);
        }
      }
    });
  }, []);

  const activeAssignment = assignments[selectedAssignmentIndex] || null;

  useEffect(() => {
    if (!activeAssignment || !selectedDate) return;
    setLoading(true);
    getAttendanceByClassAndDate(activeAssignment.classId, selectedDate).then((res) => {
      if (res.success) {
        const rows = res.data as StudentRow[];
        setStudents(rows);
        const init: Record<string, string> = {};
        const initRemarks: Record<string, string> = {};
        rows.forEach((s) => {
          init[s.id] = s.attendances[0]?.status || "PRESENT";
          initRemarks[s.id] = s.attendances[0]?.remark || "";
        });
        setStatuses(init);
        setRemarks(initRemarks);
      }
      setLoading(false);
    });
  }, [activeAssignment, selectedDate]);

  const handleSubmit = async () => {
    if (!activeAssignment || students.length === 0) return toast.error("Select an assigned subject and date first.");
    const records = students.map((s) => ({
      studentId: s.id,
      status: (statuses[s.id] || "PRESENT") as "PRESENT" | "ABSENT" | "LATE",
      remark: remarks[s.id] ? `[${activeAssignment.subjectName}] ${remarks[s.id]}` : `[${activeAssignment.subjectName}]`,
    }));

    startTransition(async () => {
      const res = await markAttendance({ classId: activeAssignment.classId, date: selectedDate, records });
      if (res.success) toast.success(`Saved ${activeAssignment.subjectName} attendance for ${activeAssignment.className}!`);
      else toast.error(res.error || "Failed to save attendance.");
    });
  };

  const selectCls =
    "bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 appearance-none cursor-pointer";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-emerald-400" /> Subject Attendance Marking
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Teacher: <strong className="text-emerald-400">{teacherUser ? teacherUser.name : "Faculty Teacher"}</strong> · Subject-level attendance verification.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-emerald-950/80 px-3 py-1.5 rounded-xl border border-emerald-800/40">
          <ShieldCheck className="w-4 h-4" /> Strictly Scoped to Assigned Subjects
        </span>
      </div>

      {/* Subject & Class Scoped Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <select
            value={selectedAssignmentIndex}
            onChange={(e) => setSelectedAssignmentIndex(Number(e.target.value))}
            className={selectCls}
          >
            {assignments.map((a, idx) => (
              <option key={idx} value={idx}>
                {a.className} — {a.subjectName} ({a.roleType})
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
        />

        {activeAssignment && (
          <span className="text-xs font-semibold text-indigo-400 bg-indigo-950/60 px-3 py-1 rounded-xl border border-indigo-800/40 flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" /> Marking Subject: {activeAssignment.subjectName}
          </span>
        )}
      </div>

      {/* Attendance Sheet Roster */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-400" /> Loading student roster for {activeAssignment?.subjectName}...
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <Calendar className="w-10 h-10 mx-auto mb-3 opacity-20" />
            No enrolled students found in this class section.
          </div>
        ) : (
          <>
            <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">
                {students.length} Students · Class: {activeAssignment?.className} · Subject: {activeAssignment?.subjectName}
              </span>
              <div className="flex gap-4 text-[11px]">
                <span className="text-emerald-400">✓ {Object.values(statuses).filter((s) => s === "PRESENT").length} Present</span>
                <span className="text-rose-400">✗ {Object.values(statuses).filter((s) => s === "ABSENT").length} Absent</span>
                <span className="text-amber-400">⏱ {Object.values(statuses).filter((s) => s === "LATE").length} Late</span>
              </div>
            </div>

            <div className="divide-y divide-slate-800/60">
              {students.map((s) => (
                <div key={s.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 hover:bg-slate-800/30 transition-colors">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 font-bold text-sm flex-shrink-0">
                      {s.user.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{s.user.name}</p>
                      <p className="text-[11px] text-slate-400">{s.user.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {STATUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => setStatuses((prev) => ({ ...prev, [s.id]: opt.value }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                          statuses[s.id] === opt.value
                            ? `${opt.color} text-white border-transparent shadow-md`
                            : "bg-slate-800/60 text-slate-400 border-slate-700 hover:border-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    <input
                      type="text"
                      value={remarks[s.id] || ""}
                      onChange={(e) => setRemarks((prev) => ({ ...prev, [s.id]: e.target.value }))}
                      placeholder="Reason for absence..."
                      className="w-40 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-600"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-slate-800 flex justify-end">
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all disabled:opacity-60"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><CheckCircle className="w-4 h-4" /> Save {activeAssignment?.subjectName} Attendance</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
