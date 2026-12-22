"use client";

import React, { useState, useEffect, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DollarSign, Plus, Filter, CreditCard, Search, X, Loader2, CheckCircle2, AlertCircle, FileText, Calendar } from "lucide-react";
import toast from "react-hot-toast";
import { getInvoices, generateClassInvoices, recordPayment } from "@/actions/invoices";
import { getAllClasses } from "@/actions/timetable";
import { formatCurrency } from "@/lib/utils";

type Invoice = {
  id: string;
  invoiceNumber: string;
  totalAmount: number;
  discount: number;
  status: "PAID" | "UNPAID" | "OVERDUE" | "PARTIALLY_PAID";
  issueDate: string;
  dueDate: string;
  student: {
    id: string;
    user: { name: string; email: string };
    class?: { name: string } | null;
  };
  payments: { amountPaid: number }[];
};

type ClassOpt = { id: string; name: string };

const STATUS_BADGES: Record<string, string> = {
  PAID: "text-emerald-400 bg-emerald-950/80 border-emerald-800/40",
  UNPAID: "text-amber-400 bg-amber-950/80 border-amber-800/40",
  OVERDUE: "text-rose-400 bg-rose-950/80 border-rose-800/40",
  PARTIALLY_PAID: "text-sky-400 bg-sky-950/80 border-sky-800/40",
};

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);

  const [isPending, startTransition] = useTransition();

  // Generate Invoices Form
  const [generateClassId, setGenerateClassId] = useState("");
  const [generateDueDate, setGenerateDueDate] = useState("2026-09-30");

  // Record Payment Form
  const [paymentAmount, setPaymentAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentTxn, setPaymentTxn] = useState("");

  const loadInvoices = async () => {
    setLoading(true);
    const res = await getInvoices(statusFilter);
    if (res.success) setInvoices(res.data as any);
    setLoading(false);
  };

  useEffect(() => {
    getAllClasses().then((res) => {
      if (res.success) setClasses(res.data as any);
    });
  }, []);

  useEffect(() => {
    loadInvoices();
  }, [statusFilter]);

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!generateClassId) return toast.error("Please select a class.");
    startTransition(async () => {
      const res = await generateClassInvoices(generateClassId, generateDueDate);
      if (res.success) {
        toast.success(res.message || "Invoices generated successfully!");
        setShowGenerateModal(false);
        loadInvoices();
      } else {
        toast.error(res.error || "Failed to generate invoices.");
      }
    });
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    startTransition(async () => {
      const res = await recordPayment({
        invoiceId: selectedInvoice.id,
        amountPaid: Number(paymentAmount),
        method: paymentMethod as any,
        transactionId: paymentTxn || undefined,
        receivedBy: "Admin",
      });
      if (res.success) {
        toast.success(res.message || "Payment recorded!");
        setShowPaymentModal(false);
        setSelectedInvoice(null);
        loadInvoices();
      } else {
        toast.error(res.error || "Failed to record payment.");
      }
    });
  };

  const filteredInvoices = invoices.filter(
    (inv) =>
      inv.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      inv.student.user.name.toLowerCase().includes(search.toLowerCase())
  );

  const inputCls =
    "w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-purple-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-purple-400" /> Fee Invoices & Payment Ledger
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {loading ? "Loading..." : `${invoices.length} invoices registered`} · Bulk invoice generator & offline payment logger.
          </p>
        </div>
        <button
          onClick={() => setShowGenerateModal(true)}
          className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-lg shadow-purple-600/30 flex items-center gap-2 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4" /> Generate Class Invoices
        </button>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {["ALL", "UNPAID", "PAID", "OVERDUE"].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                statusFilter === st
                  ? "bg-purple-950 text-purple-300 border-purple-700/50"
                  : "bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice or student..."
            className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="p-4">Invoice #</th>
                <th className="p-4">Student</th>
                <th className="p-4">Class</th>
                <th className="p-4">Due Date</th>
                <th className="p-4">Total Amount</th>
                <th className="p-4">Scholarship Discount</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-purple-400" />
                  </td>
                </tr>
              ) : filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-20" />
                    No invoices found. Generate invoices for a class!
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4 font-mono font-bold text-indigo-400">{inv.invoiceNumber}</td>
                    <td className="p-4 font-semibold text-white">{inv.student.user.name}</td>
                    <td className="p-4 text-slate-400">{inv.student.class?.name || "Unassigned"}</td>
                    <td className="p-4 text-slate-400">
                      {new Date(inv.dueDate).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="p-4 font-bold text-white">{formatCurrency(inv.totalAmount)}</td>
                    <td className="p-4 text-emerald-400">-{formatCurrency(inv.discount)}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${STATUS_BADGES[inv.status] || ""}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {inv.status !== "PAID" && (
                        <button
                          onClick={() => {
                            setSelectedInvoice(inv);
                            setPaymentAmount(inv.totalAmount);
                            setShowPaymentModal(true);
                          }}
                          className="inline-flex items-center gap-1 text-xs bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/50 px-3 py-1.5 rounded-lg transition-colors mr-2"
                        >
                          <CreditCard className="w-3.5 h-3.5" /> Record Payment
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Class Invoices Modal */}
      <AnimatePresence>
        {showGenerateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-purple-400" /> Generate Class Invoices
                </h3>
                <button onClick={() => setShowGenerateModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleGenerateSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Target Class *</label>
                  <select
                    value={generateClassId}
                    onChange={(e) => setGenerateClassId(e.target.value)}
                    className={inputCls}
                    required
                  >
                    <option value="">— Select Class —</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Due Date *</label>
                  <input
                    type="date"
                    required
                    value={generateDueDate}
                    onChange={(e) => setGenerateDueDate(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowGenerateModal(false)}
                    className="bg-slate-800 text-slate-300 text-xs px-4 py-2 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2 rounded-xl flex items-center gap-2"
                  >
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Generate Invoices"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Record Payment Modal */}
      <AnimatePresence>
        {showPaymentModal && selectedInvoice && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-emerald-400" /> Record Offline Payment
                </h3>
                <button onClick={() => setShowPaymentModal(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs space-y-1">
                <p className="text-slate-400">Invoice: <span className="text-indigo-400 font-mono font-bold">{selectedInvoice.invoiceNumber}</span></p>
                <p className="text-slate-400">Student: <span className="text-white font-bold">{selectedInvoice.student.user.name}</span></p>
                <p className="text-slate-400">Total Amount: <span className="text-white font-bold">{formatCurrency(selectedInvoice.totalAmount)}</span></p>
              </div>

              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Amount Received ($) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Payment Method *</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className={inputCls}
                  >
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="ONLINE">Online Portal</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Transaction Ref / Cheque #</label>
                  <input
                    type="text"
                    value={paymentTxn}
                    onChange={(e) => setPaymentTxn(e.target.value)}
                    placeholder="e.g. TXN-994812"
                    className={inputCls}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPaymentModal(false)}
                    className="bg-slate-800 text-slate-300 text-xs px-4 py-2 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs px-5 py-2 rounded-xl flex items-center gap-2"
                  >
                    {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Payment"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
