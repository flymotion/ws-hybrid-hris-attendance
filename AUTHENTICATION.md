# Authentication System - HRIS & Attendance System

This document describes the enhanced authentication system with role-based access control, OTP verification, and WhatsApp integration.

## Overview

The authentication system provides:
- **Email/Password Authentication**: Traditional login with secure password hashing
- **Role-Based Access Control (RBAC)**: Three-tier permission system (Admin, HR, Employee)
- **WhatsApp OTP Verification**: Two-factor authentication using Onesender API
- **Password Reset**: Secure password recovery via OTP
- **Session Management**: Secure JWT-based sessions with configurable expiration
- **Social Login**: Optional Google/Microsoft authentication

## User Roles & Permissions

### 1. ADMIN
Full system access with all permissions:
- ✅ Manage all users (create, update, delete)
- ✅ Manage branches, departments, shifts
- ✅ Access all attendance data and reports
- ✅ Process payroll and manage salary
- ✅ System configuration and settings
- ✅ Full access to all modules

### 2. HR (Human Resources)
Employee management and operational access:
- ✅ Manage employee profiles and data
- ✅ Approve/reject leave requests
- ✅ Approve/reject cash advance requests
- ✅ Approve/reject overtime requests
- ✅ View attendance reports and analytics
- ✅ Process payroll (if granted)
- ✅ Export reports
- ❌ Cannot manage other HR/Admin users
- ❌ Cannot modify system settings

### 3. EMPLOYEE
Self-service and basic access:
- ✅ View and update own profile
- ✅ Clock in/out for attendance
- ✅ Request leave
- ✅ Request cash advance
- ✅ Request overtime
- ✅ View own attendance history
- ✅ View own payslips
- ❌ Cannot view other employees' data
- ❌ Cannot access admin functions

## API Endpoints

### Authentication Endpoints
```
POST /api/auth/sign-in/email          - Standard email/password login
POST /api/auth/sign-up/email          - User registration
POST /api/auth/sign-out               - User logout
POST /api/auth/send-otp              - Send OTP verification
POST /api/auth/verify-otp            - Verify OTP code
POST /api/auth/forgot-password       - Initiate password reset
POST /api/auth/reset-password        - Complete password reset with OTP
GET  /api/auth/session               - Get current session
```

### User Management Endpoints (Admin/HR only)
```
GET    /api/admin/users              - List users with pagination/search
POST   /api/admin/users              - Create new user
GET    /api/admin/users/[userId]     - Get user details
PUT    /api/admin/users/[userId]     - Update user
DELETE /api/admin/users/[userId]     - Soft delete user
```

### Profile Management Endpoints
```
GET  /api/user/profile               - Get current user profile
PUT  /api/user/profile               - Update current user profile
```

## Authentication Flow

### 1. Standard Login Flow
```
1. User enters email/password
2. System validates credentials
3. If valid, checks for phone number
4. If phone exists, sends OTP via WhatsApp
5. User enters OTP for verification
6. Session created upon successful verification
```

### 2. Password Reset Flow
```
1. User requests password reset with email
2. System validates email exists
3. Sends OTP to registered phone number
4. User enters OTP and new password
5. System validates OTP and updates password
```

### 3. Registration Flow (Admin only)
```
1. Admin creates user with email/password
2. Employee record created automatically
3. Default role: EMPLOYEE
4. User can immediately log in
```

## Security Features

### Password Security
- **Hashing**: bcrypt with salt rounds (12)
- **Requirements**: 8+ chars, uppercase, lowercase, numbers
- **Storage**: Only hashed passwords stored in database

### Session Security
- **JWT Tokens**: Secure, signed tokens
- **Expiration**: 7 days by default
- **Refresh**: Automatic session refresh
- **HTTP-Only Cookies**: Prevent XSS attacks

### OTP Security
- **6-digit codes**: Cryptographically generated
- **Expiration**: 5 minutes
- **Single-use**: Codes invalidated after use
- **Rate limiting**: Prevent brute force attacks

### Route Protection
- **Middleware**: Server-side route validation
- **Role checks**: Automatic role verification
- **Redirects**: Secure redirect handling

## Configuration

