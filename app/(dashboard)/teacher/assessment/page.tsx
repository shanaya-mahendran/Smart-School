"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { BookOpen, Plus, Loader2, ArrowRight, ClipboardCheck, Layers, X, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { getModules, getSubjects, createSubject, createModule, deleteModule } from "@/actions/assessment";
import { getAllClasses } from "@/actions/timetable";

export default function TeacherAssessmentPage() {
  const [modules, setModules] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModuleForm, setShowModuleForm] = useState(false);
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moduleForm, setModuleForm] = useState({ subjectId: "", classId: "", title: "", term: "Term 1" });
  const [subjectForm, setSubjectForm] = useState({ name: "", code: "", gradeLevel: "6" });

  const load = useCallback(async () => {
    const [m, s, c] = await Promise.all([getModules(), getSubjects(), getAllClasses()]);
    if (m.success) setModules(m.data as any[]);
    if (s.success) setSubjects(s.data as any[]);
    if (c.success) setClasses(c.data as any[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createSubject({ name: subjectForm.name, code: subjectForm.code, gradeLevel: Number(subjectForm.gradeLevel) });
    setSaving(false);
    if (res.success) {
      toast.success("Subject added.");
      setSubjectForm({ name: "", code: "", gradeLevel: "6" });
      setShowSubjectForm(false);
      load();
    } else toast.error((res as any).error || "Failed to add subject.");
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createModule(moduleForm);
    setSaving(false);
    if (res.success) {
      toast.success("Module created. Add outcomes and activities next.");
      setShowModuleForm(false);
      setModuleForm({ subjectId: "", classId: "", title: "", term: "Term 1" });
      load();
    } else toast.error((res as any).error || "Failed to create module.");
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete module "${title}" and all of its scores? This cannot be undone.`)) return;
    const res = await deleteModule(id);
    if (res.success) {
      toast.success("Module deleted.");
      load();
    } else toast.error((res as any).error || "Failed to delete module.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-emerald-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-indigo-400" /> Module-Based Assessment
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Set up modules, record formative levels and summative scores, and submit results for moderation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowSubjectForm((v) => !v)}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center gap-2"
          >
            <Layers className="w-4 h-4" /> Add Subject
          </button>
          <button
            onClick={() => setShowModuleForm((v) => !v)}
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> New Module
          </button>
        </div>
      </div>

      {showSubjectForm && (
        <form onSubmit={handleCreateSubject} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Subject name</label>
            <input required value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} placeholder="e.g. Mathematics" className={inputCls} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Code (optional)</label>
            <input value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} placeholder="MATH" className={inputCls} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Grade</label>
            <input type="number" min={1} max={13} required value={subjectForm.gradeLevel} onChange={(e) => setSubjectForm({ ...subjectForm, gradeLevel: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowSubjectForm(false)} className="text-xs text-slate-400 px-3 py-2">Cancel</button>
            <button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50">
              {saving ? "Saving..." : "Save Subject"}
            </button>
          </div>
        </form>
      )}

      {showModuleForm && (
        <form onSubmit={handleCreateModule} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Subject</label>
            <select required value={moduleForm.subjectId} onChange={(e) => setModuleForm({ ...moduleForm, subjectId: e.target.value })} className={inputCls}>
              <option value="">— Select —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name} (Grade {s.gradeLevel})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Class</label>
            <select required value={moduleForm.classId} onChange={(e) => setModuleForm({ ...moduleForm, classId: e.target.value })} className={inputCls}>
              <option value="">— Select —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Module title</label>
            <input required value={moduleForm.title} onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })} placeholder="e.g. Numbers and Algebra" className={inputCls} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Term</label>
            <input required value={moduleForm.term} onChange={(e) => setModuleForm({ ...moduleForm, term: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowModuleForm(false)} className="text-xs text-slate-400 px-3 py-2">Cancel</button>
            <button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50">
              {saving ? "Saving..." : "Create Module"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading modules...
        </div>
      ) : modules.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No modules yet. Add a subject if needed, then create your first module.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {modules.map((m) => (
            <div key={m.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{m.title}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {m.subject?.name} · {m.class?.name} · {m.term}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(m.id, m.title)}
                  title="Delete module"
                  className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] text-slate-300">
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">{m._count?.outcomes ?? 0} outcomes</span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">{m._count?.activities ?? 0} activities</span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">{m._count?.results ?? 0} results</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/teacher/assessment/module/${m.id}`}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-2"
                >
                  Open module <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href={`/teacher/assessment/results/${m.id}`}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center justify-center gap-2"
                >
                  Results & flags
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
