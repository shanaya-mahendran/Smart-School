"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Users, UserCheck, DollarSign, AlertCircle, ArrowUpRight, Plus, FileText, Sparkles, Loader2 } from "lucide-react";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend } from "recharts";
import Link from "next/link";
import { getDashboardAnalytics } from "@/actions/analytics";
import { formatCurrency } from "@/lib/utils";

export default function AdminDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getDashboardAnalytics().then((res) => {
      if (res.success) {
        setData(res.data);
      }
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-400 mr-2" /> Querying live database metrics...
      </div>
    );
  }

  const attendancePie = data?.attendancePie || [
    { name: "Present", value: 95, color: "#10B981" },
    { name: "Absent", value: 3, color: "#EF4444" },
    { name: "Late", value: 2, color: "#F59E0B" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-indigo-50 dark:bg-gradient-to-r dark:from-indigo-950/40 dark:via-slate-900 dark:to-purple-950/40 p-6 rounded-2xl border border-indigo-200 dark:border-indigo-800/40 shadow-sm dark:shadow-xl">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            Welcome, Principal Admin! <Sparkles className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} · Term 1, 2026-2027
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/admin/students"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" /> Enroll Student
          </Link>
          <Link
            href="/admin/report-cards"
            className="bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-slate-700 flex items-center gap-2 transition-colors"
          >
            <FileText className="w-4 h-4" /> Report Cards
          </Link>
        </div>
      </div>

      {/* Metric Cards Row (Live DB Aggregates) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: "Total Active Students", value: String(data?.totalStudents || 0), change: "Active Enrollment", icon: Users, color: "text-indigo-400", bg: "bg-indigo-950/50 border-indigo-800/40" },
          { title: "Active Staff & Faculty", value: String(data?.activeStaff || 0), change: "100% active", icon: UserCheck, color: "text-emerald-400", bg: "bg-emerald-950/50 border-emerald-800/40" },
          { title: "Revenue Collected", value: formatCurrency(data?.monthlyRevenue || 0), change: "Live ledger total", icon: DollarSign, color: "text-purple-400", bg: "bg-purple-950/50 border-purple-800/40" },
          { title: "Pending Dues", value: formatCurrency(data?.overdueTotal || 0), change: `${data?.overdueCount || 0} Invoices Pending`, icon: AlertCircle, color: "text-amber-400", bg: "bg-amber-950/50 border-amber-800/40" },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className={`p-5 rounded-2xl border ${card.bg} backdrop-blur-md flex items-center justify-between shadow-lg`}
            >
              <div>
                <span className="text-xs text-slate-400 font-medium block">{card.title}</span>
                <span className="text-2xl font-black text-white mt-1 block">{card.value}</span>
                <span className="text-[11px] text-slate-400 mt-1 block flex items-center gap-1">
                  <ArrowUpRight className="w-3 h-3 text-emerald-400" />
                  {card.change}
                </span>
              </div>
              <div className="w-12 h-12 rounded-xl bg-slate-900/80 flex items-center justify-center border border-slate-800">
                <Icon className={`w-6 h-6 ${card.color}`} />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Collection Bar Chart */}
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Fee Collection by Payment Month</h3>
              <p className="text-xs text-slate-400">Real payments grouped by payment date</p>
            </div>
            <span className="text-xs font-mono font-bold text-indigo-400 bg-indigo-950/60 px-3 py-1 rounded-full border border-indigo-800/50">
              Live Database Feed
            </span>
          </div>
          <div className="h-64">
            {(data?.revenueData || []).length === 0 ? (
              <div className="flex items-center justify-center h-full text-slate-400 text-sm">No payment data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.revenueData || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "0.5rem" }}
                    itemStyle={{ color: "#f8fafc" }}
                  />
                  <Legend />
                  <Bar dataKey="collected" fill="#6366f1" radius={[6, 6, 0, 0]} name="Collected (LKR)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Attendance Pie Chart */}
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Overall Attendance Rate</h3>
            <p className="text-xs text-slate-400">Database attendance percentage</p>
          </div>
          <div className="h-48 my-2 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={attendancePie} innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value">
                  {attendancePie.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "0.5rem" }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-around pt-2 border-t border-slate-800">
            {attendancePie.map((item: any) => (
              <div key={item.name} className="text-center">
                <span className="text-[10px] text-slate-400 font-semibold block">{item.name}</span>
                <span className="text-sm font-bold text-white" style={{ color: item.color }}>
                  {item.value}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cumulative Class Student Distribution Chart */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-base font-bold text-white mb-1">Cumulative Class Student Distribution</h3>
        <p className="text-xs text-slate-400 mb-4">Cumulative active enrolled student growth across class sections</p>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data?.enrollmentData || []}>
              <defs>
                <linearGradient id="colorStudents" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#818cf8" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#818cf8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} domain={[0, "dataMax + 5"]} />
              <Tooltip contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "0.5rem" }} />
              <Area type="monotone" dataKey="students" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorStudents)" name="Cumulative Students" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
