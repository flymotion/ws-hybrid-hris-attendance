import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendOTP } from "@/lib/auth";
import { db } from "@/db";
import { user, employee } from "@/db/schema";

const sendOTPSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = sendOTPSchema.parse(body);

    // Check if user exists
    const existingUser = await db.query.user.findFirst({
      where: (user, { eq }) => eq(user.email, email),
      with: {
        employee: {
          columns: {
            phone: true,
          }
        }
      }
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (!existingUser.employee?.phone) {
      return NextResponse.json(
        { error: "Phone number not found for this user" },
        { status: 400 }
      );
    }

    // Send OTP
    const success = await sendOTP(existingUser.employee.phone, email);

    if (success) {
      return NextResponse.json({
        success: true,
        message: "OTP sent successfully",
      });
    } else {
      return NextResponse.json(
        { error: "Failed to send OTP" },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("Send OTP error:", error);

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