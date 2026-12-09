import { NextResponse, type NextRequest } from "next/server";

/**
 * Mobile and desktop are served as separate pages: phones hitting the
 * front page are rewritten to the dedicated mobile page (/mobile), which
 * uses the stacked snap-scroll layout. Desktops keep the scroll-scrubbed
 * stage at /. The URL stays / either way.
 */
const MOBILE_UA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

export function middleware(request: NextRequest) {
  const ua = request.headers.get("user-agent") ?? "";
  if (MOBILE_UA.test(ua)) {
    const url = request.nextUrl.clone();
    url.pathname = "/mobile";
    return NextResponse.rewrite(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
