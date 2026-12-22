"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { Users, QrCode, ArrowLeft, Mail, Phone, Calendar, MapPin, Award, BookOpen, ClipboardList, DollarSign, Loader2 } from "lucide-react";
import { getStudentById } from "@/actions/students";
import { formatCurrency } from "@/lib/utils";
import Link from "next/link";

export default function StudentProfilePage() {
  const params = useParams();
  const id = params?.id as string;
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"grades" | "attendance" | "invoices" | "scholarships">("grades");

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
    <div className="space-y-6">
      <Link
        href="/admin/students"
        className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Students Directory
      </Link>

      {/* Profile Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-indigo-900/60 flex items-center justify-center text-indigo-300 font-black text-2xl border border-indigo-700/50">
            {student.user.name.charAt(0)}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">{student.user.name}</h1>
            <p className="text-xs text-indigo-400 font-mono">{student.id}</p>
            <p className="text-xs text-slate-400 mt-1 flex items-center gap-3">
              <span>Class: <strong className="text-slate-200">{student.class?.name || "Unassigned"}</strong></span>
              <span>Gender: <strong className="text-slate-200">{student.gender}</strong></span>
              <span>Enrolled: <strong className="text-slate-200">{new Date(student.enrollmentDate).toLocaleDateString()}</strong></span>
            </p>
          </div>
        </div>

        <Link
          href={`/admin/students/${student.id}/id-card`}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <QrCode className="w-4 h-4" /> Printable ID Card
        </Link>
      </div>

      {/* Guardian & Contact Info */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1 text-xs">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] block">Guardian Name</span>
          <p className="text-white font-bold">{student.guardianName}</p>
          <p className="text-slate-400 flex items-center gap-1"><Phone className="w-3 h-3 text-indigo-400" /> {student.guardianPhone}</p>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1 text-xs">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] block">Contact Email</span>
          <p className="text-white font-bold">{student.user.email}</p>
          <p className="text-slate-400 flex items-center gap-1"><MapPin className="w-3 h-3 text-indigo-400" /> {student.address || "No address listed"}</p>
        </div>
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-1 text-xs">
          <span className="text-slate-500 font-semibold uppercase tracking-wider text-[10px] block">Emergency Contact</span>
          <p className="text-white font-bold">{student.emergencyContact || "Same as Guardian"}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        {[
          { id: "grades", label: "Exam Grades", icon: BookOpen },
          { id: "attendance", label: "Attendance Logs", icon: ClipboardList },
          { id: "invoices", label: "Invoices & Payments", icon: DollarSign },
          { id: "scholarships", label: "Scholarships", icon: Award },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                activeTab === tab.id
                  ? "bg-indigo-950 text-indigo-300 border-indigo-700/50 shadow-md"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
        {activeTab === "grades" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Exam</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Marks Obtained</th>
                  <th className="p-3">Max Marks</th>
                  <th className="p-3">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {student.grades.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-6 text-slate-500">No grades recorded yet.</td></tr>
                ) : (
                  student.grades.map((g: any) => (
                    <tr key={g.id}>
                      <td className="p-3 font-semibold text-white">{g.exam.title}</td>
                      <td className="p-3 text-slate-300">{g.exam.subject}</td>
                      <td className="p-3 font-bold text-emerald-400">{g.marksObtained}</td>
                      <td className="p-3 text-slate-400">{g.exam.maxMarks}</td>
                      <td className="p-3 font-extrabold text-indigo-400">{g.grade}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "attendance" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Remark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {student.attendances.length === 0 ? (
                  <tr><td colSpan={3} className="text-center py-6 text-slate-500">No attendance logs.</td></tr>
                ) : (
                  student.attendances.map((a: any) => (
                    <tr key={a.id}>
                      <td className="p-3 text-slate-300">{new Date(a.date).toLocaleDateString()}</td>
                      <td className="p-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${a.status === "PRESENT" ? "text-emerald-400 bg-emerald-950/80" : "text-rose-400 bg-rose-950/80"}`}>
                          {a.status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-400 italic">{a.remark || "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "invoices" && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Invoice #</th>
                  <th className="p-3">Total Amount</th>
                  <th className="p-3">Discount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {student.invoices.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-6 text-slate-500">No invoices generated.</td></tr>
                ) : (
                  student.invoices.map((inv: any) => (
                    <tr key={inv.id}>
                      <td className="p-3 font-mono font-bold text-indigo-400">{inv.invoiceNumber}</td>
                      <td className="p-3 font-bold text-white">{formatCurrency(inv.totalAmount)}</td>
                      <td className="p-3 text-emerald-400">-{formatCurrency(inv.discount)}</td>
                      <td className="p-3"><span className="text-emerald-400 font-bold">{inv.status}</span></td>
                      <td className="p-3 text-slate-400">{new Date(inv.dueDate).toLocaleDateString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === "scholarships" && (
          <div className="space-y-3">
            {student.scholarships.length === 0 ? (
              <p className="text-center py-6 text-slate-500 text-xs">No active scholarships.</p>
            ) : (
              student.scholarships.map((s: any) => (
                <div key={s.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-bold text-white block">{s.name}</span>
                    <span className="text-slate-400 block mt-0.5">Type: {s.type}</span>
                  </div>
                  <span className="text-base font-black text-emerald-400">{formatCurrency(s.amount)}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
