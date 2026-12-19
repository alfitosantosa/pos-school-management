import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

const PUBLIC_API = ["/api/auth", "/api/health"];

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (PUBLIC_API.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  if (getSessionCookie(request)) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api")) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Authentication required" },
      { status: 401 },
    );
  }

  return NextResponse.redirect(new URL("/auth/sign-in", request.url));
}

export const config = {
  // Semua route kecuali aset, halaman auth, dan endpoint auth publik.
  matcher: ["/((?!_next|auth|api/auth|api/health|.*\\..*).*)"],
};
