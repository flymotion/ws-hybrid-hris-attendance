import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { attendance, employee } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { isWithinRadius, isValidCoordinates, getLocationAddress } from "@/lib/geolocation";
import { faceDetectionService } from "@/lib/face-detection";
import { photoUploadService } from "@/lib/file-upload";
import { calculateBreakHours } from "@/lib/attendance-calculator";
import { nanoid } from "nanoid";
import { eq, and, gte, lte, desc } from "drizzle-orm";

const breakEndSchema = z.object({
  latitude: z.number().min(-90).max(90, 'Invalid latitude'),
  longitude: z.number().min(-180).max(180, 'Invalid longitude'),
  accuracy: z.number().min(0).optional(),
  photoData: z.string().min(1, 'Photo is required'),
  deviceInfo: z.record(z.any()).optional(),
});

export async function POST(request: NextRequest) {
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
      with: {
        branch: true,
      },
    });

    if (!employeeData) {
      return NextResponse.json(
        { error: "Employee profile not found" },
        { status: 404 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedData = breakEndSchema.parse(body);

    // Validate GPS coordinates
    if (!isValidCoordinates(validatedData.latitude, validatedData.longitude)) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates" },
        { status: 400 }
      );
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find today's break start record
    const breakStartRecord = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'BREAK_START'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
      orderBy: desc(attendance.timestamp),
    });

    if (!breakStartRecord) {
      return NextResponse.json(
        { error: "No active break found" },
        { status: 400 }
      );
    }

    // Check if already ended break
    const existingBreakEnd = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'BREAK_END'),
        gte(attendance.timestamp, breakStartRecord.timestamp),
        lt(attendance.timestamp, tomorrow)
      ),
    });

    if (existingBreakEnd) {
      return NextResponse.json(
        { error: "Break already ended" },
        { status: 400 }
      );
    }

    // Validate location within branch radius
    const branchLocation = {
      latitude: parseFloat(employeeData.branch!.latitude.toString()),
      longitude: parseFloat(employeeData.branch!.longitude.toString()),
    };

    const userLocation = {
      latitude: validatedData.latitude,
      longitude: validatedData.longitude,
      accuracy: validatedData.accuracy,
    };

    const locationValidation = isWithinRadius(
      userLocation,
      branchLocation,
      employeeData.branch!.radius
    );

    let photoUrl = '';
    let faceValidation = { isValid: false, errorMessage: '', faceCount: 0, confidence: 0 };

    // Process photo upload and face validation
    try {
      // Convert base64 to file
      const base64Data = validatedData.photoData.split(',')[1];
      const buffer = Buffer.from(base64Data, 'base64');
      const file = new File([buffer], 'break-end.jpg', { type: 'image/jpeg' });

      // Upload photo
      const uploadResult = await photoUploadService.uploadPhoto(file);
      if (uploadResult.success && uploadResult.filePath) {
        photoUrl = uploadResult.filePath;
      }

      // Validate face in photo
      faceValidation = await faceDetectionService.validateSelfie(
        validatedData.photoData
      );
    } catch (error) {
      console.error('Photo processing error:', error);
      faceValidation = {
        isValid: false,
        errorMessage: 'Failed to process photo',
        faceCount: 0,
        confidence: 0,
      };
    }

    // Get address from coordinates
    let address = '';
    try {
      address = await getLocationAddress(userLocation);
    } catch (error) {
      console.error('Address lookup error:', error);
      address = 'Unknown location';
    }

    const now = new Date();

    // Calculate break duration
    let breakDuration = 0;
    try {
      breakDuration = calculateBreakHours(breakStartRecord.timestamp, now);
    } catch (error) {
      console.error('Break duration calculation error:', error);
    }

    // Get today's check-in record for context
    const checkInRecord = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'CHECK_IN'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
      orderBy: desc(attendance.timestamp),
    });

    // Create attendance record
    const attendanceRecord = await db.insert(attendance).values({
      id: nanoid(),
      employeeId: employeeData.id,
      type: 'BREAK_END',
      timestamp: now,
      latitude: validatedData.latitude.toString(),
      longitude: validatedData.longitude.toString(),
      accuracy: validatedData.accuracy,
      address,
      photoUrl,
      photoFaceData: faceValidation.faceCount > 0 ? {
        faceCount: faceValidation.faceCount,
        confidence: faceValidation.confidence,
      } : null,
      isLocationValid: locationValidation.isWithinRadius,
      isFaceValid: faceValidation.isValid,
      validationMessage: !locationValidation.isWithinRadius
        ? 'Outside office radius'
        : !faceValidation.isValid
        ? faceValidation.errorMessage
        : 'Break ended successfully',
      deviceInfo: validatedData.deviceInfo,
      ipAddress: request.headers.get('x-forwarded-for') ||
                 request.headers.get('x-real-ip') ||
                 'unknown',
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    return NextResponse.json({
      success: true,
      message: locationValidation.isWithinRadius && faceValidation.isValid
        ? 'Break ended successfully'
        : 'Break ended with warnings',
      attendance: attendanceRecord[0],
      breakSummary: {
        breakStartTime: breakStartRecord.timestamp,
        breakEndTime: now,
        breakDuration: Math.round(breakDuration * 100) / 100, // Round to 2 decimal places
        breakDurationMinutes: Math.round(breakDuration * 60),
        checkInTime: checkInRecord?.timestamp,
      },
      validations: {
        location: {
          isValid: locationValidation.isWithinRadius,
          distance: locationValidation.distance,
          branchRadius: employeeData.branch!.radius,
          branchLocation: {
            latitude: parseFloat(employeeData.branch!.latitude.toString()),
            longitude: parseFloat(employeeData.branch!.longitude.toString()),
          },
        },
        face: {
          isValid: faceValidation.isValid,
          faceCount: faceValidation.faceCount,
          confidence: faceValidation.confidence,
          errorMessage: faceValidation.errorMessage,
        },
      },
      address,
    });
  } catch (error) {
    console.error('Break end error:', error);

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