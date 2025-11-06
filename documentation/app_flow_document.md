# Application Flow Document for WSL HRIS & Attendance System

## Onboarding and Sign-In/Sign-Up

When a new user first visits the application, they land on the public Landing Page. This page introduces the HRIS and Attendance system and offers clear options to sign up or sign in. To create an account, the user clicks Sign Up, which takes them to a form where they enter their email, create a password, and provide a name. After submitting, they receive a WhatsApp message with a one-time password (OTP) via the integrated Onesender API. The user enters the OTP on the verification screen to complete registration. Alternatively, users may choose a social login button on the sign-up screen—currently supporting Google and Microsoft—followed by the same OTP confirmation to link their social account. After verification, the system logs them in automatically and redirects them to the main dashboard.

The Sign In flow begins with entering email and password on the Sign In page, followed by receiving an OTP on WhatsApp. Once the user submits the OTP, they are authenticated and taken to their role-specific dashboard. At any point, users can click Forgot Password to go to a recovery page where they enter their email. The system sends a reset link to the email address; clicking that link brings them to a secure page to set a new password. Users may sign out by clicking the profile menu in the header and selecting Sign Out, which ends the session and returns them to the Sign In page.

## Main Dashboard or Home Page

Upon successful login, the user lands on the Dashboard. A consistent header spans the top of all pages and includes the app logo on the left, a global search box in the middle, and the user profile avatar on the right. The sidebar on the left displays navigation links that adjust dynamically based on the user’s role: employee or admin. Employees see links for Clock In/Out, Attendance History, Leave Request, and Cash Advance. Admins see links for Employee Management, Attendance Logs, Approvals, Payroll, Reports, and System Settings.

The central area of the Dashboard shows a welcome message and key widgets. Employees see a Clock In button and today’s attendance status, while admins see summary cards for pending approvals, current headcount, and payroll reminders. Each widget is interactive; clicking a card or button navigates the user to the matching feature page. The footer remains consistent and displays version information plus a link to support documentation.

## Detailed Feature Flows and Page Transitions

### Employee Clock In/Out Flow

Employees click Clock In on the sidebar and arrive at the Clock In page. This page uses the browser’s geolocation API to request permission for location. Once granted, it fetches the user’s current GPS coordinates. At the same time, the page requests camera access via the mediaDevices API. The employee poses for a quick selfie, and the app captures the image. When the user confirms, the front end packages the timestamp, coordinates, and image, then calls the `/api/attendance/clock-in` endpoint. On success, they see a confirmation toast and the page updates the button to Clock Out. The Clock Out process is identical, calling `/api/attendance/clock-out` instead.

If the employee is outside the defined office radius, the response returns an error. The page shows a clear message: “Clock in failed: You are outside the office radius.” The user may retry after moving within range.

### Attendance History Review

Selecting Attendance History from the sidebar directs the employee to a paginated table that lists all past clock-in and clock-out entries. The page loads data from `/api/attendance/history` and displays date, time, location coordinates, and a thumbnail of the selfie. The user can filter by date range or export the results to PDF or Excel via a button that triggers `/api/reports/attendance-export`.

### Leave and Cash Advance Requests

When employees choose Leave Request, they land on a form page that asks for leave type, start and end dates, and an optional reason. The form uses Zod validation to ensure all required fields are filled and dates are valid. Submitting the form posts to `/api/leave-requests/create`. A confirmation dialog appears to confirm submission. On success, the user sees a success message and the request appears in their My Requests list below. The Cash Advance feature follows the same pattern with fields for amount, reason, and requested date.

### Admin Employee Management

Admins click Employee Management in the sidebar to see a data table of all employee profiles loaded from `/api/admin/employees`. The table supports search, sort, and pagination. An Add Employee button opens a modal with a form for name, email, role, and office assignment. Editing or deleting an employee is done via action buttons in each row. These actions call `/api/admin/employees/update` or `/api/admin/employees/delete` and refresh the table on completion.

### Admin Approval Workflows

In the Approvals section, admins see two tabs: Leave Requests and Cash Advance Requests. Each tab loads pending items from `/api/admin/approvals?type=leave` or `type=cash`. Each row shows employee details, dates or amount, and the reason. Approve and Reject buttons appear per request. When clicked, they call `/api/admin/approvals/submit` with the decision. A confirmation prompt ensures deliberate action. After processing, the row disappears from the pending list.

### Payroll Calculation and Reporting

Admins navigate to Payroll to generate a pay run. They select a date range and department from filters. Clicking Generate triggers a call to `/api/admin/payroll/generate`, which runs the payroll service layer to calculate salaries, overtime, and deductions. Once complete, a table displays the payslips. Export options allow downloading individual or batch PDFs via `/api/admin/payroll/export`.

In Reports, admins can choose from attendance trends, leave summaries, or payroll overviews. They set filters and click Run Report. The system calls `/api/reports/generate` and shows the results in charts and tables. An Export button enables PDF or Excel download.

## Settings and Account Management

The Settings page is available to all users. It is reached by clicking Settings in the sidebar or profile menu. On the Profile tab, users can update their name, email, and change password. Changing the email triggers a confirmation OTP via WhatsApp. On the Notifications tab, users toggle email or WhatsApp alerts for clock-in reminders or approval updates. Updates call `/api/users/update-profile` or `/api/users/update-notifications`. After saving, a toast confirms the changes. Users return to the Dashboard by clicking the Home icon in the header.

Admins have an additional System Settings tab where they manage office locations by adding GPS coordinates and defining radius, configure shift schedules, and manage OTP settings for authentication. Each change calls the respective `/api/admin/settings/*` endpoint.

## Error States and Alternate Paths

If the user enters invalid credentials on Sign In, the page displays “Invalid email or password.” Repeated failures trigger a rate-limit error: “Too many attempts, try again in 15 minutes.” Network errors show a banner: “Unable to connect. Please check your internet.” During OTP verification, if the code is wrong or expires, the page shows “Invalid OTP, please request a new code.”

On any protected route, if the session is expired, middleware redirects the user to Sign In with a message: “Your session has expired, please sign in again.” Unauthorized access to an admin page by an employee triggers a redirect back to their Dashboard with an “Access denied” notice.

During attendance capture, denial of location or camera permission shows a prompt explaining why access is needed, with a Retry button. If the geolocation API fails, a fallback message offers manual entry of location subject to admin approval.

## Conclusion and Overall App Journey

From the moment a new user lands on the application, they are guided through a clear and secure sign-up or sign-in process that uses email, password, and WhatsApp OTP verification. Once authenticated, employees and admins arrive at a role-specific dashboard with a dynamic sidebar and header that guide them to core features. Employees seamlessly clock in using geolocation and selfies, review attendance history, and submit leave or cash advance requests. Admins manage employee data, approve requests, and run payroll and reports, all within an organized set of pages and modals. Throughout the app, users can update their profiles and notification preferences, while robust error handling ensures smooth recovery from invalid input, network issues, or unauthorized actions. This flow document maps every screen and transition, ensuring a complete and intuitive journey from first visit to everyday HR and attendance management.