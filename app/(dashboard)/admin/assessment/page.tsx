"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck, Settings2, Check, Undo2, Send, Eye, AlertTriangle, ScrollText, Bell, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import {
  getAssessmentOverview,
  getAssessmentSettings,
  updateAssessmentSettings,
  moderateModule,
  releaseModuleResults,
  getModuleResultsForStaff,
  getOpenConflicts,
  resolveConflict,
  getAuditLogs,
} from "@/actions/assessment";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "text-slate-300",
  SUBMITTED: "text-sky-300",
  RETURNED: "text-rose-300",
  MODERATED: "text-emerald-300",
  RELEASED: "text-purple-300",
};

export default function AdminAssessmentPage() {
  const [overview, setOverview] = useState<any>(null);
  const [settings, setSettings] = useState({ formative: "70", summative: "30" });
  const [logs, setLogs] = useState<any[]>([]);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [viewing, setViewing] = useState<any>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [o, s, l, c] = await Promise.all([
      getAssessmentOverview(),
      getAssessmentSettings(),
      getAuditLogs(60),
      getOpenConflicts(),
    ]);
    if (o.success) setOverview(o.data);
    if (s.success) {
      const d = s.data as any;
      setSettings({ formative: String(Math.round(d.formativeWeight * 100)), summative: String(Math.round(d.summativeWeight * 100)) });
    }
    if (l.success) setLogs(l.data as any[]);
    if (c.success) setConflicts(c.data as any[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    const f = Number(settings.formative) / 100;
    const s = Number(settings.summative) / 100;
    const res = await updateAssessmentSettings(f, s);
    setSavingSettings(false);
    if (res.success) {
      toast.success((res as any).message || "Saved.");
      load();
    } else toast.error((res as any).error || "Failed to save weights.");
  };

  const handleApprove = async (id: string) => {
    setBusyId(id);
    const res = await moderateModule(id, "APPROVE");
    setBusyId(null);
    if (res.success) {
      toast.success("Module approved.");
      load();
    } else toast.error((res as any).error || "Failed to approve.");
  };

  const handleReturn = async (id: string) => {
    const note = typeof window !== "undefined" ? window.prompt("Reason for returning this module to the teacher:") : "";
    if (!note || !note.trim()) return;
    setBusyId(id);
    const res = await moderateModule(id, "RETURN", note);
    setBusyId(null);
    if (res.success) {
      toast.success("Module returned for correction.");
      load();
    } else toast.error((res as any).error || "Failed to return.");
  };

  const handleRelease = async (id: string) => {
    if (!confirm("Release these moderated results to students and parents? They will see them in their portals.")) return;
    setBusyId(id);
    const res = await releaseModuleResults(id);
    setBusyId(null);
    if (res.success) {
      toast.success("Results released.");
      load();
    } else toast.error((res as any).error || "Failed to release.");
  };

  const handleView = async (id: string) => {
    if (viewingId === id) {
      setViewingId(null);
      setViewing(null);
      return;
    }
    setViewingId(id);
    setViewing(null);
    const res = await getModuleResultsForStaff(id);
    if (res.success) setViewing(res.data);
    else toast.error((res as any).error || "Failed to load results.");
  };

  const handleResolve = async (id: string, choice: "LOCAL" | "SERVER") => {
    const res = await resolveConflict(id, choice);
    if (res.success) {
      toast.success("Conflict resolved.");
      load();
    } else toast.error((res as any).error || "Failed to resolve.");
  };

  const fmtVal = (v: any) =>
    v.status === "SCORED" ? (v.level != null ? `Level ${v.level}` : `Score ${v.score}`) : v.status;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading assessment overview...
      </div>
    );
  }

  const modules = overview?.modules || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-400" /> Assessment Review & Release
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Principal / section head view: moderate modules, release results to parents, review early-support flags and the audit log.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/notices" className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center gap-2">
            <Bell className="w-4 h-4" /> Notices
          </Link>
          <button onClick={load} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center gap-2">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      </div>

      {/* Weights */}
      <form onSubmit={handleSaveSettings} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col sm:flex-row sm:items-end gap-4">
        <div className="flex items-center gap-2 mr-2">
          <Settings2 className="w-4 h-4 text-indigo-400" />
          <span className="text-sm font-bold text-white">Module grade weights</span>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 font-semibold mb-1">Formative %</label>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={settings.formative}
            onChange={(e) => setSettings({ ...settings, formative: e.target.value })}
            className="w-24 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 font-semibold mb-1">Summative %</label>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={settings.summative}
            onChange={(e) => setSettings({ ...settings, summative: e.target.value })}
            className="w-24 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
          />
        </div>
        <button type="submit" disabled={savingSettings} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl disabled:opacity-50">
          {savingSettings ? "Saving..." : "Save weights"}
        </button>
        <p className="text-[11px] text-slate-500 sm:ml-auto">Current rule: module grade = formative × {overview?.weights?.formativeWeight ?? 0.7} + summative × {overview?.weights?.summativeWeight ?? 0.3}</p>
      </form>

      {/* Conflicts */}
      {conflicts.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-800/50 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-bold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Offline conflicts waiting for a decision ({conflicts.length})
          </p>
          {conflicts.map((c) => (
            <div key={c.id} className="bg-slate-950/80 border border-amber-900/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                <p className="font-bold text-white">{c.studentName} <span className="text-slate-500 font-normal">· {c.activityTitle}</span></p>
                <p className="text-[11px] mt-1">Saved offline: <span className="text-amber-300 font-semibold">{fmtVal(c.local)}</span> · On server: <span className="text-sky-300 font-semibold">{fmtVal(c.server)}</span></p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => handleResolve(c.id, "LOCAL")} className="bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Keep offline entry</button>
                <button onClick={() => handleResolve(c.id, "SERVER")} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-700">Keep server value</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modules */}
      {modules.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          No assessment modules yet. A teacher or section head can create one from the teacher portal.
        </div>
      ) : (
        <div className="space-y-4">
          {modules.map((m: any) => {
            const total = m.studentCount;
            const moderated = m.statusCounts.MODERATED || 0;
            const submitted = m.statusCounts.SUBMITTED || 0;
            const released = m.statusCounts.RELEASED || 0;
            const anyReturned = (m.statusCounts.RETURNED || 0) > 0;
            const canApprove = submitted > 0 && released === 0;
            const canRelease = total > 0 && moderated === total;
            return (
              <div key={m.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
                <div className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white">{m.title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{m.subjectName} · {m.className} · {m.term}</p>
                    <div className="flex flex-wrap gap-2 mt-3 text-[10px] font-bold">
                      {["DRAFT", "SUBMITTED", "RETURNED", "MODERATED", "RELEASED"].map((s) => (
                        <span key={s} className={`px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 ${STATUS_COLORS[s]}`}>
                          {s}: {m.statusCounts[s] || 0}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-4 mt-3 text-[11px] text-slate-400">
                      <span>Students: <strong className="text-white">{total}</strong></span>
                      <span>Activities: <strong className="text-white">{m.activityCount}</strong></span>
                      <span>Average: <strong className="text-white">{m.average ?? "—"}</strong></span>
                      {m.spread && <span>Range: <strong className="text-white">{m.spread.min}–{m.spread.max}</strong></span>}
                      <span>Flagged: <strong className={m.flaggedCount ? "text-rose-300" : "text-emerald-300"}>{m.flaggedCount}</strong></span>
                    </div>
                    {m.flatPattern && (
                      <p className="text-[11px] text-amber-300 flex items-center gap-1 mt-2">
                        <AlertTriangle className="w-3.5 h-3.5" /> Every student has the same total score. Review the entries with the teacher.
                      </p>
                    )}
                    {anyReturned && <p className="text-[11px] text-rose-300 mt-2">Returned to teacher for correction.</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button onClick={() => handleView(m.id)} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3.5 py-2.5 rounded-xl border border-slate-700 flex items-center gap-1.5">
                      <Eye className="w-4 h-4" /> {viewingId === m.id ? "Hide results" : "View results"}
                    </button>
                    <button
                      onClick={() => handleApprove(m.id)}
                      disabled={!canApprove || busyId === m.id}
                      title={canApprove ? "Approve after review" : "Waiting for teacher submission"}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Check className="w-4 h-4" /> Approve
                    </button>
                    <button
                      onClick={() => handleReturn(m.id)}
                      disabled={(submitted === 0 && moderated === 0) || released > 0 || busyId === m.id}
                      className="bg-rose-700/80 hover:bg-rose-600 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Undo2 className="w-4 h-4" /> Return
                    </button>
                    <button
                      onClick={() => handleRelease(m.id)}
                      disabled={!canRelease || busyId === m.id}
                      title={canRelease ? "Release results to students and parents" : "All results must be moderated first"}
                      className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Send className="w-4 h-4" /> Release
                    </button>
                  </div>
                </div>

                {/* Early support list */}
                {m.flags.length > 0 && (
                  <div className="px-5 pb-4">
                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                      <p className="text-[11px] font-bold text-slate-300 mb-2">Early-support prompts (teacher judgement, not labels)</p>
                      <ul className="space-y-1.5">
                        {m.flags.map((f: any) => (
                          <li key={f.studentId} className="text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
                            <span className="text-rose-300 font-semibold">{f.studentName}</span>
                            <span className="flex-1">{f.reason}</span>
                            <span className="text-slate-500">
                              {f.openNotes > 0 ? `${f.openNotes} open support note(s)` : "No support note yet"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Inline results for the selected module */}
                {viewingId === m.id && (
                  <div className="border-t border-slate-800 p-5 bg-slate-950/40">
                    {!viewing ? (
                      <div className="flex items-center gap-2 text-xs text-slate-400"><Loader2 className="w-4 h-4 animate-spin" /> Loading results...</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="text-slate-400 uppercase tracking-wider border-b border-slate-800">
                            <tr>
                              <th className="p-2.5">Student</th>
                              <th className="p-2.5">Formative</th>
                              <th className="p-2.5">Summative</th>
                              <th className="p-2.5">Final</th>
                              <th className="p-2.5">Grade</th>
                              <th className="p-2.5">Status</th>
                              <th className="p-2.5">Flags / moderation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60 text-slate-300">
                            {viewing.results.map((r: any) => (
                              <tr key={r.id}>
                                <td className="p-2.5 font-semibold text-white">{r.studentName}</td>
                                <td className="p-2.5">{r.formativeAverage ?? "—"}</td>
                                <td className="p-2.5">{r.summativeScore ?? "—"}</td>
                                <td className="p-2.5 font-bold text-emerald-400">{r.rawTotal ?? "—"}</td>
                                <td className="p-2.5 font-black">{r.finalGrade ?? "—"}</td>
                                <td className="p-2.5 text-[10px] font-bold">{r.status}</td>
                                <td className="p-2.5 text-[11px] text-slate-400">
                                  {r.flagReason ? <span className="text-rose-300">{r.flagReason}</span> : <span className="text-emerald-400">On track</span>}
                                  {r.moderationNote ? <p className="text-amber-300 mt-0.5">Note: {r.moderationNote}</p> : null}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Class comparison */}
      {overview?.classSpread?.length > 0 && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
          <h3 className="text-sm font-bold text-white mb-3">Class comparison (moderation aid)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-2.5">Subject</th>
                  <th className="p-2.5">Module</th>
                  <th className="p-2.5">Class</th>
                  <th className="p-2.5">Average</th>
                  <th className="p-2.5">Range</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {overview.classSpread.map((c: any, i: number) => (
                  <tr key={i}>
                    <td className="p-2.5">{c.subjectName}</td>
                    <td className="p-2.5 font-semibold text-white">{c.moduleTitle}</td>
                    <td className="p-2.5">{c.className}</td>
                    <td className="p-2.5">{c.average}</td>
                    <td className="p-2.5">{c.spread}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit log */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-indigo-400" /> Audit log (latest {logs.length})
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400">No audit entries yet.</p>
        ) : (
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/60">
            {logs.map((l) => (
              <div key={l.id} className="py-2.5 flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3 text-[11px]">
                <span className="text-slate-500 shrink-0 w-36">{new Date(l.createdAt).toLocaleString()}</span>
                <span className="font-bold text-indigo-300 shrink-0 w-52">{l.action}</span>
                <span className="text-slate-400">
                  {l.actorName || "System"} · {l.entity}
                  {l.reason ? ` · Reason: ${l.reason}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
