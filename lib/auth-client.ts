import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
    baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL || "http://localhost:3000",
});

export const {
    signIn,
    signUp,
    signOut,
    useSession,
    getSession,
} = authClient;

// Enhanced client functions for OTP and role-based auth
export async function sendOTP(email: string) {
    const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send OTP');
    }

    return response.json();
}

export async function verifyOTP(email: string, otp: string) {
    const response = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, otp }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to verify OTP');
    }

    return response.json();
}

export async function forgotPassword(email: string) {
    const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to send password reset');
    }

    return response.json();
}

export async function resetPassword(email: string, otp: string, newPassword: string) {
    const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, otp, newPassword }),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to reset password');
    }

    return response.json();
}

// Enhanced sign in with OTP support
export async function signInWithOTP(email: string, password: string, otp?: string) {
    try {
        // First attempt regular sign in
        const result = await signIn.email({
            email,
            password,
        });

        // If OTP is required, verify it
        if (otp && result.data) {
            const otpResult = await verifyOTP(email, otp);
            if (!otpResult.success) {
                throw new Error('Invalid OTP');
            }
        }

        return result;
    } catch (error) {
        throw error;
    }
}

// Get user profile
export async function getUserProfile() {
    const response = await fetch('/api/user/profile');

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get user profile');
    }

    return response.json();
}

// Update user profile
export async function updateUserProfile(data: any) {
    const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to update profile');
    }

    return response.json();
}

// Role-based authentication helpers
export function useUserRole() {
    const { data: session } = useSession();
    return session?.user?.role || null;
}

export function useIsAdmin() {
    const role = useUserRole();
    return role === 'ADMIN';
}

export function useIsHR() {
    const role = useUserRole();
    return role === 'HR' || role === 'ADMIN';
}

export function useIsEmployee() {
    const role = useUserRole();
    return role === 'EMPLOYEE' || role === 'HR' || role === 'ADMIN';
}

// Custom hook for authentication with role checking
export function useAuth() {
    const { data: session, isLoading, error } = useSession();
    const role = session?.user?.role || null;

    return {
        user: session?.user || null,
        session,
        isLoading,
        error,
        isAuthenticated: !!session?.user,
        isAdmin: role === 'ADMIN',
        isHR: role === 'HR' || role === 'ADMIN',
        isEmployee: role === 'EMPLOYEE' || role === 'HR' || role === 'ADMIN',
        role,
    };
}