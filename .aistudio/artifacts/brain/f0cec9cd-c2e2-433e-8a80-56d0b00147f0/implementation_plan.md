# DevNixEdu School ERP & DevNix Pro Platform Overhaul Plan

A complete workflow, usability, data-integrity, and visual overhaul of the DevNixEdu multi-school ERP platform and DevNix Pro hub—connecting admissions, class-wise fees, live income/expenses, teacher assignments, attendance history, daily schedules, multi-channel notifications, branding stamps, and parent/student access into one cohesive experience.

---

## User Review & Critical Decisions

The following confirmed product decisions govern this implementation:

- **Shared Parent & Student Access**: The guardian email and portal password saved during student admission automatically enable sign-in for both the Parent Portal (with multi-child sibling switching) and the Student Portal.
- **Audit Logs & Delete Safety**: Audit Logs and Backups remain strictly limited to the Super Admin console and are removed from School Admin and all campus portals. Delete controls are hidden across School Admin workflows in favor of status controls (Active, On Leave, Withdrawn, Inactive) to prevent accidental record loss.
- **Automated Exam & Announcement Alerts**: Publishing an Examination Schedule or Announcement dispatches both in-app notification bell alerts and Gmail emails to relevant teachers, parents, and students.
- **Role Access Seat Cap & Clean Wording**: School Admin Role Access seats are capped at 5 co-admin/staff login accounts per school, and developer-oriented terminology (`OTP`, `Argon2`, `Supabase`, `Authentication`) is replaced with natural production wording (`Sign Up`, `Sign In`, `Verification Code`).
- **On-Campus Cash Fee Model & Database Schema Extension**: Fee payments follow an on-campus cash/manual collection model without third-party payment gateways. Backend validation and database constraints will be extended to support `Free` (Fee Waived) fee status, official school stamp image uploads, daily schedule break/dismissal timings, and per-user notification dismissals.

---

## 1. Overview & Core Concept

Every module inside a School Admin, Teacher, Staff, Parent, and Student portal should stay synchronized around the school's real classes created by its School Admin:

1. **Classes Drive Everything**: Removing all pre-filled dummy grade lists ensures every dropdown and filter (Admissions, Teachers, Attendance, Fees, Timetable, Exams, ID Cards, Certificates) shows only the real classes configured for that campus.
2. **One-Step Admission to Billing**: Setting fee rates once per class lets School Admin simply pick a class, mark payment status (`Paid`, `Pending`, or `Free`), and let the system automatically generate the fee record, printable invoice, and cash-collected income ledger entry.
3. **Clear Daily Operations**: Replacing rigid weekly timetable grids with a customizable Daily Period Schedule (including breaks and final dismissal time), adding date-selectable Attendance History, removing unused Homework modules, and displaying School Announcements directly inside Teacher and community portals make day-to-day school management effortless.

---

## 2. User Experience & Visual Design

### Visual Hierarchy & Interface Standards
- **Typography & Surface System**: Preserve the crisp high-contrast `#12151C` deep navy navigation chrome, `#F6F8FC` workspace canvas, `#0077F5` brand blue primary actions, single-elevation `1px` `#E2E8F2` hairline cards, and `tabular-nums` numeric alignment across all currency figures, attendance totals, timestamps, and exam scores.
- **Clean Production Copy**: Scrub technical backend phrasing across sign-up, verification, sign-in, sync banners, and settings (`Sign Up`, `Sign In`, `Verification Code` instead of `OTP`, `Syncing live school records`, and clean confirmation labels).
- **Zero Clutter & Single-Line Navigation**: Keep sidebar navigation, button groups, and table headers crisp and `whitespace-nowrap`, eliminate redundant decorative status badges/pills, and keep `devnixpro.com` branding strictly inside the DevNix Pro Company Hub, Super Admin console, public website, and the bottom corner of the downloaded School Profile Card.

### Module-by-Module Functional Redesign

1. **Dynamic Classes Only**:
   - Eliminate all hardcoded grade lists across dashboards, modals, and selectors.
   - Empty states guide School Admin directly to **Classes & Subjects** to add real campus classes, which immediately populate every dropdown across the workspace.

2. **Class-Wise Fee Setup, Auto-Billing & Paid/Pending/Free Status**:
   - **Class Fee Rates**: School Admin configures and edits monthly/tuition fee rates per class in a dedicated Class Fee Configuration table.
   - **Auto-Filled Admissions**: Adding a student auto-fills the class fee amount, lets the admin select `Paid`, `Pending`, or `Free` (Fee Waived — zero balance due), and automatically creates the student's Fee Record in the Fees module without double data entry.
   - **Class-Grouped Fees View**: Fees display clean class filter tabs (`All Classes` plus each school class), student payment status (`Paid`, `Pending`, `Free`), class-level totals, quick `Collect Fee` toggle, and one-click Fee Challan / Invoice PDF generation.

