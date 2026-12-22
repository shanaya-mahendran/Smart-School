"use client";

import React, { useEffect, useState } from "react";
import { Search, Bell, Shield, User, Menu, Sun, Moon, Monitor } from "lucide-react";

interface HeaderProps {
  userRole?: string;
  userName?: string;
  onMenuClick?: () => void;
}

export function Header({ userRole = "ADMIN", userName = "Principal Admin", onMenuClick }: HeaderProps) {
  const [theme, setTheme] = useState<"light" | "dark" | "system">("system");

  const applyTheme = (next: "light" | "dark" | "system") => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    const resolved = next === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : next;
    root.classList.add(resolved);
    root.style.colorScheme = resolved;
  };

  useEffect(() => {
    const saved = (localStorage.getItem("theme") as "light" | "dark" | "system") || "system";
    setTheme(saved);
    applyTheme(saved);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if ((localStorage.getItem("theme") as "light" | "dark" | "system") === "system" || !localStorage.getItem("theme")) {
        applyTheme("system");
      }
    };
    media.addEventListener?.("change", onChange);
    return () => media.removeEventListener?.("change", onChange);
  }, []);

  const changeTheme = (next: "light" | "dark" | "system") => {
    setTheme(next);
    localStorage.setItem("theme", next);
    applyTheme(next);
  };

  return (
    <header className="h-16 bg-slate-900/80 border-b border-slate-800 px-6 flex items-center justify-between backdrop-blur-md sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 transition-colors"
          aria-label="Open menu"
        >
          <Menu className="w-4 h-4" />
        </button>
        {/* Search Bar */}
        <div className="relative w-72 hidden sm:block">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search students, staff, invoices..."
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl pl-9 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
          />
        </div>
      </div>

      {/* User Controls */}
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1 bg-slate-800/60 rounded-xl p-1">
          <button
            type="button"
            onClick={() => changeTheme("light")}
            className={`p-1.5 rounded-lg transition-colors ${theme === "light" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
            aria-label="Light theme"
            aria-pressed={theme === "light"}
            title="Light theme"
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => changeTheme("dark")}
            className={`p-1.5 rounded-lg transition-colors ${theme === "dark" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
            aria-label="Dark theme"
            aria-pressed={theme === "dark"}
            title="Dark theme"
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => changeTheme("system")}
            className={`p-1.5 rounded-lg transition-colors ${theme === "system" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-slate-200"}`}
            aria-label="System theme"
            aria-pressed={theme === "system"}
            title="System theme"
          >
            <Monitor className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Notification Bell */}
        <button
          className="relative p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 transition-colors"
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
        </button>

        {/* User Info & Role Badge */}
        <div className="flex items-center gap-3 pl-2 border-l border-slate-800">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xs shadow-md">
            {userName.charAt(0)}
          </div>
          <div className="text-left">
            <h4 className="text-xs font-bold text-white leading-tight">{userName}</h4>
            <span className="inline-flex items-center gap-1 text-[10px] text-indigo-400 font-semibold uppercase tracking-wider">
              <Shield className="w-2.5 h-2.5" />
              {userRole}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
