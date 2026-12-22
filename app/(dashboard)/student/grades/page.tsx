"use client";

import React, { useState, useEffect } from "react";
import { GraduationCap, FileText, Download, Loader2, Award } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getReportCardData } from "@/actions/grades";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { ReportCardDocument } from "@/components/pdf/ReportCardDocument";

export default function StudentGradesPage() {
  const [student, setStudent] = useState<any>(null);
  const [reportData, setReportData] = useState<any>(null);
  const [noStudent, setNoStudent] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      if (user && user.role === "STUDENT" && user.studentProfile) {
        setStudent({ ...user.studentProfile, user });
        const rRes = await getReportCardData(user.studentProfile.id);
        if (rRes.success) setReportData(rRes.data);
      } else {
        setNoStudent(true);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading my grades...
      </div>
    );
  }

  if (noStudent) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-400" /> My Academic Performance & GPA
          </h1>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          No student record is linked to this account yet. Please contact the school office.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-400" /> My Academic Performance & GPA
          </h1>
          <p className="text-xs text-slate-400 mt-1">Cumulative GPA: <strong className="text-emerald-400">{reportData?.cumulativeGPA || "0.00"}</strong></p>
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
            fileName={`My_ReportCard.pdf`}
            label="Download PDF Report Card"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          />
        )}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-400" /> Exam Marks & Subject Breakdown
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-3">Exam Title</th>
                <th className="p-3">Subject</th>
                <th className="p-3">Marks Obtained</th>
                <th className="p-3">Letter Grade</th>
                <th className="p-3">GPA Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {reportData?.grades.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-6 text-slate-500">No grades posted yet.</td></tr>
              ) : (
                reportData?.grades.map((g: any) => (
                  <tr key={g.id} className="hover:bg-slate-800/30">
                    <td className="p-3 font-semibold text-white">{g.exam.title}</td>
                    <td className="p-3 text-slate-300">{g.exam.subject}</td>
                    <td className="p-3 font-bold text-emerald-400">{g.marksObtained} / {g.exam.maxMarks}</td>
                    <td className="p-3 font-extrabold text-indigo-400">{g.grade}</td>
                    <td className="p-3 font-semibold text-slate-300">{g.gpa}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
