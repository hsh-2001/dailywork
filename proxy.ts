import { NextResponse, type NextRequest } from "next/server";

const publicPaths = ["/auth/sign-in", "/auth/sign-up"];
const publicApiPaths = ["/api/v1/telegram/webhook", "/api/v1/water-log/telegram"];

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSessionCookie = request.cookies.has("daily_work_session");
  if (publicPaths.includes(path) || publicApiPaths.includes(path) || path.startsWith("/api/auth/")) {
    return NextResponse.next();
  }
  if (!hasSessionCookie && path.startsWith("/api/")) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 });
  }
  if (!hasSessionCookie) {
    const signInUrl = new URL("/auth/sign-in", request.url);
    signInUrl.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(signInUrl);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
