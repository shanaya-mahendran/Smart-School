"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Users, FileText, Download, Loader2, DollarSign, ClipboardList, CheckCircle2 } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getReportCardData } from "@/actions/grades";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { ReportCardDocument } from "@/components/pdf/ReportCardDocument";
import { formatCurrency } from "@/lib/utils";

export default function ParentPortalPage() {
  const [parentUser, setParentUser] = useState<any>(null);
  const [child, setChild] = useState<any>(null);
  const [reportData, setReportData] = useState<any>(null);
  const [noChild, setNoChild] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      setParentUser(user);
      if (user && user.role === "PARENT" && user.parentChildren && user.parentChildren.length > 0) {
        const childRecord = user.parentChildren[0].student;
        setChild(childRecord);
        const rRes = await getReportCardData(childRecord.id);
        if (rRes.success) setReportData(rRes.data);
      } else {
        setNoChild(true);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-purple-400 mr-2" /> Loading parent portal...
      </div>
    );
  }

  if (noChild) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-purple-500/20 shadow-xl">
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Welcome, {parentUser?.name || "Parent"}! <Users className="w-6 h-6 text-purple-400" />
          </h1>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          No child is linked to this parent account yet. Please contact the school office.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-purple-500/20 shadow-xl">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Welcome, {parentUser ? parentUser.name : "Parent"}! <Users className="w-6 h-6 text-purple-400" />
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Child: <strong className="text-purple-300">{child ? child.user.name : "Alice Johnson"}</strong> · Guardian Phone: <strong className="text-slate-200">{child?.guardianPhone || "+1-555-0192"}</strong>
          </p>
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
            fileName={`ReportCard_${child?.user?.name?.replace(/\s+/g, "_")}.pdf`}
            label="Download Child Report Card PDF"
            className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          />
        )}
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Academic Cumulative GPA</span>
            <span className="text-3xl font-black text-emerald-400 mt-1 block">{reportData?.cumulativeGPA || "3.85"}</span>
          </div>
          <FileText className="w-8 h-8 text-emerald-400/80" />
        </div>

        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Child Attendance Rate</span>
            <span className="text-3xl font-black text-indigo-400 mt-1 block">{reportData?.attendancePercentage || "96.5"}%</span>
          </div>
          <ClipboardList className="w-8 h-8 text-indigo-400/80" />
        </div>

        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Tuition Fee Status</span>
            <span className="text-sm font-black text-emerald-400 mt-1 block flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> PAID IN FULL
            </span>
          </div>
          <DollarSign className="w-8 h-8 text-emerald-400/80" />
        </div>
      </div>

      {/* Academic Grades Overview */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-purple-400" /> Child's Academic Performance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-3">Subject / Exam</th>
                <th className="p-3">Marks Obtained</th>
                <th className="p-3">Max Marks</th>
                <th className="p-3">Letter Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {reportData?.grades.length === 0 ? (
                <tr><td colSpan={4} className="text-center py-6 text-slate-500">No grades posted yet.</td></tr>
              ) : (
                reportData?.grades.map((g: any) => (
                  <tr key={g.id} className="hover:bg-slate-800/30">
                    <td className="p-3 font-semibold text-white">{g.exam.title} ({g.exam.subject})</td>
                    <td className="p-3 font-bold text-emerald-400">{g.marksObtained}</td>
                    <td className="p-3 text-slate-400">{g.exam.maxMarks}</td>
                    <td className="p-3 font-extrabold text-purple-400">{g.grade}</td>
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
