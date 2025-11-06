import { z } from 'zod';
import {
  Attendance,
  Employee,
  LeaveRequest,
  OvertimeRequest,
  attendanceTypeEnum
} from '@/db/schema/hris';

/**
 * Attendance calculation utilities
 */

export interface AttendanceRecord {
  date: string;
  checkIn?: Date;
  checkOut?: Date;
  breakStart?: Date;
  breakEnd?: Date;
  overtimeStart?: Date;
  overtimeEnd?: Date;
  totalWorkHours: number;
  totalOvertimeHours: number;
  isLate: boolean;
  isAbsent: boolean;
  lateMinutes: number;
}

export interface PayrollCalculation {
  grossSalary: number;
  overtimePay: number;
  lateDeduction: number;
  absenceDeduction: number;
  totalDeductions: number;
  netSalary: number;
  workDays: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  overtimeHours: number;
}

/**
 * Calculate work hours between two timestamps
 */
export function calculateWorkHours(checkIn: Date, checkOut: Date): number {
  if (!checkIn || !checkOut) return 0;

  const diffMs = checkOut.getTime() - checkIn.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  return Math.max(0, diffHours);
}

/**
 * Calculate break hours
 */
export function calculateBreakHours(breakStart: Date, breakEnd: Date): number {
  if (!breakStart || !breakEnd) return 0;

  const diffMs = breakEnd.getTime() - breakStart.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  return Math.max(0, diffHours);
}

/**
 * Calculate overtime hours
 */
export function calculateOvertimeHours(overtimeStart: Date, overtimeEnd: Date): number {
  if (!overtimeStart || !overtimeEnd) return 0;

  const diffMs = overtimeEnd.getTime() - overtimeStart.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  return Math.max(0, diffHours);
}

/**
 * Check if employee is late
 */
export function isLate(checkIn: Date, shiftStart: string, toleranceMinutes: number = 15): boolean {
  if (!checkIn || !shiftStart) return false;

  const [hours, minutes] = shiftStart.split(':').map(Number);
  const shiftStartDateTime = new Date(checkIn);
  shiftStartDateTime.setHours(hours, minutes, 0, 0);

  const toleranceMs = toleranceMinutes * 60 * 1000;
  return checkIn.getTime() > (shiftStartDateTime.getTime() + toleranceMs);
}

/**
 * Calculate late minutes
 */
export function calculateLateMinutes(checkIn: Date, shiftStart: string, toleranceMinutes: number = 15): number {
  if (!checkIn || !shiftStart || !isLate(checkIn, shiftStart, toleranceMinutes)) return 0;

  const [hours, minutes] = shiftStart.split(':').map(Number);
  const shiftStartDateTime = new Date(checkIn);
  shiftStartDateTime.setHours(hours, minutes, 0, 0);

  const lateMs = checkIn.getTime() - shiftStartDateTime.getTime() - (toleranceMinutes * 60 * 1000);
  return Math.max(0, Math.ceil(lateMs / (1000 * 60)));
}

/**
 * Process attendance records for a date range
 */
export function processAttendanceRecords(
  attendances: Attendance[],
  employee: Employee,
  startDate: Date,
  endDate: Date
): AttendanceRecord[] {
  const records: AttendanceRecord[] = [];
  const workdays = getWorkdaysInRange(startDate, endDate, employee.shift?.workdays || [1, 2, 3, 4, 5]);

  for (const workday of workdays) {
    const dayAttendances = attendances.filter(att => {
      const attDate = new Date(att.timestamp).toDateString();
      return attDate === workday.toDateString();
    });

    const record = processDailyAttendance(dayAttendances, workday, employee);
    records.push(record);
  }

  return records;
}

/**
 * Process attendance for a single day
 */
