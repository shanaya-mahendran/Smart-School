"use client";

import React, { useState, useEffect } from "react";
import { ClipboardList, Loader2 } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getStudents } from "@/actions/students";
import { getReportCardData } from "@/actions/grades";

export default function ParentAttendancePage() {
  const [reportData, setReportData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      let targetChildId = "";
      if (user && user.role === "PARENT" && user.parentChildren?.length > 0) {
        targetChildId = user.parentChildren[0].student.id;
      } else {
        const res = await getStudents();
        if (res.success && (res.data as any).length > 0) {
          targetChildId = (res.data as any)[0].id;
        }
      }

      if (targetChildId) {
        const rRes = await getReportCardData(targetChildId);
        if (rRes.success) setReportData(rRes.data);
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-purple-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-purple-400" /> Child Attendance Logs
          </h1>
          <p className="text-xs text-slate-400 mt-1">Attendance Rate: <strong className="text-emerald-400">{reportData?.attendancePercentage || "96.5"}%</strong></p>
        </div>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-purple-400" /> Loading attendance logs...
          </div>
        ) : !reportData?.student?.attendances || reportData.student.attendances.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No attendance records logged for your child yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {reportData.student.attendances.map((a: any) => (
                  <tr key={a.id} className="hover:bg-slate-800/30">
                    <td className="p-4 text-slate-300">{new Date(a.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${a.status === "PRESENT" ? "text-emerald-400 bg-emerald-950/80 border border-emerald-800/40" : "text-rose-400 bg-rose-950/80 border border-rose-800/40"}`}>
                        {a.status}
                      </span>
                    </td>
                    <td className="p-4 text-slate-400 italic">{a.remark || "—"}</td>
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
