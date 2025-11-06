import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { user, employee } from "@/db/schema";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/auth";
import bcrypt from "bcryptjs";

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  role: z.enum(['ADMIN', 'HR', 'EMPLOYEE']).optional(),
  employeeId: z.string().min(3).optional(),
  branchId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  shiftId: z.string().uuid().optional(),
  phone: z.string().optional(),
  position: z.string().optional(),
  employmentStatus: z.enum(['ACTIVE', 'INACTIVE', 'TERMINATED', 'RESIGNED']).optional(),
  basicSalary: z.number().min(0).optional(),
  allowance: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    // Check if user is admin
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id || !(await isAdmin(session.user.id))) {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 403 }
      );
    }

    const { userId } = params;

    const query = `
      SELECT
        user.*,
        employee.*,
        department.name as department_name,
        shift.name as shift_name,
        branch.name as branch_name
      FROM user
      LEFT JOIN employee ON user.id = employee.user_id
      LEFT JOIN department ON employee.department_id = department.id
      LEFT JOIN shift ON employee.shift_id = shift.id
      LEFT JOIN branch ON employee.branch_id = branch.id
      WHERE user.id = '${userId}'
    `;

    const result = await db.execute(query);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      user: result.rows[0],
    });
  } catch (error) {
    console.error('Get user error:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    // Check if user is admin
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id || !(await isAdmin(session.user.id))) {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 403 }
      );
    }

    const { userId } = params;
    const body = await request.json();
    const validatedData = updateUserSchema.parse(body);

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

    // Check if email is being changed and if it already exists
    if (validatedData.email && validatedData.email !== existingUser.email) {
      const emailExists = await db.query.user.findFirst({
        where: (user, { eq }) => eq(user.email, validatedData.email!),
      });

      if (emailExists) {
        return NextResponse.json(
          { error: "Email already exists" },
          { status: 400 }
        );
      }
    }

    // Check if employee ID is being changed and if it already exists
    if (validatedData.employeeId) {
      const employeeIdExists = await db.query.employee.findFirst({
        where: (employee, { eq }) =>
          eq(employee.employeeId, validatedData.employeeId!) &&
          employee.id !== userId,
      });

      if (employeeIdExists) {
        return NextResponse.json(
          { error: "Employee ID already exists" },
          { status: 400 }
        );
      }
    }

    await db.transaction(async (tx) => {
      // Update user table
      const userUpdateData: any = {
        updatedAt: new Date(),
      };

      if (validatedData.name) {
        userUpdateData.name = validatedData.name;
      }
      if (validatedData.email) {
        userUpdateData.email = validatedData.email;
      }

      if (Object.keys(userUpdateData).length > 1) {
        await tx.update(user).set(userUpdateData).where(
          (user, { eq }) => eq(user.id, userId)
        );
      }

      // Update password if provided
      if (validatedData.password) {
        const hashedPassword = await bcrypt.hash(validatedData.password, 12);
        await tx.update(user).set({
          password: hashedPassword,
          updatedAt: new Date(),
        }).where(
          (user, { eq }) => eq(user.id, userId)
        );
      }

      // Update employee table
      const employeeUpdateData: any = {
        updatedAt: new Date(),
      };

      if (validatedData.role !== undefined) {
        employeeUpdateData.role = validatedData.role;
      }
      if (validatedData.employeeId !== undefined) {
        employeeUpdateData.employeeId = validatedData.employeeId;
      }
      if (validatedData.branchId !== undefined) {
        employeeUpdateData.branchId = validatedData.branchId;
      }
      if (validatedData.departmentId !== undefined) {
        employeeUpdateData.departmentId = validatedData.departmentId;
      }
      if (validatedData.shiftId !== undefined) {
        employeeUpdateData.shiftId = validatedData.shiftId;
      }
      if (validatedData.phone !== undefined) {
        employeeUpdateData.phone = validatedData.phone;
      }
      if (validatedData.position !== undefined) {
        employeeUpdateData.position = validatedData.position;
      }
      if (validatedData.employmentStatus !== undefined) {
        employeeUpdateData.employmentStatus = validatedData.employmentStatus;
      }
      if (validatedData.basicSalary !== undefined) {
        employeeUpdateData.basicSalary = validatedData.basicSalary.toString();
      }
      if (validatedData.allowance !== undefined) {
        employeeUpdateData.allowance = validatedData.allowance.toString();
      }
      if (validatedData.isActive !== undefined) {
        employeeUpdateData.isActive = validatedData.isActive;
      }

      if (Object.keys(employeeUpdateData).length > 1) {
        await tx.update(employee).set(employeeUpdateData).where(
          (employee, { eq }) => eq(employee.userId, userId)
        );
      }
    });

    return NextResponse.json({
      success: true,
      message: "User updated successfully",
    });
  } catch (error) {
    console.error('Update user error:', error);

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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    // Check if user is admin
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session?.user?.id || !(await isAdmin(session.user.id))) {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 403 }
      );
    }

    const { userId } = params;

    // Prevent self-deletion
    if (userId === session.user.id) {
      return NextResponse.json(
        { error: "Cannot delete your own account" },
        { status: 400 }
      );
    }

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

    // Soft delete by marking as inactive
    await db.update(employee).set({
      employmentStatus: 'TERMINATED',
      isActive: false,
      updatedAt: new Date(),
    }).where(
      (employee, { eq }) => eq(employee.userId, userId)
    );

    return NextResponse.json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}