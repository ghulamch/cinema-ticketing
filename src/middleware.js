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

    if ((rest === "/ruang" || rest.startsWith("/ruang/")) && !request.cookies.get("cinepolos_session")?.value) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = `/${locale}/login`;
      loginUrl.search = `?next=${encodeURIComponent(rest + search)}`;
      return NextResponse.redirect(loginUrl);
    }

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
  if ((pathname === "/ruang" || pathname.startsWith("/ruang/")) && !request.cookies.get("cinepolos_session")?.value) {
    redirectUrl.pathname = `/${defaultLocale}/login`;
    redirectUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(redirectUrl);
  }
  redirectUrl.pathname = `/${defaultLocale}${pathname === "/" ? "" : pathname}`;
  redirectUrl.search = search;
  return NextResponse.redirect(redirectUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
