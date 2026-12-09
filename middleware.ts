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

  // Agar user pehle se logged-in hai aur /login kholne ki koshish kare, toh /dashboard par bhej do
  if (isLoginRoute && session) {
    const response = NextResponse.redirect(new URL("/dashboard", request.url));
    response.cookies.set(session.name, session.value, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: ONE_HOUR_SECONDS,
    });
    return response;
  }

  // Agar user logged-in nahi hai aur protected route khol raha hai, toh /login par bhej do
  if (!session && !isLoginRoute) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Active session ki 1-hour expiry sliding refresh karein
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