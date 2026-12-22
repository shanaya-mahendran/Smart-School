"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { UserCheck, Calendar, ClipboardList, BookOpen, Clock, ArrowRight, Loader2, ClipboardCheck } from "lucide-react";
import Link from "next/link";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getStaffList } from "@/actions/staff";
import { getTeacherTimetable } from "@/actions/timetable";

export default function TeacherPortalPage() {
  const [teacherUser, setTeacherUser] = useState<any>(null);
  const [staffRecord, setStaffRecord] = useState<any>(null);
  const [timetable, setTimetable] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      if (user && user.role === "TEACHER" && user.staffProfile) {
        setTeacherUser(user);
        setStaffRecord(user.staffProfile);
        const ttRes = await getTeacherTimetable(user.staffProfile.id);
        if (ttRes.success) setTimetable(ttRes.data as any);
      } else {
        // Fallback to first teacher if viewing directly
        const res = await getStaffList();
        if (res.success && (res.data as any).length > 0) {
          const firstTeacher = (res.data as any).find((s: any) => s.user.role === "TEACHER") || (res.data as any)[0];
          setTeacherUser(firstTeacher.user);
          setStaffRecord(firstTeacher);
          const ttRes = await getTeacherTimetable(firstTeacher.id);
          if (ttRes.success) setTimetable(ttRes.data as any);
        }
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-emerald-500/20 shadow-xl">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
            Welcome, {teacherUser ? teacherUser.name : "Teacher"}! <UserCheck className="w-5 h-5 text-emerald-400" />
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            Employee ID: <strong className="text-emerald-400 font-mono">{staffRecord?.staffId || "EMP-2026-001"}</strong> · Department: <strong className="text-emerald-400">{staffRecord?.department || "Mathematics"}</strong> · Designation: <strong className="text-slate-200">{staffRecord?.designation || "Senior Teacher"}</strong>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/teacher/attendance"
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          >
            <ClipboardList className="w-4 h-4" /> Mark Attendance
          </Link>
          <Link
            href="/teacher/assessment"
            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
          >
            <ClipboardCheck className="w-4 h-4" /> Module Assessment
          </Link>
        </div>
      </div>

      {/* Quick Action Tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: "Mark Daily Attendance", desc: "Select class & date to mark student presence", href: "/teacher/attendance", icon: ClipboardList, color: "text-emerald-400" },
          { title: "Module-Based Assessment", desc: "Record formative levels and summative scores", href: "/teacher/assessment", icon: ClipboardCheck, color: "text-indigo-400" },
          { title: "Enter Exam Grades", desc: "Batch input numerical marks & auto-calculate GPA", href: "/teacher/grades", icon: BookOpen, color: "text-purple-400" },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.title}
              href={item.href}
              className="p-5 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-lg hover:border-indigo-800/50 transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <Icon className={`w-6 h-6 ${item.color}`} />
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
                </div>
                <h3 className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors">{item.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Teacher Timetable Schedule */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Calendar className="w-5 h-5 text-indigo-400" /> My Teaching Schedule ({timetable.length} classes)
        </h2>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-indigo-400" /> Loading schedule...
          </div>
        ) : timetable.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No assigned classes in timetable yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {timetable.map((slot) => (
              <div key={slot.id} className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-indigo-400">{slot.dayOfWeek}</span>
                  <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {slot.startTime} - {slot.endTime}
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{slot.subjectName}</p>
                <p className="text-xs text-slate-400">Class: <strong className="text-slate-200">{slot.class.name}</strong></p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
