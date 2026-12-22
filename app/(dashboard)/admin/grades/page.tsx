"use client";

import React, { useState, useEffect, useTransition, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap, Loader2, Save, ChevronDown, BookOpen } from "lucide-react";
import toast from "react-hot-toast";
import { getExams, getExamWithGrades } from "@/actions/exams";
import { bulkSaveGrades } from "@/actions/grades";
import { getAllClasses } from "@/actions/timetable";
import { calculateGradeAndGPA } from "@/lib/utils";
import Link from "next/link";

type ExamOpt = { id: string; title: string; subject: string; class: { name: string }; maxMarks: number };
type StudentGradeRow = {
  id: string;
  user: { name: string };
  grades: { marksObtained: number; grade?: string | null; remarks?: string | null }[];
};

const GRADE_COLORS: Record<string, string> = {
  "A+": "text-emerald-400", A: "text-emerald-400", B: "text-sky-400",
  C: "text-amber-400", D: "text-orange-400", F: "text-rose-400",
};

function GradesContent() {
  const searchParams = useSearchParams();
  const preselectedExamId = searchParams.get("examId");

  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [classFilter, setClassFilter] = useState("all");
  const [exams, setExams] = useState<ExamOpt[]>([]);
  const [selectedExamId, setSelectedExamId] = useState(preselectedExamId || "");
  const [selectedExam, setSelectedExam] = useState<{ maxMarks: number; title: string } | null>(null);
  const [students, setStudents] = useState<StudentGradeRow[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    getAllClasses().then(r => { if (r.success) setClasses(r.data as any); });
  }, []);

  useEffect(() => {
    getExams(classFilter !== "all" ? classFilter : undefined).then((r) => {
      if (r.success) {
        const list = r.data as any[];
        setExams(list);
        if (preselectedExamId) {
          setSelectedExamId(preselectedExamId);
        } else if (list.length > 0) {
          setSelectedExamId(list[0].id);
        } else {
          setSelectedExamId("");
        }
      }
    });
  }, [classFilter]);

  useEffect(() => {
    if (!selectedExamId) { setStudents([]); setSelectedExam(null); return; }
    setLoading(true);
    getExamWithGrades(selectedExamId).then(res => {
      if (res.success && res.data) {
        const examData = res.data as any;
        setSelectedExam({ maxMarks: examData.maxMarks, title: examData.title });
        const rows = examData.class.students as StudentGradeRow[];
        setStudents(rows);
        const initMarks: Record<string, string> = {};
        const initRemarks: Record<string, string> = {};
        rows.forEach(s => {
          initMarks[s.id] = s.grades[0]?.marksObtained?.toString() || "";
          initRemarks[s.id] = s.grades[0]?.remarks || "";
        });
        setMarks(initMarks);
        setRemarks(initRemarks);
      }
      setLoading(false);
    });
  }, [selectedExamId]);

  const handleSave = async () => {
    if (!selectedExamId || students.length === 0) return toast.error("Select an exam first.");
    const gradesPayload = students
      .filter(s => marks[s.id] !== "" && marks[s.id] !== undefined)
      .map(s => ({
        studentId: s.id,
        marksObtained: parseFloat(marks[s.id] || "0"),
        remarks: remarks[s.id] || undefined,
      }));
    if (gradesPayload.length === 0) return toast.error("Enter at least one student's marks.");
    startTransition(async () => {
      const res = await bulkSaveGrades(selectedExamId, gradesPayload);
      if (res.success) toast.success(res.message || "Grades saved!");
      else toast.error(res.error || "Failed to save grades.");
    });
  };

  const selectCls = "bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-400" /> Exam Grade Entry
          </h1>
          <p className="text-xs text-slate-400 mt-1">Select an exam, enter marks, and save. Grades calculate automatically.</p>
        </div>
        <Link href="/admin/exams" className="text-xs text-indigo-400 hover:text-indigo-300 underline underline-offset-2">
          + Register New Exam
        </Link>
      </div>

      {/* Selectors */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative">
          <select value={classFilter} onChange={e => setClassFilter(e.target.value)} className={selectCls}>
            <option value="all">All Classes</option>
            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <div className="relative flex-1 max-w-xs">
          <select value={selectedExamId} onChange={e => setSelectedExamId(e.target.value)} className={`${selectCls} w-full`}>
            <option value="">— Select Exam —</option>
            {exams.map(e => <option key={e.id} value={e.id}>{e.title} ({e.class.name} · {e.subject})</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        {selectedExam && <span className="text-xs text-slate-400">Max Marks: <span className="text-white font-bold">{selectedExam.maxMarks}</span></span>}
      </div>

      {/* Marks Entry Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {!selectedExamId ? (
          <div className="text-center py-16 text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-20" />
            Select an exam above to load the grade entry sheet.
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading students...
          </div>
        ) : students.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No students enrolled in this class.</div>
        ) : (
          <>
            <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800">
              <span className="text-xs font-bold text-slate-300">{students.length} students · {selectedExam?.title}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="p-4">#</th>
                    <th className="p-4">Student Name</th>
                    <th className="p-4">Marks Obtained</th>
                    <th className="p-4">Grade</th>
                    <th className="p-4">GPA Points</th>
                    <th className="p-4">Percentage</th>
                    <th className="p-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {students.map((s, idx) => {
                    const markVal = parseFloat(marks[s.id] || "0");
                    const maxM = selectedExam?.maxMarks || 100;
                    const { grade, gpa } = calculateGradeAndGPA(markVal, maxM);
                    const pct = marks[s.id] ? ((markVal / maxM) * 100).toFixed(1) : "—";
                    const hasMarks = marks[s.id] !== "" && marks[s.id] !== undefined;

                    return (
                      <motion.tr key={s.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: idx * 0.02 }}
                        className="hover:bg-slate-800/30 transition-colors">
                        <td className="p-4 text-slate-500">{idx + 1}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-indigo-900/60 flex items-center justify-center text-indigo-300 font-bold text-sm flex-shrink-0">
                              {s.user.name.charAt(0)}
                            </div>
                            <span className="font-semibold text-white">{s.user.name}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <input
                            type="number" min={0} max={selectedExam?.maxMarks || 100} step={0.5}
                            value={marks[s.id] ?? ""} onChange={e => setMarks(prev => ({ ...prev, [s.id]: e.target.value }))}
                            placeholder={`/ ${selectedExam?.maxMarks || 100}`}
                            className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-indigo-500 transition-colors"
                          />
                        </td>
                        <td className="p-4">
                          {hasMarks ? <span className={`font-black text-lg ${GRADE_COLORS[grade] || "text-slate-300"}`}>{grade}</span> : <span className="text-slate-600">—</span>}
                        </td>
                        <td className="p-4">
                          {hasMarks ? <span className="text-slate-300 font-semibold">{gpa.toFixed(1)}</span> : <span className="text-slate-600">—</span>}
                        </td>
                        <td className="p-4">
                          {hasMarks ? <span className="text-slate-300">{pct}%</span> : <span className="text-slate-600">—</span>}
                        </td>
                        <td className="p-4">
                          <input type="text" value={remarks[s.id] || ""} onChange={e => setRemarks(prev => ({ ...prev, [s.id]: e.target.value }))}
                            placeholder="Optional remark..."
                            className="w-36 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-slate-600 transition-colors" />
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="p-4 border-t border-slate-800 flex justify-end">
              <button onClick={handleSave} disabled={isPending}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all disabled:opacity-60">
                {isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <><Save className="w-4 h-4" /> Bulk Save Grades</>}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function GradesPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 animate-spin text-indigo-400" /></div>}>
      <GradesContent />
    </Suspense>
  );
}
