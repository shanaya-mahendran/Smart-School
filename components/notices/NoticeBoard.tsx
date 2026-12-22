"use client";

import React, { useEffect, useState } from "react";
import { Bell, Loader2 } from "lucide-react";
import { getMyNotices } from "@/actions/notices";

export function NoticeBoard({ title = "Notices" }: { title?: string }) {
  const [notices, setNotices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyNotices().then((res) => {
      if (res.success) setNotices(res.data as any[]);
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-400" /> {title}
        </h1>
        <p className="text-xs text-slate-400 mt-1">Messages from the school office and your teachers.</p>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin mr-2 text-indigo-400" /> Loading notices...
          </div>
        ) : notices.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400 px-4">No notices for you yet.</div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {notices.map((n) => (
              <div key={n.id} className="p-5">
                <h3 className="text-sm font-bold text-white">{n.title}</h3>
                <p className="text-xs text-slate-300 mt-1.5 whitespace-pre-wrap">{n.body}</p>
                <p className="text-[10px] text-slate-500 mt-2">
                  {n.class ? `${n.class.name} · ` : ""}
                  {new Date(n.publishedAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
