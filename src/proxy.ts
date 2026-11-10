import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const username = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)?.username;

  // The app opens on the sign-in page; signed-in users go straight to KPI.
  if (pathname === "/") return NextResponse.redirect(new URL(username ? "/kpi" : "/login", request.url));

  if (pathname === "/login" || pathname === "/api/auth/login") {
    if (pathname === "/login" && username) return NextResponse.redirect(new URL("/kpi", request.url));
    return NextResponse.next();
  }

  if (!username) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.png|images/|api/auth/logout$).*)"],
};
