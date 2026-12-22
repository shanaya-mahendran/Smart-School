"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, Plus, X, Loader2, Calendar, ChevronDown, FileText } from "lucide-react";
import toast from "react-hot-toast";
import { createExam, getExams } from "@/actions/exams";
import { getAllClasses } from "@/actions/timetable";
import { getStaffList } from "@/actions/staff";
import Link from "next/link";

type ExamRow = {
  id: string;
  title: string;
  subject: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  type: string;
  class: { name: string };
  createdBy: { user: { name: string } };
  _count: { grades: number };
};

const EXAM_TYPES = ["QUIZ", "MID_TERM", "FINAL"];
const TYPE_COLORS: Record<string, string> = {
  QUIZ: "text-sky-400 bg-sky-950/60 border-sky-800/40",
  MID_TERM: "text-amber-400 bg-amber-950/60 border-amber-800/40",
  FINAL: "text-rose-400 bg-rose-950/60 border-rose-800/40",
};

export default function ExamsPage() {
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [staff, setStaff] = useState<{ id: string; user: { name: string } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [classFilter, setClassFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState({
    title: "", classId: "", subject: "", examDate: new Date().toISOString().split("T")[0],
    maxMarks: 100, passingMarks: 40, type: "MID_TERM" as "QUIZ" | "MID_TERM" | "FINAL",
    createdById: "",
  });

  const loadData = async () => {
    setLoading(true);
    const [examsRes, classRes, staffRes] = await Promise.all([
      getExams(classFilter !== "all" ? classFilter : undefined),
      getAllClasses(),
      getStaffList(),
    ]);
    if (examsRes.success) setExams(examsRes.data as any);
    if (classRes.success) setClasses(classRes.data as any);
    if (staffRes.success) {
      const teachers = (staffRes.data as any).filter((s: any) => s.user.role === "TEACHER");
      setStaff(teachers);
      if (teachers.length > 0 && !form.createdById) setForm(f => ({ ...f, createdById: teachers[0].id, classId: classRes.data?.[0]?.id || "" }));
    }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, [classFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.classId || !form.createdById) return toast.error("Please select class and teacher.");
    startTransition(async () => {
      const res = await createExam({ ...form, maxMarks: Number(form.maxMarks), passingMarks: Number(form.passingMarks) });
      if (res.success) {
        toast.success(res.message || "Exam created!");
        setShowModal(false);
        loadData();
      } else { toast.error(res.error || "Failed to create exam."); }
    });
  };

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";
  const selectCls = "w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-rose-950/20 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-rose-400" /> Exam Registrar
          </h1>
          <p className="text-xs text-slate-400 mt-1">{loading ? "Loading..." : `${exams.length} exams registered`} · Register exams then enter grades.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <select value={classFilter} onChange={e => setClassFilter(e.target.value)} className={`${selectCls} w-auto`}>
              <option value="all">All Classes</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          <button onClick={() => setShowModal(true)}
            className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-2 transition-all">
            <Plus className="w-4 h-4" /> New Exam
          </button>
        </div>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-4">Exam Title</th>
                <th className="p-4">Class</th>
                <th className="p-4">Subject</th>
                <th className="p-4">Date</th>
                <th className="p-4">Type</th>
                <th className="p-4">Marks</th>
                <th className="p-4">Graded</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr><td colSpan={8} className="text-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-rose-400" />
                </td></tr>
              ) : exams.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-slate-400">
                  <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  No exams registered yet.
                </td></tr>
              ) : (
                exams.map(exam => (
                  <tr key={exam.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 font-semibold text-white">{exam.title}</td>
                    <td className="p-4"><span className="text-indigo-300">{exam.class.name}</span></td>
                    <td className="p-4 text-slate-300">{exam.subject}</td>
                    <td className="p-4 text-slate-400">{new Date(exam.examDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${TYPE_COLORS[exam.type] || ""}`}>
                        {exam.type.replace("_", " ")}
                      </span>
                    </td>
                    <td className="p-4 text-slate-400">{exam.passingMarks}/{exam.maxMarks}</td>
                    <td className="p-4">
                      <span className={`text-[11px] font-semibold ${exam._count.grades > 0 ? "text-emerald-400" : "text-slate-500"}`}>
                        {exam._count.grades} students
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Link href={`/admin/grades?examId=${exam.id}`}
                        className="inline-flex items-center gap-1.5 text-xs bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 border border-rose-800/40 px-3 py-1.5 rounded-lg transition-colors">
                        <FileText className="w-3.5 h-3.5" /> Enter Grades
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Exam Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-rose-400" /> Register New Exam
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Exam Title *</label>
                  <input type="text" required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="e.g. Mid-Term Mathematics 2026" className={inputCls} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Class *</label>
                    <select value={form.classId} onChange={e => setForm({ ...form, classId: e.target.value })} className={inputCls}>
                      <option value="">— Select —</option>
                      {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Subject *</label>
                    <input type="text" required value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" className={inputCls} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Exam Date *</label>
                    <input type="date" required value={form.examDate} onChange={e => setForm({ ...form, examDate: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Exam Type *</label>
                    <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value as any })} className={inputCls}>
                      {EXAM_TYPES.map(t => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Max Marks</label>
                    <input type="number" value={form.maxMarks} onChange={e => setForm({ ...form, maxMarks: Number(e.target.value) })} min={1} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Passing Marks</label>
                    <input type="number" value={form.passingMarks} onChange={e => setForm({ ...form, passingMarks: Number(e.target.value) })} min={0} className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Created By (Teacher) *</label>
                  <select value={form.createdById} onChange={e => setForm({ ...form, createdById: e.target.value })} className={inputCls}>
                    <option value="">— Select teacher —</option>
                    {staff.map(s => <option key={s.id} value={s.id}>{s.user.name}</option>)}
                  </select>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button type="button" onClick={() => setShowModal(false)} className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs px-4 py-2 rounded-xl transition-colors">Cancel</button>
                  <button type="submit" disabled={isPending}
                    className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs px-5 py-2 rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-2 disabled:opacity-60">
                    {isPending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating...</> : "Create Exam"}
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
