"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { logoutUser } from "@/actions/auth";
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  UserCheck,
  Calendar,
  ClipboardList,
  BookOpen,
  DollarSign,
  Award,
  LogOut,
  FileText,
  Layers,
  Building2,
  ClipboardCheck,
  Bell,
  TrendingUp,
} from "lucide-react";

interface SidebarProps {
  role?: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
}

export function Sidebar({ role = "ADMIN" }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    await logoutUser();
    router.replace("/login");
    router.refresh();
  };

  const adminNav = [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { name: "Class Registrar", href: "/admin/classes", icon: Building2 },
    { name: "Students", href: "/admin/students", icon: Users },
    { name: "Staff & Teachers", href: "/admin/staff", icon: UserCheck },
    { name: "Timetable Grid", href: "/admin/timetable", icon: Calendar },
    { name: "Attendance Logs", href: "/admin/attendance", icon: ClipboardList },
    { name: "Exams Registrar", href: "/admin/exams", icon: BookOpen },
    { name: "Enter Grades", href: "/admin/grades", icon: Award },
    { name: "Fee Invoices", href: "/admin/invoices", icon: DollarSign },
    { name: "Fee Structure", href: "/admin/fee-structure", icon: Layers },
    { name: "Scholarships", href: "/admin/scholarships", icon: Award },
    { name: "Report Cards", href: "/admin/report-cards", icon: FileText },
    { name: "Module Assessment", href: "/admin/assessment", icon: ClipboardCheck },
    { name: "Notices", href: "/admin/notices", icon: Bell },
  ];

  const teacherNav = [
    { name: "Teacher Portal", href: "/teacher", icon: LayoutDashboard },
    { name: "My Schedule", href: "/teacher/timetable", icon: Calendar },
    { name: "Mark Attendance", href: "/teacher/attendance", icon: ClipboardList },
    { name: "Enter Grades", href: "/teacher/grades", icon: BookOpen },
    { name: "Module Assessment", href: "/teacher/assessment", icon: ClipboardCheck },
  ];

  const studentNav = [
    { name: "Student Portal", href: "/student", icon: LayoutDashboard },
    { name: "My Schedule", href: "/student/timetable", icon: Calendar },
    { name: "My Grades & GPA", href: "/student/grades", icon: BookOpen },
    { name: "My Progress", href: "/student/progress", icon: TrendingUp },
    { name: "Notices", href: "/student/notices", icon: Bell },
    { name: "Fee Status", href: "/student/invoices", icon: DollarSign },
  ];

  const parentNav = [
    { name: "Parent Portal", href: "/parent", icon: LayoutDashboard },
    { name: "Child Attendance", href: "/parent/attendance", icon: ClipboardList },
    { name: "Child Report Card", href: "/parent/report-cards", icon: FileText },
    { name: "Child Progress", href: "/parent/progress", icon: TrendingUp },
    { name: "Notices", href: "/parent/notices", icon: Bell },
    { name: "Fee Invoices", href: "/parent/invoices", icon: DollarSign },
  ];

  const navItems =
    role === "TEACHER"
      ? teacherNav
      : role === "STUDENT"
      ? studentNav
      : role === "PARENT"
      ? parentNav
      : adminNav;

  return (
    <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col justify-between p-4 shrink-0 shadow-xl">
      <div>
        {/* Brand Logo */}
        <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-extrabold text-base tracking-tight text-white leading-none">
              SmartSchool
            </h1>
            <span className="text-[10px] text-indigo-400 font-semibold tracking-wider uppercase">
              Management v1.0
            </span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "text-white bg-indigo-600/90 shadow-md shadow-indigo-600/20"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="activeSideNav"
                    className="absolute inset-0 bg-indigo-600 rounded-xl -z-10"
                    transition={{ type: "spring", stiffness: 350, damping: 30 }}
                  />
                )}
                <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400"}`} />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer / User Profile summary */}
      <div className="pt-4 border-t border-slate-800">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:bg-rose-950/30 transition-colors disabled:opacity-50"
        >
          <LogOut className="w-4 h-4" />
          <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
        </button>
      </div>
    </aside>
  );
}