function processDailyAttendance(
  attendances: Attendance[],
  date: Date,
  employee: Employee
): AttendanceRecord {
  const checkIn = attendances.find(a => a.type === 'CHECK_IN')?.timestamp;
  const checkOut = attendances.find(a => a.type === 'CHECK_OUT')?.timestamp;
  const breakStart = attendances.find(a => a.type === 'BREAK_START')?.timestamp;
  const breakEnd = attendances.find(a => a.type === 'BREAK_END')?.timestamp;
  const overtimeStart = attendances.find(a => a.type === 'OVERTIME_START')?.timestamp;
  const overtimeEnd = attendances.find(a => a.type === 'OVERTIME_END')?.timestamp;

  let totalWorkHours = 0;
  let totalOvertimeHours = 0;

  if (checkIn && checkOut) {
    let workHours = calculateWorkHours(checkIn, checkOut);

    // Subtract break time if both break start and end exist
    if (breakStart && breakEnd) {
      const breakHours = calculateBreakHours(breakStart, breakEnd);
      workHours -= breakHours;
    }

    totalWorkHours = Math.max(0, workHours);
  }

  if (overtimeStart && overtimeEnd) {
    totalOvertimeHours = calculateOvertimeHours(overtimeStart, overtimeEnd);
  }

  const isLate = checkIn ? isLate(checkIn, employee.shift?.startTime || '09:00', employee.shift?.toleranceMinutes || 15) : false;
  const lateMinutes = checkIn ? calculateLateMinutes(checkIn, employee.shift?.startTime || '09:00', employee.shift?.toleranceMinutes || 15) : 0;
  const isAbsent = !checkIn;

  return {
    date: date.toISOString().split('T')[0],
    checkIn,
    checkOut,
    breakStart,
    breakEnd,
    overtimeStart,
    overtimeEnd,
    totalWorkHours,
    totalOvertimeHours,
    isLate,
    isAbsent,
    lateMinutes
  };
}

/**
 * Get workdays in date range
 */
