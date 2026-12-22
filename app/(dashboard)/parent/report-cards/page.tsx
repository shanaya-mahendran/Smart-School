"use client";

import React, { useState, useEffect } from "react";
import { FileText, Download, Loader2 } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getStudents } from "@/actions/students";
import { getReportCardData } from "@/actions/grades";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { ReportCardDocument } from "@/components/pdf/ReportCardDocument";

export default function ParentReportCardsPage() {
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
            <FileText className="w-5 h-5 text-purple-400" /> Child Academic Report Card
          </h1>
          <p className="text-xs text-slate-400 mt-1">Official term progress report and printable PDF download.</p>
        </div>

        {reportData && (
          <PDFDownloadButton
            document={
              <ReportCardDocument
                studentName={reportData.student.user.name}
                studentId={reportData.student.id}
                className={reportData.student.class?.name || "Grade 10"}
                academicYear="2026-2027"
                gpa={reportData.cumulativeGPA}
                attendancePct={`${reportData.attendancePercentage}%`}
                grades={reportData.grades.map((g: any) => ({
                  subject: g.exam.subject,
                  marksObtained: g.marksObtained,
                  maxMarks: g.exam.maxMarks,
                  grade: g.grade || "A",
                }))}
              />
            }
            fileName={`Child_ReportCard_${reportData.student.user.name.replace(/\s+/g, "_")}.pdf`}
            label="Download Official PDF Report Card"
            className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          />
        )}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-purple-400" /> Compiling report card...
          </div>
        ) : !reportData ? (
          <div className="text-center py-16 text-slate-400">No report card available.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Exam / Subject</th>
                  <th className="p-3">Marks Obtained</th>
                  <th className="p-3">Max Marks</th>
                  <th className="p-3">Letter Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {reportData.grades.map((g: any) => (
                  <tr key={g.id} className="hover:bg-slate-800/30">
                    <td className="p-3 font-semibold text-white">{g.exam.title} ({g.exam.subject})</td>
                    <td className="p-3 font-bold text-emerald-400">{g.marksObtained}</td>
                    <td className="p-3 text-slate-400">{g.exam.maxMarks}</td>
                    <td className="p-3 font-extrabold text-purple-400">{g.grade}</td>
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
