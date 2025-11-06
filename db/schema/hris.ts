import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  decimal,
  varchar,
  jsonb,
  uuid,
  pgEnum,
  date,
  time
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { user } from "./auth";

// Enums for various fields
export const userRoleEnum = pgEnum("user_role", ["ADMIN", "HR", "EMPLOYEE"]);
export const genderEnum = pgEnum("gender", ["MALE", "FEMALE", "OTHER"]);
export const maritalStatusEnum = pgEnum("marital_status", ["SINGLE", "MARRIED", "DIVORCED", "WIDOWED"]);
export const employmentStatusEnum = pgEnum("employment_status", ["ACTIVE", "INACTIVE", "TERMINATED", "RESIGNED"]);
export const attendanceTypeEnum = pgEnum("attendance_type", ["CHECK_IN", "CHECK_OUT", "BREAK_START", "BREAK_END", "OVERTIME_START", "OVERTIME_END"]);
export const leaveStatusEnum = pgEnum("leave_status", ["PENDING", "APPROVED", "REJECTED", "CANCELLED"]);
export const leaveTypeEnum = pgEnum("leave_type", ["ANNUAL", "SICK", "MATERNITY", "PATERNITY", "PERSONAL", "UNPAID"]);
export const cashAdvanceStatusEnum = pgEnum("cash_advance_status", ["PENDING", "APPROVED", "REJECTED", "PAID", "DEDUCTED"]);
export const overtimeStatusEnum = pgEnum("overtime_status", ["PENDING", "APPROVED", "REJECTED", "COMPLETED"]);

