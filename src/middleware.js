import { NextResponse } from "next/server";

export function middleware(request) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname.startsWith("/admin") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next")
  ) {
    return NextResponse.next();
  }

  // Strip legacy /id or /en locale prefix if present
  const legacyLocaleMatch = pathname.match(/^\/(id|en)(\/.*)?$/);
  if (legacyLocaleMatch) {
    const cleanPath = legacyLocaleMatch[2] || "/";
    const redirectUrl = request.nextUrl.clone();
    if (
      (cleanPath === "/ruang" || cleanPath.startsWith("/ruang/")) &&
      !request.cookies.get("cinepolos_session")?.value
    ) {
      redirectUrl.pathname = "/login";
      redirectUrl.search = `?next=${encodeURIComponent(cleanPath + search)}`;
      return NextResponse.redirect(redirectUrl);
    }
    redirectUrl.pathname = cleanPath;
    redirectUrl.search = search;
    return NextResponse.redirect(redirectUrl);
  }

  if (
    (pathname === "/ruang" || pathname.startsWith("/ruang/")) &&
    !request.cookies.get("cinepolos_session")?.value
  ) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
