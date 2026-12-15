import { NextResponse, type NextRequest } from "next/server";
import { getNeonAuth } from "@/server/auth/neon-auth";

/**
 * Sends signed-out visitors of /admin to the sign-in page and keeps the Neon Auth
 * session fresh. This is a convenience only: admin pages and server actions
 * check editor rights themselves (see src/server/auth/session.ts).
 */
let middleware: ((request: NextRequest) => Promise<Response>) | undefined;

export async function proxy(request: NextRequest) {
  const auth = getNeonAuth();
  if (!auth) {
    const signIn = new URL("/auth/sign-in", request.url);
    signIn.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signIn);
  }
  middleware ??= auth.middleware({ loginUrl: "/auth/sign-in" });
  return middleware(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};
