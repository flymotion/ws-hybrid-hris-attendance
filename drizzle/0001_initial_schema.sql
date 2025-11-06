-- Initial HRIS and Attendance System Schema
-- Generated for PostgreSQL with Drizzle ORM

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum types
DO $$ BEGIN
    CREATE TYPE "user_role" AS ENUM('ADMIN', 'HR', 'EMPLOYEE');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "gender" AS ENUM('MALE', 'FEMALE', 'OTHER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "marital_status" AS ENUM('SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "employment_status" AS ENUM('ACTIVE', 'INACTIVE', 'TERMINATED', 'RESIGNED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "attendance_type" AS ENUM('CHECK_IN', 'CHECK_OUT', 'BREAK_START', 'BREAK_END', 'OVERTIME_START', 'OVERTIME_END');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "leave_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "leave_type" AS ENUM('ANNUAL', 'SICK', 'MATERNITY', 'PATERNITY', 'PERSONAL', 'UNPAID');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "cash_advance_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'PAID', 'DEDUCTED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE "overtime_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Branch table
CREATE TABLE IF NOT EXISTS "branch" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "name" varchar(255) NOT NULL,
    "code" varchar(50) NOT NULL,
    "address" text,
    "latitude" decimal(10,8) NOT NULL,
    "longitude" decimal(11,8) NOT NULL,
    "radius" integer DEFAULT 100 NOT NULL,
    "phone" varchar(20),
    "email" varchar(255),
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add unique constraint for branch code
ALTER TABLE "branch" ADD CONSTRAINT "branch_code_unique" UNIQUE ("code");

-- Department table
CREATE TABLE IF NOT EXISTS "department" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "name" varchar(255) NOT NULL,
    "code" varchar(50) NOT NULL,
    "description" text,
    "branch_id" uuid NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add unique constraint for department code
ALTER TABLE "department" ADD CONSTRAINT "department_code_unique" UNIQUE ("code");

-- Shift table
CREATE TABLE IF NOT EXISTS "shift" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "name" varchar(255) NOT NULL,
    "code" varchar(50) NOT NULL,
    "start_time" time NOT NULL,
    "end_time" time NOT NULL,
    "break_start_time" time,
    "break_end_time" time,
    "workdays" jsonb NOT NULL,
    "tolerance_minutes" integer DEFAULT 15,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add unique constraint for shift code
ALTER TABLE "shift" ADD CONSTRAINT "shift_code_unique" UNIQUE ("code");

-- Employee table
CREATE TABLE IF NOT EXISTS "employee" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "user_id" uuid,
    "employee_id" varchar(50) NOT NULL,
    "branch_id" uuid,
    "department_id" uuid,
    "shift_id" uuid,
    "role" "user_role" DEFAULT 'EMPLOYEE' NOT NULL,
    "gender" "gender",
    "date_of_birth" date,
    "place_of_birth" varchar(255),
    "marital_status" "marital_status",
    "nationality" varchar(100),
    "religion" varchar(100),
    "phone" varchar(20),
    "address" text,
    "city" varchar(100),
    "province" varchar(100),
    "postal_code" varchar(10),
    "employment_status" "employment_status" DEFAULT 'ACTIVE' NOT NULL,
    "hire_date" date NOT NULL,
    "end_date" date,
    "position" varchar(255),
    "job_title" varchar(255),
    "manager_id" uuid,
    "basic_salary" decimal(15,2),
    "allowance" decimal(15,2),
    "overtime_rate" decimal(5,2) DEFAULT 1.5,
    "bank_name" varchar(255),
    "bank_account" varchar(50),
    "npwp_number" varchar(50),
    "bpjs_number" varchar(50),
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "employee_employee_id_unique" UNIQUE("employee_id")
);

-- Add foreign key constraints for employee table
ALTER TABLE "employee" ADD CONSTRAINT "employee_user_id_unique" UNIQUE ("user_id");
ALTER TABLE "employee" ADD CONSTRAINT "employee_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branch"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "employee" ADD CONSTRAINT "employee_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "department"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "employee" ADD CONSTRAINT "employee_shift_id_fkey" FOREIGN KEY ("shift_id") REFERENCES "shift"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "employee" ADD CONSTRAINT "employee_manager_id_fkey" FOREIGN KEY ("manager_id") REFERENCES "employee"("id") ON DELETE set null ON UPDATE no action;

-- Attendance table
CREATE TABLE IF NOT EXISTS "attendance" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "type" "attendance_type" NOT NULL,
    "timestamp" timestamp DEFAULT now() NOT NULL,
    "latitude" decimal(10,8) NOT NULL,
    "longitude" decimal(11,8) NOT NULL,
    "accuracy" integer,
    "address" text,
    "photo_url" varchar(500),
    "photo_face_data" jsonb,
    "is_location_valid" boolean NOT NULL,
    "is_face_valid" boolean NOT NULL,
    "validation_message" text,
    "device_info" jsonb,
    "ip_address" varchar(45),
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraint for attendance table
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;

-- Leave Request table
CREATE TABLE IF NOT EXISTS "leave_request" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "type" "leave_type" NOT NULL,
    "status" "leave_status" DEFAULT 'PENDING' NOT NULL,
    "start_date" date NOT NULL,
    "end_date" date NOT NULL,
    "total_days" integer NOT NULL,
    "reason" text NOT NULL,
    "approved_by" uuid,
    "approved_at" timestamp,
    "approval_notes" text,
    "attachment_url" varchar(500),
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraints for leave_request table
ALTER TABLE "leave_request" ADD CONSTRAINT "leave_request_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "leave_request" ADD CONSTRAINT "leave_request_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "employee"("id") ON DELETE set null ON UPDATE no action;

-- Cash Advance table
CREATE TABLE IF NOT EXISTS "cash_advance" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "amount" decimal(15,2) NOT NULL,
    "status" "cash_advance_status" DEFAULT 'PENDING' NOT NULL,
    "reason" text NOT NULL,
    "requested_date" date NOT NULL,
    "approved_by" uuid,
    "approved_at" timestamp,
    "approval_notes" text,
    "paid_date" date,
    "payment_method" varchar(100),
    "installment_months" integer,
    "monthly_deduction" decimal(15,2),
    "start_deduction_month" date,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraints for cash_advance table
ALTER TABLE "cash_advance" ADD CONSTRAINT "cash_advance_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "cash_advance" ADD CONSTRAINT "cash_advance_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "employee"("id") ON DELETE set null ON UPDATE no action;

-- Overtime Request table
CREATE TABLE IF NOT EXISTS "overtime_request" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "status" "overtime_status" DEFAULT 'PENDING' NOT NULL,
    "start_time" timestamp NOT NULL,
    "end_time" timestamp NOT NULL,
    "total_hours" decimal(5,2) NOT NULL,
    "reason" text NOT NULL,
    "approved_by" uuid,
    "approved_at" timestamp,
    "approval_notes" text,
    "overtime_rate" decimal(5,2) DEFAULT 1.5,
    "total_overtime_pay" decimal(15,2),
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraints for overtime_request table
ALTER TABLE "overtime_request" ADD CONSTRAINT "overtime_request_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "overtime_request" ADD CONSTRAINT "overtime_request_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "employee"("id") ON DELETE set null ON UPDATE no action;

-- Payroll Period table
CREATE TABLE IF NOT EXISTS "payroll_period" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "name" varchar(255) NOT NULL,
    "start_date" date NOT NULL,
    "end_date" date NOT NULL,
    "payment_date" date NOT NULL,
    "is_active" boolean DEFAULT false NOT NULL,
    "is_closed" boolean DEFAULT false NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Payroll table
CREATE TABLE IF NOT EXISTS "payroll" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "payroll_period_id" uuid NOT NULL,
    "basic_salary" decimal(15,2) NOT NULL,
    "allowance" decimal(15,2) DEFAULT 0,
    "overtime_pay" decimal(15,2) DEFAULT 0,
    "other_income" decimal(15,2) DEFAULT 0,
    "absences" decimal(15,2) DEFAULT 0,
    "late_deductions" decimal(15,2) DEFAULT 0,
    "cash_advance_deduction" decimal(15,2) DEFAULT 0,
    "other_deductions" decimal(15,2) DEFAULT 0,
    "gross_salary" decimal(15,2) NOT NULL,
    "total_deductions" decimal(15,2) DEFAULT 0,
    "net_salary" decimal(15,2) NOT NULL,
    "total_work_days" integer NOT NULL,
    "present_days" integer NOT NULL,
    "absent_days" integer DEFAULT 0,
    "late_days" integer DEFAULT 0,
    "overtime_hours" decimal(5,2) DEFAULT 0,
    "status" varchar(20) DEFAULT 'DRAFT' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraints for payroll table
ALTER TABLE "payroll" ADD CONSTRAINT "payroll_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "payroll" ADD CONSTRAINT "payroll_payroll_period_id_fkey" FOREIGN KEY ("payroll_period_id") REFERENCES "payroll_period"("id") ON DELETE cascade ON UPDATE no action;

-- Notification table
CREATE TABLE IF NOT EXISTS "notification" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "employee_id" uuid NOT NULL,
    "title" varchar(255) NOT NULL,
    "message" text NOT NULL,
    "type" varchar(50) NOT NULL,
    "category" varchar(50) NOT NULL,
    "related_id" uuid,
    "related_type" varchar(50),
    "is_read" boolean DEFAULT false NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
);

