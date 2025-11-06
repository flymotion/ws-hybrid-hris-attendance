import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { attendance, employee } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { isWithinRadius, isValidCoordinates, getLocationAddress } from "@/lib/geolocation";
import { faceDetectionService } from "@/lib/face-detection";
import { photoUploadService } from "@/lib/file-upload";
import { nanoid } from "nanoid";
import { eq, and, gte, lte, desc } from "drizzle-orm";

const breakStartSchema = z.object({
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
    const validatedData = breakStartSchema.parse(body);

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

    // Check if already checked in today
    const checkInRecord = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'CHECK_IN'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
      orderBy: desc(attendance.timestamp),
    });

    if (!checkInRecord) {
      return NextResponse.json(
        { error: "Must check in before starting break" },
        { status: 400 }
      );
    }

    // Check if already on break
    const existingBreakStart = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'BREAK_START'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
      orderBy: desc(attendance.timestamp),
    });

    // Check if there's a break end record after the latest break start
    const hasBreakEnded = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'BREAK_END'),
        gte(attendance.timestamp, existingBreakStart?.timestamp || today),
        lt(attendance.timestamp, tomorrow)
      ),
      orderBy: desc(attendance.timestamp),
    });

    if (existingBreakStart && !hasBreakEnded) {
      return NextResponse.json(
        { error: "Already on break" },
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
      const file = new File([buffer], 'break-start.jpg', { type: 'image/jpeg' });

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

    // Create attendance record
    const attendanceRecord = await db.insert(attendance).values({
      id: nanoid(),
      employeeId: employeeData.id,
      type: 'BREAK_START',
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
        : 'Break started successfully',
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
        ? 'Break started successfully'
        : 'Break started with warnings',
      attendance: attendanceRecord[0],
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
      workTimeSoFar: {
        checkInTime: checkInRecord.timestamp,
        breakStartTime: now,
        hoursBeforeBreak: Math.round(
          ((now.getTime() - checkInRecord.timestamp.getTime()) / (1000 * 60 * 60)) * 100
        ) / 100,
      },
    });
  } catch (error) {
    console.error('Break start error:', error);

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