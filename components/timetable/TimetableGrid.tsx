"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, User, BookOpen, Plus, Trash2 } from "lucide-react";

export interface TimetableSlotData {
  id: string;
  dayOfWeek: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string;
  teacherId: string;
}

interface TimetableGridProps {
  classNameTitle: string;
  slots: TimetableSlotData[];
  isAdminOrTeacher?: boolean;
  onAddSlotClick?: (day: string, time: string) => void;
  onDeleteSlotClick?: (slotId: string) => void;
}

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
const TIME_SLOTS = [
  "08:00 AM",
  "09:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "01:00 PM",
  "02:00 PM",
];

const SUBJECT_COLORS: Record<string, string> = {
  Mathematics: "bg-indigo-900/60 text-indigo-200 border-indigo-700/50",
  Physics: "bg-purple-900/60 text-purple-200 border-purple-700/50",
  Chemistry: "bg-cyan-900/60 text-cyan-200 border-cyan-700/50",
  English: "bg-amber-900/60 text-amber-200 border-amber-700/50",
  Biology: "bg-emerald-900/60 text-emerald-200 border-emerald-700/50",
  History: "bg-rose-900/60 text-rose-200 border-rose-700/50",
  Computer: "bg-blue-900/60 text-blue-200 border-blue-700/50",
  Default: "bg-slate-800/80 text-slate-200 border-slate-700",
};

/**
 * Deliverable 5c: Timetable UI Component
 * Visual 5-day x 7-slot schedule grid with Framer Motion animations
 */
export function TimetableGrid({
  classNameTitle,
  slots,
  isAdminOrTeacher = false,
  onAddSlotClick,
  onDeleteSlotClick,
}: TimetableGridProps) {
  const [selectedDayMobile, setSelectedDayMobile] = useState<string>("MONDAY");

  const getSlot = (day: string, time: string) => {
    return slots.find((s) => s.dayOfWeek === day && s.startTime === time);
  };

  const getColorClass = (subject: string) => {
    for (const key of Object.keys(SUBJECT_COLORS)) {
      if (subject.toLowerCase().includes(key.toLowerCase())) {
        return SUBJECT_COLORS[key];
      }
    }
    return SUBJECT_COLORS.Default;
  };

  return (
    <div className="w-full bg-slate-900/90 border border-slate-800 rounded-xl p-4 sm:p-6 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-800">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Calendar className="w-6 h-6 text-indigo-400" />
            Class Schedule: {classNameTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Weekly academic schedule and teacher assignments
          </p>
        </div>

        {/* Mobile Day Selector Tabs */}
        <div className="flex sm:hidden overflow-x-auto gap-2 pb-2">
          {DAYS.map((day) => (
            <button
              key={day}
              onClick={() => setSelectedDayMobile(day)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                selectedDayMobile === day
                  ? "bg-indigo-600 text-white shadow-lg"
                  : "bg-slate-800 text-slate-400 hover:bg-slate-700"
              }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop Grid Layout (5 Days x 7 Slots) */}
      <div className="hidden sm:block overflow-x-auto">
        <div className="min-w-[768px]">
          {/* Days Header Row */}
          <div className="grid grid-cols-6 gap-3 mb-3 text-center">
            <div className="p-3 text-xs font-bold text-slate-400 uppercase tracking-wider bg-slate-950/60 rounded-lg flex items-center justify-center gap-1">
              <Clock className="w-4 h-4 text-slate-500" /> Time Slot
            </div>
            {DAYS.map((day) => (
              <div
                key={day}
                className="p-3 text-xs font-bold text-indigo-300 uppercase tracking-wider bg-slate-950/80 border border-slate-800 rounded-lg"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Time Slot Rows */}
          <div className="space-y-3">
            {TIME_SLOTS.map((time, idx) => (
              <div key={time} className="grid grid-cols-6 gap-3">
                {/* Time Indicator */}
                <div className="p-3 bg-slate-950/40 border border-slate-800/80 rounded-xl text-slate-400 text-xs font-semibold flex flex-col justify-center items-center">
                  <span>{time}</span>
                </div>

                {/* Day Columns */}
                {DAYS.map((day) => {
                  const slot = getSlot(day, time);
                  return (
                    <div key={`${day}-${time}`} className="relative min-h-[90px]">
                      <AnimatePresence mode="wait">
                        {slot ? (
                          <motion.div
                            key={slot.id}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.2 }}
                            className={`group relative h-full p-3 rounded-xl border ${getColorClass(
                              slot.subjectName
                            )} flex flex-col justify-between shadow-md hover:shadow-xl transition-all`}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-sm tracking-wide flex items-center gap-1.5">
                                  <BookOpen className="w-3.5 h-3.5 opacity-80" />
                                  {slot.subjectName}
                                </span>
                                {isAdminOrTeacher && onDeleteSlotClick && (
                                  <button
                                    onClick={() => onDeleteSlotClick(slot.id)}
                                    className="opacity-0 group-hover:opacity-100 text-rose-400 hover:text-rose-200 transition-opacity p-1"
                                    title="Delete slot"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                              <p className="text-xs mt-1.5 opacity-85 flex items-center gap-1">
                                <User className="w-3 h-3" />
                                {slot.teacherName}
                              </p>
                            </div>
                            <span className="text-[10px] opacity-70 mt-2 block font-mono">
                              {slot.startTime} - {slot.endTime}
                            </span>
                          </motion.div>
                        ) : (
                          <div
                            onClick={() => isAdminOrTeacher && onAddSlotClick?.(day, time)}
                            className={`h-full min-h-[90px] border border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl flex items-center justify-center transition-colors ${
                              isAdminOrTeacher ? "cursor-pointer hover:bg-indigo-950/20" : ""
                            }`}
                          >
                            {isAdminOrTeacher && (
                              <Plus className="w-4 h-4 text-slate-600 hover:text-indigo-400" />
                            )}
                          </div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Card List View */}
      <div className="block sm:hidden space-y-3">
        <h3 className="text-sm font-bold text-indigo-400 uppercase tracking-wider mb-2">
          {selectedDayMobile} Schedule
        </h3>
        {TIME_SLOTS.map((time) => {
          const slot = getSlot(selectedDayMobile, time);
          return (
            <div key={time} className="flex items-center gap-3">
              <span className="text-xs font-mono text-slate-500 w-16 shrink-0">{time}</span>
              {slot ? (
                <motion.div
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`flex-1 p-3 rounded-lg border ${getColorClass(
                    slot.subjectName
                  )} flex items-center justify-between`}
                >
                  <div>
                    <span className="font-bold text-sm block">{slot.subjectName}</span>
                    <span className="text-xs opacity-80 flex items-center gap-1 mt-0.5">
                      <User className="w-3 h-3" /> {slot.teacherName}
                    </span>
                  </div>
                  <span className="text-[10px] opacity-70 font-mono">
                    {slot.startTime} - {slot.endTime}
                  </span>
                </motion.div>
              ) : (
                <div className="flex-1 p-3 border border-dashed border-slate-800 rounded-lg text-xs text-slate-600 italic">
                  Free Period
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
