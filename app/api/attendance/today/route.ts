import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { attendance, employee } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { eq, and, gte, lte, desc } from "drizzle-orm";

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

    // Get employee information
    const employeeData = await db.query.employee.findFirst({
      where: (employee, { eq }) => eq(employee.userId, userId),
    });

    if (!employeeData) {
      return NextResponse.json(
        { error: "Employee profile not found" },
        { status: 404 }
      );
    }

    // Get today's date range
    const today = new Date();
    const startOfDay = new Date(today);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(today);
    endOfDay.setHours(23, 59, 59, 999);

    // Get today's attendance records
    const todayRecords = await db.query.attendance.findMany({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        gte(attendance.timestamp, startOfDay),
        lte(attendance.timestamp, endOfDay)
      ),
      orderBy: desc(attendance.timestamp),
    });

    // Determine current state and available actions
    const checkIn = todayRecords.find(r => r.type === 'CHECK_IN');
    const checkOut = todayRecords.find(r => r.type === 'CHECK_OUT');
    const breakStart = todayRecords.find(r => r.type === 'BREAK_START');
    const breakEnd = todayRecords.find(r => r.type === 'BREAK_END');
    const overtimeStart = todayRecords.find(r => r.type === 'OVERTIME_START');
    const overtimeEnd = todayRecords.find(r => r.type === 'OVERTIME_END');

    let currentStatus = 'NOT_CHECKED_IN';
    let canCheckIn = true;
    let canCheckOut = false;
    let canBreakStart = false;
    let canBreakEnd = false;
    let canOvertimeStart = false;
    let canOvertimeEnd = false;

    if (checkIn) {
      currentStatus = 'CHECKED_IN';
      canCheckIn = false;
      canCheckOut = true;
      canBreakStart = true;
      canOvertimeStart = true;

      if (breakStart && !breakEnd) {
        currentStatus = 'ON_BREAK';
        canBreakStart = false;
        canBreakEnd = true;
        canOvertimeStart = false;
        canCheckOut = false;
      }

      if (overtimeStart && !overtimeEnd) {
        currentStatus = 'ON_OVERTIME';
        canOvertimeStart = false;
        canOvertimeEnd = true;
        canBreakStart = false;
        canCheckOut = false;
      }

      if (checkOut) {
        currentStatus = 'CHECKED_OUT';
        canCheckIn = false;
        canCheckOut = false;
        canBreakStart = false;
        canBreakEnd = false;
        canOvertimeStart = false;
        canOvertimeEnd = false;
      }
    }

    return NextResponse.json({
      currentStatus,
      canCheckIn,
      canCheckOut,
      canBreakStart,
      canBreakEnd,
      canOvertimeStart,
      canOvertimeEnd,
      todayRecords,
      summary: {
        totalRecords: todayRecords.length,
        checkInTime: checkIn?.timestamp,
        checkOutTime: checkOut?.timestamp,
        currentRecord: todayRecords[0]?.timestamp,
        lastAction: todayRecords[0]?.type,
      },
    });
  } catch (error) {
    console.error('Today attendance error:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}