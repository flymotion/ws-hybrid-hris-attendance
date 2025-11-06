# Backend Structure Document

This document outlines the backend architecture, database management, API design, hosting, infrastructure, security, monitoring, and maintenance strategy for the WSL HRIS & Attendance System. It is written in everyday language to ensure clarity and easy understanding.

## 1. Backend Architecture

### Overall Design
- The backend is built on Next.js (App Router) using Node.js and TypeScript for type safety.  
- We use Next.js API routes to handle all server-side logic, keeping frontend and backend code in one unified project.  
- Business logic is organized into a clear **service layer** (in a `/lib` folder), separating it from routing and database code.  
- Authentication and role checks are enforced via middleware, ensuring only authorized users can reach protected resources.

### Key Patterns and Frameworks
- **TypeScript**: Catches errors early, makes the code more maintainable.  
- **Next.js API Routes**: Offer a simple way to create RESTful endpoints within the same codebase.  
- **Service Layer Abstraction**: All complex logic (e.g., payroll calculations, geolocation checks) lives in standalone service files under `/lib`.  
- **Drizzle ORM**: A type-safe ORM that integrates directly with PostgreSQL for defining and querying the database schema.  
- **Better Auth**: Manages sign-in, sign-up, sessions, and will be extended for role-based access and OTP via WhatsApp.

### Scalability, Maintainability, Performance
- **Modular Structure**: Separation of concerns (UI, routing, services, data) makes it easy to add features and onboard new developers.  
- **Containerization**: Docker ensures consistent environments across development, testing, and production.  
- **Caching**: Plans for Redis caching of frequent queries will reduce database load.  
- **Server vs. Client Components**: Next.js server components handle data-heavy pages (reports, dashboards), while client components access browser APIs (geolocation, camera) for interactive features.

## 2. Database Management

### Technologies Used
- **PostgreSQL** (SQL database)
- **PostGIS** extension for geospatial data (office locations, attendance GPS points)
- **Drizzle ORM** for schema definition and type-safe queries

### Data Structure and Practices
- Data is stored in structured relational tables with clear relationships (foreign keys).  
- Geospatial data (latitude/longitude) is stored using PostGIS geometry types.  
- Environment variables (in `.env`) store database credentials securely.  
- Migrations are managed through Drizzle’s migration tool, ensuring version control of schema changes.  
- Zod is used in the API layer for input validation, preventing invalid data from reaching the database.

## 3. Database Schema

### Human-Readable Overview
- **users**: Authentication table holding email, password hash, role (Employee or Admin), and session info.  
- **employees**: Profile data (name, employee ID, assigned office, shift ID).  
- **offices**: Stores office/branch name, GPS coordinates, attendance radius.  
- **shifts**: Defines work shifts (start time, end time, grace period).  
- **attendance_logs**: Records each clock-in, break, clock-out event with timestamp, GPS point, selfie URL, and type.  
- **leave_requests**: Employee leave submissions with start/end dates, reason, status, approval notes.  
- **cash_advances**: Employee cash advance requests with amount, purpose, status.  
- **payroll**: Generated pay records per period, including totals for hours, overtime, deductions, and payslip URL.

### SQL Schema (PostgreSQL)
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Employee','Admin')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE offices (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  radius_meters INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE shifts (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  grace_period_minutes INTEGER DEFAULT 0
);

