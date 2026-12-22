import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 30,
    backgroundColor: "#FFFFFF",
    fontFamily: "Helvetica",
  },
  header: {
    textAlign: "center",
    marginBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: "#4F46E5",
    paddingBottom: 10,
  },
  schoolTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1E293B",
  },
  subTitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },
  studentMetaGrid: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
    padding: 10,
    backgroundColor: "#F8FAFC",
    borderRadius: 4,
  },
  metaText: {
    fontSize: 10,
    color: "#334155",
    marginBottom: 2,
  },
  table: {
    display: "flex",
    flexDirection: "column",
    width: "100%",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    marginBottom: 20,
  },
  tableHeader: {
    display: "flex",
    flexDirection: "row",
    backgroundColor: "#EEF2FF",
    borderBottomWidth: 1,
    borderBottomColor: "#CBD5E1",
    padding: 6,
  },
  tableRow: {
    display: "flex",
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    padding: 6,
  },
  colSubject: { width: "40%", fontSize: 10, fontWeight: "bold" },
  colMarks: { width: "20%", fontSize: 10, textAlign: "center" },
  colGrade: { width: "20%", fontSize: 10, textAlign: "center", fontWeight: "bold" },
  colRemark: { width: "20%", fontSize: 10 },
  summaryBox: {
    padding: 10,
    backgroundColor: "#F1F5F9",
    borderRadius: 4,
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  summaryText: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#0F172A",
  },
  signSection: {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 40,
  },
  signLine: {
    width: 150,
    borderTopWidth: 1,
    borderTopColor: "#94A3B8",
    textAlign: "center",
    paddingTop: 4,
    fontSize: 9,
    color: "#475569",
  },
});

interface ReportCardProps {
  studentName: string;
  studentId?: string;
  className: string;
  academicYear: string;
  gpa: string | number;
  attendancePct: string;
  grades: Array<{
    subject: string;
    marksObtained: number;
    maxMarks: number;
    grade: string;
    remarks?: string;
  }>;
}

export const ReportCardDocument: React.FC<ReportCardProps> = ({
  studentName,
  studentId,
  className,
  academicYear,
  gpa,
  attendancePct,
  grades,
}) => (
  <Document>
    <Page size="A4" style={styles.page}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.schoolTitle}>SMART ACADEMY HIGH SCHOOL</Text>
        <Text style={styles.subTitle}>OFFICIAL ACADEMIC REPORT CARD — {academicYear}</Text>
      </View>

      {/* Student Details */}
      <View style={styles.studentMetaGrid}>
        <View>
          <Text style={styles.metaText}>Student Name: {studentName}</Text>
          {studentId ? <Text style={styles.metaText}>Student ID: {studentId}</Text> : null}
          <Text style={styles.metaText}>Class / Section: {className}</Text>
        </View>
        <View>
          <Text style={styles.metaText}>Cumulative GPA: {gpa} / 4.0</Text>
          <Text style={styles.metaText}>Attendance Rate: {attendancePct}</Text>
        </View>
      </View>

      {/* Subject Grades Table */}
      <View style={styles.table}>
        <View style={styles.tableHeader}>
          <Text style={styles.colSubject}>Subject</Text>
          <Text style={styles.colMarks}>Marks</Text>
          <Text style={styles.colGrade}>Grade</Text>
          <Text style={styles.colRemark}>Remarks</Text>
        </View>
        {grades.map((g, idx) => (
          <View key={idx} style={styles.tableRow}>
            <Text style={styles.colSubject}>{g.subject}</Text>
            <Text style={styles.colMarks}>{g.marksObtained} / {g.maxMarks}</Text>
            <Text style={styles.colGrade}>{g.grade}</Text>
            <Text style={styles.colRemark}>{g.remarks || "Good"}</Text>
          </View>
        ))}
      </View>

      {/* Summary Box */}
      <View style={styles.summaryBox}>
        <Text style={styles.summaryText}>OVERALL GPA: {gpa}</Text>
        <Text style={styles.summaryText}>ATTENDANCE: {attendancePct}</Text>
      </View>

      {/* Signature Section */}
      <View style={styles.signSection}>
        <View style={styles.signLine}>
          <Text>Class Teacher Signature</Text>
        </View>
        <View style={styles.signLine}>
          <Text>Principal Signature</Text>
        </View>
      </View>
    </Page>
  </Document>
);
