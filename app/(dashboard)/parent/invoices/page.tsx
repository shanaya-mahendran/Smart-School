"use client";

import React, { useState, useEffect } from "react";
import { DollarSign, Loader2, CheckCircle2 } from "lucide-react";
import { getLoggedInUserProfile } from "@/actions/auth";
import { getStudentInvoices } from "@/actions/fees";
import { getStudents } from "@/actions/students";
import { formatCurrency } from "@/lib/utils";

export default function ParentInvoicesPage() {
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLoggedInUserProfile().then(async (user) => {
      let targetChildId = "";
      if (user && user.role === "PARENT" && user.parentChildren?.length > 0) {
        targetChildId = user.parentChildren[0].student.id;
      } else {
        const res = await getStudents();
        if (res.success && (res.data as any).length > 0) {
          targetChildId = (res.data as any)[0].id;
        }
      }

      if (targetChildId) {
        const invRes = await getStudentInvoices(targetChildId);
        if (invRes.success) setInvoices(invRes.data as any);
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-purple-950/60 via-slate-900 to-indigo-950/60 p-6 rounded-2xl border border-purple-500/20 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-purple-400" /> Child Fee Invoices & Payment Receipts
          </h1>
          <p className="text-xs text-slate-400 mt-1">Review child fee invoices and payment status.</p>
        </div>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mr-2 text-purple-400" /> Loading fee invoices...
          </div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-16 text-slate-400">No invoices generated for your child yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
                <tr>
                  <th className="p-4">Invoice #</th>
                  <th className="p-4">Total Amount</th>
                  <th className="p-4">Scholarship Discount</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30">
                    <td className="p-4 font-mono font-bold text-indigo-400">{inv.invoiceNumber}</td>
                    <td className="p-4 font-bold text-white">{formatCurrency(inv.totalAmount)}</td>
                    <td className="p-4 text-emerald-400">-{formatCurrency(inv.discount)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${inv.status === "PAID" ? "text-emerald-400 bg-emerald-950/80 border-emerald-800/40" : "text-amber-400 bg-amber-950/80 border-amber-800/40"}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-4 text-slate-400">{new Date(inv.dueDate).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
