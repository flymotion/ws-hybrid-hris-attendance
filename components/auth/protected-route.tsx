'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldX, Lock } from 'lucide-react';
import { signOut } from '@/lib/auth-client';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: 'ADMIN' | 'HR' | 'EMPLOYEE';
  fallback?: React.ReactNode;
  redirectTo?: string;
}

export function ProtectedRoute({
  children,
  requiredRole,
  fallback,
  redirectTo,
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, user, role, isAdmin, isHR, isEmployee } = useAuth();
  const [canAccess, setCanAccess] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      // Redirect to sign-in page with callback URL
      const callbackUrl = redirectTo || window.location.pathname;
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
      return;
    }

    // Check role-based access
    let hasAccess = false;
    switch (requiredRole) {
      case 'ADMIN':
        hasAccess = isAdmin;
        break;
      case 'HR':
        hasAccess = isHR;
        break;
      case 'EMPLOYEE':
        hasAccess = isEmployee;
        break;
      default:
        hasAccess = isAuthenticated;
    }

    setCanAccess(hasAccess);

    if (!hasAccess && isAuthenticated) {
      // User is authenticated but doesn't have required role
      // Don't redirect, show unauthorized message instead
    }
  }, [isLoading, isAuthenticated, role, requiredRole, isAdmin, isHR, isEmployee, router, redirectTo]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Checking permissions...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // This will redirect in the useEffect, but show loading state
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto" />
          <p className="text-muted-foreground">Redirecting to sign in...</p>
        </div>
      </div>
    );
  }

  if (!canAccess) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="max-w-md w-full mx-4">
          <Alert variant="destructive" className="mb-6">
            <ShieldX className="h-4 w-4" />
            <AlertDescription>
              You don't have permission to access this page.
            </AlertDescription>
          </Alert>

          <div className="text-center space-y-4">
            <Lock className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-2xl font-semibold">Access Denied</h2>
            <p className="text-muted-foreground">
              {requiredRole && (
                <>
                  This page requires {requiredRole} privileges.
                  <br />
                  Your current role: <span className="font-medium">{role}</span>
                </>
              )}
            </p>

            <div className="space-y-2">
              <Button onClick={() => router.back()} variant="outline" className="w-full">
                Go Back
              </Button>
              <Button
                onClick={() => router.push('/dashboard')}
                className="w-full"
              >
                Go to Dashboard
              </Button>
            </div>

            <Button
              onClick={async () => {
                await signOut();
                router.push('/sign-in');
              }}
              variant="ghost"
              size="sm"
            >
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

// Specific role-based protected components
export function AdminOnly({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRole'>) {
  return (
    <ProtectedRoute requiredRole="ADMIN" {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function HROnly({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRole'>) {
  return (
    <ProtectedRoute requiredRole="HR" {...props}>
      {children}
    </ProtectedRoute>
  );
}

export function EmployeeOnly({ children, ...props }: Omit<ProtectedRouteProps, 'requiredRole'>) {
  return (
    <ProtectedRoute requiredRole="EMPLOYEE" {...props}>
      {children}
    </ProtectedRoute>
  );
}

// Hook for checking permissions in components
export function useRequireAuth(requiredRole?: 'ADMIN' | 'HR' | 'EMPLOYEE') {
  const { isAuthenticated, isLoading, user, role, isAdmin, isHR, isEmployee } = useAuth();

  let canAccess = false;
  switch (requiredRole) {
    case 'ADMIN':
      canAccess = isAdmin;
      break;
    case 'HR':
      canAccess = isHR;
      break;
    case 'EMPLOYEE':
      canAccess = isEmployee;
      break;
    default:
      canAccess = isAuthenticated;
  }

  return {
    isAuthenticated,
    isLoading,
    user,
    role,
    canAccess,
    isAdmin,
    isHR,
    isEmployee,
  };
}