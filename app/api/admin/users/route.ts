import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { user, employee } from "@/db/schema";
import { nanoid } from "nanoid";
import { auth } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { isAdmin } from "@/lib/auth";

const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(['ADMIN', 'HR', 'EMPLOYEE']),
  employeeId: z.string().min(3, 'Employee ID must be at least 3 characters'),
  branchId: z.string().uuid(),
  departmentId: z.string().uuid().optional(),
  shiftId: z.string().uuid().optional(),
  phone: z.string().optional(),
  position: z.string().optional(),
  basicSalary: z.number().min(0).optional(),
  allowance: z.number().min(0).optional(),
});

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const role = searchParams.get('role');

    const offset = (page - 1) * limit;

    let whereConditions = [];
    if (search) {
      whereConditions.push(
        `(user.name ILIKE '%${search}%' OR user.email ILIKE '%${search}%')`
      );
    }
    if (role) {
      whereConditions.push(`employee.role = '${role}'`);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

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
      ${whereClause}
      ORDER BY user.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `;

    const countQuery = `
      SELECT COUNT(*) as total
      FROM user
      LEFT JOIN employee ON user.id = employee.user_id
      ${whereClause}
    `;

    const [usersResult, countResult] = await Promise.all([
      db.execute(query),
      db.execute(countQuery)
    ]);

    const users = usersResult.rows;
    const total = parseInt(countResult.rows[0].total);

    return NextResponse.json({
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('Get users error:', error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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

    const body = await request.json();
    const validatedData = createUserSchema.parse(body);

    // Check if email already exists
    const existingUser = await db.query.user.findFirst({
      where: (user, { eq }) => eq(user.email, validatedData.email),
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 400 }
      );
    }

    // Check if employee ID already exists
    const existingEmployee = await db.query.employee.findFirst({
      where: (employee, { eq }) => eq(employee.employeeId, validatedData.employeeId),
    });

    if (existingEmployee) {
      return NextResponse.json(
        { error: "Employee ID already exists" },
        { status: 400 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(validatedData.password, 12);

    // Create user and employee in a transaction
    const userId = nanoid();
    const employeeId = nanoid();

    await db.transaction(async (tx) => {
      // Create user
      await tx.insert(user).values({
        id: userId,
        name: validatedData.name,
        email: validatedData.email,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      // Create employee
      await tx.insert(employee).values({
        id: employeeId,
        userId,
        employeeId: validatedData.employeeId,
        branchId: validatedData.branchId,
        departmentId: validatedData.departmentId,
        shiftId: validatedData.shiftId,
        role: validatedData.role,
        phone: validatedData.phone,
        position: validatedData.position,
        basicSalary: validatedData.basicSalary?.toString(),
        allowance: validatedData.allowance?.toString(),
        employmentStatus: 'ACTIVE',
        hireDate: new Date(),
        overtimeRate: 1.5,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    });

    return NextResponse.json({
      success: true,
      message: "User created successfully",
      userId,
      employeeId,
    });
  } catch (error) {
    console.error('Create user error:', error);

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