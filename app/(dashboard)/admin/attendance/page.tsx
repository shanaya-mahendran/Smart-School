"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion } from "framer-motion";
import { ClipboardList, Loader2, CheckCircle, XCircle, Clock, ChevronDown, Calendar, AlertCircle, BookOpen, UserCheck } from "lucide-react";
import toast from "react-hot-toast";
import { getAttendanceByClassAndDate, markAttendance, getAttendanceLogs, getComprehensiveAttendanceOverview } from "@/actions/attendance";
import { getClasses } from "@/actions/classes";

type ClassOpt = { id: string; name: string };
type StudentRow = {
  id: string;
  user: { name: string; email: string };
  class?: { name: string } | null;
  attendances: { status: string; remark?: string | null }[];
};

const STATUS_OPTIONS = [
  { value: "PRESENT", label: "Present", color: "bg-emerald-600 hover:bg-emerald-500", icon: CheckCircle, badge: "text-emerald-400 bg-emerald-950/80 border-emerald-800/40" },
  { value: "ABSENT", label: "Absent", color: "bg-rose-700 hover:bg-rose-600", icon: XCircle, badge: "text-rose-400 bg-rose-950/80 border-rose-800/40" },
  { value: "LATE", label: "Late", color: "bg-amber-600 hover:bg-amber-500", icon: Clock, badge: "text-amber-400 bg-amber-950/80 border-amber-800/40" },
];

