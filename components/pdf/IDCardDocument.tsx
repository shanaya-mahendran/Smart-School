import React from "react";
import { Document, Page, Text, View, StyleSheet, Image } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: {
    padding: 20,
    backgroundColor: "#FFFFFF",
    fontFamily: "Helvetica",
  },
  cardContainer: {
    width: 250,
    height: 155,
    borderWidth: 1.5,
    borderColor: "#4F46E5",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#F8FAFC",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  header: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#E2E8F0",
    paddingBottom: 4,
  },
  schoolName: {
    fontSize: 9,
    fontWeight: "bold",
    color: "#1E293B",
    textTransform: "uppercase",
  },
  cardTitle: {
    fontSize: 6,
    color: "#64748B",
    textTransform: "uppercase",
  },
  body: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#CBD5E1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  infoCol: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
  },
  name: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#0F172A",
  },
  subText: {
    fontSize: 7,
    color: "#475569",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
    paddingTop: 4,
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  barcode: {
    fontSize: 7,
    fontFamily: "Courier",
    color: "#334155",
  },
});

interface IDCardDocumentProps {
  studentName: string;
  studentId: string;
  className: string;
  guardianName?: string;
  guardianPhone?: string;
  emergencyContact?: string;
  photoUrl?: string;
}

export const IDCardDocument: React.FC<IDCardDocumentProps> = ({
  studentName,
  studentId,
  className,
  guardianName,
  guardianPhone,
  emergencyContact,
  photoUrl,
}) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <View style={styles.cardContainer}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.schoolName}>SMART ACADEMY HIGH</Text>
          <Text style={styles.cardTitle}>STUDENT ID</Text>
        </View>

        {/* Body */}
        <View style={styles.body}>
          {photoUrl ? (
            <Image src={photoUrl} style={{ width: 48, height: 48, borderRadius: 24 }} />
          ) : (
            <View style={styles.avatarPlaceholder} />
          )}

          <View style={styles.infoCol}>
            <Text style={styles.name}>{studentName}</Text>
            <Text style={styles.subText}>ID: {studentId}</Text>
            <Text style={styles.subText}>Class: {className}</Text>
            {guardianName ? <Text style={styles.subText}>Guardian: {guardianName}</Text> : null}
            <Text style={styles.subText}>Contact: {guardianPhone || emergencyContact || "N/A"}</Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.barcode}>||| | |||| | ||| {studentId}</Text>
          <Text style={{ fontSize: 6, color: "#64748B" }}>VALID 2026-2027</Text>
        </View>
      </View>
    </Page>
  </Document>
);
