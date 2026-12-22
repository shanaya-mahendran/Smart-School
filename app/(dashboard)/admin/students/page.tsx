"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Plus, Search, ArrowRightLeft, QrCode, X, Loader2,
  GraduationCap, Phone, Mail, Calendar, ChevronDown
} from "lucide-react";
import toast from "react-hot-toast";
import { enrollStudent, promoteStudents, getStudents } from "@/actions/students";
import { getAllClasses } from "@/actions/timetable";
import Link from "next/link";

type Student = {
  id: string;
  user: { name: string; email: string; image?: string | null };
  class?: { id: string; name: string } | null;
  guardianName: string;
  guardianPhone: string;
  gender: string;
  isActive: boolean;
  enrollmentDate: string;
};

type Class = { id: string; name: string };

export default function StudentsDirectoryPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [showEnrollDrawer, setShowEnrollDrawer] = useState(false);
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Enroll form state
  const [form, setForm] = useState({
    name: "", email: "", password: "", dateOfBirth: "2010-01-15",
    gender: "FEMALE", address: "", emergencyContact: "",
    guardianName: "", guardianPhone: "", classId: "",
  });

  // Promote form state
  const [fromClassId, setFromClassId] = useState("");
  const [toClassId, setToClassId] = useState("");

  const loadStudents = async () => {
    setLoading(true);
    const res = await getStudents(searchTerm || undefined, classFilter !== "all" ? classFilter : undefined);
    if (res.success) setStudents(res.data as any);
    setLoading(false);
  };

  const loadClasses = async () => {
    const res = await getAllClasses();
    if (res.success) setClasses(res.data as any);
  };

  useEffect(() => { loadClasses(); }, []);
  useEffect(() => { loadStudents(); }, [searchTerm, classFilter]);

  const handleEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await enrollStudent(form);
      if (res.success) {
        toast.success(res.message || "Student enrolled!");
        setShowEnrollDrawer(false);
        setForm({ name: "", email: "", password: "", dateOfBirth: "2010-01-15", gender: "FEMALE", address: "", emergencyContact: "", guardianName: "", guardianPhone: "", classId: "" });
        loadStudents();
      } else {
        toast.error(res.error || "Failed to enroll student.");
      }
    });
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromClassId || !toClassId) return toast.error("Select both source and target classes.");
    if (fromClassId === toClassId) return toast.error("Source and target classes must be different.");
    startTransition(async () => {
      const res = await promoteStudents(fromClassId, toClassId);
      if (res.success) {
        toast.success(res.message || "Students promoted!");
        setShowPromoteModal(false);
        loadStudents();
      } else {
        toast.error(res.error || "Failed to promote students.");
      }
    });
  };

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-400" /> Student Directory & Enrollment
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${students.length} active students`} · Manage enrollment, ID cards, and bulk grade promotion.
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setShowPromoteModal(true)}
            className="bg-purple-900/50 hover:bg-purple-900 text-purple-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-purple-700/50 flex items-center gap-2 transition-all"
          >
            <ArrowRightLeft className="w-4 h-4 text-purple-400" /> Bulk Grade Promotion
          </button>
          <button
            onClick={() => setShowEnrollDrawer(true)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" /> Enroll Student
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name or email..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="relative">
          <select
            value={classFilter} onChange={(e) => setClassFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl pl-3 pr-8 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none"
          >
            <option value="all">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 font-bold uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-4">Student</th>
                <th className="p-4">Class</th>
                <th className="p-4">Guardian Contact</th>
                <th className="p-4">Enrolled</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr><td colSpan={6} className="text-center py-12 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-400" />
                  Loading students...
                </td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="text-center py-12 text-slate-400">
                  <GraduationCap className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  No students found. Enroll the first student!
                </td></tr>
              ) : (
                students.map((s) => (
                  <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="hover:bg-slate-800/40 transition-colors group">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-indigo-900/60 flex items-center justify-center text-indigo-300 font-bold text-sm flex-shrink-0">
                          {s.user.name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-white block">{s.user.name}</span>
                          <span className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Mail className="w-2.5 h-2.5" /> {s.user.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      {s.class ? (
                        <span className="bg-indigo-950/80 text-indigo-300 border border-indigo-800/40 px-2.5 py-1 rounded-md font-medium">
                          {s.class.name}
                        </span>
                      ) : <span className="text-slate-500 italic">Unassigned</span>}
                    </td>
                    <td className="p-4">
                      <span className="block font-medium text-slate-200">{s.guardianName}</span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Phone className="w-2.5 h-2.5" /> {s.guardianPhone}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(s.enrollmentDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="bg-emerald-950/80 text-emerald-400 border border-emerald-800/50 px-2.5 py-1 rounded-full text-[10px] font-bold">
                        ACTIVE
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center gap-2 justify-end">
                        <Link
                          href={`/admin/students/${s.id}`}
                          className="inline-flex items-center gap-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          Profile
                        </Link>
                        <Link
                          href={`/admin/students/${s.id}/id-card`}
                          className="inline-flex items-center gap-1.5 text-xs bg-indigo-950/80 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/50 px-3 py-1.5 rounded-lg transition-colors"
                        >
                          <QrCode className="w-3.5 h-3.5" /> ID Card
                        </Link>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enroll Student Drawer */}
      <AnimatePresence>
        {showEnrollDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="w-full max-w-md bg-slate-900 border-l border-slate-800 p-6 flex flex-col overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-800">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-400" /> Enroll New Student
                </h2>
                <button onClick={() => setShowEnrollDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleEnrollSubmit} className="space-y-4 flex-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Full Student Name *</label>
                  <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Alice Johnson" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="alice.johnson@ssms.edu" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Password (required, min 8 characters)</label>
                  <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Leave blank for default" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Date of Birth *</label>
                    <input type="date" required value={form.dateOfBirth} onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Gender *</label>
                    <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Assign Class</label>
                  <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className={inputCls}>
                    <option value="">— No class yet —</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Address</label>
                  <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="Home address" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Guardian Full Name *</label>
                  <input type="text" required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                    placeholder="e.g. Robert Johnson" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Guardian Phone *</label>
                  <input type="text" required value={form.guardianPhone} onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                    placeholder="+1-555-0192" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Emergency Contact</label>
                  <input type="text" value={form.emergencyContact} onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
                    placeholder="Emergency phone number" className={inputCls} />
                </div>

                <button type="submit" disabled={isPending}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2.5 rounded-xl text-xs shadow-lg shadow-indigo-600/30 mt-4 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
                  {isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Enrolling...</> : "Save & Enroll Student"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Bulk Grade Promotion Modal */}
      <AnimatePresence>
        {showPromoteModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <ArrowRightLeft className="w-5 h-5 text-purple-400" /> Executive Grade Promotion
                </h3>
                <button onClick={() => setShowPromoteModal(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Bulk promote all active students from a source class to a target class at the end of the academic term. This action is irreversible.
              </p>
              <form onSubmit={handlePromoteSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Source Class (Current)</label>
                  <select value={fromClassId} onChange={(e) => setFromClassId(e.target.value)} className={inputCls}>
                    <option value="">— Select source class —</option>
                    {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Class (Promoted To)</label>
                  <select value={toClassId} onChange={(e) => setToClassId(e.target.value)} className={inputCls}>
                    <option value="">— Select target class —</option>
                    {classes.filter(c => c.id !== fromClassId).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="pt-2 flex justify-end gap-3">
                  <button type="button" onClick={() => setShowPromoteModal(false)}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-4 py-2 rounded-xl transition-colors">
                    Cancel
                  </button>
                  <button type="submit" disabled={isPending}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 disabled:opacity-60">
                    {isPending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Promoting...</> : "Execute Promotion"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
