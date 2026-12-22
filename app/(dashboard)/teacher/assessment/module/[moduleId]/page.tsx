"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, Plus, Trash2, ClipboardCheck, ListChecks, FileText } from "lucide-react";
import toast from "react-hot-toast";
import {
  getModuleDetail,
  addOutcome,
  deleteOutcome,
  createActivity,
  deleteActivity,
} from "@/actions/assessment";

export default function ModuleSetupPage() {
  const params = useParams();
  const moduleId = params?.moduleId as string;

  const [mod, setMod] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [outcomeForm, setOutcomeForm] = useState({ code: "", description: "" });
  const [activityForm, setActivityForm] = useState({
    title: "",
    type: "FORMATIVE" as "FORMATIVE" | "SUMMATIVE",
    activityDate: new Date().toISOString().slice(0, 10),
    maxScore: "100",
    outcomeIds: [] as string[],
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await getModuleDetail(moduleId);
    if (res.success) setMod(res.data);
    else toast.error((res as any).error || "Failed to load module.");
    setLoading(false);
  }, [moduleId]);

  useEffect(() => {
    if (moduleId) load();
  }, [moduleId, load]);

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  const handleAddOutcome = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await addOutcome({ moduleId, ...outcomeForm });
    setSaving(false);
    if (res.success) {
      toast.success("Outcome added.");
      setOutcomeForm({ code: "", description: "" });
      load();
    } else toast.error((res as any).error || "Failed to add outcome.");
  };

  const handleDeleteOutcome = async (outcomeId: string) => {
    if (!confirm("Remove this outcome? Activities linked to it will lose the link.")) return;
    const res = await deleteOutcome(outcomeId);
    if (res.success) load();
    else toast.error((res as any).error || "Failed to remove outcome.");
  };

  const toggleOutcome = (id: string) => {
    setActivityForm((f) => ({
      ...f,
      outcomeIds: f.outcomeIds.includes(id) ? f.outcomeIds.filter((x) => x !== id) : [...f.outcomeIds, id],
    }));
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createActivity({
      moduleId,
      title: activityForm.title,
      type: activityForm.type,
      activityDate: activityForm.activityDate,
      maxScore: activityForm.type === "SUMMATIVE" ? Number(activityForm.maxScore) : null,
      outcomeIds: activityForm.outcomeIds,
    });
    setSaving(false);
    if (res.success) {
      toast.success(`${activityForm.type === "SUMMATIVE" ? "Summative score" : "Formative activity"} added.`);
      setActivityForm({
        title: "",
        type: "FORMATIVE",
        activityDate: new Date().toISOString().slice(0, 10),
        maxScore: "100",
        outcomeIds: [],
      });
      load();
    } else toast.error((res as any).error || "Failed to add activity.");
  };

  const handleDeleteActivity = async (activityId: string) => {
    if (!confirm("Delete this activity and all scores recorded for it?")) return;
    const res = await deleteActivity(activityId);
    if (res.success) {
      toast.success("Activity deleted.");
      load();
    } else toast.error((res as any).error || "Failed to delete activity.");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading module...
      </div>
    );
  }

  if (!mod) {
    return (
      <div className="text-center py-16 text-slate-400">
        Module not found. <Link href="/teacher/assessment" className="text-indigo-400 underline">Back to modules</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-indigo-950/60 via-slate-900 to-slate-900 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <div>
          <Link href="/teacher/assessment" className="text-[11px] text-slate-400 hover:text-indigo-300 flex items-center gap-1 mb-2">
            <ArrowLeft className="w-3 h-3" /> All modules
          </Link>
          <h1 className="text-xl font-extrabold text-white">{mod.title}</h1>
          <p className="text-xs text-slate-400 mt-1">
            {mod.subject?.name} · {mod.class?.name} · {mod.term} · {mod.class?._count?.students ?? 0} active students
          </p>
        </div>
        <Link
          href={`/teacher/assessment/results/${mod.id}`}
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2 shrink-0"
        >
          <ClipboardCheck className="w-4 h-4" /> Results & flags
        </Link>
      </div>

      {/* Step 1: Learning outcomes */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <ListChecks className="w-4 h-4 text-indigo-400" /> 1. Learning outcomes
        </h2>
        {mod.outcomes.length === 0 ? (
          <p className="text-xs text-slate-400">No outcomes yet. Add the outcomes from the official teacher guide.</p>
        ) : (
          <ul className="space-y-2">
            {mod.outcomes.map((o: any) => (
              <li key={o.id} className="flex items-start justify-between gap-3 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <div>
                  <span className="text-[11px] font-bold text-indigo-300 mr-2">{o.code}</span>
                  <span className="text-xs text-slate-200">{o.description}</span>
                </div>
                <button onClick={() => handleDeleteOutcome(o.id)} className="p-1.5 text-slate-500 hover:text-rose-400" title="Remove outcome">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={handleAddOutcome} className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Code</label>
            <input required value={outcomeForm.code} onChange={(e) => setOutcomeForm({ ...outcomeForm, code: e.target.value })} placeholder="LO1" className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Outcome description</label>
            <input required value={outcomeForm.description} onChange={(e) => setOutcomeForm({ ...outcomeForm, description: e.target.value })} placeholder="What the student should be able to do" className={inputCls} />
          </div>
          <button type="submit" disabled={saving} className="bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-50">
            <Plus className="w-3.5 h-3.5" /> Add outcome
          </button>
        </form>
      </div>

      {/* Step 2: Activities */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <FileText className="w-4 h-4 text-emerald-400" /> 2. Activities and score entry
        </h2>
        {mod.activities.length === 0 ? (
          <p className="text-xs text-slate-400">No activities yet. Add at least one formative activity and the end-of-module summative score.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-3">Activity</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Outcomes</th>
                  <th className="p-3">Scores recorded</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {mod.activities.map((a: any) => (
                  <tr key={a.id}>
                    <td className="p-3 font-semibold text-white">{a.title}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${a.type === "SUMMATIVE" ? "bg-purple-950/60 text-purple-300 border border-purple-800/50" : "bg-emerald-950/60 text-emerald-300 border border-emerald-800/50"}`}>
                        {a.type === "SUMMATIVE" ? `SUMMATIVE (/${a.maxScore ?? 100})` : "FORMATIVE"}
                      </span>
                    </td>
                    <td className="p-3 text-slate-400">{new Date(a.activityDate).toLocaleDateString()}</td>
                    <td className="p-3 text-slate-400">{a.outcomes.map((o: any) => o.outcome.code).join(", ") || "—"}</td>
                    <td className="p-3 text-slate-400">{a._count?.entries ?? 0}</td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/teacher/assessment/score/${a.id}`} className="bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">
                          Score
                        </Link>
                        <button onClick={() => handleDeleteActivity(a.id)} className="p-1.5 text-slate-500 hover:text-rose-400" title="Delete activity">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <form onSubmit={handleCreateActivity} className="border-t border-slate-800 pt-4 space-y-3">
          <p className="text-[11px] text-slate-400 font-semibold">Add an activity</p>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] text-slate-400 font-semibold mb-1">Title</label>
              <input required value={activityForm.title} onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })} placeholder="e.g. Class worksheet: place value" className={inputCls} />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 font-semibold mb-1">Type</label>
              <select value={activityForm.type} onChange={(e) => setActivityForm({ ...activityForm, type: e.target.value as any })} className={inputCls}>
                <option value="FORMATIVE">Formative (rubric level)</option>
                <option value="SUMMATIVE">Summative (score out of max)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 font-semibold mb-1">Date</label>
              <input type="date" required value={activityForm.activityDate} onChange={(e) => setActivityForm({ ...activityForm, activityDate: e.target.value })} className={inputCls} />
            </div>
            {activityForm.type === "SUMMATIVE" && (
              <div>
                <label className="block text-[11px] text-slate-400 font-semibold mb-1">Maximum score</label>
                <input type="number" min={1} required value={activityForm.maxScore} onChange={(e) => setActivityForm({ ...activityForm, maxScore: e.target.value })} className={inputCls} />
              </div>
            )}
          </div>
          {mod.outcomes.length > 0 && (
            <div>
              <label className="block text-[11px] text-slate-400 font-semibold mb-1">Link to learning outcomes</label>
              <div className="flex flex-wrap gap-2">
                {mod.outcomes.map((o: any) => {
                  const active = activityForm.outcomeIds.includes(o.id);
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => toggleOutcome(o.id)}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        active ? "bg-indigo-600 border-indigo-500 text-white" : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {o.code}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-50">
              <Plus className="w-4 h-4" /> {saving ? "Saving..." : "Add activity"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
