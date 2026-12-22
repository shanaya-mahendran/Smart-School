"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";

interface DashboardShellProps {
  children: React.ReactNode;
  initialUser?: {
    name: string;
    email: string;
    role: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
  } | null;
}

export function DashboardShell({ children, initialUser }: DashboardShellProps) {
  const pathname = usePathname();

  // Determine active role dynamically from URL path or session
  let activeRole: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT" = "ADMIN";
  let activeName = initialUser?.name || "Principal Admin";

  if (pathname.startsWith("/teacher")) {
    activeRole = "TEACHER";
    activeName = initialUser?.role === "TEACHER" ? initialUser.name : "Faculty Teacher";
  } else if (pathname.startsWith("/student")) {
    activeRole = "STUDENT";
    activeName = initialUser?.role === "STUDENT" ? initialUser.name : "Alice Johnson";
  } else if (pathname.startsWith("/parent")) {
    activeRole = "PARENT";
    activeName = initialUser?.role === "PARENT" ? initialUser.name : "Robert Johnson";
  } else if (pathname.startsWith("/admin")) {
    activeRole = "ADMIN";
    activeName = initialUser?.name || "Principal Admin";
  }

  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden">
      {/* Dynamic Sidebar based on current portal path */}
      <Sidebar role={activeRole} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header userRole={activeRole} userName={activeName} />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
