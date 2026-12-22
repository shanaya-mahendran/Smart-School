"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Bell, Loader2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { createNotice, deleteNotice, getAdminNotices } from "@/actions/notices";
import { getAllClasses } from "@/actions/timetable";

export default function AdminNoticesPage() {
  const [notices, setNotices] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", body: "", audienceRole: "", classId: "" });

  const load = useCallback(async () => {
    const [n, c] = await Promise.all([getAdminNotices(), getAllClasses()]);
    if (n.success) setNotices(n.data as any[]);
    if (c.success) setClasses(c.data as any[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await createNotice({
      title: form.title,
      body: form.body,
      audienceRole: form.audienceRole ? (form.audienceRole as any) : null,
      classId: form.classId || null,
    });
    setSaving(false);
    if (res.success) {
      toast.success("Notice published.");
      setForm({ title: "", body: "", audienceRole: "", classId: "" });
      load();
    } else toast.error((res as any).error || "Failed to publish notice.");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this notice?")) return;
    const res = await deleteNotice(id);
    if (res.success) {
      toast.success("Notice deleted.");
      load();
    } else toast.error((res as any).error || "Failed to delete notice.");
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-indigo-950/60 via-slate-900 to-purple-950/60 p-6 rounded-2xl border border-indigo-500/20 shadow-xl">
        <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-indigo-400" /> Parent & Student Notices
        </h1>
        <p className="text-xs text-slate-400 mt-1">Publish notices to everyone, one role, or one class. Students and parents see them in their portals.</p>
      </div>

      <form onSubmit={handleCreate} className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Title</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Sports day on Friday" className={inputCls} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Audience</label>
            <select value={form.audienceRole} onChange={(e) => setForm({ ...form, audienceRole: e.target.value })} className={inputCls}>
              <option value="">Everyone</option>
              <option value="STUDENT">Students</option>
              <option value="PARENT">Parents</option>
              <option value="TEACHER">Teachers</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Class (optional)</label>
            <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })} className={inputCls}>
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-400 font-semibold mb-1">Notice text</label>
            <textarea required rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write the notice here..." className={inputCls} />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-5 py-2.5 rounded-xl flex items-center gap-2 disabled:opacity-50">
            <Plus className="w-4 h-4" /> {saving ? "Publishing..." : "Publish notice"}
          </button>
        </div>
      </form>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="px-5 py-3 bg-slate-950/60 border-b border-slate-800 text-xs font-bold text-slate-300">Published notices ({notices.length})</div>
        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400"><Loader2 className="w-5 h-5 animate-spin mr-2 text-indigo-400" /> Loading...</div>
        ) : notices.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-400">No notices yet.</div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {notices.map((n) => (
              <div key={n.id} className="p-4 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">{n.title}</h3>
                  <p className="text-xs text-slate-300 mt-1 whitespace-pre-wrap">{n.body}</p>
                  <p className="text-[10px] text-slate-500 mt-2">
                    {n.audienceRole ? `For ${n.audienceRole.toLowerCase()}s` : "For everyone"}
                    {n.class ? ` · ${n.class.name}` : ""} · {n.createdByName || "Admin"} · {new Date(n.publishedAt).toLocaleString()}
                  </p>
                </div>
                <button onClick={() => handleDelete(n.id)} className="p-2 text-slate-500 hover:text-rose-400 shrink-0" title="Delete notice">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
