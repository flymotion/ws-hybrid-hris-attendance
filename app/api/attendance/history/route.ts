import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { attendance, employee, user } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { eq, and, gte, lte, desc, like } from "drizzle-orm";
import { processAttendanceRecords } from "@/lib/attendance-calculator";

const historySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  employeeId: z.string().uuid().optional(),
});

export async function GET(request: NextRequest) {
  try {
    // Get authenticated user
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const userId = session.user.id;

    // Get employee information to determine role
    const employeeData = await db.query.employee.findFirst({
      where: (employee, { eq }) => eq(employee.userId, userId),
      with: {
        user: {
          columns: {
            name: true,
            email: true,
          },
        },
      },
    });

    if (!employeeData) {
      return NextResponse.json(
        { error: "Employee profile not found" },
        { status: 404 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const params = historySchema.parse({
      startDate: searchParams.get('startDate'),
      endDate: searchParams.get('endDate'),
      page: searchParams.get('page'),
      limit: searchParams.get('limit'),
      employeeId: searchParams.get('employeeId'),
    });

    const { page, limit } = params;
    const offset = (page - 1) * limit;

    // Build date filter
    let startDate: Date;
    let endDate: Date;

    if (params.startDate && params.endDate) {
      startDate = new Date(params.startDate);
      endDate = new Date(params.endDate);
      endDate.setHours(23, 59, 59, 999); // Include entire day
    } else {
      // Default to current month
      const now = new Date();
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      endDate.setHours(23, 59, 59, 999);
    }

    // Determine which employees to query
    let employeeIds: string[] = [];
    let canViewAllEmployees = false;

    if (employeeData.role === 'ADMIN' || employeeData.role === 'HR') {
      // Admin and HR can view all employees or specific employee if employeeId is provided
      canViewAllEmployees = true;
      if (params.employeeId) {
        // Specific employee requested
        employeeIds = [params.employeeId];
      } else {
        // Get all employees
        const allEmployees = await db.query.employee.findMany({
          columns: { id: true },
        });
        employeeIds = allEmployees.map(emp => emp.id);
      }
    } else {
      // Regular employees can only view their own attendance
      employeeIds = [employeeData.id];
    }

    if (employeeIds.length === 0) {
      return NextResponse.json({
        attendanceRecords: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
        },
        summary: {
          totalRecords: 0,
          presentDays: 0,
          absentDays: 0,
          lateDays: 0,
          totalOvertimeHours: 0,
        },
      });
    }

    // Build where conditions
    const whereConditions = [
      gte(attendance.timestamp, startDate),
      lte(attendance.timestamp, endDate),
    ];

    // Add employee filter
    if (employeeIds.length > 0) {
      whereConditions.push(
        employeeIds.length === 1
          ? eq(attendance.employeeId, employeeIds[0])
          : like(attendance.employeeId, `%`) // This is a placeholder - in practice, you'd use `in` operator
      );
    }

    // Get attendance records with pagination
    const attendanceRecords = await db
      .select({
        attendance: attendance,
        employee: {
          id: employee.id,
          employeeId: employee.employeeId,
          user: {
            name: user.name,
            email: user.email,
          },
          position: employee.position,
          departmentId: employee.departmentId,
          branchId: employee.branchId,
        },
      })
      .from(attendance)
      .leftJoin(employee, eq(attendance.employeeId, employee.id))
      .leftJoin(user, eq(employee.userId, user.id))
      .where(and(...whereConditions))
      .orderBy(desc(attendance.timestamp))
      .limit(limit)
      .offset(offset);

    // Get total count for pagination
    const totalCountResult = await db
      .select({ count: attendance.id })
      .from(attendance)
      .where(and(...whereConditions));

    const total = totalCountResult.length;

    // Group records by employee and date for better processing
    const groupedRecords = attendanceRecords.reduce((acc, record) => {
      const employeeId = record.employee?.id || 'unknown';
      const date = new Date(record.attendance.timestamp).toDateString();

      if (!acc[employeeId]) {
        acc[employeeId] = {};
      }

      if (!acc[employeeId][date]) {
        acc[employeeId][date] = {
          employee: record.employee,
          date,
          records: [],
        };
      }

      acc[employeeId][date].records.push(record.attendance);
      return acc;
    }, {} as any);

    // Process each day's records
    const processedRecords: any[] = [];
    for (const employeeId in groupedRecords) {
      for (const date in groupedRecords[employeeId]) {
        const dayData = groupedRecords[employeeId][date];
        const records = dayData.records.sort((a: any, b: any) =>
          new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
        );

        // Determine attendance status for the day
        const checkIn = records.find(r => r.type === 'CHECK_IN');
        const checkOut = records.find(r => r.type === 'CHECK_OUT');
        const breakStart = records.find(r => r.type === 'BREAK_START');
        const breakEnd = records.find(r => r.type === 'BREAK_END');
        const overtimeStart = records.find(r => r.type === 'OVERTIME_START');
        const overtimeEnd = records.find(r => r.type === 'OVERTIME_END');

        let status = 'ABSENT';
        if (checkIn) {
          status = 'PRESENT';
          if (checkIn.validationMessage?.includes('late') ||
              new Date(checkIn.timestamp).getHours() > 9) {
            status = 'LATE';
          }
        }

        processedRecords.push({
          employee: dayData.employee,
          date,
          status,
          records,
          checkIn,
          checkOut,
          breakStart,
          breakEnd,
          overtimeStart,
          overtimeEnd,
        });
      }
    }

    // Calculate summary statistics
    const summary = {
      totalRecords: processedRecords.length,
      presentDays: processedRecords.filter(r => r.status === 'PRESENT').length,
      absentDays: processedRecords.filter(r => r.status === 'ABSENT').length,
      lateDays: processedRecords.filter(r => r.status === 'LATE').length,
      totalOvertimeHours: processedRecords.reduce((sum, r) => {
        if (r.overtimeStart && r.overtimeEnd) {
          const hours = (new Date(r.overtimeEnd.timestamp).getTime() -
                        new Date(r.overtimeStart.timestamp).getTime()) / (1000 * 60 * 60);
          return sum + hours;
        }
        return sum;
      }, 0),
    };

    return NextResponse.json({
      attendanceRecords: processedRecords,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary,
      filters: {
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        employeeId: params.employeeId || null,
      },
    });
  } catch (error) {
    console.error('Attendance history error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid input", details: error.errors },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}