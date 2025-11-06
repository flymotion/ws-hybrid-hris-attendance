# Project Requirements Document: WSL HRIS & Attendance System

## 1. Project Overview
The WSL HRIS & Attendance System is a web-based Human Resource Information and Attendance platform designed to streamline employee time tracking, leave and cash advance requests, and payroll management. Built on a robust Next.js starter kit (`ws-hybrid-hris-attendance`), it provides secure user authentication, real-time geolocation-based attendance logging, and dynamic dashboards for both employees and administrators.

This system addresses common HR challenges—manual attendance tracking, error-prone payroll calculations, and scattered leave requests—by centralizing all data in a PostgreSQL database and offering role-based access controls. Success is measured by reliable attendance capture within office geofences, accurate payroll generation, and timely approval workflows for leave and cash advances, all delivered with a modern, responsive UI.

## 2. In-Scope vs. Out-of-Scope

### In-Scope (Version 1.0)
- User Authentication
  - Sign-up, sign-in, session management via Better Auth
  - Role-Based Access Control (Employees vs. Admin/HR)
  - OTP via WhatsApp gateway (Onesender API)
- Employee Dashboard
  - Clock in/out with timestamp, GPS capture, optional selfie
  - Attendance history list and map view
  - Leave and cash advance request forms
- Admin/HR Dashboard
  - Employee profile management (CRUD)
  - Approval workflows for leave and advances
  - Real-time attendance monitoring
  - Payroll engine to calculate payslips based on attendance logs
- Reporting Module
  - Generate attendance and payroll reports
  - Export to PDF and Excel
- Database & API
  - PostgreSQL schema for employees, attendance_logs, shifts, leave_requests, cash_advances, payroll
  - Drizzle ORM for type-safe queries
  - Next.js App Router API endpoints for all features
- UI & Theming
  - Tailwind CSS and shadcn/ui components
  - Light and dark mode support
- DevOps & Workflow
  - Docker/Docker Compose for environment consistency
  - Task-manager CLI to guide feature development
  - Basic unit and integration tests

### Out-of-Scope (Future Phases)
- Mobile native apps (iOS/Android)
- Biometric integrations beyond selfie capture
- Advanced analytics with machine learning
- Multi-language (i18n) support
- Third-party integrations beyond Onesender and cloud storage (e.g., ERP sync)
- Multi-tenant support

## 3. User Flow
When a new user arrives, they navigate to the sign-up page, enter their details, and receive a WhatsApp OTP to confirm their account. After verifying, they log in and land on a protected dashboard. The system checks their role—if they’re an employee, they see the Employee Dashboard; if they’re an Admin/HR user, they see the Admin Dashboard.

Employees use the Clock In button to capture time, GPS location, and an optional selfie. They can review past attendance records, submit leave or cash advance requests via simple forms, and view status updates. Admins see a sidebar with links for employee management, approval queues, attendance monitoring with a map view, and a payroll section. They can approve or reject requests, run the payroll engine to generate payslips, and export or schedule reports.

## 4. Core Features
- **Authentication & RBAC**: Better Auth with role-based guards, OTP via Onesender, session management
- **Employee Clock-in/Clock-out**: Capture timestamp, GPS via navigator.geolocation, photo via navigator.mediaDevices, verify within office radius
- **Attendance History**: Table and interactive map visualization (Leaflet or React Map GL)
- **Leave & Cash Advance Requests**: Form validation with Zod, CRUD API endpoints, approval workflows
- **Payroll Engine**: Service layer to calculate salary, overtime, lateness, generate payslips
- **Reporting**: Aggregate data, export to PDF (pdf-lib) and Excel (xlsx)
- **Admin Employee Management**: CRUD for employee profiles, assign shifts, office locations
- **UI Components**: Reusable buttons, tables, dialogs, forms using shadcn/ui and Tailwind CSS
- **Containerization**: Docker configuration for app, database, and services
- **Task Management**: CLI-guided tasks and CLAUDE.md documentation for disciplined dev workflow

## 5. Tech Stack & Tools
- **Framework**: Next.js (App Router) with TypeScript
- **Authentication**: Better Auth, Onesender API for WhatsApp OTP
- **Database**: PostgreSQL (with PostGIS extension) via Drizzle ORM
- **Styling**: Tailwind CSS, shadcn/ui component library
- **Geolocation & Camera**: Browser APIs (`navigator.geolocation`, `navigator.mediaDevices`)
- **Mapping**: Leaflet or React Map GL
- **Storage**: AWS S3 or Cloudinary for selfies
- **Containerization**: Docker, Docker Compose
- **Validation**: Zod for schema-based validation
- **Testing**: Jest/Vitest for unit, integration tests; Playwright/Cypress for E2E
- **Logging**: Pino or similar logging library
- **Task Management**: Task-manager CLI

## 6. Non-Functional Requirements
- **Performance**: Page load under 2s; API responses under 500ms for common queries
- **Scalability**: Support up to 5,000 users and 1M attendance records without degradation
- **Security**: HTTPS only; JWT for sessions; CSRF protection; rate limiting on login/OTP endpoints; strict CSP headers
- **Compliance**: GDPR-ready data handling; secure storage of personal data and images
- **Usability**: WCAG AA accessibility; mobile-responsive design; clear error messages
- **Reliability**: 99.9% uptime; daily backups of database; logging and alerting on errors

## 7. Constraints & Assumptions
- **Constraints**:
  - Better Auth and Onesender API rate limits apply
  - PostgreSQL and PostGIS must be available in target environment
  - Docker must be supported on deployment platform
- **Assumptions**:
  - Users have modern browsers with geolocation and camera support
  - Admins and HR staff will access via desktop; employees may use mobile web
  - Environment variables (`.env`) will be managed securely by DevOps

## 8. Known Issues & Potential Pitfalls
- **GPS Accuracy**: Mobile GPS drift could mark valid clock-ins as invalid. Mitigation: allow a small radius tolerance (e.g., ±50m) and display a warning before submission.
- **Image Upload Delays**: Large selfies may slow down attendance submission. Mitigation: compress images client-side or enforce size limits.
- **API Rate Limits**: OTP service may throttle logins. Mitigation: implement exponential backoff and cache recent OTP requests.
- **Timezone Handling**: Attendance timestamps across regions could misalign. Mitigation: store UTC timestamps and convert on the client based on user locale.
- **Data Migrations**: Schema changes could break migrations. Mitigation: use versioned migrations and test them in staging.

---

This PRD provides a clear, unambiguous blueprint for the WSL HRIS & Attendance System. It covers all required features, technical decisions, and precautions to ensure that an AI model can generate subsequent technical and architectural documents without further clarification.