import { useEffect, useState } from 'react';
import { useSession } from 'better-auth/react';
import { getUserRole, hasRole } from '@/lib/auth';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any;
  role: string | null;
  isAdmin: boolean;
  isHR: boolean;
  isEmployee: boolean;
  error: Error | null;
}

export function useAuth() {
  const { data: session, isLoading: sessionLoading, error: sessionError } = useSession();
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    user: null,
    role: null,
    isAdmin: false,
    isHR: false,
    isEmployee: false,
    error: null,
  });

  useEffect(() => {
    const initAuth = async () => {
      if (sessionLoading) {
        return;
      }

      try {
        if (session?.user?.id) {
          const role = await getUserRole(session.user.id);

          setAuthState({
            isAuthenticated: true,
            isLoading: false,
            user: session.user,
            role,
            isAdmin: role === 'ADMIN',
            isHR: role === 'HR' || role === 'ADMIN',
            isEmployee: role === 'EMPLOYEE' || role === 'HR' || role === 'ADMIN',
            error: sessionError,
          });
        } else {
          setAuthState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
            role: null,
            isAdmin: false,
            isHR: false,
            isEmployee: false,
            error: sessionError,
          });
        }
      } catch (error) {
        setAuthState({
          isAuthenticated: false,
          isLoading: false,
          user: null,
          role: null,
          isAdmin: false,
          isHR: false,
          isEmployee: false,
          error: error as Error,
        });
      }
    };

    initAuth();
  }, [session, sessionLoading, sessionError]);

  return authState;
}

export function useRequireAuth(requiredRole?: string) {
  const auth = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [hasRequiredRole, setHasRequiredRole] = useState(false);

  useEffect(() => {
    const checkRole = async () => {
      if (auth.isLoading) {
        return;
      }

      if (!auth.isAuthenticated) {
        setHasRequiredRole(false);
        setIsLoading(false);
        return;
      }

      if (!requiredRole) {
        setHasRequiredRole(true);
        setIsLoading(false);
        return;
      }

      try {
        const hasAccess = await hasRole(auth.user.id, requiredRole);
        setHasRequiredRole(hasAccess);
      } catch (error) {
        setHasRequiredRole(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkRole();
  }, [auth, requiredRole]);

  return {
    ...auth,
    isLoading: auth.isLoading || isLoading,
    hasRequiredRole,
    canAccess: auth.isAuthenticated && (!requiredRole || hasRequiredRole),
  };
}

export function useAdminOnly() {
  return useRequireAuth('ADMIN');
}

export function useHROnly() {
  return useRequireAuth('HR');
}

export function useEmployeeOnly() {
  return useRequireAuth('EMPLOYEE');
}

// Hook for getting user permissions
export function usePermissions() {
  const auth = useAuth();
  const [permissions, setPermissions] = useState<string[]>([]);

  useEffect(() => {
    if (auth.role) {
      const rolePermissions = {
        ADMIN: [
          'read:all',
          'write:all',
          'delete:all',
          'manage:users',
          'manage:employees',
          'manage:attendance',
          'manage:payroll',
          'manage:branches',
          'manage:departments',
          'manage:shifts',
          'view:reports',
          'export:data',
        ],
        HR: [
          'read:employees',
          'write:employees',
          'manage:attendance',
          'manage:payroll',
          'approve:leaves',
          'approve:cashadvances',
          'approve:overtime',
          'view:reports',
          'export:data',
        ],
        EMPLOYEE: [
          'read:own-profile',
          'write:own-profile',
          'clock:in-out',
          'request:leaves',
          'request:cashadvances',
          'request:overtime',
          'view:own-attendance',
          'view:own-payroll',
        ],
      };

      setPermissions(rolePermissions[auth.role as keyof typeof rolePermissions] || []);
    }
  }, [auth.role]);

  return {
    permissions,
    hasPermission: (permission: string) => permissions.includes(permission),
    hasAnyPermission: (permissionList: string[]) =>
      permissionList.some(permission => permissions.includes(permission)),
  };
}