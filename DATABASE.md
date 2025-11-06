# Database Schema - HRIS & Attendance System

This document describes the comprehensive database schema for the HRIS and online attendance system with GPS and face verification capabilities.

## Overview

The database uses PostgreSQL with Drizzle ORM and supports:
- Multi-branch/multi-location operations
- Role-based access control (Admin, HR, Employee)
- GPS-based attendance validation
- Face verification for attendance
- Leave and cash advance management
- Payroll calculation
- Comprehensive reporting

## Core Tables

### 1. Authentication Tables (from existing auth schema)
- `user` - User accounts and profiles
- `session` - User sessions for authentication
- `account` - Account providers and credentials
- `verification` - Email/phone verification tokens

### 2. Organization Structure

#### `branch`
Represents office locations/cabang:
```sql
- id: UUID (Primary Key)
- name: Branch name (e.g., "Head Office", "Surabaya Branch")
- code: Unique branch code (e.g., "HO", "SBY")
- address: Physical address
- latitude/longitude: GPS coordinates for location validation
- radius: Attendance GPS radius in meters (default: 100m)
- phone/email: Contact information
```

#### `department`
Represents organizational departments:
```sql
- id: UUID (Primary Key)
- name: Department name (e.g., "Human Resources", "Engineering")
- code: Unique department code
- description: Department description
- branch_id: Foreign key to branch table
```

#### `shift`
Defines work schedules:
```sql
- id: UUID (Primary Key)
- name: Shift name (e.g., "Regular Shift", "Night Shift")
- code: Unique shift code
- start_time/end_time: Work hours
- break_start_time/break_end_time: Break schedule
- workdays: Array of work days [1,2,3,4,5] for Mon-Fri
- tolerance_minutes: Grace period for late arrival (default: 15min)
```

### 3. Employee Management

#### `employee`
Extended user profile with HR information:
```sql
- id: UUID (Primary Key)
- user_id: Foreign key to user table
- employee_id: Unique employee identifier
- branch_id/department_id/shift_id: Organizational assignments
- role: User role (ADMIN/HR/EMPLOYEE)

-- Personal Information
- gender, date_of_birth, marital_status
- contact information (phone, address, etc.)

-- Employment Information
- employment_status, hire_date, position, job_title
- manager_id: Self-referencing for hierarchy
- salary information (basic_salary, allowance, overtime_rate)

-- Bank Information
- bank_name, bank_account, tax/BPJS numbers
```

### 4. Attendance System

#### `attendance`
Core attendance logs:
```sql
- id: UUID (Primary Key)
- employee_id: Foreign key to employee
- type: Attendance type (CHECK_IN, CHECK_OUT, BREAK_START, etc.)
- timestamp: Server timestamp

-- Location Information
- latitude/longitude: GPS coordinates
- accuracy: GPS accuracy in meters
- address: Reverse geocoded address
- is_location_valid: Location validation result

-- Photo Information
- photo_url: Stored photo URL
- photo_face_data: Face recognition data
- is_face_valid: Face validation result

-- Validation & Device Info
- validation_message: Validation error/success messages
- device_info: Browser/device information
- ip_address: Client IP address
```

### 5. Request Management

#### `leave_request`
Employee leave requests:
```sql
- id: UUID (Primary Key)
- employee_id: Foreign key to employee
- type: Leave type (ANNUAL, SICK, MATERNITY, etc.)
- status: Request status (PENDING, APPROVED, REJECTED)
- start_date/end_date: Leave period
- total_days: Calculated leave duration
- reason: Leave reason
- approved_by: Approver employee ID
- approval_notes: Approval/rejection notes
- attachment_url: Supporting documents
```

#### `cash_advance`
Employee cash advance requests:
```sql
- id: UUID (Primary Key)
- employee_id: Foreign key to employee
- amount: Requested amount
- status: Request status (PENDING, APPROVED, PAID, DEDUCTED)
- reason: Request reason
- approved_by: Approver employee ID
- installment information: Payment plan details
```

