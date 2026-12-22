# User Manual — Smart School Management System (SSMS)

Welcome to the **Smart School Management System (SSMS)**. This manual provides step-by-step instructions for key administrative tasks.

---

## 1. How an Admin Enrolls a New Student

### Step 1: Navigate to the Students Directory
1. Log into SSMS using your Administrator credentials (`admin@ssms.edu`).
2. On the left sidebar navigation, click on **Students**.

### Step 2: Open the Enrollment Form
1. At the top right of the Students directory page, click the **+ Enroll Student** button.
2. A slide-over panel will open with the enrollment form.

### Step 3: Enter Student & Guardian Details
1. **Full Name:** Enter the student's legal full name (e.g., `Alice Johnson`).
2. **Email:** Enter the student login email (e.g., `alice.johnson@ssms.edu`).
3. **Date of Birth & Gender:** Select the birth date from the calendar picker and select gender.
4. **Class Assignment:** Choose the target class section from the dropdown menu (e.g., `Grade 10 - A`).
5. **Guardian Information:** Provide Guardian Name (`Robert Johnson`), Guardian Phone number (`+1-555-0192`), and Emergency Contact details.

### Step 4: Submit & Verify
1. Click **Save & Enroll Student**.
2. The system atomically creates both the base User account and Student profile. A success toast notification will confirm enrollment, and Alice Johnson will appear in the student roster.

---

## 2. How an Admin Generates an Invoice for a Class

### Step 1: Define a Fee Structure (One-Time Setup)
1. On the left sidebar, click **Finance** -> **Fee Structures**.
2. Click **+ Add Fee Component**.
3. Select Class: `Grade 10 - A`, Fee Type: `TUITION`, Amount: `$500.00`, Due Day: `10th of every month`. Click **Save**.

### Step 2: Generate Class Invoices
1. Navigate to **Finance** -> **Invoices**.
2. Click the **Generate Class Invoices** button.
3. In the modal dialog:
   - Select Target Class: `Grade 10 - A`.
   - Select Due Date: `2026-09-10`.
   - Select Billing Term: `September 2026 Tuition`.
4. Click **Run Invoice Engine**.

### Step 3: Automated Invoice Calculation
- The system scans all active students in `Grade 10 - A`.
- It calculates the total fee ($500), automatically checks for any active scholarships (e.g., a $100 Merit Scholarship), applies the discount, and generates a unique invoice code (e.g., `INV-2026-00101`).

### Step 4: Recording Payment
1. When a payment is received, locate the student's invoice in the Invoice table.
2. Click **Record Payment**.
3. Enter `Amount Paid`, select `Payment Method` (Cash / Card / Online), and enter `Transaction ID`.
4. Click **Submit**. The invoice status immediately changes from `UNPAID` to `PAID`.

---

## 3. How a Teacher Marks Attendance & Enters Exam Marks

### Marking Daily Attendance:
1. Log in with Teacher credentials (`alan.turing@ssms.edu`).
2. Click **Attendance** from the sidebar.
3. Select your assigned Class and current Date.
4. Toggle status buttons (**Present / Absent / Late**) for each student on the roster.
5. Click **Submit Attendance**.

### Entering Marks:
1. Navigate to **Exams & Grades** -> **Grade Entry**.
2. Select Exam (e.g., `Mathematics Mid-Term`).
3. Enter numerical marks obtained for each student in the roster.
4. Click **Bulk Save Marks**. The system automatically computes grade letters (A+, A, B, etc.) and updates student GPAs.
