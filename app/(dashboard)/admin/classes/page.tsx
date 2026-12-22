"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Building2, Plus, Trash2, X, Loader2, Users, UserCheck, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import { getClasses, createClass, deleteClass } from "@/actions/classes";
import { getStaffList } from "@/actions/staff";

type ClassItem = {
  id: string;
  name: string;
  academicYear: string;
  roomNumber?: string | null;
  capacity: number;
  classTeacher?: { user: { name: string } } | null;
  _count: { students: number };
};

type TeacherOpt = { id: string; user: { name: string } };

export default function ClassRegistrarPage() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: "",
    academicYear: "2026-2027",
    roomNumber: "",
    capacity: 40,
    classTeacherId: "",
  });

  const loadData = async () => {
    setLoading(true);
    const [cRes, tRes] = await Promise.all([getClasses(), getStaffList()]);
    if (cRes.success) setClasses(cRes.data as any);
    if (tRes.success) {
      const teacherList = (tRes.data as any).filter((s: any) => s.user.role === "TEACHER");
      setTeachers(teacherList);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name) return toast.error("Please enter a class name.");
    startTransition(async () => {
      const res = await createClass({
        ...form,
        capacity: Number(form.capacity),
        classTeacherId: form.classTeacherId || undefined,
      });
      if (res.success) {
        toast.success(res.message || "Class created successfully!");
        setShowModal(false);
        setForm({ name: "", academicYear: "2026-2027", roomNumber: "", capacity: 40, classTeacherId: "" });
        loadData();
      } else {
        toast.error(res.error || "Failed to create class.");
      }
    });
  };

  const handleDelete = async (id: string, className: string) => {
    if (!confirm(`Are you sure you want to delete ${className}?`)) return;
    startTransition(async () => {
      const res = await deleteClass(id);
      if (res.success) {
        toast.success(`Deleted ${className}.`);
        loadData();
      } else {
        toast.error(res.error || "Failed to delete class.");
      }
    });
  };

  const inputCls =
    "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-400" /> Class Registrar & Section Management
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${classes.length} registered class sections`} · Create new academic grade levels and assign class teachers.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" /> Create New Class
        </button>
      </div>

      {/* Class Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-400" />
          </div>
        ) : classes.length === 0 ? (
          <div className="col-span-3 text-center py-12 text-slate-400">
            No classes registered in database yet. Click Create New Class to register the first grade section!
          </div>
        ) : (
          classes.map((cls) => (
            <motion.div
              key={cls.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">{cls.name}</h3>
                  <span className="text-[11px] text-indigo-400 font-semibold block mt-0.5">{cls.academicYear}</span>
                </div>
                <button
                  onClick={() => handleDelete(cls.id, cls.name)}
                  className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                  title="Delete Class"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 text-xs text-slate-300 bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-indigo-400" /> Enrolled Students</span>
                  <span className="font-bold text-white">{cls._count.students} / {cls.capacity}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-indigo-400" /> Room</span>
                  <span className="font-semibold text-slate-200">{cls.roomNumber || "Unassigned"}</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                  <span className="text-slate-400 flex items-center gap-1"><UserCheck className="w-3.5 h-3.5 text-emerald-400" /> Class Teacher</span>
                  <span className="font-semibold text-emerald-300">{cls.classTeacher?.user?.name || "None"}</span>
                </div>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Create Class Modal */}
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
                  <Plus className="w-5 h-5 text-indigo-400" /> Register New Class Section
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Class Section Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Grade 11 - Science, Grade 12 - A"
                    className={inputCls}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Academic Year *</label>
                    <input
                      type="text"
                      required
                      value={form.academicYear}
                      onChange={(e) => setForm({ ...form, academicYear: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Room Number</label>
                    <input
                      type="text"
                      value={form.roomNumber}
                      onChange={(e) => setForm({ ...form, roomNumber: e.target.value })}
                      placeholder="e.g. Room 204"
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Student Capacity</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={form.capacity}
                      onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Class Teacher</label>
                    <select
                      value={form.classTeacherId}
                      onChange={(e) => setForm({ ...form, classTeacherId: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">— Unassigned —</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.user.name}
                        </option>
                      ))}
                    </select>
                  </div>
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
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Class"}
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
