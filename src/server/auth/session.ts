import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { parseEditorAllowlist, toEditor, type Editor } from "@/lib/auth/editor";
import { getNeonAuth } from "./neon-auth";

export type EditorSession =
  | { status: "not-configured" }
  | { status: "signed-out" }
  | { status: "forbidden"; email: string }
  | { status: "editor"; editor: Editor };

/** Reads the Neon Auth session and decides whether the user may edit. Request-time only. */
export async function getEditorSession(): Promise<EditorSession> {
  // Always decide per request. Without this, a build without auth variables would
  // prerender the "not configured" redirect into a static page.
  await connection();
  const auth = getNeonAuth();
  if (!auth) return { status: "not-configured" };

  const { data } = await auth.getSession();
  const user = data?.user;
  if (!user) return { status: "signed-out" };

  const editor = toEditor(user, parseEditorAllowlist(process.env.EDITOR_EMAILS));
  return editor ? { status: "editor", editor } : { status: "forbidden", email: user.email };
}

/**
 * Guard for admin pages and every admin server action. Never rely on the proxy
 * alone: server actions are reachable by POST from anywhere.
 */
export async function requireEditor(nextPath = "/admin"): Promise<Editor> {
  const session = await getEditorSession();
  if (session.status === "editor") return session.editor;
  if (session.status === "forbidden") redirect("/auth/no-access");
  redirect(`/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
}