#### `overtime_request`
Employee overtime requests:
```sql
- id: UUID (Primary Key)
- employee_id: Foreign key to employee
- start_time/end_time: Overtime period
- total_hours: Calculated overtime hours
- reason: Overtime reason
- approved_by: Approver employee ID
- overtime_rate: Custom overtime rate
- total_overtime_pay: Calculated overtime pay
```

### 6. Payroll System

#### `payroll_period`
Payroll processing periods:
```sql
- id: UUID (Primary Key)
- name: Period name (e.g., "November 2024")
- start_date/end_date: Payroll period
- payment_date: Salary payment date
- is_active: Whether period is currently processing
- is_closed: Whether period is finalized
```

#### `payroll`
Individual payroll records:
```sql
- id: UUID (Primary Key)
- employee_id/payroll_period_id: Foreign keys
- income components: basic_salary, allowance, overtime_pay, other_income
- deduction components: absences, late_deductions, cash_advance_deduction
- summary: gross_salary, total_deductions, net_salary
- statistics: work_days, present_days, absent_days, overtime_hours
- status: Processing status (DRAFT, CALCULATED, APPROVED, PAID)
```

### 7. System Support

#### `notification`
System notifications:
```sql
- id: UUID (Primary Key)
- employee_id: Recipient employee
- title/message: Notification content
- type: INFO, SUCCESS, WARNING, ERROR
- category: ATTENDANCE, LEAVE, PAYROLL, SYSTEM
- related_id/related_type: Links to related records
- is_read: Read status
```

#### `system_setting`
System configuration:
```sql
- id: UUID (Primary Key)
- key: Setting key (e.g., "COMPANY_NAME", "GPS_RADIUS")
- value: Setting value
- description: Setting description
- category: Setting category (GENERAL, ATTENDANCE, PAYROLL)
- is_active: Whether setting is enabled
```

## Key Features

### GPS Location Validation
- Each branch has defined GPS coordinates and radius
- Employee attendance is validated against branch location
- Support for multiple office locations

### Face Verification
- Photos captured during attendance are validated
- Face detection ensures single person in photo
- Face data stored for comparison (basic implementation)

### Role-Based Access Control
- **ADMIN**: Full system access
- **HR**: Employee management, approvals, reports
- **EMPLOYEE**: Personal attendance, requests, dashboard

### Comprehensive Reporting
- Attendance reports with filters (date, employee, department)
- Payroll reports with earnings and deductions
- Export capabilities (Excel/PDF)

## Database Setup

### Prerequisites
- PostgreSQL 13+
- Node.js 18+
- Drizzle ORM

### Installation
1. Start PostgreSQL:
```bash
npm run db:up
```

2. Setup database schema:
```bash
npm run db:setup
```

3. (Alternative) Manual migration:
```bash
# Apply SQL migration
psql $DATABASE_URL < drizzle/0001_initial_schema.sql

# Run seed data
npx tsx db/seed.ts
```

### Default Data
The system seeds:
- Default branches (Head Office, Surabaya)
- Common departments (HR, Engineering, Sales, Finance)
- Standard shifts (Regular, Morning, Night)
- System settings for GPS radius, overtime rates, etc.

## Indexes and Performance

The schema includes indexes for:
- Foreign keys for better join performance
- Timestamp columns for date-based queries
- Status columns for filtering
- Employee-based queries

## Constraints and Validation

- Unique constraints on employee IDs, branch/department codes
- Foreign key constraints with proper cascade rules
- Check constraints for dates and business logic
- Not-null constraints on critical fields

## Triggers

- Automatic `updated_at` timestamp updates
- Data integrity maintenance

## Security Considerations

- Password hashing with bcrypt
- JWT token-based authentication
- Role-based access control at database level
- Input validation through Zod schemas
- SQL injection prevention through ORM

## API Integration Points

The database supports integration with:
- **Onesender API**: WhatsApp OTP for authentication
- **Geolocation APIs**: Address reverse geocoding
- **File Storage**: Photo and document uploads
- **Notification Systems**: Email/SMS notifications

This schema provides a comprehensive foundation for a modern HRIS and attendance system with advanced features like GPS validation and face verification.