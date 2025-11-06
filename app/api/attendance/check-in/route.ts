import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { attendance, employee, branch, shift } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { isWithinRadius, isValidCoordinates, getLocationAddress } from "@/lib/geolocation";
import { faceDetectionService } from "@/lib/face-detection";
import { photoUploadService } from "@/lib/file-upload";
import { nanoid } from "nanoid";
import { eq, and, gte, lte } from "drizzle-orm";

const checkInSchema = z.object({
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
        shift: true,
      },
    });

    if (!employeeData) {
      return NextResponse.json(
        { error: "Employee profile not found" },
        { status: 404 }
      );
    }

    if (!employeeData.isActive || employeeData.employmentStatus !== 'ACTIVE') {
      return NextResponse.json(
        { error: "Employee account is not active" },
        { status: 403 }
      );
    }

    if (!employeeData.branch || !employeeData.shift) {
      return NextResponse.json(
        { error: "Employee branch or shift not assigned" },
        { status: 400 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const validatedData = checkInSchema.parse(body);

    // Validate GPS coordinates
    if (!isValidCoordinates(validatedData.latitude, validatedData.longitude)) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates" },
        { status: 400 }
      );
    }

    // Check if already checked in today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existingCheckIn = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'CHECK_IN'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
    });

    if (existingCheckIn) {
      return NextResponse.json(
        { error: "Already checked in today" },
        { status: 400 }
      );
    }

    // Validate location within branch radius
    const branchLocation = {
      latitude: parseFloat(employeeData.branch.latitude.toString()),
      longitude: parseFloat(employeeData.branch.longitude.toString()),
    };

    const userLocation = {
      latitude: validatedData.latitude,
      longitude: validatedData.longitude,
      accuracy: validatedData.accuracy,
    };

    const locationValidation = isWithinRadius(
      userLocation,
      branchLocation,
      employeeData.branch.radius
    );

    let photoUrl = '';
    let faceValidation = { isValid: false, errorMessage: '', faceCount: 0, confidence: 0 };

    // Process photo upload and face validation
    try {
      // Convert base64 to file
      const base64Data = validatedData.photoData.split(',')[1];
      const buffer = Buffer.from(base64Data, 'base64');
      const file = new File([buffer], 'checkin.jpg', { type: 'image/jpeg' });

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

    // Check if late based on shift start time
    const now = new Date();
    const [shiftHours, shiftMinutes] = employeeData.shift.startTime.split(':').map(Number);
    const shiftStart = new Date(now);
    shiftStart.setHours(shiftHours, shiftMinutes, 0, 0);

    const toleranceMs = (employeeData.shift.toleranceMinutes || 15) * 60 * 1000;
    const isLate = now.getTime() > (shiftStart.getTime() + toleranceMs);

    // Create attendance record
    const attendanceRecord = await db.insert(attendance).values({
      id: nanoid(),
      employeeId: employeeData.id,
      type: 'CHECK_IN',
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
        : 'Check-in successful',
      deviceInfo: validatedData.deviceInfo,
      ipAddress: request.headers.get('x-forwarded-for') ||
                 request.headers.get('x-real-ip') ||
                 'unknown',
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    // Return response with validation details
    return NextResponse.json({
      success: true,
      message: locationValidation.isWithinRadius && faceValidation.isValid
        ? 'Check-in successful'
        : 'Check-in completed with warnings',
      attendance: attendanceRecord[0],
      validations: {
        location: {
          isValid: locationValidation.isWithinRadius,
          distance: locationValidation.distance,
          branchRadius: employeeData.branch.radius,
          branchLocation: {
            latitude: parseFloat(employeeData.branch.latitude.toString()),
            longitude: parseFloat(employeeData.branch.longitude.toString()),
          },
        },
        face: {
          isValid: faceValidation.isValid,
          faceCount: faceValidation.faceCount,
          confidence: faceValidation.confidence,
          errorMessage: faceValidation.errorMessage,
        },
        time: {
          isLate,
          shiftStart: employeeData.shift.startTime,
          checkInTime: now.toTimeString(),
          toleranceMinutes: employeeData.shift.toleranceMinutes,
        },
      },
      address,
    });
  } catch (error) {
    console.error('Check-in error:', error);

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

// Helper function for less than operator
function lt(column: any, value: any) {
  return { lt: [column, value] };
}