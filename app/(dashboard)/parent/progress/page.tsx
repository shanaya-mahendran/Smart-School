"use client";

import React, { useState, useEffect, useCallback } from "react";
import { TrendingUp, Loader2, BookOpen } from "lucide-react";
import { getMyChildren, getChildModuleProgress } from "@/actions/assessment";

export default function ParentProgressPage() {
  const [children, setChildren] = useState<any[]>([]);
  const [childId, setChildId] = useState("");
  const [data, setData] = useState<any[]>([]);
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(false);

  useEffect(() => {
    getMyChildren().then((res: any) => {
      if (res.success && res.data?.length) {
        setChildren(res.data);
        setChildId(res.data[0].studentId);
      }
      setLoading(false);
    });
  }, []);

  const loadProgress = useCallback(async (id: string) => {
    if (!id) {
      setData([]);
      return;
    }
    setLoadingProgress(true);
    const res: any = await getChildModuleProgress(id);
    if (res.success) {
      setData(res.data || []);
      setStudentName(res.studentName || "");
    } else {
      setData([]);
    }
    setLoadingProgress(false);
  }, []);

  useEffect(() => {
    if (childId) loadProgress(childId);
  }, [childId, loadProgress]);

  const inputCls = "bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500";

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-purple-500/20 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-400" /> Child Progress by Module
          </h1>
          <p className="text-xs text-slate-400 mt-1">Released results explained in plain language.</p>
        </div>
        {children.length > 0 && (
          <select value={childId} onChange={(e) => setChildId(e.target.value)} className={inputCls}>
            {children.map((c) => (
              <option key={c.studentId} value={c.studentId}>{c.name}</option>
            ))}
          </select>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2 text-purple-400" /> Loading...
        </div>
      ) : children.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          No child is linked to this parent account yet. Please contact the school office.
        </div>
      ) : loadingProgress ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2 text-purple-400" /> Loading progress...
        </div>
      ) : data.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          No released module results for {studentName || "your child"} yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.map((r: any) => (
            <div key={r.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{r.moduleTitle}</h3>
                  <p className="text-xs text-slate-400">{studentName} · {r.subjectName} · {r.term}</p>
                </div>
                <span className="text-2xl font-black text-emerald-400">{r.finalGrade || "—"}</span>
              </div>
              <p className="text-xs text-slate-300">{r.summary}</p>
              <div className="text-[11px] text-slate-500 flex justify-between pt-1">
                <span>Score: {r.rawTotal ?? "—"} / 100</span>
                <span>{r.releasedAt ? new Date(r.releasedAt).toLocaleDateString() : ""}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
