"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { FileText, Download, Loader2, GraduationCap, ChevronDown, CheckCircle } from "lucide-react";
import { getStudents } from "@/actions/students";
import { getReportCardData } from "@/actions/grades";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { ReportCardDocument } from "@/components/pdf/ReportCardDocument";

type StudentOpt = { id: string; user: { name: string }; class?: { name: string } | null };

export default function ReportCardsPage() {
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<any>(null);
  const [fetchingReport, setFetchingReport] = useState(false);

  useEffect(() => {
    getStudents().then((res) => {
      if (res.success) {
        const list = res.data as any;
        setStudents(list);
        if (list.length > 0) setSelectedStudentId(list[0].id);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;
    setFetchingReport(true);
    getReportCardData(selectedStudentId).then((res) => {
      if (res.success) setReportData(res.data);
      setFetchingReport(false);
    });
  }, [selectedStudentId]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-400" /> Academic Report Card Generator
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Generate and download official PDF report cards with GPA calculation and attendance metrics.
          </p>
        </div>
      </div>

      {/* Select Student */}
      <div className="flex items-center gap-3">
        <label className="text-xs font-semibold text-slate-300">Select Student:</label>
        <div className="relative w-72">
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none"
          >
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.user.name} ({s.class?.name || "Unassigned"})
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Report Card Preview */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        {fetchingReport ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Compiling academic records...
          </div>
        ) : !reportData ? (
          <div className="text-center py-16 text-slate-400">Select a student to view report card preview.</div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-white">{reportData.student.user.name}</h2>
                <p className="text-xs text-slate-400">
                  Class: <span className="text-indigo-400 font-semibold">{reportData.student.class?.name || "N/A"}</span> · Academic Year 2026-2027
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Cumulative GPA</span>
                  <span className="text-2xl font-black text-emerald-400">{reportData.cumulativeGPA}</span>
                </div>
                <div className="text-right pl-4 border-l border-slate-800">
                  <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Attendance Rate</span>
                  <span className="text-2xl font-black text-indigo-400">{reportData.attendancePercentage}%</span>
                </div>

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
                  fileName={`ReportCard_${reportData.student.user.name.replace(/\s+/g, "_")}.pdf`}
                  label="Download Official PDF Report Card"
                  loadingLabel="Compiling PDF..."
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
                />
              </div>
            </div>

            {/* Subject Marks Breakdown Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-3">Exam / Subject</th>
                    <th className="p-3">Marks Obtained</th>
                    <th className="p-3">Max Marks</th>
                    <th className="p-3">Grade</th>
                    <th className="p-3">GPA Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {reportData.grades.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-center py-6 text-slate-500">
                        No exam marks recorded for this student yet.
                      </td>
                    </tr>
                  ) : (
                    reportData.grades.map((g: any) => (
                      <tr key={g.id} className="hover:bg-slate-800/30">
                        <td className="p-3 font-semibold text-white">
                          {g.exam.title} ({g.exam.subject})
                        </td>
                        <td className="p-3 font-bold text-emerald-400">{g.marksObtained}</td>
                        <td className="p-3 text-slate-400">{g.exam.maxMarks}</td>
                        <td className="p-3 font-extrabold text-indigo-400">{g.grade}</td>
                        <td className="p-3 font-semibold text-slate-300">{g.gpa}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