CREATE TABLE employees (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  employee_code TEXT UNIQUE NOT NULL,
  office_id INTEGER REFERENCES offices(id),
  shift_id INTEGER REFERENCES shifts(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE attendance_logs (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  log_type TEXT NOT NULL CHECK (log_type IN ('clock_in','break_start','break_end','clock_out')),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  selfie_url TEXT
);

CREATE TABLE leave_requests (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER REFERENCES employees(id),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  reason TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending','Approved','Rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE cash_advances (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER REFERENCES employees(id),
  amount NUMERIC(10,2) NOT NULL,
  purpose TEXT,
  status TEXT NOT NULL CHECK (status IN ('Pending','Approved','Rejected')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE payroll (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER REFERENCES employees(id),
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_hours NUMERIC(5,2),
  overtime_hours NUMERIC(5,2),
  deductions NUMERIC(10,2),
  net_pay NUMERIC(10,2),
  payslip_url TEXT,
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```  

## 4. API Design and Endpoints

### Approach
- We follow a RESTful style using Next.js API routes under `/pages/api` or `/app/api`.  
- Input data is validated with Zod schemas.  
- Role-based access control is checked in middleware before reaching each endpoint.

### Key Endpoints

#### Authentication
- **POST /api/auth/sign-up**: Create a new user account.  
- **POST /api/auth/sign-in**: Verify credentials, issue session token.  
- **POST /api/auth/otp**: Send/verify WhatsApp OTP via Onesender.

#### Attendance
- **POST /api/attendance/clock-in**: Record clock-in with timestamp, location, and selfie.  
- **GET /api/attendance/history**: Retrieve an employee’s attendance logs.

#### Employee Self-Service
- **POST /api/leave-requests**: Submit a new leave request.  
- **GET /api/leave-requests**: List requests for the logged-in employee.  
- **POST /api/cash-advances**: Apply for a cash advance.  
- **GET /api/cash-advances**: View own cash advance status.

#### Admin/HR
- **GET /api/admin/employees**: List or search all employees.  
- **POST /api/admin/employees**: Create or update employee profiles.  
- **POST /api/admin/approvals**: Approve or reject leave or cash advance requests.  
- **GET /api/admin/attendance**: View all attendance logs, filterable by date/office.

#### Payroll and Reporting
- **POST /api/payroll/generate**: Run payroll calculations for a period.  
- **GET /api/payroll/:id**: Fetch payslip and payroll details.  
- **GET /api/reports**: Export attendance, leave, or payroll reports (JSON, PDF, Excel).

## 5. Hosting Solutions

### Environment
- **Docker & Docker Compose**: Containerize the application and database for consistent setups across environments.  
- **Cloud Provider**: Recommend **AWS**, but any provider supporting Docker is fine.
  - **AWS ECS/Fargate** or **Elastic Beanstalk** for hosting the Node.js API.  
  - **AWS RDS** for the PostgreSQL database with automated backups.  
  - **AWS S3** for storing selfie images and payslips.

### Benefits
- **Reliability**: Managed services (RDS, S3) offer high uptime and automated maintenance.  
- **Scalability**: ECS/Fargate can auto-scale containers based on load.  
- **Cost-Effectiveness**: Pay-as-you-go model and easy right-sizing of instances.

## 6. Infrastructure Components

- **Load Balancer** (AWS ALB or NGINX): Distributes incoming traffic across containers for high availability.  
- **Caching Layer** (Redis): Speeds up frequent queries, session storage, and rate-limiting counters.  
- **CDN** (AWS CloudFront): Serves static assets (JS, CSS, images) quickly to users worldwide.  
- **Reverse Proxy**: Handles SSL termination and forwards requests to the Node.js application.  
- **Task Manager CLI**: Coordinates database migrations and other routines.

## 7. Security Measures

- **Authentication & Authorization**:
  - Passwords hashed securely (e.g., bcrypt).  
  - JWT or cookie-based sessions managed by Better Auth.  
  - Role-based access control enforced in middleware and endpoints.
- **OTP via WhatsApp**: Two-factor login using the Onesender API.  
- **Data Encryption**: HTTPS everywhere (SSL/TLS), encryption at rest in RDS.  
- **Input Validation**: Zod schemas sanitize all API inputs to avoid injection attacks.  
- **Rate Limiting**: Protect sensitive endpoints (login, OTP) from brute-force attempts.  
- **CSRF Protection**: Use anti-CSRF tokens for form submissions.  
- **Content Security Policy**: Prevent cross-site scripting (XSS).

## 8. Monitoring and Maintenance

- **Logging**: Pino or Winston logs application events and errors.  
- **Error Tracking**: Sentry captures exceptions and performance issues in production.  
- **Metrics & Alerts**: Prometheus and Grafana (or AWS CloudWatch) track resource usage, response times, error rates.  
- **Automated Backups**: RDS daily snapshots and point-in-time recovery.  
- **Health Checks**: Load balancer regularly checks container health and restarts unhealthy instances.
- **Maintenance Strategy**:
  - Regular dependency updates and security patching.  
  - Scheduled review of logs and alerts.  
  - Quarterly load testing to ensure performance under peak usage.

## 9. Conclusion and Overall Backend Summary

The WSL HRIS & Attendance System’s backend is designed to be:
- **Scalable** with containerized services and cloud auto-scaling.  
- **Maintainable** through clear separation of concerns, TypeScript, and a service layer.  
- **Secure** via robust authentication, data validation, and encryption.  
- **Performant** thanks to caching, CDN, and optimized database queries.  
- **User-Friendly** by providing smooth employee and admin experiences (clock-in with GPS, leave requests, payroll reports).

By combining Next.js, TypeScript, Drizzle ORM, PostgreSQL, Docker, and AWS managed services, this backend setup meets the HRIS project goals while remaining flexible for future growth.