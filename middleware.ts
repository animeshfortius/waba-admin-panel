import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ONE_HOUR_SECONDS = 60 * 60; // 1 hour = 3600 seconds
const SESSION_COOKIE_NAMES = [
  "userId",
  "token",
  "waba_token",
  "auth_token",
  "fortius_token",
];

function getActiveSessionCookie(request: NextRequest): {
  name: string;
  value: string;
} | null {
  for (const name of SESSION_COOKIE_NAMES) {
    const val = request.cookies.get(name)?.value?.trim();
    if (val) {
      return { name, value: val };
    }
  }
  return null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/favicon") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const session = getActiveSessionCookie(request);
  const isLoginRoute = pathname === "/login" || pathname.startsWith("/login/");

  // 1. Agar user logged-in hai aur root '/' ya '/login' khole -> seedha '/dashboard' bhejo
  if (session && (pathname === "/" || isLoginRoute)) {
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies.set(session.name, session.value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ONE_HOUR_SECONDS,
    });
    return response;
  }

  // 2. Agar user logged-in nahi hai aur '/login' ke alawa kuch khole -> '/login' bhejo
  if (!session && !isLoginRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // 3. Active session ki 1-hour sliding expiry refresh karein
  const response = NextResponse.next();
  if (session) {
    response.cookies.set(session.name, session.value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ONE_HOUR_SECONDS,
    });
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};