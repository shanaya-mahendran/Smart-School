"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Plus, X, Loader2, ChevronDown, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import { TimetableGrid, TimetableSlotData } from "@/components/timetable/TimetableGrid";
import { getTimetableForClass, createTimetableSlot, deleteTimetableSlot, getAllClasses } from "@/actions/timetable";
import { getStaffList } from "@/actions/staff";
import { createClient } from "@supabase/supabase-js";

// Supabase Realtime is optional. It turns on only when the env vars are set.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

type ClassOpt = { id: string; name: string };
type TeacherOpt = { id: string; user: { name: string } };

export default function AdminTimetablePage() {
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [teachers, setTeachers] = useState<TeacherOpt[]>([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedClassName, setSelectedClassName] = useState("");
  const [slots, setSlots] = useState<TimetableSlotData[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Slot Form
  const [form, setForm] = useState({
    dayOfWeek: "MONDAY" as any,
    startTime: "08:00 AM",
    endTime: "09:00 AM",
    subjectName: "Mathematics",
    teacherId: "",
  });

  const loadClassesAndTeachers = async () => {
    const [cRes, tRes] = await Promise.all([getAllClasses(), getStaffList()]);
    if (cRes.success && (cRes.data as any).length > 0) {
      setClasses(cRes.data as any);
      setSelectedClassId((cRes.data as any)[0].id);
      setSelectedClassName((cRes.data as any)[0].name);
    }
    if (tRes.success) {
      const teacherList = (tRes.data as any).filter((s: any) => s.user.role === "TEACHER");
      setTeachers(teacherList);
      if (teacherList.length > 0) {
        setForm((f) => ({ ...f, teacherId: teacherList[0].id }));
      }
    }
  };

  const loadSlots = async (classId: string) => {
    if (!classId) return;
    setLoading(true);
    const res = await getTimetableForClass(classId);
    if (res.success) {
      const mapped: TimetableSlotData[] = (res.data as any).map((s: any) => ({
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        subjectName: s.subjectName,
        teacherName: s.teacher.user.name,
        teacherId: s.teacherId,
      }));
      setSlots(mapped);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadClassesAndTeachers();
  }, []);

  useEffect(() => {
    if (selectedClassId) {
      loadSlots(selectedClassId);
    }
  }, [selectedClassId]);

  // Supabase Realtime Subscription for Live Updates
  useEffect(() => {
    if (!selectedClassId || !supabase) return;

    const channel = supabase
      .channel("timetable-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "Timetable" },
        () => {
          loadSlots(selectedClassId);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedClassId]);

  const handleAddClick = (day: string, time: string) => {
    const nextHourMap: Record<string, string> = {
      "08:00 AM": "09:00 AM",
      "09:00 AM": "10:00 AM",
      "10:00 AM": "11:00 AM",
      "11:00 AM": "12:00 PM",
      "12:00 PM": "01:00 PM",
      "01:00 PM": "02:00 PM",
      "02:00 PM": "03:00 PM",
    };
    setForm((f) => ({
      ...f,
      dayOfWeek: day as any,
      startTime: time,
      endTime: nextHourMap[time] || "09:00 AM",
    }));
    setShowModal(true);
  };

  const handleDeleteSlot = async (slotId: string) => {
    startTransition(async () => {
      const res = await deleteTimetableSlot(slotId);
      if (res.success) {
        toast.success("Timetable slot removed.");
        loadSlots(selectedClassId);
      } else {
        toast.error("Failed to delete slot.");
      }
    });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !form.teacherId) return toast.error("Select class and teacher.");
    startTransition(async () => {
      const res = await createTimetableSlot({
        classId: selectedClassId,
        dayOfWeek: form.dayOfWeek,
        startTime: form.startTime,
        endTime: form.endTime,
        subjectName: form.subjectName,
        teacherId: form.teacherId,
      });
      if (res.success) {
        toast.success(res.message || "Timetable slot added!");
        setShowModal(false);
        loadSlots(selectedClassId);
      } else {
        toast.error(res.error || "Failed to save slot.");
      }
    });
  };

  const inputCls =
    "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" /> Class Timetable Schedule Builder
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time interactive schedule builder with instant teacher synchronization.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                const found = classes.find((c) => c.id === e.target.value);
                if (found) setSelectedClassName(found.name);
              }}
              className="bg-slate-900 border border-slate-800 rounded-xl pl-3 pr-8 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
          <button
            onClick={() => loadSlots(selectedClassId)}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors"
            title="Refresh Schedule"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Timetable Grid Component */}
      {loading ? (
        <div className="flex items-center justify-center h-64 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Loading class schedule...
        </div>
      ) : (
        <TimetableGrid
          classNameTitle={selectedClassName}
          slots={slots}
          isAdminOrTeacher={true}
          onAddSlotClick={handleAddClick}
          onDeleteSlotClick={handleDeleteSlot}
        />
      )}

      {/* Add Slot Modal */}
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
                  <Plus className="w-5 h-5 text-indigo-400" /> Assign Timetable Slot
                </h3>
                <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Day of Week</label>
                    <select
                      value={form.dayOfWeek}
                      onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value as any })}
                      className={inputCls}
                    >
                      {["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Subject</label>
                    <input
                      type="text"
                      required
                      value={form.subjectName}
                      onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
                      placeholder="e.g. Mathematics"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Start Time</label>
                    <input
                      type="text"
                      required
                      value={form.startTime}
                      onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">End Time</label>
                    <input
                      type="text"
                      required
                      value={form.endTime}
                      onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Assigned Teacher *</label>
                  <select
                    value={form.teacherId}
                    onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
                    className={inputCls}
                    required
                  >
                    <option value="">— Select Teacher —</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.user.name}
                      </option>
                    ))}
                  </select>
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
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Slot"}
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
