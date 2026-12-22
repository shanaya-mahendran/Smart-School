"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DollarSign, Plus, Trash2, X, Loader2, BookOpen, Layers } from "lucide-react";
import toast from "react-hot-toast";
import { getFeeStructures, createFeeStructure, deleteFeeStructure } from "@/actions/fees";
import { getAllClasses } from "@/actions/timetable";
import { formatCurrency } from "@/lib/utils";

type FeeItem = {
  id: string;
  feeType: "TUITION" | "TRANSPORT" | "LAB" | "LIBRARY" | "SPORTS";
  amount: number;
  class: { id: string; name: string };
};

type ClassOpt = { id: string; name: string };

const FEE_TYPE_COLORS: Record<string, string> = {
  TUITION: "text-indigo-400 bg-indigo-950/60 border-indigo-800/40",
  TRANSPORT: "text-amber-400 bg-amber-950/60 border-amber-800/40",
  LAB: "text-emerald-400 bg-emerald-950/60 border-emerald-800/40",
  LIBRARY: "text-sky-400 bg-sky-950/60 border-sky-800/40",
  SPORTS: "text-purple-400 bg-purple-950/60 border-purple-800/40",
};

export default function FeeStructurePage() {
  const [fees, setFees] = useState<FeeItem[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedClass, setSelectedClass] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    classId: "",
    feeType: "TUITION" as const,
    amount: 500,
  });

  const loadData = async () => {
    setLoading(true);
    const [feeRes, classRes] = await Promise.all([
      getFeeStructures(selectedClass !== "all" ? selectedClass : undefined),
      getAllClasses(),
    ]);
    if (feeRes.success) setFees(feeRes.data as any);
    if (classRes.success) {
      setClasses(classRes.data as any);
      if ((classRes.data as any).length > 0 && !form.classId) {
        setForm((f) => ({ ...f, classId: (classRes.data as any)[0].id }));
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [selectedClass]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.classId) return toast.error("Please select a class.");
    startTransition(async () => {
      const res = await createFeeStructure({
        ...form,
        amount: Number(form.amount),
      });
      if (res.success) {
        toast.success(res.message || "Fee component added!");
        setShowModal(false);
        loadData();
      } else {
        toast.error(res.error || "Failed to add fee component.");
      }
    });
  };

  const handleDelete = async (id: string) => {
    startTransition(async () => {
      const res = await deleteFeeStructure(id);
      if (res.success) {
        toast.success("Fee component deleted.");
        loadData();
      } else {
        toast.error("Failed to delete.");
      }
    });
  };

  const inputCls =
    "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" /> Class Fee Structures
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${fees.length} fee components defined`} · Configure Tuition, Lab, Sports, and Library fees per class.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" /> Add Fee Component
        </button>
      </div>

      {/* Class Filter */}
      <div className="flex items-center gap-3">
        <select
          value={selectedClass}
          onChange={(e) => setSelectedClass(e.target.value)}
          className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All Classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Fee Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
          </div>
        ) : fees.length === 0 ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            No fee components found for this class. Click Add Fee Component above!
          </div>
        ) : (
          fees.map((fee) => (
            <motion.div
              key={fee.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex items-center justify-between"
            >
              <div>
                <span className="text-xs font-bold text-white block">{fee.class.name}</span>
                <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${FEE_TYPE_COLORS[fee.feeType] || ""}`}>
                  {fee.feeType}
                </span>
                <span className="text-lg font-black text-white mt-2 block">{formatCurrency(fee.amount)}</span>
              </div>
              <button
                onClick={() => handleDelete(fee.id)}
                className="text-slate-500 hover:text-rose-400 p-2 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </motion.div>
          ))
        )}
      </div>

      {/* Add Fee Component Modal */}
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
                  <Plus className="w-5 h-5 text-indigo-400" /> Add Fee Component
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Class *</label>
                  <select
                    value={form.classId}
                    onChange={(e) => setForm({ ...form, classId: e.target.value })}
                    className={inputCls}
                    required
                  >
                    <option value="">— Select Class —</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Fee Type *</label>
                  <select
                    value={form.feeType}
                    onChange={(e) => setForm({ ...form, feeType: e.target.value as any })}
                    className={inputCls}
                  >
                    <option value="TUITION">Tuition</option>
                    <option value="TRANSPORT">Transport</option>
                    <option value="LAB">Lab Fee</option>
                    <option value="LIBRARY">Library Fee</option>
                    <option value="SPORTS">Sports Fee</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Amount ($) *</label>
                  <input
                    type="number"
                    min={0}
                    step={10}
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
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
                    className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs px-5 py-2 rounded-xl flex items-center gap-2"
                  >
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Component"}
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