### Environment Variables
```env
# Authentication
DATABASE_URL=postgresql://...
NEXT_PUBLIC_BETTER_AUTH_URL=http://localhost:3000

# Social Login (Optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
MICROSOFT_CLIENT_ID=your-microsoft-client-id
MICROSOFT_CLIENT_SECRET=your-microsoft-client-secret

# WhatsApp OTP
ONESENDER_API_KEY=your-onesender-api-key
ONESENDER_BASE_URL=https://api.onesender.dev

# System Settings
COMPANY_NAME=Your Company Name
```

### Database Configuration
```typescript
// lib/auth.ts
export const auth = betterAuth({
  database: drizzleAdapter(db, { schema: authSchema }),
  emailAndPassword: { enabled: true },
  session: {
    expiresIn: 7 * 24 * 60 * 60, // 7 days
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  // ... other config
});
```

## Frontend Components

### Authentication Forms
- **LoginForm**: Main login with OTP support
- **ForgotPasswordForm**: Password reset request
- **ResetPasswordForm**: Complete password reset
- **ProtectedRoute**: Role-based route protection

### Custom Hooks
- **useAuth**: Authentication state with role checking
- **useRequireAuth**: Specific role requirement checking
- **usePermissions**: Permission-based access control

### Client Functions
```typescript
import { signIn, signOut, sendOTP, verifyOTP } from '@/lib/auth-client';

// Login with OTP support
await signIn.email({ email, password });

// Send OTP
await sendOTP(email);

// Verify OTP
await verifyOTP(email, otp);

// Sign out
await signOut();
```

## Middleware Configuration

The middleware (`middleware.ts`) handles:
- Route protection based on user roles
- Automatic redirects for unauthenticated users
- Role-based access control for API routes
- Security headers injection

### Route Protection Rules
```
/public/*           - No authentication required
/api/auth/*         - No authentication required
/admin/*            - ADMIN role required
/hr/*               - HR or ADMIN role required
/employee/*         - Any authenticated user
/api/admin/*        - ADMIN role required
/api/hr/*           - HR or ADMIN role required
/api/employee/*     - Any authenticated user
/api/attendance/*   - Employee role required
```

## Error Handling

### Common Error Codes
- **401 Unauthorized**: Invalid credentials or no session
- **403 Forbidden**: Insufficient permissions
- **404 Not Found**: User or resource not found
- **422 Unprocessable**: Validation errors
- **429 Too Many Requests**: Rate limiting exceeded
- **500 Internal Server**: Server error

### Error Response Format
```json
{
  "error": "Error message",
  "details": ["Additional validation errors"]
}
```

## Integration Points

### WhatsApp OTP Integration (Onesender)
```typescript
// lib/onesender.ts
export class OnesenderService {
  async sendOTP(phoneNumber: string, otp: string): Promise<boolean> {
    // WhatsApp API integration
  }
}
```

### Email Integration
- Password reset emails
- Account verification
- Notification emails

## Best Practices

### Security
1. **Never store plain passwords**: Always hash passwords
2. **Use HTTPS**: Protect all authentication data in transit
3. **Validate all input**: Server-side validation required
4. **Rate limiting**: Prevent brute force attacks
5. **Session management**: Proper session expiration
6. **Secure cookies**: Use httpOnly and secure flags

### Performance
1. **Database indexing**: Index email, user_id, role columns
2. **Caching**: Cache user sessions and roles
3. **Lazy loading**: Load user data only when needed
4. **Optimized queries**: Use efficient database queries

### User Experience
1. **Clear error messages**: User-friendly error descriptions
2. **Loading states**: Show progress during authentication
3. **Password strength indicators**: Guide users to create strong passwords
4. **Auto-logout**: Secure session timeout
5. **Remember me**: Optional persistent sessions

## Troubleshooting

### Common Issues
1. **OTP not received**: Check phone number format and Onesender API
2. **Login failures**: Verify database connection and user data
3. **Role not working**: Check user-employee relationship
4. **Session issues**: Verify cookie configuration
5. **Middleware errors**: Check route protection rules

### Debug Tools
- Browser developer tools for cookie/session inspection
- Database query logs for authentication flow
- API testing tools for endpoint validation
- Network monitoring for WhatsApp OTP delivery

This authentication system provides a secure, scalable foundation for the HRIS and attendance application with modern security practices and user-friendly features.