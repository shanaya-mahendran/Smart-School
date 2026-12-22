# Project Proposal: Smart School Management System (SSMS) v1.0

## Executive Summary
**Project Title:** Smart School Management System (SSMS)  
**Version:** 1.0  
**Estimated Timeline:** 4 Weeks (Sprint 1: Core Operations & DB, Sprint 2: Academic, Finance & Reports)  
**Target Audience:** Educational institutions seeking an end-to-end digital administrative & academic platform.

---

## 1. Problem Statement
Educational institutions frequently suffer from operational inefficiencies caused by fragmented legacy spreadsheets, manual paper attendance logs, physical fee receipts, and isolated grade books. These non-integrated processes result in:
- High operational overhead and human error during mark/fee calculations.
- Poor communication and visibility between school administration, teachers, students, and parents.
- Lack of real-time insights into attendance trends, fee collection targets, and academic performance metrics.

---

## 2. Solution Overview
The **Smart School Management System (SSMS)** is a high-performance, responsive web application engineered to centralize all school workflows into a unified, secure, role-based platform. Built using Next.js 14 App Router, TypeScript, Tailwind CSS, Prisma ORM, and Supabase, SSMS offers tailored user interfaces for **Admin**, **Teacher**, **Student**, and **Parent** roles.

---

## 3. Scope Definition

### In-Scope (Phase 1 Deliverables)
1. **Authentication & Role-Based Access Control (RBAC):**
   - Custom session login with bcrypt password hashing, HMAC-signed HTTP-only cookies, and role-based middleware route guards.
   - Protected routes and strict permission enforcement across Admin, Teacher, Student, and Parent roles.
2. **Student & Staff Management:**
   - Full enrollment & onboarding workflows for students and teachers.
   - Printable student ID cards with embedded photos, demographic details, and auto-generated QR/barcodes.
   - Student attendance tracking (Present, Absent, Late) with historical calendar heatmaps.
3. **Academic & Examination Management:**
   - Class timetable creator with grid visualization.
   - Subject-wise exam creation (Quiz, Mid-Term, Final) and batch mark entry.
   - Automatic GPA calculation using standardized grade thresholds (A+ to F).
   - Bulk grade promotion tool (e.g., Grade 1 to Grade 2 promotion).
   - Printable PDF report cards for students and parents.
4. **Fee & Financial Operations:**
   - Class-based fee structure definitions (Tuition, Transport, Lab, Library).
   - Automated bulk invoice generation for enrolled students.
   - Merit and need-based scholarship deduction workflows.
   - Invoice payment tracking (Paid, Unpaid, Overdue status management).
5. **Interactive Dashboards & Analytics:**
   - Analytical visual dashboard with Recharts (Enrollment trends, fee collection vs targets, attendance breakdown).
   - Micro-interactions and animated page transitions powered by Framer Motion.

### Out-of-Scope (Future Enhancements - v2.0)
- Native mobile applications (iOS/Android) — web platform is fully responsive / PWA capable.
- Biometric hardware integration for staff/student attendance.
- Multi-tenancy (multiple distinct school organizations on a single deployment).
- SMS/WhatsApp API integrations (Email-only notifications for v1.0).

---

## 4. Implementation Schedule (4-Week Sprint Plan)

| Sprint | Focus Area | Deliverables |
|---|---|---|
| **Sprint 1 (Weeks 1-2)** | **Foundation & Core Management** | DB Schema, signed cookie auth & role guards, Admin/Teacher/Student/Parent Dashboard layouts, Student Enrollment, Staff Onboarding, ID Card generation, Attendance module. |
| **Sprint 2 (Weeks 3-4)** | **Academics, Finance & Polish** | Timetable Grid, Exam & Marks Entry, GPA Engine, Grade Promotion action, Fee Structure, Invoice Bulk Engine, PDF Report Cards, Financial Dashboards, Testing & Documentation. |
