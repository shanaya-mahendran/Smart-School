"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserCheck, Plus, Search, X, Loader2, Building2, BadgeCheck,
  Mail, Calendar, BookOpen, ChevronDown
} from "lucide-react";
import toast from "react-hot-toast";
import { onboardStaff, getStaffList } from "@/actions/staff";

type Staff = {
  id: string;
  staffId: string;
  department: string;
  designation: string;
  dateOfJoining: string;
  qualifications?: string | null;
  specialization?: string | null;
  user: { name: string; email: string; role: string };
  classManaged?: { name: string } | null;
};

const DEPARTMENTS = ["Mathematics", "Science", "English", "Languages", "History", "Arts", "Physical Education", "Computer Science", "Administration"];
const DESIGNATIONS = ["Senior Teacher", "Teacher", "Head of Department", "Vice Principal", "Principal", "Lab Technician", "Administrative Officer", "Counselor"];

export default function StaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("all");
  const [showDrawer, setShowDrawer] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [form, setForm] = useState({
    name: "", email: "", password: "", department: "Mathematics",
    designation: "Teacher", dateOfJoining: new Date().toISOString().split("T")[0],
    qualifications: "", specialization: "", role: "TEACHER" as "TEACHER" | "ADMIN",
  });

  const loadStaff = async () => {
    setLoading(true);
    const res = await getStaffList();
    if (res.success) setStaff(res.data as any);
    setLoading(false);
  };

  useEffect(() => { loadStaff(); }, []);

  const filtered = staff.filter(s => {
    const matchSearch = s.user.name.toLowerCase().includes(search.toLowerCase()) ||
      s.user.email.toLowerCase().includes(search.toLowerCase()) ||
      s.staffId.toLowerCase().includes(search.toLowerCase());
    const matchDept = deptFilter === "all" || s.department === deptFilter;
    return matchSearch && matchDept;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await onboardStaff(form);
      if (res.success) {
        toast.success(res.message || "Staff onboarded!");
        setShowDrawer(false);
        setForm({ name: "", email: "", password: "", department: "Mathematics", designation: "Teacher", dateOfJoining: new Date().toISOString().split("T")[0], qualifications: "", specialization: "", role: "TEACHER" });
        loadStaff();
      } else {
        toast.error(res.error || "Failed to onboard staff.");
      }
    });
  };

  const inputCls = "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  const deptColors: Record<string, string> = {
    Mathematics: "text-blue-300 bg-blue-950/60 border-blue-800/40",
    Science: "text-emerald-300 bg-emerald-950/60 border-emerald-800/40",
    English: "text-yellow-300 bg-yellow-950/60 border-yellow-800/40",
    Administration: "text-purple-300 bg-purple-950/60 border-purple-800/40",
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-emerald-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-emerald-400" /> Staff & Teacher Directory
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${staff.length} staff members`} · Manage onboarding, assignments, and departments.
          </p>
        </div>
        <button
          onClick={() => setShowDrawer(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" /> Onboard Staff
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or ID..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500" />
        </div>
        <div className="relative">
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-xl pl-3 pr-8 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 appearance-none">
            <option value="all">All Departments</option>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
        <span className="text-xs text-slate-500">{filtered.length} results</span>
      </div>

      {/* Staff Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 text-center py-16 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-emerald-400" />
            Loading staff records...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-3 text-center py-16 text-slate-400">
            <UserCheck className="w-10 h-10 mx-auto mb-3 opacity-20" />
            No staff found. Onboard your first team member!
          </div>
        ) : (
          filtered.map((s) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-lg hover:border-emerald-800/50 hover:shadow-emerald-950/30 transition-all group">
              <div className="flex items-start gap-3 mb-4">
                <div className="w-11 h-11 rounded-xl bg-emerald-900/50 flex items-center justify-center text-emerald-300 font-extrabold text-lg flex-shrink-0 border border-emerald-800/40">
                  {s.user.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-white text-sm truncate">{s.user.name}</p>
                  <p className="text-[11px] text-emerald-400 font-mono font-semibold">{s.staffId}</p>
                  <span className={`inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${s.user.role === "ADMIN" ? "text-purple-300 bg-purple-950/60 border-purple-800/40" : "text-sky-300 bg-sky-950/60 border-sky-800/40"}`}>
                    {s.user.role}
                  </span>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-2 text-slate-400">
                  <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{s.user.email}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <Building2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${deptColors[s.department] || "text-slate-300 bg-slate-800 border-slate-700"}`}>
                    {s.department}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-slate-400">
                  <BadgeCheck className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>{s.designation}</span>
                </div>
                {s.specialization && (
                  <div className="flex items-center gap-2 text-slate-400">
                    <BookOpen className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>{s.specialization}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-slate-500">
                  <Calendar className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Joined {new Date(s.dateOfJoining).toLocaleDateString("en-US", { month: "short", year: "numeric" })}</span>
                </div>
                {s.classManaged && (
                  <div className="mt-2 pt-2 border-t border-slate-800 text-[11px] text-indigo-400 font-semibold">
                    Class Teacher: {s.classManaged.name}
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Onboard Staff Drawer */}
      <AnimatePresence>
        {showDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 260 }}
              className="w-full max-w-md bg-slate-900 border-l border-slate-800 p-6 flex flex-col overflow-y-auto"
            >
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-slate-800">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-emerald-400" /> Onboard Staff Member
                </h2>
                <button onClick={() => setShowDrawer(false)} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4 flex-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name *</label>
                  <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Dr. Sarah Williams" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address *</label>
                  <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="sarah.williams@ssms.edu" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Password (required, min 8 characters)</label>
                  <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Leave blank for default" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Role *</label>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as any })} className={inputCls}>
                    <option value="TEACHER">Teacher</option>
                    <option value="ADMIN">Admin Staff</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Department *</label>
                    <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className={inputCls}>
                      {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Designation *</label>
                    <select value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className={inputCls}>
                      {DESIGNATIONS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Date of Joining *</label>
                  <input type="date" required value={form.dateOfJoining} onChange={(e) => setForm({ ...form, dateOfJoining: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Qualifications</label>
                  <input type="text" value={form.qualifications} onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
                    placeholder="e.g. M.Sc. Mathematics, B.Ed" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Specialization</label>
                  <input type="text" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    placeholder="e.g. Calculus & Statistics" className={inputCls} />
                </div>

                <button type="submit" disabled={isPending}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-xs shadow-lg shadow-emerald-600/30 mt-4 transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
                  {isPending ? <><Loader2 className="w-4 h-4 animate-spin" /> Onboarding...</> : "Save & Onboard Staff"}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
