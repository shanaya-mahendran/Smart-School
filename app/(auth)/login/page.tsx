"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { GraduationCap, Shield, User, Lock, ArrowRight, Loader2, ChevronDown } from "lucide-react";
import toast from "react-hot-toast";
import { loginUser } from "@/actions/auth";

const SAMPLE_TEACHERS = [
  { name: "Dr. Alan Turing (Math & CS)", email: "alan.turing@ssms.edu" },
  { name: "Prof. Richard Feynman (Physics)", email: "richard.feynman@ssms.edu" },
];

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<"ADMIN" | "TEACHER" | "STUDENT" | "PARENT">("ADMIN");
  const [email, setEmail] = useState("admin@ssms.edu");
  const [password, setPassword] = useState("Admin123!");
  const [loading, setLoading] = useState(false);

  const handleRoleSelect = (r: "ADMIN" | "TEACHER" | "STUDENT" | "PARENT") => {
    setRole(r);
    if (r === "ADMIN") {
      setEmail("admin@ssms.edu");
      setPassword("Admin123!");
    } else if (r === "TEACHER") {
      setEmail("alan.turing@ssms.edu");
      setPassword("Teacher123!");
    } else if (r === "STUDENT") {
      setEmail("alice.johnson@ssms.edu");
      setPassword("Student123!");
    } else {
      setEmail("robert.johnson@ssms.edu");
      setPassword("Parent123!");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await loginUser(email, password);

      if (res.success && res.user) {
        const userRole = res.user.role || role;
        toast.success(`Welcome back, ${res.user.name}!`);

        if (userRole === "ADMIN") router.push("/admin");
        else if (userRole === "TEACHER") router.push("/teacher");
        else if (userRole === "STUDENT") router.push("/student");
        else if (userRole === "PARENT") router.push("/parent");
        else router.push("/admin");
      } else {
        toast.error(res.error || "Invalid email or password.");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to authenticate.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-8 shadow-2xl backdrop-blur-xl relative z-10"
      >
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 mx-auto flex items-center justify-center shadow-xl shadow-indigo-500/20 mb-4">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">SmartSchool Management</h1>
          <p className="text-xs text-slate-400 mt-1">Sign in to your institutional portal</p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950/80 border border-slate-800 rounded-xl mb-6">
          {(["ADMIN", "TEACHER", "STUDENT", "PARENT"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => handleRoleSelect(r)}
              className={`py-1.5 text-[10px] font-extrabold rounded-lg tracking-wider transition-all ${
                role === r
                  ? "bg-indigo-600 text-white shadow-md"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Teacher Quick Selector dropdown */}
        {role === "TEACHER" && (
          <div className="mb-4 p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Select Teacher Account</span>
            <div className="relative">
              <select
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 appearance-none cursor-pointer"
              >
                {SAMPLE_TEACHERS.map((t) => (
                  <option key={t.email} value={t.email}>
                    {t.name} ({t.email})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <p className="text-[10px] text-slate-500 italic mt-1">Or type any onboarded teacher email below.</p>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Email Address</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@ssms.edu"
                className="w-full bg-slate-950/90 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950/90 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold py-3 px-4 rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
              </>
            ) : (
              <>
                Sign In as {role} <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Footer info */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500 flex items-center justify-center gap-1">
            <Shield className="w-3 h-3 text-indigo-400" /> Protected by signed session cookies & role guards
          </p>
        </div>
      </motion.div>
    </div>
  );
}