// Branch/Cabang table
export const branch = pgTable("branch", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  address: text("address"),
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(),
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(),
  radius: integer("radius").default(100).notNull(), // in meters
  phone: varchar("phone", { length: 20 }),
  email: varchar("email", { length: 255 }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Department/Divisi table
export const department = pgTable("department", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  description: text("description"),
  branchId: uuid("branch_id").references(() => branch.id, { onDelete: "cascade" }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Shift/Jadwal Kerja table
export const shift = pgTable("shift", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  startTime: time("start_time").notNull(), // Using time type for shift times
  endTime: time("end_time").notNull(),
  breakStartTime: time("break_start_time"),
  breakEndTime: time("break_end_time"),
  workdays: jsonb("workdays").notNull(), // Array of days [1,2,3,4,5] for Mon-Fri
  toleranceMinutes: integer("tolerance_minutes").default(15), // Grace period for late arrival
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Employee Profile table - extends user with additional HR information
export const employee = pgTable("employee", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }).unique(),
  employeeId: varchar("employee_id", { length: 50 }).notNull().unique(),
  branchId: uuid("branch_id").references(() => branch.id, { onDelete: "cascade" }),
  departmentId: uuid("department_id").references(() => department.id, { onDelete: "set null" }),
  shiftId: uuid("shift_id").references(() => shift.id, { onDelete: "set null" }),
  role: userRoleEnum("role").default("EMPLOYEE").notNull(),

  // Personal Information
  gender: genderEnum("gender"),
  dateOfBirth: date("date_of_birth"),
  placeOfBirth: varchar("place_of_birth", { length: 255 }),
  maritalStatus: maritalStatusEnum("marital_status"),
  nationality: varchar("nationality", { length: 100 }),
  religion: varchar("religion", { length: 100 }),

  // Contact Information
  phone: varchar("phone", { length: 20 }),
  address: text("address"),
  city: varchar("city", { length: 100 }),
  province: varchar("province", { length: 100 }),
  postalCode: varchar("postal_code", { length: 10 }),

  // Employment Information
  employmentStatus: employmentStatusEnum("employment_status").default("ACTIVE").notNull(),
  hireDate: date("hire_date").notNull(),
  endDate: date("end_date"),
  position: varchar("position", { length: 255 }),
  jobTitle: varchar("job_title", { length: 255 }),
  managerId: uuid("manager_id").references(() => employee.id, { onDelete: "set null" }),

  // Salary Information
  basicSalary: decimal("basic_salary", { precision: 15, scale: 2 }),
  allowance: decimal("allowance", { precision: 15, scale: 2 }),
  overtimeRate: decimal("overtime_rate", { precision: 5, scale: 2 }).default("1.5"), // 1.5x normal rate

  // Other Information
  bankName: varchar("bank_name", { length: 255 }),
  bankAccount: varchar("bank_account", { length: 50 }),
  npwpNumber: varchar("npwp_number", { length: 50 }),
  bpjsNumber: varchar("bpjs_number", { length: 50 }),

  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Attendance Logs table
export const attendance = pgTable("attendance", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  type: attendanceTypeEnum("type").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),

  // Location Information
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(),
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(),
  accuracy: integer("accuracy"), // GPS accuracy in meters
  address: text("address"), // Reverse geocoded address

  // Photo Information
  photoUrl: varchar("photo_url", { length: 500 }),
  photoFaceData: jsonb("photo_face_data"), // Face recognition data

  // Validation Information
  isLocationValid: boolean("is_location_valid").notNull(),
  isFaceValid: boolean("is_face_valid").notNull(),
  validationMessage: text("validation_message"),

  // Additional Information
  deviceInfo: jsonb("device_info"), // Device and browser information
  ipAddress: varchar("ip_address", { length: 45 }), // IPv6 compatible

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Leave Requests table
export const leaveRequest = pgTable("leave_request", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  type: leaveTypeEnum("type").notNull(),
  status: leaveStatusEnum("status").default("PENDING").notNull(),

  // Leave Details
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  totalDays: integer("total_days").notNull(),
  reason: text("reason").notNull(),

  // Approval Information
  approvedBy: uuid("approved_by").references(() => employee.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  approvalNotes: text("approval_notes"),

  // Attachments
  attachmentUrl: varchar("attachment_url", { length: 500 }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Cash Advance table
export const cashAdvance = pgTable("cash_advance", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  status: cashAdvanceStatusEnum("status").default("PENDING").notNull(),

  // Request Details
  reason: text("reason").notNull(),
  requestedDate: date("requested_date").notNull(),

  // Approval Information
  approvedBy: uuid("approved_by").references(() => employee.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  approvalNotes: text("approval_notes"),

  // Payment Information
  paidDate: date("paid_date"),
  paymentMethod: varchar("payment_method", { length: 100 }),

  // Deduction Information
  installmentMonths: integer("installment_months"),
  monthlyDeduction: decimal("monthly_deduction", { precision: 15, scale: 2 }),
  startDeductionMonth: date("start_deduction_month"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Overtime Requests table
export const overtimeRequest = pgTable("overtime_request", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  status: overtimeStatusEnum("status").default("PENDING").notNull(),

  // Overtime Details
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  totalHours: decimal("total_hours", { precision: 5, scale: 2 }).notNull(),
  reason: text("reason").notNull(),

  // Approval Information
  approvedBy: uuid("approved_by").references(() => employee.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  approvalNotes: text("approval_notes"),

  // Calculation Information
  overtimeRate: decimal("overtime_rate", { precision: 5, scale: 2 }).default("1.5"),
  totalOvertimePay: decimal("total_overtime_pay", { precision: 15, scale: 2 }),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Payroll Period table
export const payrollPeriod = pgTable("payroll_period", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  paymentDate: date("payment_date").notNull(),
  isActive: boolean("is_active").default(false).notNull(), // True when payroll is being processed
  isClosed: boolean("is_closed").default(false).notNull(), // True when payroll is finalized
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Payroll Records table
export const payroll = pgTable("payroll", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  payrollPeriodId: uuid("payroll_period_id").references(() => payrollPeriod.id, { onDelete: "cascade" }).notNull(),

  // Income Components
  basicSalary: decimal("basic_salary", { precision: 15, scale: 2 }).notNull(),
  allowance: decimal("allowance", { precision: 15, scale: 2 }).default("0"),
  overtimePay: decimal("overtime_pay", { precision: 15, scale: 2 }).default("0"),
  otherIncome: decimal("other_income", { precision: 15, scale: 2 }).default("0"),

  // Deduction Components
  absences: decimal("absences", { precision: 15, scale: 2 }).default("0"),
  lateDeductions: decimal("late_deductions", { precision: 15, scale: 2 }).default("0"),
  cashAdvanceDeduction: decimal("cash_advance_deduction", { precision: 15, scale: 2 }).default("0"),
  otherDeductions: decimal("other_deductions", { precision: 15, scale: 2 }).default("0"),

  // Summary
  grossSalary: decimal("gross_salary", { precision: 15, scale: 2 }).notNull(),
  totalDeductions: decimal("total_deductions", { precision: 15, scale: 2 }).default("0"),
  netSalary: decimal("net_salary", { precision: 15, scale: 2 }).notNull(),

  // Statistics
  totalWorkDays: integer("total_work_days").notNull(),
  presentDays: integer("present_days").notNull(),
  absentDays: integer("absent_days").default("0"),
  lateDays: integer("late_days").default("0"),
  overtimeHours: decimal("overtime_hours", { precision: 5, scale: 2 }).default("0"),

  // Status
  status: varchar("status", { length: 20 }).default("DRAFT").notNull(), // DRAFT, CALCULATED, APPROVED, PAID

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Notification table
export const notification = pgTable("notification", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id").references(() => employee.id, { onDelete: "cascade" }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  type: varchar("type", { length: 50 }).notNull(), // INFO, SUCCESS, WARNING, ERROR
  category: varchar("category", { length: 50 }).notNull(), // ATTENDANCE, LEAVE, PAYROLL, SYSTEM

  // For linking to related records
  relatedId: uuid("related_id"),
  relatedType: varchar("related_type", { length: 50 }),

  isRead: boolean("is_read").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// System Settings table
export const systemSetting = pgTable("system_setting", {
  id: uuid("id").defaultRandom().primaryKey(),
  key: varchar("key", { length: 255 }).notNull().unique(),
  value: text("value").notNull(),
  description: text("description"),
  category: varchar("category", { length: 100 }).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Relations
export const branchRelations = relations(branch, ({ many }) => ({
  departments: many(department),
  employees: many(employee),
}));

export const departmentRelations = relations(department, ({ one, many }) => ({
  branch: one(branch, {
    fields: [department.branchId],
    references: [branch.id],
  }),
  employees: many(employee),
}));

export const shiftRelations = relations(shift, ({ many }) => ({
  employees: many(employee),
}));

export const employeeRelations = relations(employee, ({ one, many }) => ({
  user: one(user, {
    fields: [employee.userId],
    references: [user.id],
  }),
  branch: one(branch, {
    fields: [employee.branchId],
    references: [branch.id],
  }),
  department: one(department, {
    fields: [employee.departmentId],
    references: [department.id],
  }),
  shift: one(shift, {
    fields: [employee.shiftId],
    references: [shift.id],
  }),
  manager: one(employee, {
    fields: [employee.managerId],
    references: [employee.id],
  }),
  subordinates: many(employee),
  attendanceLogs: many(attendance),
  leaveRequests: many(leaveRequest),
  cashAdvances: many(cashAdvance),
  overtimeRequests: many(overtimeRequest),
  payrollRecords: many(payroll),
  notifications: many(notification),
  approvedLeaves: many(leaveRequest, { relation: "leaveApprover" }),
  approvedCashAdvances: many(cashAdvance, { relation: "cashAdvanceApprover" }),
  approvedOvertimes: many(overtimeRequest, { relation: "overtimeApprover" }),
}));

export const attendanceRelations = relations(attendance, ({ one }) => ({
  employee: one(employee, {
    fields: [attendance.employeeId],
    references: [employee.id],
  }),
}));

export const leaveRequestRelations = relations(leaveRequest, ({ one }) => ({
  employee: one(employee, {
    fields: [leaveRequest.employeeId],
    references: [employee.id],
  }),
  approver: one(employee, {
    fields: [leaveRequest.approvedBy],
    references: [employee.id],
    relation: "leaveApprover",
  }),
}));

export const cashAdvanceRelations = relations(cashAdvance, ({ one }) => ({
  employee: one(employee, {
    fields: [cashAdvance.employeeId],
    references: [employee.id],
  }),
  approver: one(employee, {
    fields: [cashAdvance.approvedBy],
    references: [employee.id],
    relation: "cashAdvanceApprover",
  }),
}));

export const overtimeRequestRelations = relations(overtimeRequest, ({ one }) => ({
  employee: one(employee, {
    fields: [overtimeRequest.employeeId],
    references: [employee.id],
  }),
  approver: one(employee, {
    fields: [overtimeRequest.approvedBy],
    references: [employee.id],
    relation: "overtimeApprover",
  }),
}));

export const payrollPeriodRelations = relations(payrollPeriod, ({ many }) => ({
  payrollRecords: many(payroll),
}));

export const payrollRelations = relations(payroll, ({ one }) => ({
  employee: one(employee, {
    fields: [payroll.employeeId],
    references: [employee.id],
  }),
  payrollPeriod: one(payrollPeriod, {
    fields: [payroll.payrollPeriodId],
    references: [payrollPeriod.id],
  }),
}));

export const notificationRelations = relations(notification, ({ one }) => ({
  employee: one(employee, {
    fields: [notification.employeeId],
    references: [employee.id],
  }),
}));

// Export types for use in application
export type Branch = typeof branch.$inferSelect;
export type NewBranch = typeof branch.$inferInsert;
export type Department = typeof department.$inferSelect;
export type NewDepartment = typeof department.$inferInsert;
export type Shift = typeof shift.$inferSelect;
export type NewShift = typeof shift.$inferInsert;
export type Employee = typeof employee.$inferSelect;
export type NewEmployee = typeof employee.$inferInsert;
export type Attendance = typeof attendance.$inferSelect;
export type NewAttendance = typeof attendance.$inferInsert;
export type LeaveRequest = typeof leaveRequest.$inferSelect;
export type NewLeaveRequest = typeof leaveRequest.$inferInsert;
export type CashAdvance = typeof cashAdvance.$inferSelect;
export type NewCashAdvance = typeof cashAdvance.$inferInsert;
export type OvertimeRequest = typeof overtimeRequest.$inferSelect;
export type NewOvertimeRequest = typeof overtimeRequest.$inferInsert;
export type PayrollPeriod = typeof payrollPeriod.$inferSelect;
export type NewPayrollPeriod = typeof payrollPeriod.$inferInsert;
export type Payroll = typeof payroll.$inferSelect;
export type NewPayroll = typeof payroll.$inferInsert;
export type Notification = typeof notification.$inferSelect;
export type NewNotification = typeof notification.$inferInsert;
export type SystemSetting = typeof systemSetting.$inferSelect;
export type NewSystemSetting = typeof systemSetting.$inferInsert;