"use client";

import React, { useState } from "react";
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
  const [mobileOpen, setMobileOpen] = useState(false);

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
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-40 transform transition-transform duration-200 md:static md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Sidebar role={activeRole} onNavigate={() => setMobileOpen(false)} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header userRole={activeRole} userName={activeName} onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
