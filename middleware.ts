import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: request.headers,
  });

  const { pathname } = request.nextUrl;

  // Public routes that don't require authentication
  const publicRoutes = [
    "/",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/verify-otp",
    "/api/auth",
    "/api/health",
  ];

  // Check if the current path is public
  const isPublicRoute = publicRoutes.some(
    (route) =>
      pathname === route ||
      (route.startsWith("/api/") && pathname.startsWith(route)) ||
      (route === "/api/auth" && pathname.startsWith("/api/auth/"))
  );

  // If it's a public route, continue
  if (isPublicRoute) {
    return NextResponse.next();
  }

  // If no session, redirect to sign-in
  if (!session) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
  }

  // Role-based route protection
  const user = session.user;
  const userId = user.id;

  // Admin routes - only admin users can access
  const adminRoutes = ["/admin", "/api/admin"];
  const isAdminRoute = adminRoutes.some((route) => pathname.startsWith(route));

  if (isAdminRoute) {
    try {
      // Import here to avoid circular dependency
      const { isAdmin } = await import("@/lib/auth");
      const userIsAdmin = await isAdmin(userId);

      if (!userIsAdmin) {
        // Redirect to unauthorized page or dashboard
        return NextResponse.redirect(new URL("/unauthorized", request.url));
      }
    } catch (error) {
      console.error("Error checking admin role:", error);
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  }

  // HR routes - admin and HR users can access
  const hrRoutes = ["/hr", "/api/hr"];
  const isHRRoute = hrRoutes.some((route) => pathname.startsWith(route));

  if (isHRRoute) {
    try {
      const { isAdmin, isHR } = await import("@/lib/auth");
      const userIsAdmin = await isAdmin(userId);
      const userIsHR = await isHR(userId);

      if (!userIsAdmin && !userIsHR) {
        return NextResponse.redirect(new URL("/unauthorized", request.url));
      }
    } catch (error) {
      console.error("Error checking HR role:", error);
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  }

  // Employee routes - all authenticated users can access
  const employeeRoutes = ["/employee", "/api/employee"];
  const isEmployeeRoute = employeeRoutes.some((route) => pathname.startsWith(route));

  if (isEmployeeRoute) {
    try {
      const { isAdmin, isHR, isEmployee } = await import("@/lib/auth");
      const userIsAdmin = await isAdmin(userId);
      const userIsHR = await isHR(userId);
      const userIsEmployee = await isEmployee(userId);

      if (!userIsAdmin && !userIsHR && !userIsEmployee) {
        return NextResponse.redirect(new URL("/unauthorized", request.url));
      }
    } catch (error) {
      console.error("Error checking employee role:", error);
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  }

  // Attendance API routes - additional validation
  if (pathname.startsWith("/api/attendance")) {
    try {
      const { isEmployee } = await import("@/lib/auth");
      const userIsEmployee = await isEmployee(userId);

      if (!userIsEmployee) {
        return NextResponse.json(
          { error: "Unauthorized: Only employees can record attendance" },
          { status: 403 }
        );
      }
    } catch (error) {
      console.error("Error checking employee role for attendance:", error);
      return NextResponse.json(
        { error: "Authentication error" },
        { status: 401 }
      );
    }
  }

  // Add user information to request headers for downstream use
  const response = NextResponse.next();
  response.headers.set("x-user-id", userId);
  response.headers.set("x-user-email", user.email || "");
  response.headers.set("x-user-name", user.name || "");

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder (public files)
     */
    "/((?!_next/static|_next/image|favicon.ico|public|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};