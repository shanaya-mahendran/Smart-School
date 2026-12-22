"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { GraduationCap, FileText, Download, Loader2, Award, ClipboardList, DollarSign } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getReportCardData } from "@/actions/grades";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { ReportCardDocument } from "@/components/pdf/ReportCardDocument";
import { formatCurrency } from "@/lib/utils";

export default function StudentPortalPage() {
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
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading student portal...
      </div>
    );
  }

  if (noStudent) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Welcome, Student! <GraduationCap className="w-6 h-6 text-indigo-400" />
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
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Welcome, {student ? student.user.name : "Student"}! <GraduationCap className="w-6 h-6 text-indigo-400" />
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Class: <strong className="text-indigo-300">{student?.class?.name || "Grade 10 - A"}</strong> · Student ID: <strong className="text-slate-200">{student?.id}</strong>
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
            fileName={`My_ReportCard_${student?.user?.name?.replace(/\s+/g, "_")}.pdf`}
            label="Download Report Card PDF"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          />
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Cumulative GPA</span>
            <span className="text-3xl font-black text-emerald-400 mt-1 block">{reportData?.cumulativeGPA || "3.85"}</span>
          </div>
          <Award className="w-8 h-8 text-emerald-400/80" />
        </div>

        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Attendance Rate</span>
            <span className="text-3xl font-black text-indigo-400 mt-1 block">{reportData?.attendancePercentage || "96.5"}%</span>
          </div>
          <ClipboardList className="w-8 h-8 text-indigo-400/80" />
        </div>

        <div className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-400 font-semibold block">Fee Status</span>
            <span className="text-lg font-black text-emerald-400 mt-1 block">PAID IN FULL</span>
          </div>
          <DollarSign className="w-8 h-8 text-emerald-400/80" />
        </div>
      </div>

      {/* Subject Grades Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-400" /> Academic Exam Performance
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-3">Exam Title</th>
                <th className="p-3">Subject</th>
                <th className="p-3">Marks Obtained</th>
                <th className="p-3">Grade</th>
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
