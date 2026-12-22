"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Loader2, Play, CheckCircle2, Send, Plus, RefreshCw } from "lucide-react";
import toast from "react-hot-toast";
import {
  getTimetableSetup,
  ensureWeekConfig,
  saveRoom,
  saveSubjectRequirement,
  saveTeacherAssignment,
  saveTeacherWorkload,
  saveTeacherAvailability,
  saveCombinedClass,
  createDraftVersion,
  createDraftFromPublished,
  getVersionForAdmin,
  validateVersion,
  generateDraft,
  moveLesson,
  approveVersion,
  publishVersion,
  getPublishedClassTimetable,
  getPublishedTeacherTimetable,
} from "@/actions/timetable";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

function dayName(index: number) {
  return DAYS[index] || `Day ${index + 1}`;
}

export default function AdminTimetablePage() {
  const [setup, setSetup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedVersionId, setSelectedVersionId] = useState("");
  const [version, setVersion] = useState<any>(null);
  const [validation, setValidation] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [term, setTerm] = useState("Term 1 2027");
  const [roomForm, setRoomForm] = useState<{ name: string; type: "CLASSROOM" | "LAB" | "COMPUTER" | "GROUND" | "OTHER" }>({ name: "", type: "CLASSROOM" });
  const [reqForm, setReqForm] = useState({ classId: "", subjectId: "", periodsPerWeek: 4, doublePeriods: 0, preferredEarly: false, requiredRoomType: "" });
  const [assignForm, setAssignForm] = useState({ teacherId: "", classId: "", subjectId: "" });
  const [workForm, setWorkForm] = useState({ teacherId: "", maxPeriodsPerWeek: 30, maxConsecutivePeriods: 4 });
  const [unavailableForm, setUnavailableForm] = useState({ teacherId: "", dayIndex: 0, periodIndex: 0 });
  const [combinedForm, setCombinedForm] = useState({ name: "", subjectId: "", teacherId: "", periodsPerWeek: 2, doublePeriods: 0, classIds: [] as string[] });
  const [moveForm, setMoveForm] = useState({ lessonId: "", dayIndex: 0, periodIndex: 0 });
  const [classId, setClassId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [publishedClass, setPublishedClass] = useState<any>(null);
  const [publishedTeacher, setPublishedTeacher] = useState<any>(null);

  const loadSetup = async () => {
    setLoading(true);
    const res = await getTimetableSetup();
    if (res.success) {
      const data = res.data as any;
      setSetup(data);
      if (!classId && data.classes[0]) setClassId(data.classes[0].id);
      if (!teacherId && data.staff[0]) setTeacherId(data.staff[0].id);
      if (!reqForm.classId && data.classes[0]) setReqForm((f) => ({ ...f, classId: data.classes[0].id }));
      if (!reqForm.subjectId && data.subjects[0]) setReqForm((f) => ({ ...f, subjectId: data.subjects[0].id }));
    } else toast.error((res as any).error || "Could not load timetable setup.");
    setLoading(false);
  };

  useEffect(() => {
    loadSetup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshVersion = async (id: string) => {
    if (!id) {
      setVersion(null);
      return;
    }
    const res = await getVersionForAdmin(id);
    if (res.success) {
      setVersion(res.data);
      setValidation(null);
      setMoveForm({ lessonId: (res.data as any).lessons[0]?.id || "", dayIndex: 0, periodIndex: 0 });
    } else toast.error((res as any).error || "Could not load version.");
  };

  useEffect(() => {
    if (selectedVersionId) refreshVersion(selectedVersionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedVersionId]);

  const run = async (fn: () => Promise<any>, okMessage: string) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res?.success) {
        toast.success(res.message || okMessage);
        await loadSetup();
        if (selectedVersionId) await refreshVersion(selectedVersionId);
        return res;
      }
      toast.error(res?.error || "Action failed.");
      if (res?.issues) setValidation({ ok: false, precheck: [], conflicts: res.issues, missing: [], workload: [] });
      return res;
    } finally {
      setBusy(false);
    }
  };

  const handleValidate = async () => {
    if (!selectedVersionId) return;
    const res = await validateVersion(selectedVersionId);
    if (res.success) {
      setValidation(res.data);
      if ((res.data as any).ok) toast.success("Draft passes all hard rules.");
      else toast.error("Draft has issues. See the review panel.");
    } else toast.error((res as any).error || "Validation failed.");
  };

  const week = setup?.weeks?.[0];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading timetable setup...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900 p-6 rounded-2xl border border-slate-800">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-400" /> Timetable Builder
          </h1>
          <p className="text-xs text-slate-400 mt-1">Draft, validate, approve, publish, and download class and teacher timetables.</p>
        </div>
        <div className="flex gap-2 items-center">
          <input value={term} onChange={(e) => setTerm(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white" placeholder="Term" />
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => ensureWeekConfig(term), "Week setup ready.")}
            className="px-3 py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Ensure week
          </button>
        </div>
      </div>

      {week && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 text-xs text-slate-300">
          <div className="font-bold text-white mb-2">Week setup: {week.name} ({week.term}) — {week.daysPerWeek} days x {week.periodsPerDay} periods</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1">
            {week.periods.filter((p: any) => p.dayIndex === 0).map((p: any) => (
              <div key={p.id} className="bg-slate-950 border border-slate-800 rounded-lg p-2">
                <div className="font-bold text-slate-200">P{p.periodIndex + 1}</div>
                <div>{p.startTime}-{p.endTime}</div>
                <div className="text-indigo-400">{p.type}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Rooms</h2>
          <div className="flex gap-2">
            <input value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} placeholder="Room name" className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white" />
            <select value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value as any })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              {["CLASSROOM", "LAB", "COMPUTER", "GROUND", "OTHER"].map((t) => <option key={t}>{t}</option>)}
            </select>
            <button type="button" disabled={busy} onClick={() => run(() => saveRoom(roomForm), "Room saved.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Add</button>
          </div>
          <div className="text-xs text-slate-400">{setup.rooms.map((r: any) => `${r.name} (${r.type})`).join(", ") || "No rooms yet."}</div>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Subject requirement</h2>
          <div className="grid grid-cols-2 gap-2">
            <select value={reqForm.classId} onChange={(e) => setReqForm({ ...reqForm, classId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              {setup.classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={reqForm.subjectId} onChange={(e) => setReqForm({ ...reqForm, subjectId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              {setup.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input type="number" min={1} value={reqForm.periodsPerWeek} onChange={(e) => setReqForm({ ...reqForm, periodsPerWeek: Number(e.target.value) })} placeholder="Periods" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <input type="number" min={0} value={reqForm.doublePeriods} onChange={(e) => setReqForm({ ...reqForm, doublePeriods: Number(e.target.value) })} placeholder="Doubles" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <select value={reqForm.requiredRoomType} onChange={(e) => setReqForm({ ...reqForm, requiredRoomType: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Any room</option>
              {["CLASSROOM", "LAB", "COMPUTER", "GROUND", "OTHER"].map((t) => <option key={t}>{t}</option>)}
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={reqForm.preferredEarly} onChange={(e) => setReqForm({ ...reqForm, preferredEarly: e.target.checked })} /> Prefer early</label>
          </div>
          <button type="button" disabled={busy} onClick={() => run(() => saveSubjectRequirement({ ...reqForm, requiredRoomType: (reqForm.requiredRoomType || null) as any }), "Requirement saved.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Save requirement</button>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Teacher assignment and workload</h2>
          <div className="grid grid-cols-3 gap-2">
            <select value={assignForm.teacherId} onChange={(e) => setAssignForm({ ...assignForm, teacherId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Teacher</option>
              {setup.staff.map((s: any) => <option key={s.id} value={s.id}>{s.user?.name}</option>)}
            </select>
            <select value={assignForm.classId} onChange={(e) => setAssignForm({ ...assignForm, classId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Class</option>
              {setup.classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={assignForm.subjectId} onChange={(e) => setAssignForm({ ...assignForm, subjectId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Subject</option>
              {setup.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button type="button" disabled={busy} onClick={() => run(() => saveTeacherAssignment(assignForm), "Teacher assigned.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Assign teacher</button>
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800">
            <select value={workForm.teacherId} onChange={(e) => setWorkForm({ ...workForm, teacherId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Teacher</option>
              {setup.staff.map((s: any) => <option key={s.id} value={s.id}>{s.user?.name}</option>)}
            </select>
            <input type="number" value={workForm.maxPeriodsPerWeek} onChange={(e) => setWorkForm({ ...workForm, maxPeriodsPerWeek: Number(e.target.value) })} placeholder="Max/week" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <input type="number" value={workForm.maxConsecutivePeriods} onChange={(e) => setWorkForm({ ...workForm, maxConsecutivePeriods: Number(e.target.value) })} placeholder="Max run" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
          </div>
          <button type="button" disabled={busy} onClick={() => run(() => saveTeacherWorkload(workForm), "Workload saved.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Save workload</button>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-white">Part-time availability and combined class</h2>
          <div className="grid grid-cols-4 gap-2">
            <select value={unavailableForm.teacherId} onChange={(e) => setUnavailableForm({ ...unavailableForm, teacherId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Teacher</option>
              {setup.staff.map((s: any) => <option key={s.id} value={s.id}>{s.user?.name}</option>)}
            </select>
            <select value={unavailableForm.dayIndex} onChange={(e) => setUnavailableForm({ ...unavailableForm, dayIndex: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
            </select>
            <input type="number" min={0} max={7} value={unavailableForm.periodIndex} onChange={(e) => setUnavailableForm({ ...unavailableForm, periodIndex: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <button type="button" disabled={busy} onClick={() => run(() => saveTeacherAvailability({ teacherId: unavailableForm.teacherId, entries: [{ dayIndex: unavailableForm.dayIndex, periodIndex: unavailableForm.periodIndex, available: false }] }), "Availability saved.")} className="px-2 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Block</button>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
            <input value={combinedForm.name} onChange={(e) => setCombinedForm({ ...combinedForm, name: e.target.value })} placeholder="Combined name" className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <select value={combinedForm.teacherId} onChange={(e) => setCombinedForm({ ...combinedForm, teacherId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Teacher</option>
              {setup.staff.map((s: any) => <option key={s.id} value={s.id}>{s.user?.name}</option>)}
            </select>
            <select value={combinedForm.subjectId} onChange={(e) => setCombinedForm({ ...combinedForm, subjectId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              <option value="">Subject</option>
              {setup.subjects.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input type="number" min={1} value={combinedForm.periodsPerWeek} onChange={(e) => setCombinedForm({ ...combinedForm, periodsPerWeek: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
            <select multiple value={combinedForm.classIds} onChange={(e) => setCombinedForm({ ...combinedForm, classIds: Array.from(e.target.selectedOptions).map((o) => o.value) })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
              {setup.classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <button type="button" disabled={busy} onClick={() => run(() => saveCombinedClass(combinedForm), "Combined class saved.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Save combined class</button>
        </div>
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Versions</h2>
          <div className="flex gap-2">
            <button type="button" disabled={busy || !week} onClick={() => run(() => createDraftVersion({ term, weekConfigId: week.id }), "Draft created.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">New draft</button>
            {version?.status === "PUBLISHED" && (
              <button type="button" disabled={busy} onClick={() => run(() => createDraftFromPublished(version.id), "New draft created from published version.")} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold">Edit as new draft</button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {setup.versions.map((v: any) => (
            <button key={v.id} type="button" onClick={() => setSelectedVersionId(v.id)} className={`px-3 py-2 rounded-lg text-xs font-bold border ${selectedVersionId === v.id ? "bg-indigo-600 text-white border-indigo-500" : "bg-slate-950 text-slate-300 border-slate-800"}`}>
              {v.term} v{v.versionNumber} — {v.status} ({v._count.lessons} lessons)
            </button>
          ))}
        </div>
        {version && (
          <div className="space-y-3">
            <div className="text-xs text-slate-300">
              Selected: <strong className="text-white">{version.term} version {version.versionNumber}</strong> — {version.status}, lock {version.lockVersion}. {version.label || ""}
            </div>
            <div className="flex flex-wrap gap-2">
              {version.status === "DRAFT" && (
                <>
                  <button type="button" disabled={busy} onClick={() => run(() => generateDraft(version.id, version.lockVersion), "Draft generated.")} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><Play className="w-3 h-3" /> Generate</button>
                  <button type="button" disabled={busy} onClick={handleValidate} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1"><RefreshCw className="w-3 h-3" /> Validate</button>
                  <button type="button" disabled={busy} onClick={() => run(() => approveVersion(version.id, version.lockVersion), "Version approved.")} className="px-3 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                </>
              )}
              {version.status === "APPROVED" && (
                <button type="button" disabled={busy} onClick={() => run(() => publishVersion(version.id, version.lockVersion), "Version published.")} className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"><Send className="w-3 h-3" /> Publish</button>
              )}
              {version.importIssues && Array.isArray(version.importIssues) && version.importIssues.length > 0 && (
                <div className="w-full text-xs text-amber-300 bg-amber-950/40 border border-amber-800 rounded-lg p-3">
                  <strong>Unmapped legacy rows ({version.importIssues.length}):</strong>
                  <ul className="list-disc ml-4 mt-1">
                    {version.importIssues.map((i: any) => <li key={i.legacyId}>{i.className || i.classId}: {i.subjectName} {i.dayOfWeek} {i.startTime}-{i.endTime} — {i.issues.join(" ")}</li>)}
                  </ul>
                </div>
              )}
            </div>

            {validation && (
              <div className={`text-xs rounded-lg p-3 border ${validation.ok ? "bg-emerald-950/40 border-emerald-800 text-emerald-200" : "bg-rose-950/40 border-rose-800 text-rose-200"}`}>
                <div className="font-bold mb-1">{validation.ok ? "Validation passed." : "Validation issues:"}</div>
                {!validation.ok && (
                  <ul className="list-disc ml-4 space-y-0.5">
                    {[...(validation.precheck || []), ...(validation.conflicts || []), ...(validation.missing || []), ...(validation.workload || [])].map((i: any, idx: number) => <li key={idx}>{i.message}</li>)}
                  </ul>
                )}
              </div>
            )}

            {version.status === "DRAFT" && version.lessons.length > 0 && (
              <div className="border border-slate-800 rounded-xl p-3">
                <h3 className="text-xs font-bold text-white mb-2">Move a lesson (hard rules still apply)</h3>
                <div className="flex flex-wrap gap-2">
                  <select value={moveForm.lessonId} onChange={(e) => setMoveForm({ ...moveForm, lessonId: e.target.value })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
                    {version.lessons.map((l: any) => <option key={l.id} value={l.id}>{l.subject?.name || l.rawSubjectName} — {l.teacher?.user?.name} — {l.classes.map((c: any) => setup.classes.find((x: any) => x.id === c.classId)?.name).join("+")} — {dayName(l.dayIndex)} P{l.periodIndex + 1}</option>)}
                  </select>
                  <select value={moveForm.dayIndex} onChange={(e) => setMoveForm({ ...moveForm, dayIndex: Number(e.target.value) })} className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
                    {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
                  </select>
                  <input type="number" min={0} max={7} value={moveForm.periodIndex} onChange={(e) => setMoveForm({ ...moveForm, periodIndex: Number(e.target.value) })} className="w-20 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white" />
                  <button type="button" disabled={busy} onClick={() => run(() => moveLesson(version.id, moveForm.lessonId, { dayIndex: moveForm.dayIndex, periodIndex: moveForm.periodIndex }, version.lockVersion), "Lesson moved.")} className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Move</button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr><th className="p-2">Subject</th><th className="p-2">Teacher</th><th className="p-2">Class(es)</th><th className="p-2">Day</th><th className="p-2">Period</th><th className="p-2">Room</th><th className="p-2">Length</th></tr>
                </thead>
                <tbody>
                  {version.lessons.map((l: any) => (
                    <tr key={l.id} className="border-b border-slate-800/50 text-slate-300">
                      <td className="p-2 text-white">{l.subject?.name || l.rawSubjectName || "Unmapped"}</td>
                      <td className="p-2">{l.teacher?.user?.name}</td>
                      <td className="p-2">{l.classes.map((c: any) => setup.classes.find((x: any) => x.id === c.classId)?.name || c.classId).join(", ")}</td>
                      <td className="p-2">{dayName(l.dayIndex)}</td>
                      <td className="p-2">{l.periodIndex + 1}</td>
                      <td className="p-2">{l.room?.name || "—"}</td>
                      <td className="p-2">{l.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
        <h2 className="text-sm font-bold text-white">Published timetable views and PDFs</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex gap-2">
              <select value={classId} onChange={(e) => setClassId(e.target.value)} className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
                {setup.classes.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <button type="button" onClick={async () => { const res = await getPublishedClassTimetable(classId); if (res.success) setPublishedClass(res.data); else toast.error((res as any).error || "No published timetable."); }} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold">View class</button>
              <a href={`/api/timetable/class/${classId}/pdf`} className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold">Class PDF</a>
            </div>
            {publishedClass && (
              <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="font-bold text-white">{publishedClass.snapshot.term} — version {publishedClass.snapshot.versionNumber}</div>
                {publishedClass.snapshot.lessons.map((l: any) => <div key={l.id}>{dayName(l.dayIndex)} P{l.periodIndex + 1}{l.length === 2 ? "-" + (l.periodIndex + 2) : ""}: {l.subjectName} — {l.teacherName} {l.roomName ? `(${l.roomName})` : ""}</div>)}
              </div>
            )}
          </div>
          <div className="space-y-2">
            <div className="flex gap-2">
              <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white">
                {setup.staff.map((s: any) => <option key={s.id} value={s.id}>{s.user?.name}</option>)}
              </select>
              <button type="button" onClick={async () => { const res = await getPublishedTeacherTimetable(teacherId); if (res.success) setPublishedTeacher(res.data); else toast.error((res as any).error || "No published timetable."); }} className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 text-xs font-bold">View teacher</button>
              <a href={`/api/timetable/teacher/${teacherId}/pdf`} className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-bold">Teacher PDF</a>
            </div>
            {publishedTeacher && (
              <div className="text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-3">
                <div className="font-bold text-white">{publishedTeacher.snapshot.term} — version {publishedTeacher.snapshot.versionNumber}</div>
                {publishedTeacher.snapshot.lessons.map((l: any) => <div key={l.id}>{dayName(l.dayIndex)} P{l.periodIndex + 1}{l.length === 2 ? "-" + (l.periodIndex + 2) : ""}: {l.subjectName} — {l.classNames.join(" + ")} {l.roomName ? `(${l.roomName})` : ""}</div>)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
