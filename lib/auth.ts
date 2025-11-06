import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/db"; // your drizzle instance
import { account, session, user, verification } from "@/db/schema/auth";
import { onesenderService } from "./onesender";

export const auth = betterAuth({
    database: drizzleAdapter(db, {
        provider: "pg", // or "mysql", "sqlite"
        schema: {
            user: user,
            account: account,
            session: session,
            verification: verification,
        }
    }),
    emailAndPassword: {
        enabled: true,
        requireEmailVerification: true,
    },
    session: {
        expiresIn: 7 * 24 * 60 * 60, // 7 days
        updateAge: 24 * 60 * 60, // 1 day
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60, // 5 minutes
        },
    },
    account: {
        accountLinking: {
            enabled: true,
            trustedProviders: ["google", "microsoft"],
        },
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID || "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
            enabled: !!process.env.GOOGLE_CLIENT_ID,
        },
        microsoft: {
            clientId: process.env.MICROSOFT_CLIENT_ID || "",
            clientSecret: process.env.MICROSOFT_CLIENT_SECRET || "",
            enabled: !!process.env.MICROSOFT_CLIENT_ID,
        },
    },
    emailVerification: {
        sendOnSignUp: true,
        expiresIn: 5 * 60, // 5 minutes
        sendVerificationEmail: async ({ user, url }) => {
            // Send verification email or SMS here
            console.log('Verification email sent to:', user.email);
        },
    },
    hooks: {
        after: [
            {
                matcher(context) {
                    return context.path === "/sign-up/email";
                },
                handler: async (ctx) => {
                    const { user } = ctx.context;
                    if (user?.email) {
                        // Create employee record for new users with default EMPLOYEE role
                        try {
                            const { nanoid } = await import('nanoid');
                            const employeeData = {
                                id: nanoid(),
                                userId: user.id,
                                employeeId: `EMP${Date.now()}`,
                                role: 'EMPLOYEE' as const,
                                employmentStatus: 'ACTIVE' as const,
                                hireDate: new Date(),
                                basicSalary: 0,
                                allowance: 0,
                                overtimeRate: 1.5,
                                isActive: true,
                                createdAt: new Date(),
                                updatedAt: new Date()
                            };

                            await db.insert(require('@/db/schema/hris').employee).values(employeeData);
                            console.log('Employee record created for user:', user.email);
                        } catch (error) {
                            console.error('Failed to create employee record:', error);
                        }
                    }
                },
            },
        ],
        before: [
            {
                matcher(context) {
                    return context.path === "/sign-in/email";
                },
                handler: async (ctx) => {
                    const { email } = ctx.body;
                    if (email) {
                        // Generate and send OTP via WhatsApp
                        const otp = onesenderService.generateOTP();
                        console.log('Generated OTP for', email, ':', otp);

                        // In a real implementation, you would:
                        // 1. Get the user's phone number from employee record
                        // 2. Send OTP via WhatsApp using onesender service
                        // 3. Store OTP in verification table

                        // For now, just log it
                        console.log(`OTP for ${email}: ${otp}`);
                    }
                },
            },
        ],
    },
    user: {
        additionalFields: {
            role: {
                type: "string",
                required: false,
                input: false,
            },
            phone: {
                type: "string",
                required: false,
            },
            employeeId: {
                type: "string",
                required: false,
            },
        },
    },
});

// Helper functions for role-based access control
export async function getUserRole(userId: string): Promise<string | null> {
    try {
        const result = await db.query.user.findFirst({
            where: (user, { eq }) => eq(user.id, userId),
            with: {
                employee: {
                    columns: {
                        role: true,
                    }
                }
            }
        });

        return result?.employee?.role || null;
    } catch (error) {
        console.error('Failed to get user role:', error);
        return null;
    }
}

export async function hasRole(userId: string, requiredRole: string): Promise<boolean> {
    const userRole = await getUserRole(userId);
    if (!userRole) return false;

    // Admin has access to everything
    if (userRole === 'ADMIN') return true;

    // HR has access to Employee roles
    if (userRole === 'HR' && requiredRole === 'EMPLOYEE') return true;

    return userRole === requiredRole;
}

export async function isAdmin(userId: string): Promise<boolean> {
    return await hasRole(userId, 'ADMIN');
}

export async function isHR(userId: string): Promise<boolean> {
    return await hasRole(userId, 'HR');
}

export async function isEmployee(userId: string): Promise<boolean> {
    return await hasRole(userId, 'EMPLOYEE');
}

// OTP verification functions
export async function sendOTP(phoneNumber: string, email: string): Promise<boolean> {
    const otp = onesenderService.generateOTP();

    try {
        // Store OTP in verification table
        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
        await db.insert(verification).values({
            id: crypto.randomUUID(),
            identifier: email,
            value: otp,
            expiresAt,
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        // Send OTP via WhatsApp
        const success = await onesenderService.sendOTP(phoneNumber, otp);

        if (success) {
            console.log(`OTP sent to ${phoneNumber} for ${email}`);
        } else {
            console.log(`Failed to send OTP to ${phoneNumber}`);
        }

        return success;
    } catch (error) {
        console.error('Failed to send OTP:', error);
        return false;
    }
}

export async function verifyOTP(email: string, otp: string): Promise<boolean> {
    try {
        const verificationRecord = await db.query.verification.findFirst({
            where: (verification, { and, eq }) =>
                and(
                    eq(verification.identifier, email),
                    eq(verification.value, otp)
                ),
            orderBy: (verification, { desc }) => desc(verification.createdAt)
        });

        if (!verificationRecord) {
            return false;
        }

        // Check if OTP is expired
        if (verificationRecord.expiresAt < new Date()) {
            return false;
        }

        // Mark as verified by deleting or updating the record
        await db.delete(verification).where(
            (verification, { eq }) => eq(verification.id, verificationRecord.id)
        );

        return true;
    } catch (error) {
        console.error('Failed to verify OTP:', error);
        return false;
    }
}

// Password reset functions
export async function sendPasswordResetOTP(email: string): Promise<boolean> {
    const user = await db.query.user.findFirst({
        where: (user, { eq }) => eq(user.email, email),
        with: {
            employee: {
                columns: {
                    phone: true,
                }
            }
        }
    });

    if (!user || !user.employee?.phone) {
        return false;
    }

    return await sendOTP(user.employee.phone, email);
}