import { z } from 'zod';
import {
  userRoleEnum,
  genderEnum,
  maritalStatusEnum,
  employmentStatusEnum,
  attendanceTypeEnum,
  leaveStatusEnum,
  leaveTypeEnum,
  cashAdvanceStatusEnum,
  overtimeStatusEnum
} from '@/db/schema/hris';

/**
 * Common validation patterns
 */
export const emailSchema = z.string().email('Invalid email address');
export const phoneSchema = z.string().regex(/^[+]?[\d\s\-\(\)]+$/, 'Invalid phone number format');
export const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const uuidSchema = z.string().uuid('Invalid ID format');

/**
 * Authentication validations
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
  otp: z.string().optional(),
});

export const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password'),
  phone: phoneSchema.optional(),
  role: userRoleEnum.optional().default('EMPLOYEE'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const otpSchema = z.object({
  email: emailSchema,
  code: z.string().length(6, 'OTP code must be 6 digits'),
});

/**
 * Employee validations
 */
export const employeeSchema = z.object({
  userId: uuidSchema.optional(),
  employeeId: z.string().min(3, 'Employee ID must be at least 3 characters'),
  branchId: uuidSchema,
  departmentId: uuidSchema.optional(),
  shiftId: uuidSchema.optional(),
  role: userRoleEnum.default('EMPLOYEE'),

  // Personal Information
  gender: genderEnum.optional(),
  dateOfBirth: z.coerce.date().optional(),
  placeOfBirth: z.string().optional(),
  maritalStatus: maritalStatusEnum.optional(),
  nationality: z.string().optional(),
  religion: z.string().optional(),

  // Contact Information
  phone: phoneSchema.optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  postalCode: z.string().optional(),

  // Employment Information
  employmentStatus: employmentStatusEnum.default('ACTIVE'),
  hireDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  position: z.string().optional(),
  jobTitle: z.string().optional(),
  managerId: uuidSchema.optional(),

  // Salary Information
  basicSalary: z.coerce.number().min(0, 'Basic salary must be positive'),
  allowance: z.coerce.number().min(0, 'Allowance must be positive').default(0),
  overtimeRate: z.coerce.number().min(1, 'Overtime rate must be at least 1').default(1.5),

  // Bank Information
  bankName: z.string().optional(),
  bankAccount: z.string().optional(),
  npwpNumber: z.string().optional(),
  bpjsNumber: z.string().optional(),
});

export const employeeUpdateSchema = employeeSchema.partial();

/**
 * Branch validations
 */
export const branchSchema = z.object({
  name: z.string().min(2, 'Branch name must be at least 2 characters'),
  code: z.string().min(2, 'Branch code must be at least 2 characters'),
  address: z.string().optional(),
  latitude: z.coerce.number().min(-90).max(90, 'Latitude must be between -90 and 90'),
  longitude: z.coerce.number().min(-180).max(180, 'Longitude must be between -180 and 180'),
  radius: z.coerce.number().min(10, 'Radius must be at least 10 meters').default(100),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  isActive: z.boolean().default(true),
});

/**
 * Department validations
 */
export const departmentSchema = z.object({
  name: z.string().min(2, 'Department name must be at least 2 characters'),
  code: z.string().min(2, 'Department code must be at least 2 characters'),
  description: z.string().optional(),
  branchId: uuidSchema,
  isActive: z.boolean().default(true),
});

/**
 * Shift validations
 */
export const shiftSchema = z.object({
  name: z.string().min(2, 'Shift name must be at least 2 characters'),
  code: z.string().min(2, 'Shift code must be at least 2 characters'),
  startTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  endTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)'),
  breakStartTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)').optional(),
  breakEndTime: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format (HH:MM)').optional(),
  workdays: z.array(z.number().min(1).max(7)).min(1, 'At least one workday is required'),
  toleranceMinutes: z.coerce.number().min(0).default(15),
  isActive: z.boolean().default(true),
});

/**
 * Attendance validations
 */
export const attendanceSchema = z.object({
  type: attendanceTypeEnum,
  latitude: z.coerce.number().min(-90).max(90, 'Invalid latitude'),
  longitude: z.coerce.number().min(-180).max(180, 'Invalid longitude'),
  accuracy: z.coerce.number().min(0).optional(),
  photoUrl: z.string().url().optional(),
  timestamp: z.coerce.date().optional(),
  deviceInfo: z.record(z.any()).optional(),
  ipAddress: z.string().optional(),
});

export const attendanceCheckInSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('CHECK_IN'),
});

export const attendanceCheckOutSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('CHECK_OUT'),
});

export const attendanceBreakStartSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('BREAK_START'),
});

export const attendanceBreakEndSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('BREAK_END'),
});

export const attendanceOvertimeStartSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('OVERTIME_START'),
});

export const attendanceOvertimeEndSchema = attendanceSchema.pick({
  latitude: true,
  longitude: true,
  accuracy: true,
  photoUrl: true,
  deviceInfo: true,
  ipAddress: true,
}).extend({
  type: z.literal('OVERTIME_END'),
});

/**
 * Leave Request validations
 */
export const leaveRequestSchema = z.object({
  employeeId: uuidSchema.optional(),
  type: leaveTypeEnum,
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  reason: z.string().min(10, 'Reason must be at least 10 characters'),
  attachmentUrl: z.string().url().optional(),
}).refine((data) => data.endDate >= data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
}).refine((data) => {
  const days = Math.ceil((data.endDate.getTime() - data.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return days <= 30; // Maximum 30 days
}, {
  message: "Leave duration cannot exceed 30 days",
  path: ["endDate"],
});

export const leaveApprovalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  approvalNotes: z.string().optional(),
});