3. **Live Income & Expenses Synchronization**:
   - Collecting a student fee (`Paid` on admission or clicking `Collect / Mark Paid` on a pending record) automatically records a matching Fee Income entry in **Income & Expenses**, updating total revenue, net cashflow balance, and per-class/per-student ledger breakdowns in real time.

4. **Teacher-Class Linking & Portal Credentials**:
   - Adding or editing a Teacher presents multi-select checkboxes populated from the school's real classes plus optional class-teacher linkage, keeping Attendance, Classes, and Timetable synchronized.
   - Teachers receive Gmail login credentials (with School Admin password update support and Forgot Password verification code recovery).

5. **Daily Attendance & Attendance History**:
   - Daily Attendance displays a clean class selector (from real school classes), date picker, quick `Mark All Present / Absent` controls, and live present/absent percentages.
   - A companion **Attendance History** tab allows filtering any past date or class to review historical student-by-student attendance records and export/print registers.

6. **Daily Period Timetable with Break & Dismissal Timings**:
   - Replace the rigid `Mon–Sat × 6 Periods` matrix with a flexible **Daily Period Schedule**:
     - School Admin dynamically adds Period 1, 2, 3… with start/end times, class, subject, teacher, and room.
     - Dedicated **Break Time(s)** rows (e.g., Recess / Lunch Break with start–end times) and **School Dismissal / Off Time** banner clearly show when students finish for the day.
     - Automatically syncs to Teacher, Parent, and Student portals.

7. **Homework Removal, Exam Dates & Automated Notifications**:
   - Remove Homework menus, modals, tabs, and cards from School Admin, Teacher, Parent, and Student dashboards.
   - Exam Schedules include explicit exam start/end dates and subject schedule details.
   - Publishing an Exam Schedule or Announcement triggers both in-app notification bell alerts and Gmail emails to Teachers, Parents, and Students, and surfaces an **Announcements** panel directly in the Teacher dashboard.

8. **Shared Parent/Student Portals, Sibling Switcher & My Account**:
   - Saving a student with Parent Name, Parent Gmail, and portal password provisions/updates the linked account and automatically attaches all sibling students sharing that Parent Gmail.
   - Parents see a sibling switcher at the top of their portal to view each child's days present/absent, fee status & downloadable challans, exam report cards, timetable, and school notices.
   - Students can sign in via the Student portal tab using the shared Parent Gmail & password.
   - Add a **My Account** panel across all portals so any user can view their profile details and update their password securely.

9. **Class-Filtered ID Cards & Certificates**:
   - Group and filter Student PVC ID Cards and Certificates by real school class (`Class Filter`) so admins can print or batch-export an entire class in seconds.

10. **School Profile, Logo + Official Stamp Uploads & Downloadable Profile Card**:
    - Redesign **School Profile & Branding** into a structured two-column studio supporting uploads for both **School Logo** and **Official School Stamp** image (applied across Report Cards, Certificates, Fee Receipts, and ID Cards).
    - Add a **Download School Profile Card** generator (PNG/PDF) showcasing the school's logo, name, tagline, contact details, timings, registration number, and principal info, with a subtle `devnixpro.com` footer credit placed strictly in the bottom corner of that exported card.

11. **Upgraded DevNix Pro Company Hub**:
    - Refresh the layout and copy with verified **DevNix Pro** details (CEO **Malik Touqeer**, `info@devnixpro.com`, `+92 (320) 0662211`, Multan Road near Safari Garden in Abbasi Town, Lahore, Monday–Saturday 9:00 AM – 6:00 PM) and its 6 full-service divisions.

12. **Super Admin-Only Audit Logs, No School Admin Deletes & 5-Seat Role Access**:
    - Hide Audit Logs & Backups completely from School Admin and campus roles while keeping Super Admin security logs intact.
    - Remove Delete buttons across School Admin tables/cards (retaining Edit and status changes such as `Withdrawn` or `Suspended`).
    - Enforce a maximum of 5 co-admin/staff login accounts in **Users & Role Access** with clear seat usage (`X of 5 seats used`).

13. **Time-Range Reports (`1 Day`, `7 Days`, `1 Month`, `1 Year`)**:
    - Provide instant preset buttons (`1 Day`, `7 Days`, `1 Month`, `1 Year`) inside **Reports & Exports** that dynamically filter attendance summaries, fee receipts, income, and expenses before CSV/PDF export.

14. **Dismissible Notification Bell**:
    - Add a dismiss (`×`) action on every notification item plus a `Clear All` action in the top-bar bell popover, persisted so dismissed notices stay cleared across reloads until new alerts arrive.

---

## 3. Key Product Decisions & Trade-Offs