-- Add foreign key constraint for notification table
ALTER TABLE "notification" ADD CONSTRAINT "notification_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employee"("id") ON DELETE cascade ON UPDATE no action;

-- System Settings table
CREATE TABLE IF NOT EXISTS "system_setting" (
    "id" uuid DEFAULT uuid_generate_v4() PRIMARY KEY NOT NULL,
    "key" varchar(255) NOT NULL,
    "value" text NOT NULL,
    "description" text,
    "category" varchar(100) NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "system_setting_key_unique" UNIQUE("key")
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS "idx_employee_user_id" ON "employee" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_employee_employee_id" ON "employee" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_employee_branch_id" ON "employee" ("branch_id");
CREATE INDEX IF NOT EXISTS "idx_employee_department_id" ON "employee" ("department_id");
CREATE INDEX IF NOT EXISTS "idx_attendance_employee_id" ON "attendance" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_attendance_timestamp" ON "attendance" ("timestamp");
CREATE INDEX IF NOT EXISTS "idx_attendance_type" ON "attendance" ("type");
CREATE INDEX IF NOT EXISTS "idx_leave_request_employee_id" ON "leave_request" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_leave_request_status" ON "leave_request" ("status");
CREATE INDEX IF NOT EXISTS "idx_cash_advance_employee_id" ON "cash_advance" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_cash_advance_status" ON "cash_advance" ("status");
CREATE INDEX IF NOT EXISTS "idx_overtime_request_employee_id" ON "overtime_request" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_overtime_request_status" ON "overtime_request" ("status");
CREATE INDEX IF NOT EXISTS "idx_payroll_employee_id" ON "payroll" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_payroll_payroll_period_id" ON "payroll" ("payroll_period_id");
CREATE INDEX IF NOT EXISTS "idx_notification_employee_id" ON "notification" ("employee_id");
CREATE INDEX IF NOT EXISTS "idx_notification_is_read" ON "notification" ("is_read");
CREATE INDEX IF NOT EXISTS "idx_system_setting_key" ON "system_setting" ("key");

-- Create a trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for all tables with updated_at columns
CREATE TRIGGER update_branch_updated_at BEFORE UPDATE ON "branch" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_department_updated_at BEFORE UPDATE ON "department" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_shift_updated_at BEFORE UPDATE ON "shift" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_employee_updated_at BEFORE UPDATE ON "employee" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_attendance_updated_at BEFORE UPDATE ON "attendance" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_leave_request_updated_at BEFORE UPDATE ON "leave_request" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_cash_advance_updated_at BEFORE UPDATE ON "cash_advance" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_overtime_request_updated_at BEFORE UPDATE ON "overtime_request" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payroll_period_updated_at BEFORE UPDATE ON "payroll_period" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payroll_updated_at BEFORE UPDATE ON "payroll" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_system_setting_updated_at BEFORE UPDATE ON "system_setting" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();