/**
 * Cash Advance validations
 */
export const cashAdvanceSchema = z.object({
  employeeId: uuidSchema.optional(),
  amount: z.coerce.number().min(50000, 'Minimum amount is Rp 50,000'),
  reason: z.string().min(10, 'Reason must be at least 10 characters'),
  requestedDate: z.coerce.date(),
  installmentMonths: z.coerce.number().min(1).max(12, 'Installment period must be 1-12 months').optional(),
});

export const cashAdvanceApprovalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  approvalNotes: z.string().optional(),
  paymentMethod: z.string().optional(),
  installmentMonths: z.coerce.number().min(1).max(12).optional(),
});

/**
 * Overtime Request validations
 */
export const overtimeRequestSchema = z.object({
  employeeId: uuidSchema.optional(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  reason: z.string().min(10, 'Reason must be at least 10 characters'),
}).refine((data) => data.endTime > data.startTime, {
  message: "End time must be after start time",
  path: ["endTime"],
}).refine((data) => {
  const hours = (data.endTime.getTime() - data.startTime.getTime()) / (1000 * 60 * 60);
  return hours <= 12; // Maximum 12 hours overtime
}, {
  message: "Overtime duration cannot exceed 12 hours",
  path: ["endTime"],
});

export const overtimeApprovalSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  approvalNotes: z.string().optional(),
  overtimeRate: z.coerce.number().min(1).optional(),
});

/**
 * Payroll validations
 */
export const payrollPeriodSchema = z.object({
  name: z.string().min(3, 'Period name must be at least 3 characters'),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  paymentDate: z.coerce.date(),
}).refine((data) => data.endDate > data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
}).refine((data) => data.paymentDate >= data.endDate, {
  message: "Payment date must be after or equal to end date",
  path: ["paymentDate"],
});

/**
 * System Settings validations
 */
export const systemSettingSchema = z.object({
  key: z.string().min(3, 'Setting key must be at least 3 characters'),
  value: z.string().min(1, 'Setting value is required'),
  description: z.string().optional(),
  category: z.string().min(3, 'Category must be at least 3 characters'),
  isActive: z.boolean().default(true),
});

/**
 * Report generation validations
 */
export const attendanceReportSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  employeeIds: uuidSchema.array().optional(),
  departmentIds: uuidSchema.array().optional(),
  branchIds: uuidSchema.array().optional(),
  format: z.enum(['PDF', 'EXCEL']).default('EXCEL'),
}).refine((data) => data.endDate >= data.startDate, {
  message: "End date must be after start date",
  path: ["endDate"],
});

export const payrollReportSchema = attendanceReportSchema;

/**
 * Import/Export validations
 */
export const employeeImportSchema = z.object({
  file: z.any().refine((file) => file?.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                    file?.type === 'application/vnd.ms-excel', {
    message: "Only Excel files are allowed",
  }),
});

/**
 * Password reset validations
 */
export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

/**
 * Profile update validations
 */
export const profileUpdateSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: phoneSchema.optional(),
  address: z.string().optional(),
  currentPassword: z.string().optional(),
  newPassword: passwordSchema.optional(),
}).refine((data) => {
  // If new password is provided, current password must also be provided
  if (data.newPassword && !data.currentPassword) {
    return false;
  }
  return true;
}, {
  message: "Current password is required to change password",
  path: ["currentPassword"],
});

/**
 * Search and filter validations
 */
export const searchSchema = z.object({
  query: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const attendanceFilterSchema = searchSchema.extend({
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  employeeId: uuidSchema.optional(),
  departmentId: uuidSchema.optional(),
  branchId: uuidSchema.optional(),
  type: attendanceTypeEnum.optional(),
  status: z.enum(['PRESENT', 'ABSENT', 'LATE']).optional(),
});

/**
 * Export all schemas for easy import
 */
export const validations = {
  // Auth
  login: loginSchema,
  register: registerSchema,
  otp: otpSchema,
  forgotPassword: forgotPasswordSchema,
  resetPassword: resetPasswordSchema,

  // Employee
  employee: employeeSchema,
  employeeUpdate: employeeUpdateSchema,
  profileUpdate: profileUpdateSchema,

  // Organization
  branch: branchSchema,
  department: departmentSchema,
  shift: shiftSchema,

  // Attendance
  attendance: attendanceSchema,
  checkIn: attendanceCheckInSchema,
  checkOut: attendanceCheckOutSchema,
  breakStart: attendanceBreakStartSchema,
  breakEnd: attendanceBreakEndSchema,
  overtimeStart: attendanceOvertimeStartSchema,
  overtimeEnd: attendanceOvertimeEndSchema,

  // Requests
  leaveRequest: leaveRequestSchema,
  leaveApproval: leaveApprovalSchema,
  cashAdvance: cashAdvanceSchema,
  cashAdvanceApproval: cashAdvanceApprovalSchema,
  overtimeRequest: overtimeRequestSchema,
  overtimeApproval: overtimeApprovalSchema,

  // Payroll
  payrollPeriod: payrollPeriodSchema,

  // Settings
  systemSetting: systemSettingSchema,

  // Reports
  attendanceReport: attendanceReportSchema,
  payrollReport: payrollReportSchema,

  // Import/Export
  employeeImport: employeeImportSchema,

  // Search/Filter
  search: searchSchema,
  attendanceFilter: attendanceFilterSchema,
};