| Area | Chosen Approach | Rationale & Trade-Off |
| :--- | :--- | :--- |
| **Shared Family Login** | Single Parent email + password unlocks both Parent and Student portals | Avoids forcing young students to manage separate personal email accounts; families switch seamlessly across siblings. Assumes families consent to shared household credentials. |
| **Safe Record Lifecycle** | Remove Delete buttons in School Admin; rely on status toggles (`Withdrawn`, `Inactive`, `On Leave`, `Free`) | Prevents accidental deletion of linked fee ledgers, exam histories, or attendance logs while keeping historical reporting accurate. |
| **Daily Period Timetable** | Period-indexed daily schedule with break rows & dismissal time instead of a 42-cell weekly matrix | Matches how local campuses operate daily timings and breaks, making setup faster and far easier to read on mobile/desktop. |
| **Automated Email + In-App Alerts** | Dispatch Gmail notifications alongside in-app bell alerts on Exam & Announcement creation | Guarantees parents and teachers do not miss critical circulars even when signed out, while keeping dispatch batched cleanly on the server. |

---

## 4. Technical Architecture & Data Strategy

### High-Level System Architecture

```
+-------------------------------------------------------------------+
|                      Web Client Workspace                         |
|  Auth & Role Gate  |  Dynamic School Context  |  Print / Card PDF |
+-------------------------------------------------------------------+
            | REST API (JWT Bearer + Active School Context)
            v
+-------------------------------------------------------------------+
|                   Server API & Business Rules                     |
| - Admission Auto-Fee + Sibling Email Linking + Free Waiver        |
| - Paid Fee -> Automatic Income Ledger Synchronization             |
| - Daily Period Timetable & Break/Dismissal Settings               |
| - Historical Attendance Query & Time-Range Report Filtering       |
| - 5-Seat Co-Admin Enforcement & Non-Super-Admin Audit Guard       |
| - Gmail SMTP Dispatch (Credentials, Exams, Announcements)         |
+-------------------------------------------------------------------+
            | Service Role Client
            v
+-------------------------------------------------------------------+
|                    PostgreSQL & File Storage                      |
|  Schools, Brandings (+ Stamp & Dismissal), Classes, Fee Rates,    |
|  Students (Free/Paid/Pending), Attendance History, Exam Dates,    |
|  Daily Periods, Announcements, Dismissed Alerts, Audit Logs       |
+-------------------------------------------------------------------+
```

### Data Model & Migration Updates
1. **School Branding Extensions**: Add `stamp_url` (uploaded official school stamp image), `break_schedule` (JSON/structured break periods), and `dismissal_time` (school off time) to school branding configuration.
2. **Fee Waiver Status (`Free`)**: Extend student and fee record status constraints from `('Paid', 'Pending', 'Partial')` to `('Paid', 'Pending', 'Partial', 'Free')` so fee-waived students save cleanly in the database with `total_fee = 0` or full waiver discount and `due_amount = 0`.
3. **Daily Schedule Flexibility**: Extend timetable slot storage to support daily schedule entries (`day = 'Daily'` or ordered period slots with break indicator and start/end time ranges).
4. **Notification Dismissals**: Store dismissed notification identifiers per user/school (persisted cleanly via backend API + local state sync) so clicking `×` or `Clear All` persists across page refreshes.
5. **Sibling & Portal Account Linking**: Automatic upsert during student admission matches `guardian_email`, creates or updates the Parent/Student login credentials when supplied, appends the student ID to `linked_student_ids`, and permits login on both Parent and Student portal tabs.

### Core API & Client Synchronization
- **Student Creation (`POST /students`)**: Looks up class fee rate from `fee_structures` if not overridden, inserts student with `feeStatus` (`Paid` / `Pending` / `Free`), auto-inserts matching `fee_records` row, inserts an `incomes` row when `Paid`, and provisions/links sibling `users` + `school_memberships` when guardian email & password are provided.
- **Fee Payment (`POST /fees/:id/mark-paid`)**: Atomically marks the fee `Paid`, updates the student's `fee_status`, and records the corresponding `Fee Income` entry in `incomes` if not already logged.
- **Attendance History (`GET /attendance/students/history`)**: Supports filtering by `date`, `fromDate`, `toDate`, and `className` for historical audit and reporting.
- **Exam & Announcement Dispatch (`POST /examinations`, `POST /notifications`)**: Resolves recipient emails (`teachers`, `parents`, and active school members matching target audience/classes) and sends formatted Gmail emails asynchronously without blocking UI response.
- **Role Access Seat Guard (`POST /memberships`)**: Counts active co-admin/staff login seats (excluding primary `School Admin` owner and auto-provisioned Parent/Student family seats) and enforces the 5-seat cap server-side.
- **Super Admin-Only Audit/Backup Guard (`GET /reports/audit-logs`, `/reports/backups`, `/reports/school-workspace`)**: Rejects or omits audit logs and backup records for non-Super-Admin callers.

### Security & Access Safeguards
1. **Strict Tenant & Role Isolation**: All school queries remain scoped to the verified active school membership on the server, while Super Admin-only logs and backup endpoints deny non-Super-Admin access regardless of UI state.
2. **Server-Enforced Credential & Password Hashing**: Teacher, Staff, Parent, and Student passwords entered during provisioning or changed via **My Account** are hashed server-side before persistence and never returned in API responses.
3. **Upload & Input Validation**: All uploaded School Logo and Stamp images validate MIME type and size, and all form payloads are schema-validated server-side with parameterized queries.
