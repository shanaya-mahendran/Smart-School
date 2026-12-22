"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { QrCode, Download, Loader2, ArrowLeft } from "lucide-react";
import { getStudentById } from "@/actions/students";
import { PDFDownloadButton } from "@/components/pdf/PDFDownloadButton";
import { IDCardDocument } from "@/components/pdf/IDCardDocument";
import Link from "next/link";

export default function StudentIDCardPage() {
  const params = useParams();
  const id = params?.id as string;
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      getStudentById(id).then((res) => {
        if (res.success) setStudent(res.data);
        setLoading(false);
      });
    }
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading student profile...
      </div>
    );
  }

  if (!student) {
    return <div className="text-center py-16 text-slate-400">Student profile not found.</div>;
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <Link
        href="/admin/students"
        className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Students Directory
      </Link>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6 text-center">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center justify-center gap-2">
            <QrCode className="w-6 h-6 text-indigo-400" /> Printable Student ID Card
          </h1>
          <p className="text-xs text-slate-400 mt-1">Official Institutional ID Card for {student.user.name}</p>
        </div>

        {/* Card Mockup View */}
        <div className="w-80 h-48 mx-auto bg-gradient-to-br from-indigo-900 via-slate-900 to-purple-950 p-4 rounded-2xl border border-indigo-500/40 shadow-2xl flex flex-col justify-between text-left relative overflow-hidden">
          <div className="flex items-center justify-between border-b border-indigo-500/30 pb-2">
            <div>
              <span className="text-[10px] font-extrabold text-indigo-300 uppercase tracking-widest block">
                Smart School System
              </span>
              <span className="text-[8px] text-slate-400 block">Student Identity Card</span>
            </div>
            <div className="w-6 h-6 rounded-full bg-indigo-500/20 flex items-center justify-center text-[10px] font-bold text-indigo-300">
              SSMS
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-indigo-400/30 flex items-center justify-center text-white font-bold text-lg">
              {student.user.name.charAt(0)}
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">{student.user.name}</p>
              <p className="text-[10px] text-indigo-300 font-mono font-semibold mt-0.5">{student.id}</p>
              <p className="text-[10px] text-slate-300 mt-0.5">Class: {student.class?.name || "Grade 10"}</p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[8px] text-slate-400 border-t border-indigo-500/30 pt-1.5">
            <span>Guardian: {student.guardianName}</span>
            <span>Emergency: {student.guardianPhone}</span>
          </div>
        </div>

        {/* PDF Download Button */}
        <div>
          <PDFDownloadButton
            document={
              <IDCardDocument
                studentName={student.user.name}
                studentId={student.id}
                className={student.class?.name || "Grade 10"}
                emergencyContact={student.guardianPhone}
                guardianName={student.guardianName}
              />
            }
            fileName={`IDCard_${student.user.name.replace(/\s+/g, "_")}.pdf`}
            label="Download Vector PDF ID Card"
            loadingLabel="Compiling ID Card PDF..."
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-6 py-3 rounded-xl shadow-lg shadow-indigo-600/30 inline-flex items-center gap-2 transition-all hover:scale-[1.02]"
          />
        </div>
      </div>
    </div>
  );
}