function getWorkdaysInRange(startDate: Date, endDate: Date, workdays: number[]): Date[] {
  const dates: Date[] = [];
  const current = new Date(startDate);

  while (current <= endDate) {
    const dayOfWeek = current.getDay() === 0 ? 7 : current.getDay(); // Convert Sunday (0) to 7
    if (workdays.includes(dayOfWeek)) {
      dates.push(new Date(current));
    }
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

/**
 * Calculate payroll for employee in a period
 */
export function calculatePayroll(
  attendanceRecords: AttendanceRecord[],
  employee: Employee,
  leaveRequests: LeaveRequest[] = [],
  overtimeRequests: OvertimeRequest[] = [],
  cashAdvances: any[] = []
): PayrollCalculation {
  const basicSalary = Number(employee.basicSalary || 0);
  const allowance = Number(employee.allowance || 0);
  const overtimeRate = Number(employee.overtimeRate || 1.5);
  const latePenaltyPerMinute = 5000; // From system settings

  // Count statistics
  const workDays = attendanceRecords.length;
  const presentDays = attendanceRecords.filter(r => !r.isAbsent).length;
  const absentDays = attendanceRecords.filter(r => r.isAbsent).length;
  const lateDays = attendanceRecords.filter(r => r.isLate).length;

  // Calculate total work hours and overtime hours
  const totalWorkHours = attendanceRecords.reduce((sum, record) => sum + record.totalWorkHours, 0);
  const totalOvertimeHours = attendanceRecords.reduce((sum, record) => sum + record.totalOvertimeHours, 0);

  // Calculate approved overtime pay
  const approvedOvertimeHours = overtimeRequests
    .filter(req => req.status === 'APPROVED')
    .reduce((sum, req) => sum + Number(req.totalHours), 0);

  const hourlyRate = basicSalary / (workDays * 8); // Assuming 8 hours workday
  const overtimePay = approvedOvertimeHours * hourlyRate * overtimeRate;

  // Calculate deductions
  const totalLateMinutes = attendanceRecords.reduce((sum, record) => sum + record.lateMinutes, 0);
  const lateDeduction = totalLateMinutes * latePenaltyPerMinute;

  // Calculate daily deduction for absences
  const dailyRate = basicSalary / workDays;
  const approvedLeaveDays = leaveRequests
    .filter(req => req.status === 'APPROVED')
    .reduce((sum, req) => sum + req.totalDays, 0);

  const unpaidLeaveDays = Math.max(0, absentDays - approvedLeaveDays);
  const absenceDeduction = unpaidLeaveDays * dailyRate;

  // Calculate cash advance deductions
  const cashAdvanceDeduction = cashAdvances
    .filter(ca => ca.status === 'DEDUCTED')
    .reduce((sum, ca) => sum + Number(ca.monthlyDeduction || 0), 0);

  // Calculate totals
  const grossSalary = basicSalary + allowance + overtimePay;
  const totalDeductions = lateDeduction + absenceDeduction + cashAdvanceDeduction;
  const netSalary = grossSalary - totalDeductions;

  return {
    grossSalary,
    overtimePay,
    lateDeduction,
    absenceDeduction,
    totalDeductions,
    netSalary,
    workDays,
    presentDays,
    absentDays,
    lateDays,
    overtimeHours: totalOvertimeHours + approvedOvertimeHours
  };
}

/**
 * Generate payroll report data
 */
export function generatePayrollReport(
  employees: Employee[],
  payrollPeriod: { startDate: Date; endDate: Date },
  attendances: Attendance[],
  leaveRequests: LeaveRequest[],
  overtimeRequests: OvertimeRequest[],
  cashAdvances: any[]
) {
  const reports = employees.map(employee => {
    const employeeAttendances = attendances.filter(att => att.employeeId === employee.id);
    const employeeLeaves = leaveRequests.filter(leave => leave.employeeId === employee.id);
    const employeeOvertimes = overtimeRequests.filter(ot => ot.employeeId === employee.id);
    const employeeCashAdvances = cashAdvances.filter(ca => ca.employeeId === employee.id);

    const attendanceRecords = processAttendanceRecords(
      employeeAttendances,
      employee,
      payrollPeriod.startDate,
      payrollPeriod.endDate
    );

    const payroll = calculatePayroll(
      attendanceRecords,
      employee,
      employeeLeaves,
      employeeOvertimes,
      employeeCashAdvances
    );

    return {
      employeeId: employee.id,
      employeeName: employee.userId, // Should be populated with actual user name
      employeeId: employee.employeeId,
      department: employee.departmentId, // Should be populated with actual department name
      position: employee.position,
      basicSalary: Number(employee.basicSalary || 0),
      allowance: Number(employee.allowance || 0),
      ...payroll
    };
  });

  return reports;
}

/**
 * Calculate attendance statistics
 */
export function calculateAttendanceStats(
  attendanceRecords: AttendanceRecord[]
): {
  totalRecords: number;
  presentPercentage: number;
  absentPercentage: number;
  latePercentage: number;
  averageWorkHours: number;
  totalOvertimeHours: number;
} {
  const totalRecords = attendanceRecords.length;
  const presentRecords = attendanceRecords.filter(r => !r.isAbsent);
  const lateRecords = attendanceRecords.filter(r => r.isLate);

  const totalWorkHours = attendanceRecords.reduce((sum, record) => sum + record.totalWorkHours, 0);
  const totalOvertimeHours = attendanceRecords.reduce((sum, record) => sum + record.totalOvertimeHours, 0);

  return {
    totalRecords,
    presentPercentage: totalRecords > 0 ? (presentRecords.length / totalRecords) * 100 : 0,
    absentPercentage: totalRecords > 0 ? ((totalRecords - presentRecords.length) / totalRecords) * 100 : 0,
    latePercentage: totalRecords > 0 ? (lateRecords.length / totalRecords) * 100 : 0,
    averageWorkHours: totalRecords > 0 ? totalWorkHours / totalRecords : 0,
    totalOvertimeHours
  };
}

/**
 * Validate attendance data
 */
export const attendanceValidationSchema = z.object({
  type: z.enum(['CHECK_IN', 'CHECK_OUT', 'BREAK_START', 'BREAK_END', 'OVERTIME_START', 'OVERTIME_END']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracy: z.number().optional(),
  photoUrl: z.string().url().optional(),
  timestamp: z.date().optional(),
  deviceInfo: z.record(z.any()).optional(),
  ipAddress: z.string().optional()
});

/**
 * Get attendance summary for dashboard
 */
export function getAttendanceSummary(
  attendances: Attendance[],
  employeeId?: string,
  dateFilter?: { startDate: Date; endDate: Date }
) {
  let filteredAttendances = attendances;

  if (employeeId) {
    filteredAttendances = filteredAttendances.filter(att => att.employeeId === employeeId);
  }

  if (dateFilter) {
    filteredAttendances = filteredAttendances.filter(att => {
      const attDate = new Date(att.timestamp);
      return attDate >= dateFilter.startDate && attDate <= dateFilter.endDate;
    });
  }

  const checkIns = filteredAttendances.filter(att => att.type === 'CHECK_IN');
  const checkOuts = filteredAttendances.filter(att => att.type === 'CHECK_OUT');
  const breakStarts = filteredAttendances.filter(att => att.type === 'BREAK_START');
  const overtimeStarts = filteredAttendances.filter(att => att.type === 'OVERTIME_START');

  return {
    totalCheckIns: checkIns.length,
    totalCheckOuts: checkOuts.length,
    totalBreaks: breakStarts.length,
    totalOvertime: overtimeStarts.length,
    lastAttendance: filteredAttendances.length > 0
      ? filteredAttendances.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0]
      : null
  };
}