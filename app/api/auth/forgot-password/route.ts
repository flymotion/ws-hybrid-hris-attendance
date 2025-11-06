import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendPasswordResetOTP } from "@/lib/auth";
import { db } from "@/db";
import { user } from "@/db/schema";

const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email } = forgotPasswordSchema.parse(body);

    // Check if user exists
    const existingUser = await db.query.user.findFirst({
      where: (user, { eq }) => eq(user.email, email),
    });

    // Always return success to prevent email enumeration attacks
    if (!existingUser) {
      return NextResponse.json({
        success: true,
        message: "If an account with this email exists, a password reset OTP has been sent",
      });
    }

    // Send password reset OTP
    const success = await sendPasswordResetOTP(email);

    if (success) {
      return NextResponse.json({
        success: true,
        message: "Password reset OTP sent successfully",
      });
    } else {
      return NextResponse.json({
        success: true,
        message: "If an account with this email exists, a password reset OTP has been sent",
      });
    }
  } catch (error) {
    console.error("Forgot password error:", error);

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