export default function AdminAttendancePage() {
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [statuses, setStatuses] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [submitting, startTransition] = useTransition();
  const [tab, setTab] = useState<"mark" | "overview" | "log">("mark");

  // Overview data
  const [overviewData, setOverviewData] = useState<any>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);

  // Log data
  const [logs, setLogs] = useState<any[]>([]);
  const [logMonth, setLogMonth] = useState(new Date().getMonth() + 1);
  const [logYear, setLogYear] = useState(new Date().getFullYear());
  const [logsLoading, setLogsLoading] = useState(false);

  useEffect(() => {
    getClasses().then((res) => {
      if (res.success) setClasses(res.data as any);
    });
  }, []);

  const loadRoster = async () => {
    setLoading(true);
    const res = await getAttendanceByClassAndDate(selectedClass, selectedDate);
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
  };

  useEffect(() => {
    if (tab === "mark") loadRoster();
  }, [selectedClass, selectedDate, tab]);

  const loadOverview = async () => {
    setOverviewLoading(true);
    const res = await getComprehensiveAttendanceOverview(selectedClass);
    if (res.success) setOverviewData(res.data);
    setOverviewLoading(false);
  };

  useEffect(() => {
    if (tab === "overview") loadOverview();
  }, [tab, selectedClass]);

  const loadLogs = async () => {
    setLogsLoading(true);
    const res = await getAttendanceLogs(selectedClass, logMonth, logYear);
    if (res.success) setLogs(res.data as any);
    setLogsLoading(false);
  };

  useEffect(() => {
    if (tab === "log") loadLogs();
  }, [tab, selectedClass, logMonth, logYear]);

  const handleSubmit = async () => {
    if (students.length === 0) return toast.error("No students to submit.");
    const records = students.map((s) => ({
      studentId: s.id,
      status: (statuses[s.id] || "PRESENT") as "PRESENT" | "ABSENT" | "LATE",
      remark: remarks[s.id] || undefined,
    }));
    startTransition(async () => {
      const res = await markAttendance({ classId: selectedClass !== "all" ? selectedClass : "all", date: selectedDate, records });
      if (res.success) toast.success(res.message || "Attendance saved!");
      else toast.error(res.error || "Failed to save attendance.");
    });
  };

  const selectCls =
    "bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none cursor-pointer";

  const totalParticipated = Object.values(statuses).filter((s) => s === "PRESENT").length;
  const totalAbsent = Object.values(statuses).filter((s) => s === "ABSENT").length;
  const totalLate = Object.values(statuses).filter((s) => s === "LATE").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-amber-400" /> Attendance Command & Analytics
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Participation metrics, absence reason tracking, timetable progress, and comprehensive student attendance.
          </p>
        </div>
        <div className="flex gap-1 bg-slate-800/60 rounded-xl p-1">
          <button
            onClick={() => setTab("mark")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              tab === "mark" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            Mark Roster
          </button>
          <button
            onClick={() => setTab("overview")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              tab === "overview" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            Class Updates & Overview
          </button>
          <button
            onClick={() => setTab("log")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
              tab === "log" ? "bg-amber-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            Monthly Logs
          </button>
        </div>
      </div>

      {/* Class Selector Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)} className={selectCls}>
            <option value="all">All Registered Classes</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        {tab === "mark" && (
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          />
        )}
      </div>

      {/* Attendance Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-[11px] text-slate-400 font-semibold block">Total Roster</span>
          <span className="text-2xl font-black text-white mt-1 block">{students.length} Students</span>
        </div>
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-[11px] text-slate-400 font-semibold block">Participated (Present)</span>
          <span className="text-2xl font-black text-emerald-400 mt-1 block">{totalParticipated}</span>
        </div>
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-[11px] text-slate-400 font-semibold block">Absents & Reasons</span>
          <span className="text-2xl font-black text-rose-400 mt-1 block">{totalAbsent}</span>
        </div>
        <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl">
          <span className="text-[11px] text-slate-400 font-semibold block">Late Arrivals</span>
          <span className="text-2xl font-black text-amber-400 mt-1 block">{totalLate}</span>
        </div>
      </div>

      {/* Tab 1: Mark Attendance Roster */}
      {tab === "mark" && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2 text-amber-400" /> Loading student roster...
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-16 text-slate-400">No active students registered.</div>
          ) : (
            <>
              <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  {students.length} Enrolled Students · Date: {selectedDate}
                </span>
                <span className="text-xs text-amber-400 font-semibold">Enter reasons for any Absences or Lates below</span>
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
                        <p className="text-[11px] text-slate-400">
                          Class: <span className="text-indigo-400 font-medium">{s.class?.name || "Unassigned"}</span>
                        </p>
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
                        placeholder="Reason for absence/late..."
                        className="w-44 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-600"
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-slate-800 flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-amber-600/30 flex items-center gap-2 transition-all disabled:opacity-60"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Attendance Roster"}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 2: Class Updates & Comprehensive Overview */}
      {tab === "overview" && (
        <div className="space-y-6">
          {overviewLoading ? (
            <div className="flex items-center justify-center py-16 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mr-2 text-amber-400" /> Calculating class schedule & student metrics...
            </div>
          ) : (
            <>
              {/* Timetable Schedule Updates: Past vs Upcoming */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
                  <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Finished Classes Today ({overviewData?.finishedClasses?.length || 0})
                  </h3>
                  {overviewData?.finishedClasses?.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No past classes finished yet today.</p>
                  ) : (
                    overviewData?.finishedClasses?.map((slot: any) => (
                      <div key={slot.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
                        <div className="flex justify-between font-bold text-white">
                          <span>{slot.subjectName} ({slot.class.name})</span>
                          <span className="text-emerald-400">{slot.startTime} - {slot.endTime}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">Teacher: {slot.teacher.user.name}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
                  <h3 className="text-sm font-bold text-indigo-400 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Upcoming Scheduled Classes ({overviewData?.upcomingClasses?.length || 0})
                  </h3>
                  {overviewData?.upcomingClasses?.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No more upcoming classes scheduled today.</p>
                  ) : (
                    overviewData?.upcomingClasses?.map((slot: any) => (
                      <div key={slot.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1">
                        <div className="flex justify-between font-bold text-white">
                          <span>{slot.subjectName} ({slot.class.name})</span>
                          <span className="text-indigo-400">{slot.startTime} - {slot.endTime}</span>
                        </div>
                        <p className="text-[11px] text-slate-400">Teacher: {slot.teacher.user.name}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Individual Student Comprehensive Attendance View */}
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
                <h3 className="text-base font-bold text-white">Individual Comprehensive Attendance Breakdown</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                      <tr>
                        <th className="p-3">Student Name</th>
                        <th className="p-3">Class</th>
                        <th className="p-3">Cumulative Rate</th>
                        <th className="p-3">Present / Absent / Late</th>
                        <th className="p-3">Latest Absence / Remark</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-300">
                      {overviewData?.studentSummary?.map((stu: any) => (
                        <tr key={stu.studentId} className="hover:bg-slate-800/30">
                          <td className="p-3 font-bold text-white">{stu.name}</td>
                          <td className="p-3 text-indigo-400">{stu.className}</td>
                          <td className="p-3 font-extrabold text-emerald-400">{stu.attendanceRate}%</td>
                          <td className="p-3 text-slate-400">
                            <span className="text-emerald-400">{stu.presentDays}P</span> /{" "}
                            <span className="text-rose-400">{stu.absentDays}A</span> /{" "}
                            <span className="text-amber-400">{stu.lateDays}L</span>
                          </td>
                          <td className="p-3 italic text-slate-400">{stu.lastReason || "No absence reason logged"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Tab 3: Monthly Logs */}
      {tab === "log" && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
          <div className="flex items-center gap-3">
            <select value={logMonth} onChange={(e) => setLogMonth(Number(e.target.value))} className={selectCls}>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2000, i).toLocaleString("en", { month: "long" })}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Class</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Reason / Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-6 text-slate-500">
                      No logs found for this period.
                    </td>
                  </tr>
                ) : (
                  logs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-slate-800/30">
                      <td className="p-3 font-semibold text-white">{log.student.user.name}</td>
                      <td className="p-3 text-indigo-400">{log.student.class?.name || "Unassigned"}</td>
                      <td className="p-3 text-slate-400">
                        {new Date(log.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                      </td>
                      <td className="p-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${log.status === "PRESENT" ? "text-emerald-400 bg-emerald-950/80 border border-emerald-800/40" : "text-rose-400 bg-rose-950/80 border border-rose-800/40"}`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="p-3 italic text-slate-400">{log.remark || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
