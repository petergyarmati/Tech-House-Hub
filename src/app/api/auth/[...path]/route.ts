import { getNeonAuth } from "@/server/auth/neon-auth";

/** Proxies Neon Auth requests from the browser (sign-in, session refresh, OAuth callbacks). */
type Context = RouteContext<"/api/auth/[...path]">;
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

function forward(method: Method) {
  return async (request: Request, context: Context) => {
    const auth = getNeonAuth();
    if (!auth) {
      return Response.json({ error: "Authentication is not configured." }, { status: 503 });
    }
    return auth.handler()[method](request, context as { params: Promise<{ path: string[] }> });
  };
}

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const PATCH = forward("PATCH");
export const DELETE = forward("DELETE");
