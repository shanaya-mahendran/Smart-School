import React from "react";
import path from "node:path";
import { Document, Page, Text, View, StyleSheet, Font } from "@react-pdf/renderer";
import type { TimetableSnapshot } from "@/lib/timetable/snapshot";

Font.register({
  family: "NotoSansSinhala",
  src: path.join(process.cwd(), "public/fonts/NotoSansSinhala-Regular.ttf"),
});
Font.register({
  family: "NotoSansTamil",
  src: path.join(process.cwd(), "public/fonts/NotoSansTamil-Regular.ttf"),
});

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica", color: "#0F172A" },
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 2 },
  sub: { fontSize: 10, marginBottom: 2 },
  meta: { fontSize: 9, color: "#475569", marginBottom: 12 },
  day: { marginBottom: 10, borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 4 },
  dayHeader: { backgroundColor: "#E2E8F0", padding: 5, fontWeight: "bold", fontSize: 10 },
  row: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#E2E8F0", padding: 4 },
  time: { width: 105, color: "#334155" },
  subject: { width: 110, fontWeight: "bold" },
  detail: { flex: 1 },
  free: { color: "#64748B", fontStyle: "italic" },
});

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function fontFor(text: string) {
  if (/[\u0D80-\u0DFF]/.test(text)) return "NotoSansSinhala";
  if (/[\u0B80-\u0BFF]/.test(text)) return "NotoSansTamil";
  return "Helvetica";
}

function TriText({ text }: { text: string }) {
  return <Text style={{ fontFamily: fontFor(text) }}>{text}</Text>;
}

export function TimetableDocument({
  snapshot,
  title,
  subtitle,
  view,
}: {
  snapshot: TimetableSnapshot;
  title: string;
  subtitle: string;
  view: "class" | "teacher";
}) {
  const days = Array.from({ length: snapshot.daysPerWeek }, (_, i) => i);
  return (
    <Document title={`${title} - ${snapshot.term} v${snapshot.versionNumber}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>කාලසටහන</Text>
        <Text style={styles.sub}>நேர அட்டவணை</Text>
        <Text style={styles.meta}>
          {subtitle} | {snapshot.term} | Version {snapshot.versionNumber} | Published {new Date(snapshot.publishedAt).toDateString()}
        </Text>
        {days.map((dayIndex) => {
          const dayPeriods = snapshot.periods.filter((p) => p.dayIndex === dayIndex).sort((a, b) => a.periodIndex - b.periodIndex);
          return (
            <View key={dayIndex} style={styles.day} wrap={false}>
              <Text style={styles.dayHeader}>{DAYS[dayIndex] || `Day ${dayIndex + 1}`}</Text>
              {dayPeriods.map((p) => {
                if (p.type !== "LESSON") {
                  return (
                    <View key={p.periodIndex} style={styles.row}>
                      <Text style={styles.time}>{p.startTime} - {p.endTime}</Text>
                      <Text style={styles.free}>{p.type} {p.label || ""}</Text>
                    </View>
                  );
                }
                const lesson = snapshot.lessons.find(
                  (l) => l.dayIndex === dayIndex && p.periodIndex >= l.periodIndex && p.periodIndex < l.periodIndex + l.length
                );
                return (
                  <View key={p.periodIndex} style={styles.row}>
                    <Text style={styles.time}>{p.startTime} - {p.endTime}</Text>
                    {lesson ? (
                      <>
                        <View style={styles.subject}><TriText text={lesson.subjectName} /></View>
                        <View style={styles.detail}>
                          <TriText text={lesson.teacherName} />
                          <TriText text={` ${lesson.classNames.join(" + ")}${lesson.roomName ? ` | ${lesson.roomName}` : ""}${lesson.length === 2 ? " | DOUBLE" : ""}`} />
                        </View>
                      </>
                    ) : (
                      <Text style={styles.free}>{view === "teacher" ? "Free period" : "—"}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          );
        })}
        <Text style={styles.meta}>This PDF is generated from the published snapshot. It does not change when setup data changes later.</Text>
      </Page>
    </Document>
  );
}
