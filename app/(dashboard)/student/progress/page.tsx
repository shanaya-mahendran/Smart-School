"use client";

import React, { useState, useEffect } from "react";
import { TrendingUp, Loader2, BookOpen } from "lucide-react";
import { getMyModuleProgress } from "@/actions/assessment";

export default function StudentProgressPage() {
  const [data, setData] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyModuleProgress().then((res: any) => {
      if (res.success) {
        setData(res.data || []);
        setName(res.studentName || "");
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-emerald-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-400" /> My Progress by Module
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {name ? `${name} · ` : ""}Released results from your teachers. Results appear after the school releases them.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading your progress...
        </div>
      ) : data.length === 0 ? (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 text-sm">
          <BookOpen className="w-10 h-10 mx-auto mb-3 opacity-30" />
          No released module results yet. Your teacher will tell you when results are out.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.map((r: any) => (
            <div key={r.id} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{r.moduleTitle}</h3>
                  <p className="text-xs text-slate-400">{r.subjectName} · {r.term}</p>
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
