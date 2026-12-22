"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, Calculator, Send, AlertTriangle, CheckCircle2, Grid3x3, MessageSquarePlus, Check } from "lucide-react";
import toast from "react-hot-toast";
import {
  getModuleResultsForStaff,
  computeModuleResults,
  submitModuleResults,
  getClassGrid,
  addSupportNote,
  resolveSupportNote,
} from "@/actions/assessment";
import { RUBRIC_LEVELS } from "@/lib/assessment";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-800 text-slate-300 border-slate-700",
  SUBMITTED: "bg-sky-950/60 text-sky-300 border-sky-800/50",
  RETURNED: "bg-rose-950/60 text-rose-300 border-rose-800/50",
  MODERATED: "bg-emerald-950/60 text-emerald-300 border-emerald-800/50",
  RELEASED: "bg-purple-950/60 text-purple-300 border-purple-800/50",
};

export default function ModuleResultsPage() {
  const params = useParams();
  const moduleId = params?.moduleId as string;

  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [grid, setGrid] = useState<any>(null);
  const [showGrid, setShowGrid] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteAction, setNoteAction] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(async () => {
    const res = await getModuleResultsForStaff(moduleId);
    if (res.success) setData(res.data);
    else toast.error((res as any).error || "Failed to load results.");
    setLoading(false);
  }, [moduleId]);

  useEffect(() => {
    if (moduleId) load();
  }, [moduleId, load]);

  const handleCalculate = async () => {
    setBusy(true);
    const res = await computeModuleResults(moduleId);
    if (res.success) toast.success((res as any).message || "Calculated.");
    else toast.error((res as any).error || "Calculation failed.");
    await load();
    if (showGrid) await loadGrid();
    setBusy(false);
  };

  const handleSubmit = async () => {
    if (!confirm("Submit these provisional grades for moderation? You can still change them with a reason afterwards.")) return;
    setBusy(true);
    const res = await submitModuleResults(moduleId);
    if (res.success) toast.success((res as any).message || "Submitted.");
    else toast.error((res as any).error || "Submit failed.");
    await load();
    setBusy(false);
  };

  const loadGrid = async () => {
    const res = await getClassGrid(moduleId);
    if (res.success) setGrid(res.data);
  };

  const toggleGrid = async () => {
    const next = !showGrid;
    setShowGrid(next);
    if (next) await loadGrid();
  };

  const handleAddNote = async (studentId: string) => {
    if (noteText.trim().length < 2) {
      toast.error("Write a short note about the support given.");
      return;
    }
    setSavingNote(true);
    const res = await addSupportNote({ studentId, moduleId, note: noteText, action: noteAction || null });
    setSavingNote(false);
    if (res.success) {
      toast.success("Support note recorded.");
      setNoteFor(null);
      setNoteText("");
      setNoteAction("");
      await load();
    } else toast.error((res as any).error || "Failed to save note.");
  };

  const handleResolveNote = async (noteId: string) => {
    const res = await resolveSupportNote(noteId);
    if (res.success) {
      toast.success("Support note marked as checked.");
      await load();
    } else toast.error((res as any).error || "Failed to update note.");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-400" /> Loading results...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-16 text-slate-400">
        Module not found. <Link href="/teacher/assessment" className="text-indigo-400 underline">Back to modules</Link>
      </div>
    );
  }

  const { module: mod, results, supportNotes, statusCounts, spread, flatPattern } = data;
  const hasResults = results.length > 0;
  const anyReleased = results.some((r: any) => r.status === "RELEASED");
  const anyReturned = results.some((r: any) => r.status === "RETURNED");
  const allSubmittedOrLater = hasResults && results.every((r: any) => r.status !== "DRAFT");
  const returnedNote = results.find((r: any) => r.status === "RETURNED" && r.moderationNote)?.moderationNote;
  const levelLabel = (level: number | null) => RUBRIC_LEVELS.find((l) => l.value === level)?.label || "—";

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <Link href={`/teacher/assessment/module/${mod.id}`} className="text-[11px] text-slate-400 hover:text-emerald-300 flex items-center gap-1 mb-2">
          <ArrowLeft className="w-3 h-3" /> {mod.title} setup
        </Link>
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-white">Results: {mod.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {mod.subjectName} · {mod.className} · {mod.term} · {mod.activities.length} activities · {mod.outcomes.length} outcomes
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {Object.entries(statusCounts).map(([status, count]) => (
                <span key={status} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${STATUS_STYLES[status] || STATUS_STYLES.DRAFT}`}>
                  {status}: {String(count)}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button onClick={handleCalculate} disabled={busy} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-50">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />} Calculate provisional grades
            </button>
            <button
              onClick={handleSubmit}
              disabled={busy || !hasResults || anyReleased || allSubmittedOrLater}
              title={!hasResults ? "Calculate first" : allSubmittedOrLater ? "Already submitted" : "Submit for moderation"}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-40"
            >
              <Send className="w-4 h-4" /> Submit for moderation
            </button>
            <button onClick={toggleGrid} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center gap-2">
              <Grid3x3 className="w-4 h-4" /> {showGrid ? "Hide class grid" : "Class grid"}
            </button>
          </div>
        </div>
      </div>

      {anyReturned && (
        <div className="bg-rose-950/30 border border-rose-800/50 rounded-2xl p-4 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-bold text-rose-300">Returned by the section head or principal for correction.</p>
            {returnedNote && <p className="mt-1">Reason: {returnedNote}</p>}
            <p className="mt-1 text-rose-200/80">Change the entries, click Calculate provisional grades, then submit again.</p>
          </div>
        </div>
      )}

      {flatPattern && hasResults && (
        <div className="bg-amber-950/30 border border-amber-800/50 rounded-2xl p-4 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>Every student has the same total score. Check that the levels were entered correctly before you submit. Moderation will review this pattern.</span>
        </div>
      )}

      {hasResults && spread && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-wrap gap-4 text-xs text-slate-300">
          <span><span className="text-slate-500">Students:</span> <strong className="text-white">{spread.count}</strong></span>
          <span><span className="text-slate-500">Average:</span> <strong className="text-white">{spread.average}</strong></span>
          <span><span className="text-slate-500">Lowest:</span> <strong className="text-white">{spread.min}</strong></span>
          <span><span className="text-slate-500">Highest:</span> <strong className="text-white">{spread.max}</strong></span>
          <span className="text-slate-500">Weights: formative 70% + summative 30% (set in Admin settings)</span>
        </div>
      )}

      {showGrid && grid && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl overflow-x-auto">
          <h3 className="text-sm font-bold text-white mb-3">Class grid: students against outcomes</h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-3">Student</th>
                {grid.outcomes.map((o: any) => (
                  <th key={o.id} className="p-3" title={o.description}>{o.code}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {grid.rows.map((r: any) => (
                <tr key={r.studentId}>
                  <td className="p-3 font-semibold text-white">{r.studentName}</td>
                  {grid.outcomes.map((o: any) => {
                    const cell = r.cells[o.id];
                    const level = cell?.level ?? null;
                    return (
                      <td key={o.id} className="p-3">
                        {level == null ? (
                          <span className="text-slate-600">—</span>
                        ) : (
                          <span className={`font-semibold ${level === 1 ? "text-rose-400" : level === 2 ? "text-amber-400" : level === 3 ? "text-sky-400" : "text-emerald-400"}`}>
                            {levelLabel(level)}
                            {cell.beginningCount >= 2 && <span className="ml-1 text-[10px] text-rose-400 font-bold">(support)</span>}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800">
          <span className="text-xs font-bold text-slate-300">Provisional results ({results.length})</span>
        </div>
        {!hasResults ? (
          <div className="text-center py-16 text-slate-400 text-xs px-4">
            No results yet. Record scores for the activities, then click <strong className="text-slate-200">Calculate provisional grades</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Student</th>
                  <th className="p-3">Formative avg</th>
                  <th className="p-3">Summative</th>
                  <th className="p-3">Final</th>
                  <th className="p-3">Grade</th>
                  <th className="p-3">Missing</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Flags & support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {results.map((r: any) => {
                  const studentNotes = supportNotes.filter((n: any) => n.studentId === r.studentId);
                  return (
                    <React.Fragment key={r.id}>
                      <tr className={r.flagged ? "bg-rose-950/10" : ""}>
                        <td className="p-3 font-semibold text-white">{r.studentName}</td>
                        <td className="p-3">{r.formativeAverage ?? "—"}</td>
                        <td className="p-3">{r.summativeScore ?? "—"}</td>
                        <td className="p-3 font-bold text-emerald-400">{r.rawTotal ?? "—"}</td>
                        <td className="p-3 font-black">{r.finalGrade ?? "—"}</td>
                        <td className="p-3">{r.missingCount}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${STATUS_STYLES[r.status] || STATUS_STYLES.DRAFT}`}>{r.status}</span>
                        </td>
                        <td className="p-3">
                          {r.flagged ? (
                            <div className="space-y-1">
                              <p className="text-[11px] text-rose-300 flex items-start gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /> <span>{r.flagReason}</span>
                              </p>
                              <button
                                onClick={() => setNoteFor(noteFor === r.studentId ? null : r.studentId)}
                                className="text-[10px] font-bold text-indigo-300 hover:text-indigo-200 flex items-center gap-1"
                              >
                                <MessageSquarePlus className="w-3 h-3" /> Record support given
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-emerald-400">On track</span>
                          )}
                        </td>
                      </tr>
                      {noteFor === r.studentId && (
                        <tr>
                          <td colSpan={8} className="p-4 bg-slate-950/60">
                            <div className="space-y-2 max-w-2xl">
                              <input
                                value={noteText}
                                onChange={(e) => setNoteText(e.target.value)}
                                placeholder={`What support will you give ${r.studentName}?`}
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                              />
                              <input
                                value={noteAction}
                                onChange={(e) => setNoteAction(e.target.value)}
                                placeholder="Action (optional), e.g. small group practice twice a week"
                                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleAddNote(r.studentId)}
                                  disabled={savingNote}
                                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold px-4 py-2 rounded-lg disabled:opacity-50"
                                >
                                  {savingNote ? "Saving..." : "Save support note"}
                                </button>
                                <button onClick={() => setNoteFor(null)} className="text-[11px] text-slate-400 px-3 py-2">Cancel</button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      {studentNotes.length > 0 && (
                        <tr>
                          <td colSpan={8} className="px-4 pb-3 pt-0 bg-slate-950/30">
                            <div className="space-y-1.5 pt-2">
                              {studentNotes.map((n: any) => (
                                <div key={n.id} className="flex items-start justify-between gap-3 bg-slate-900/80 border border-slate-800 rounded-lg px-3 py-2 text-[11px] text-slate-300">
                                  <div>
                                    <p>{n.note}{n.outcome ? ` (${n.outcome.code})` : ""}</p>
                                    {n.action && <p className="text-slate-500">Action: {n.action}</p>}
                                    <p className="text-slate-600 mt-0.5">{n.createdByName || "Teacher"} · {new Date(n.createdAt).toLocaleDateString()}</p>
                                  </div>
                                  {n.resolvedAt ? (
                                    <span className="text-emerald-400 text-[10px] font-bold flex items-center gap-1 shrink-0"><Check className="w-3 h-3" /> Checked</span>
                                  ) : (
                                    <button
                                      onClick={() => handleResolveNote(n.id)}
                                      className="text-[10px] font-bold text-indigo-300 hover:text-indigo-200 shrink-0"
                                    >
                                      Mark as checked
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
        Missing work stays pending and is never counted as zero. Excused work is removed from the average. Every change after submission needs a reason and is logged.
      </p>
    </div>
  );
}
