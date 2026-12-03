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

  const match = pathname.match(/^\/(id|en)(\/.*)?$/);
  if (match) {
    const locale = match[1];
    const rest = match[2] || "/";
    const url = request.nextUrl.clone();
    url.pathname = rest;

    const response = NextResponse.rewrite(url);
    response.cookies.set("cinepolos_lang", locale, { path: "/" });
    return response;
  }

  // Default redirect to /id (or saved cookie locale)
  const savedCookie = request.cookies.get("cinepolos_lang")?.value;
  const defaultLocale = savedCookie === "en" ? "en" : "id";
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  redirectUrl.search = search;
  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
