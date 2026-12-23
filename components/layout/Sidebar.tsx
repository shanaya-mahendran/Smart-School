"use client";

import React, { useEffect, useRef, useState } from "react";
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
  onNavigate?: () => void;
}

type NavItem = { name: string; href: string; icon: any };
type NavGroup = { label: string; items: NavItem[] };

export function Sidebar({ role = "ADMIN", onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const navRef = useRef<HTMLElement>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector('[aria-current="location"], [aria-current="page"]');
    if (active) active.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.clear();
        window.sessionStorage.clear();
        if ("indexedDB" in window) {
          const databases = (indexedDB as any).databases ? await (indexedDB as any).databases() : [];
          for (const db of databases) {
            if (db?.name) indexedDB.deleteDatabase(db.name);
          }
        }
      }
    } catch (e) {
      // Ignore storage cleanup errors.
    }
    await logoutUser();
    router.replace("/login");
    router.refresh();
  };

  const adminGroups: NavGroup[] = [
    { label: "Overview", items: [{ name: "Dashboard", href: "/admin", icon: LayoutDashboard }] },
    {
      label: "People",
      items: [
        { name: "Class Registrar", href: "/admin/classes", icon: Building2 },
        { name: "Students", href: "/admin/students", icon: Users },
        { name: "Staff & Teachers", href: "/admin/staff", icon: UserCheck },
      ],
    },
    {
      label: "Academics",
      items: [
        { name: "Timetable Grid", href: "/admin/timetable", icon: Calendar },
        { name: "Attendance Logs", href: "/admin/attendance", icon: ClipboardList },
        { name: "Exams Registrar", href: "/admin/exams", icon: BookOpen },
        { name: "Enter Grades", href: "/admin/grades", icon: Award },
        { name: "Report Cards", href: "/admin/report-cards", icon: FileText },
        { name: "Module Assessment", href: "/admin/assessment", icon: ClipboardCheck },
      ],
    },
    {
      label: "Finance",
      items: [
        { name: "Fee Invoices", href: "/admin/invoices", icon: DollarSign },
        { name: "Fee Structure", href: "/admin/fee-structure", icon: Layers },
        { name: "Scholarships", href: "/admin/scholarships", icon: Award },
      ],
    },
    { label: "Communication", items: [{ name: "Notices", href: "/admin/notices", icon: Bell }] },
  ];

  const teacherGroups: NavGroup[] = [
    {
      label: "Teaching",
      items: [
        { name: "Teacher Portal", href: "/teacher", icon: LayoutDashboard },
        { name: "My Schedule", href: "/teacher/timetable", icon: Calendar },
        { name: "Mark Attendance", href: "/teacher/attendance", icon: ClipboardList },
        { name: "Enter Grades", href: "/teacher/grades", icon: BookOpen },
        { name: "Module Assessment", href: "/teacher/assessment", icon: ClipboardCheck },
      ],
    },
  ];

  const studentGroups: NavGroup[] = [
    {
      label: "My Learning",
      items: [
        { name: "Student Portal", href: "/student", icon: LayoutDashboard },
        { name: "My Schedule", href: "/student/timetable", icon: Calendar },
        { name: "My Grades & GPA", href: "/student/grades", icon: BookOpen },
        { name: "My Progress", href: "/student/progress", icon: TrendingUp },
      ],
    },
    { label: "School", items: [{ name: "Notices", href: "/student/notices", icon: Bell }, { name: "Fee Status", href: "/student/invoices", icon: DollarSign }] },
  ];

  const parentGroups: NavGroup[] = [
    {
      label: "My Child",
      items: [
        { name: "Parent Portal", href: "/parent", icon: LayoutDashboard },
        { name: "Child Attendance", href: "/parent/attendance", icon: ClipboardList },
        { name: "Child Report Card", href: "/parent/report-cards", icon: FileText },
        { name: "Child Progress", href: "/parent/progress", icon: TrendingUp },
      ],
    },
    { label: "School", items: [{ name: "Notices", href: "/parent/notices", icon: Bell }, { name: "Fee Invoices", href: "/parent/invoices", icon: DollarSign }] },
  ];

  const groups =
    role === "TEACHER"
      ? teacherGroups
      : role === "STUDENT"
      ? studentGroups
      : role === "PARENT"
      ? parentGroups
      : adminGroups;

  return (
    <aside className="h-full w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col p-4 shrink-0 shadow-xl overflow-hidden">
      <div className="shrink-0">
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
      </div>

      {/* Navigation Items */}
      <nav ref={navRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          {groups.map((group) => (
            <div key={group.label}>
              <p className="px-3.5 mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const isActive = pathname === item.href;
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? "text-white bg-indigo-600/90 shadow-md shadow-indigo-600/20"
                          : "text-slate-400 hover:text-slate-200 hover:bg-black/5 dark:hover:bg-white/5"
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
              </div>
            </div>
          ))}
        </nav>

      {/* Footer / User Profile summary */}
      <div className="shrink-0 pt-4 border-t border-slate-800">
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
