"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Award, Plus, Trash2, X, Loader2, UserCheck, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import { getScholarships, applyScholarship, revokeScholarship } from "@/actions/scholarships";
import { getStudents } from "@/actions/students";
import { formatCurrency } from "@/lib/utils";

type ScholarshipItem = {
  id: string;
  name: string;
  amount: number;
  type: "MERIT" | "NEED_BASED" | "SPORTS";
  validUntil: string;
  isActive: boolean;
  student: {
    user: { name: string; email: string };
    class?: { name: string } | null;
  };
};

type StudentOpt = { id: string; user: { name: string } };

export default function ScholarshipsPage() {
  const [scholarships, setScholarships] = useState<ScholarshipItem[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    studentId: "",
    name: "Merit Academic Excellence Grant",
    amount: 100,
    type: "MERIT" as const,
    validUntil: "2027-06-30",
  });

  const loadData = async () => {
    setLoading(true);
    const [schRes, stuRes] = await Promise.all([getScholarships(), getStudents()]);
    if (schRes.success) setScholarships(schRes.data as any);
    if (stuRes.success) {
      setStudents(stuRes.data as any);
      if ((stuRes.data as any).length > 0 && !form.studentId) {
        setForm((f) => ({ ...f, studentId: (stuRes.data as any)[0].id }));
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.studentId) return toast.error("Please select a student.");
    startTransition(async () => {
      const res = await applyScholarship({
        ...form,
        amount: Number(form.amount),
      });
      if (res.success) {
        toast.success(res.message || "Scholarship awarded!");
        setShowModal(false);
        loadData();
      } else {
        toast.error(res.error || "Failed to award scholarship.");
      }
    });
  };

  const handleRevoke = async (id: string) => {
    startTransition(async () => {
      const res = await revokeScholarship(id);
      if (res.success) {
        toast.success("Scholarship revoked.");
        loadData();
      } else {
        toast.error("Failed to revoke.");
      }
    });
  };

  const inputCls =
    "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" /> Scholarships & Financial Grants
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${scholarships.length} active scholarships`} · Award Merit & Need-based financial grants to students.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-amber-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" /> Award Scholarship
        </button>
      </div>

      {/* Scholarships List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-amber-400" />
          </div>
        ) : scholarships.length === 0 ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-20" />
            No active scholarships awarded yet.
          </div>
        ) : (
          scholarships.map((s) => (
            <motion.div
              key={s.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-start justify-between"
            >
              <div>
                <span className="text-xs font-bold text-white block">{s.name}</span>
                <span className="text-xs text-amber-400 font-semibold block mt-1">
                  Recipient: {s.student.user.name} ({s.student.class?.name || "Unassigned"})
                </span>
                <span className="text-xl font-black text-emerald-400 mt-2 block">{formatCurrency(s.amount)}</span>
                <span className="text-[11px] text-slate-500 block mt-1">
                  Valid until {new Date(s.validUntil).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </span>
              </div>
              <button
                onClick={() => handleRevoke(s.id)}
                className="text-slate-500 hover:text-rose-400 p-2 rounded-lg hover:bg-slate-800 transition-colors"
                title="Revoke Scholarship"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </motion.div>
          ))
        )}
      </div>

      {/* Award Scholarship Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" /> Award New Scholarship
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Scholarship Title *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Merit Excellence Grant"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Select Student *</label>
                  <select
                    value={form.studentId}
                    onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                    className={inputCls}
                    required
                  >
                    <option value="">— Select Student —</option>
                    {students.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.user?.name ? `${s.user.name} (${s.class?.name || "No Class"})` : s.id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Grant Type *</label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                    className={inputCls}
                  >
                    <option value="MERIT">Merit Based</option>
                    <option value="NEED_BASED">Need Based</option>
                    <option value="SPORTS">Sports Excellence</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Discount Amount ($) *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Valid Until *</label>
                  <input
                    type="date"
                    required
                    value={form.validUntil}
                    onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="bg-slate-800 text-slate-300 text-xs px-4 py-2 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs px-5 py-2 rounded-xl flex items-center gap-2"
                  >
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Award Grant"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
