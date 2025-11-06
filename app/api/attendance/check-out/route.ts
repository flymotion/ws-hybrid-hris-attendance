import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { attendance, employee } from "@/db/schema/hris";
import { auth } from "@/lib/auth";
import { isWithinRadius, isValidCoordinates, getLocationAddress } from "@/lib/geolocation";
import { faceDetectionService } from "@/lib/face-detection";
import { photoUploadService } from "@/lib/file-upload";
import { calculateWorkHours } from "@/lib/attendance-calculator";
import { nanoid } from "nanoid";
import { eq, and, gte, lte, desc } from "drizzle-orm";

const checkOutSchema = z.object({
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
    const validatedData = checkOutSchema.parse(body);

    // Validate GPS coordinates
    if (!isValidCoordinates(validatedData.latitude, validatedData.longitude)) {
      return NextResponse.json(
        { error: "Invalid GPS coordinates" },
        { status: 400 }
      );
    }

    // Check if already checked out today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existingCheckOut = await db.query.attendance.findFirst({
      where: and(
        eq(attendance.employeeId, employeeData.id),
        eq(attendance.type, 'CHECK_OUT'),
        gte(attendance.timestamp, today),
        lt(attendance.timestamp, tomorrow)
      ),
    });

    if (existingCheckOut) {
      return NextResponse.json(
        { error: "Already checked out today" },
        { status: 400 }
      );
    }

    // Find today's check-in record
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
        { error: "No check-in record found for today" },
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
      const file = new File([buffer], 'checkout.jpg', { type: 'image/jpeg' });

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

    // Calculate work hours (excluding break time)
    let totalWorkHours = 0;
    try {
      // Get break records for today
      const breakRecords = await db.query.attendance.findMany({
        where: and(
          eq(attendance.employeeId, employeeData.id),
          eq(attendance.type, 'BREAK_START'),
          gte(attendance.timestamp, today),
          lt(attendance.timestamp, tomorrow)
        ),
      });

      // For now, calculate simple work hours without break deduction
      // In a real implementation, you'd match break start/end pairs
      totalWorkHours = calculateWorkHours(checkInRecord.timestamp, now);
    } catch (error) {
      console.error('Work hours calculation error:', error);
    }

    // Create attendance record
    const attendanceRecord = await db.insert(attendance).values({
      id: nanoid(),
      employeeId: employeeData.id,
      type: 'CHECK_OUT',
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
        : 'Check-out successful',
      deviceInfo: validatedData.deviceInfo,
      ipAddress: request.headers.get('x-forwarded-for') ||
                 request.headers.get('x-real-ip') ||
                 'unknown',
      createdAt: new Date(),
      updatedAt: new Date(),
    }).returning();

    // Return response with validation details and work summary
    return NextResponse.json({
      success: true,
      message: locationValidation.isWithinRadius && faceValidation.isValid
        ? 'Check-out successful'
        : 'Check-out completed with warnings',
      attendance: attendanceRecord[0],
      workSummary: {
        checkInTime: checkInRecord.timestamp,
        checkOutTime: now,
        totalWorkHours: Math.round(totalWorkHours * 100) / 100, // Round to 2 decimal places
        checkInLocation: checkInRecord.address,
        checkOutLocation: address,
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
    console.error('Check-out error:', error);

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