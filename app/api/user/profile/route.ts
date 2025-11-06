import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { user, employee } from "@/db/schema";
import { auth } from "@/lib/auth";
import bcrypt from "bcryptjs";

const updateProfileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  postalCode: z.string().optional(),
  nationality: z.string().optional(),
  religion: z.string().optional(),
  maritalStatus: z.enum(['SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED']).optional(),
  dateOfBirth: z.coerce.date().optional(),
  placeOfBirth: z.string().optional(),
  bankName: z.string().optional(),
  bankAccount: z.string().optional(),
  npwpNumber: z.string().optional(),
  bpjsNumber: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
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

    const query = `
      SELECT
        user.id,
        user.name,
        user.email,
        user.emailVerified,
        user.createdAt,
        employee.*,
        department.name as department_name,
        shift.name as shift_name,
        branch.name as branch_name,
        manager.name as manager_name
      FROM user
      LEFT JOIN employee ON user.id = employee.user_id
      LEFT JOIN department ON employee.department_id = department.id
      LEFT JOIN shift ON employee.shift_id = shift.id
      LEFT JOIN branch ON employee.branch_id = branch.id
      LEFT JOIN employee as manager ON employee.manager_id = manager.id
      WHERE user.id = '${userId}'
    `;

    const result = await db.execute(query);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "User profile not found" },
        { status: 404 }
      );
    }

    const profile = result.rows[0];

    // Remove sensitive information
    delete profile.password;

    return NextResponse.json({
      profile,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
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
    const body = await request.json();

    // Check if this is a password change request
    if (body.currentPassword && body.newPassword) {
      const validatedData = changePasswordSchema.parse(body);

      // Get current user with password
      const currentUser = await db.query.user.findFirst({
        where: (user, { eq }) => eq(user.id, userId),
      });

      if (!currentUser || !currentUser.password) {
        return NextResponse.json(
          { error: "User not found or no password set" },
          { status: 404 }
        );
      }

      // Verify current password
      const isPasswordValid = await bcrypt.compare(
        validatedData.currentPassword,
        currentUser.password
      );

      if (!isPasswordValid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(validatedData.newPassword, 12);

      // Update password
      await db.update(user).set({
        password: hashedPassword,
        updatedAt: new Date(),
      }).where(
        (user, { eq }) => eq(user.id, userId)
      );

      return NextResponse.json({
        success: true,
        message: "Password changed successfully",
      });
    }

    // Handle profile update
    const validatedData = updateProfileSchema.parse(body);

    // Check if user exists
    const existingUser = await db.query.user.findFirst({
      where: (user, { eq }) => eq(user.id, userId),
    });

    if (!existingUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    await db.transaction(async (tx) => {
      // Update user table
      const userUpdateData: any = {
        updatedAt: new Date(),
      };

      if (validatedData.name) {
        userUpdateData.name = validatedData.name;
      }

      if (Object.keys(userUpdateData).length > 1) {
        await tx.update(user).set(userUpdateData).where(
          (user, { eq }) => eq(user.id, userId)
        );
      }

      // Update employee table
      const employeeUpdateData: any = {
        updatedAt: new Date(),
      };

      if (validatedData.phone !== undefined) {
        employeeUpdateData.phone = validatedData.phone;
      }
      if (validatedData.address !== undefined) {
        employeeUpdateData.address = validatedData.address;
      }
      if (validatedData.city !== undefined) {
        employeeUpdateData.city = validatedData.city;
      }
      if (validatedData.province !== undefined) {
        employeeUpdateData.province = validatedData.province;
      }
      if (validatedData.postalCode !== undefined) {
        employeeUpdateData.postalCode = validatedData.postalCode;
      }
      if (validatedData.nationality !== undefined) {
        employeeUpdateData.nationality = validatedData.nationality;
      }
      if (validatedData.religion !== undefined) {
        employeeUpdateData.religion = validatedData.religion;
      }
      if (validatedData.maritalStatus !== undefined) {
        employeeUpdateData.maritalStatus = validatedData.maritalStatus;
      }
      if (validatedData.dateOfBirth !== undefined) {
        employeeUpdateData.dateOfBirth = validatedData.dateOfBirth;
      }
      if (validatedData.placeOfBirth !== undefined) {
        employeeUpdateData.placeOfBirth = validatedData.placeOfBirth;
      }
      if (validatedData.bankName !== undefined) {
        employeeUpdateData.bankName = validatedData.bankName;
      }
      if (validatedData.bankAccount !== undefined) {
        employeeUpdateData.bankAccount = validatedData.bankAccount;
      }
      if (validatedData.npwpNumber !== undefined) {
        employeeUpdateData.npwpNumber = validatedData.npwpNumber;
      }
      if (validatedData.bpjsNumber !== undefined) {
        employeeUpdateData.bpjsNumber = validatedData.bpjsNumber;
      }

      if (Object.keys(employeeUpdateData).length > 1) {
        await tx.update(employee).set(employeeUpdateData).where(
          (employee, { eq }) => eq(employee.userId, userId)
        );
      }
    });

    return NextResponse.json({
      success: true,
      message: "Profile updated successfully",
    });
  } catch (error) {
    console.error('Update profile error:', error);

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