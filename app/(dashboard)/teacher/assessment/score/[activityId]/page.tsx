"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Loader2, Save, Wifi, WifiOff, RefreshCw, AlertTriangle, CheckCircle2, ChevronDown } from "lucide-react";
import toast from "react-hot-toast";
import { getActivityRoster, saveEntries, syncOfflineEntries, getOpenConflicts, resolveConflict } from "@/actions/assessment";
import { getQueuedEntries, queueEntry, deleteQueuedEntry, type PendingEntry } from "@/lib/offlineQueue";
import { RUBRIC_LEVELS } from "@/lib/assessment";

interface RowState {
  status: "PENDING" | "SCORED" | "EXCUSED";
  level: number | null;
  score: string;
  comment: string;
  updatedAt: string | null;
}

const LEVEL_STYLES: Record<number, string> = {
  1: "bg-rose-600 text-white border-rose-500",
  2: "bg-amber-600 text-white border-amber-500",
  3: "bg-sky-600 text-white border-sky-500",
  4: "bg-emerald-600 text-white border-emerald-500",
};

export default function ScoreActivityPage() {
  const params = useParams();
  const activityId = params?.activityId as string;

  const [roster, setRoster] = useState<any>(null);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [reason, setReason] = useState("");

  const refreshPending = useCallback(async () => {
    try {
      const items = await getQueuedEntries();
      setPending(items.filter((i) => i.activityId === activityId).length);
    } catch {
      setPending(0);
    }
  }, [activityId]);

  const loadConflicts = useCallback(async () => {
    const res = await getOpenConflicts(activityId);
    if (res.success) setConflicts(res.data as any[]);
  }, [activityId]);

  const loadRoster = useCallback(async () => {
    const res = await getActivityRoster(activityId);
    if (!res.success) {
      toast.error((res as any).error || "Failed to load activity.");
      setLoading(false);
      return;
    }
    const data = (res as any).data;
    setRoster(data);
    const next: Record<string, RowState> = {};
    for (const s of data.students) {
      const e = s.entry;
      next[s.id] = e
        ? { status: e.status, level: e.level, score: e.score != null ? String(e.score) : "", comment: e.comment || "", updatedAt: e.updatedAt }
        : { status: "PENDING", level: null, score: "", comment: "", updatedAt: null };
    }
    setRows(next);
    setDirty({});
    setLoading(false);
  }, [activityId]);

  useEffect(() => {
    if (!activityId) return;
    setOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    loadRoster();
    refreshPending();
    loadConflicts();
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [activityId, loadRoster, refreshPending, loadConflicts]);

  const markDirty = (studentId: string) => setDirty((d) => ({ ...d, [studentId]: true }));

  const setStudent = (studentId: string, patch: Partial<RowState>) => {
    setRows((r) => ({ ...r, [studentId]: { ...r[studentId], ...patch } }));
    markDirty(studentId);
  };

  const setAllLevel = (level: number) => {
    if (!roster) return;
    setRows((r) => {
      const next: Record<string, RowState> = { ...r };
      for (const s of roster.students) {
        next[s.id] = { ...next[s.id], status: "SCORED", level };
      }
      return next;
    });
    const all: Record<string, boolean> = {};
    roster.students.forEach((s: any) => (all[s.id] = true));
    setDirty(all);
  };

  interface PayloadItem {
    studentId: string;
    studentName: string;
    status: "PENDING" | "SCORED" | "EXCUSED";
    level: number | null;
    score: number | null;
    comment: string | null;
    knownUpdatedAt: string | null;
  }

  const buildPayload = (): PayloadItem[] => {
    if (!roster) return [];
    const isFormative = roster.activity.type === "FORMATIVE";
    return roster.students
      .filter((s: any) => dirty[s.id])
      .map((s: any): PayloadItem => {
        const row = rows[s.id];
        const scored = row.status === "SCORED";
        return {
          studentId: s.id,
          studentName: s.name,
          status: row.status,
          level: scored && isFormative ? row.level : null,
          score: scored && !isFormative && row.score !== "" ? Number(row.score) : null,
          comment: row.comment || null,
          knownUpdatedAt: row.updatedAt,
        };
      });
  };

  const handleSync = useCallback(async () => {
    if (!activityId) return;
    setSyncing(true);
    try {
      const allQueued = await getQueuedEntries();
      const mine = allQueued.filter((i) => i.activityId === activityId);
      if (mine.length === 0) {
        setSyncing(false);
        return;
      }
      const res = await syncOfflineEntries(
        mine.map((i) => ({
          clientId: i.clientId,
          activityId: i.activityId,
          studentId: i.studentId,
          status: i.status,
          level: i.level,
          score: i.score,
          comment: i.comment,
          knownUpdatedAt: i.knownUpdatedAt,
        }))
      );
      if (res.success) {
        for (const item of mine) await deleteQueuedEntry(item.clientId);
        const conflictCount = Array.isArray((res as any).conflicts) ? (res as any).conflicts.length : 0;
        toast.success(`Synced ${(res as any).synced} entry(ies).${conflictCount ? ` ${conflictCount} conflict(s) need your choice.` : ""}`);
        await loadRoster();
        await loadConflicts();
        await refreshPending();
      } else {
        toast.error((res as any).error || "Sync failed. Your entries are still on this device.");
      }
    } catch {
      toast.error("Still offline. Entries are safe on this device.");
    }
    setSyncing(false);
  }, [activityId, loadRoster, loadConflicts, refreshPending]);

  useEffect(() => {
    if (!online || pending === 0 || syncing) return;
    const timer = setTimeout(() => {
      handleSync();
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, pending]);

  const handleSave = async () => {
    const payload = buildPayload();
    if (payload.length === 0) {
      toast.error("No changes to save.");
      return;
    }
    const isFormative = roster?.activity.type === "FORMATIVE";
    for (const p of payload) {
      if (p.status === "SCORED" && isFormative && !p.level) {
        toast.error(`Choose a level for ${p.studentName}.`);
        return;
      }
      if (p.status === "SCORED" && !isFormative && (p.score == null || Number.isNaN(p.score))) {
        toast.error(`Enter a score for ${p.studentName}.`);
        return;
      }
    }

    const queueLocally = async () => {
      for (const p of payload) {
        const record: PendingEntry = {
          clientId: `${Date.now()}-${p.studentId}-${Math.random().toString(36).slice(2, 8)}`,
          activityId,
          studentId: p.studentId,
          studentName: p.studentName,
          status: p.status,
          level: p.level,
          score: p.score,
          comment: p.comment,
          knownUpdatedAt: p.knownUpdatedAt,
          queuedAt: new Date().toISOString(),
        };
        await queueEntry(record);
      }
    };

    setSaving(true);
    if (!navigator.onLine) {
      try {
        await queueLocally();
        toast.success(`Saved on this device. ${payload.length} entry(ies) will sync when internet returns.`);
        setDirty({});
        await refreshPending();
      } catch {
        toast.error("Could not use offline storage in this browser.");
      }
      setSaving(false);
      return;
    }

    try {
      const res = await saveEntries(
        activityId,
        payload.map((p) => ({
          studentId: p.studentId,
          status: p.status,
          level: p.level,
          score: p.score,
          comment: p.comment,
        })),
        reason.trim() || undefined
      );
      if (res.success) {
        toast.success((res as any).message || "Saved.");
        setReason("");
        await loadRoster();
      } else {
        toast.error((res as any).error || "Failed to save.");
      }
    } catch {
      // Network problem: keep the entries on the device.
      try {
        await queueLocally();
        toast.success(`Internet failed. Saved ${payload.length} entry(ies) on this device for later sync.`);
        setDirty({});
        await refreshPending();
      } catch {
        toast.error("Could not save. Check the connection and try again.");
      }
    }
    setSaving(false);
  };

  const handleResolve = async (id: string, choice: "LOCAL" | "SERVER") => {
    const res = await resolveConflict(id, choice);
    if (res.success) {
      toast.success("Conflict resolved.");
      await loadConflicts();
      await loadRoster();
    } else {
      toast.error((res as any).error || "Failed to resolve.");
    }
  };

  const fmtLevel = (level: number | null) => {
    const l = RUBRIC_LEVELS.find((x) => x.value === level);
    return l ? l.label : "—";
  };

  const fmtValue = (v: { status: string; level: number | null; score: number | null; comment: string | null }) =>
    v.status === "SCORED"
      ? v.level != null
        ? `Level ${v.level} (${fmtLevel(v.level)})`
        : v.score != null
        ? `Score ${v.score}`
        : "Scored"
      : v.status;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2 text-emerald-400" /> Loading class list...
      </div>
    );
  }

  if (!roster) {
    return (
      <div className="text-center py-16 text-slate-400">
        Activity not found. <Link href="/teacher/assessment" className="text-indigo-400 underline">Back to modules</Link>
      </div>
    );
  }

  const isFormative = roster.activity.type === "FORMATIVE";
  const dirtyCount = Object.values(dirty).filter(Boolean).length;
  const maxScore = roster.activity.maxScore ?? 100;

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <Link href={`/teacher/assessment/module/${roster.activity.module.id}`} className="text-[11px] text-slate-400 hover:text-emerald-300 flex items-center gap-1 mb-2">
          <ArrowLeft className="w-3 h-3" /> {roster.activity.module.title}
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-extrabold text-white">{roster.activity.title}</h1>
            <p className="text-xs text-slate-400 mt-1">
              {roster.activity.module.subjectName} · {roster.activity.module.className} · {roster.activity.module.term} ·{" "}
              {isFormative ? "Formative activity" : `Summative (out of ${maxScore})`}
            </p>
            {roster.activity.outcomes.length > 0 && (
              <p className="text-[11px] text-slate-400 mt-1">
                Outcomes: {roster.activity.outcomes.map((o: any) => `${o.code} — ${o.description}`).join(" · ")}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg border ${online ? "text-emerald-300 bg-emerald-950/60 border-emerald-800/50" : "text-amber-300 bg-amber-950/60 border-amber-800/50"}`}>
              {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />} {online ? "Online" : "Offline"}
            </span>
            {pending > 0 && (
              <button onClick={handleSync} disabled={syncing || !online} className="flex items-center gap-1.5 text-[11px] font-bold px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50">
                {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} Sync {pending} waiting
              </button>
            )}
          </div>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-800/50 rounded-2xl p-4 space-y-3">
          <p className="text-xs font-bold text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Two people changed the same score. Choose which value to keep.
          </p>
          {conflicts.map((c) => (
            <div key={c.id} className="bg-slate-950/80 border border-amber-900/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-300">
                <p className="font-bold text-white">{c.studentName} <span className="text-slate-500 font-normal">· {c.activityTitle}</span></p>
                <p className="text-[11px] mt-1">This device: <span className="text-amber-300 font-semibold">{fmtValue(c.local)}</span> · On the server: <span className="text-sky-300 font-semibold">{fmtValue(c.server)}</span></p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => handleResolve(c.id, "LOCAL")} className="bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg">Keep my entry</button>
                <button onClick={() => handleResolve(c.id, "SERVER")} className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold px-3 py-1.5 rounded-lg border border-slate-700">Keep current value</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-300">{roster.students.length} students · {dirtyCount} unsaved change(s)</span>
          {isFormative && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-slate-400">Set all:</span>
              {RUBRIC_LEVELS.map((l) => (
                <button
                  key={l.value}
                  onClick={() => setAllLevel(l.value)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${LEVEL_STYLES[l.value]} hover:opacity-90`}
                  title={l.label}
                >
                  {l.value} {l.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {roster.students.length === 0 ? (
          <div className="text-center py-16 text-slate-400 text-xs">No active students in this class.</div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {roster.students.map((s: any, idx: number) => {
              const row = rows[s.id];
              if (!row) return null;
              return (
                <div key={s.id} className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 hover:bg-slate-800/20">
                  <div className="lg:w-52 shrink-0">
                    <span className="text-[10px] text-slate-500 mr-2">{idx + 1}</span>
                    <span className="text-xs font-semibold text-white">{s.name}</span>
                  </div>

                  <div className="flex-1 flex flex-wrap items-center gap-2">
                    {isFormative ? (
                      RUBRIC_LEVELS.map((l) => {
                        const active = row.status === "SCORED" && row.level === l.value;
                        return (
                          <button
                            key={l.value}
                            type="button"
                            onClick={() => setStudent(s.id, { status: "SCORED", level: l.value })}
                            className={`px-3 py-2 rounded-xl text-[11px] font-bold border transition-all ${
                              active ? LEVEL_STYLES[l.value] : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
                            }`}
                            title={`${l.label} (${l.percent}%)`}
                          >
                            {l.value} {l.label}
                          </button>
                        );
                      })
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={maxScore}
                          step={0.5}
                          value={row.score}
                          disabled={row.status !== "SCORED"}
                          onChange={(e) => setStudent(s.id, { status: "SCORED", score: e.target.value })}
                          placeholder={`/ ${maxScore}`}
                          className="w-28 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                        />
                        <span className="text-[11px] text-slate-500">out of {maxScore}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setStudent(s.id, { status: "PENDING", level: null, score: "" })}
                      className={`px-2.5 py-2 rounded-lg text-[10px] font-bold border ${row.status === "PENDING" ? "bg-slate-700 text-white border-slate-600" : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300"}`}
                      title="No evidence yet. Not counted as zero."
                    >
                      Not yet
                    </button>
                    <button
                      type="button"
                      onClick={() => setStudent(s.id, { status: "EXCUSED", level: null, score: "" })}
                      className={`px-2.5 py-2 rounded-lg text-[10px] font-bold border ${row.status === "EXCUSED" ? "bg-indigo-700 text-white border-indigo-600" : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300"}`}
                      title="Excused. Removed from the average."
                    >
                      Excused
                    </button>
                  </div>

                  <input
                    type="text"
                    value={row.comment}
                    onChange={(e) => setStudent(s.id, { comment: e.target.value })}
                    placeholder="Short comment (optional)"
                    className="lg:w-56 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 placeholder-slate-600 focus:outline-none focus:border-slate-600"
                  />
                </div>
              );
            })}
          </div>
        )}

        <div className="p-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for change (needed only after results are submitted)"
            className="sm:w-96 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
          />
          <button
            onClick={handleSave}
            disabled={saving || dirtyCount === 0}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {saving ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</> : <><Save className="w-4 h-4" /> Save scores ({dirtyCount})</>}
          </button>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
        Works offline. If the internet drops, entries are stored on this device and sync when you are back online. Missing work is kept as pending, not zero.
      </p>
    </div>
  );
}
