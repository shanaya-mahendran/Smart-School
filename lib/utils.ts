import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Format currency
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

// Calculate Grade Letter and GPA points based on percentage marks
export function calculateGradeAndGPA(marksObtained: number, maxMarks: number = 100): {
  grade: string;
  gpa: number;
} {
  const percentage = (marksObtained / maxMarks) * 100;

  if (percentage >= 90) return { grade: "A+", gpa: 4.0 };
  if (percentage >= 80) return { grade: "A", gpa: 4.0 };
  if (percentage >= 70) return { grade: "B", gpa: 3.0 };
  if (percentage >= 60) return { grade: "C", gpa: 2.0 };
  if (percentage >= 50) return { grade: "D", gpa: 1.0 };
  return { grade: "F", gpa: 0.0 };
}

// Generate unique invoice number
export function generateInvoiceNumber(sequence: number): string {
  const year = new Date().getFullYear();
  const padded = String(sequence).padStart(5, "0");
  return `INV-${year}-${padded}`;
}

// Generate unique staff employee ID
export function generateStaffId(sequence: number): string {
  const year = new Date().getFullYear();
  const padded = String(sequence).padStart(3, "0");
  return `EMP-${year}-${padded}`;
}
