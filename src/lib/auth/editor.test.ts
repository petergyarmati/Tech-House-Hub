import { describe, expect, it } from "vitest";
import { parseEditorAllowlist, safeNextPath, toEditor } from "./editor";

const allowlist = parseEditorAllowlist(" Editor@Example.com, second@example.com\nnot-an-email ");
const base = { id: "u1", email: "editor@example.com", name: "Ed", emailVerified: true };

describe("parseEditorAllowlist", () => {
  it("normalises case and separators and drops junk", () => {
    expect([...allowlist]).toEqual(["editor@example.com", "second@example.com"]);
    expect(parseEditorAllowlist(undefined).size).toBe(0);
  });
});

describe("toEditor", () => {
  it("accepts a verified, allowlisted email", () => {
    expect(toEditor(base, allowlist)).toEqual({ id: "u1", email: "editor@example.com", name: "Ed" });
  });

  it("matches the allowlist case-insensitively", () => {
    expect(toEditor({ ...base, email: "EDITOR@example.com" }, allowlist)?.email).toBe(
      "editor@example.com",
    );
  });

  it("rejects an allowlisted email that is not verified (prevents sign-up squatting)", () => {
    expect(toEditor({ ...base, emailVerified: false }, allowlist)).toBeNull();
    expect(toEditor({ ...base, emailVerified: undefined }, allowlist)).toBeNull();
  });

  it("rejects verified users who are not allowlisted", () => {
    expect(toEditor({ ...base, email: "someone@example.com" }, allowlist)).toBeNull();
  });

  it("accepts the Neon Auth admin role regardless of allowlist", () => {
    const admin = { ...base, email: "owner@example.com", emailVerified: false };
    expect(toEditor({ ...admin, role: "admin" }, allowlist)).not.toBeNull();
    expect(toEditor({ ...admin, role: "user,admin" }, allowlist)).not.toBeNull();
    expect(toEditor({ ...admin, role: ["admin"] }, allowlist)).not.toBeNull();
    expect(toEditor({ ...admin, role: "user" }, allowlist)).toBeNull();
    expect(toEditor({ ...admin, role: "administrator" }, allowlist)).toBeNull();
  });

  it("rejects banned users even with the admin role", () => {
    expect(toEditor({ ...base, role: "admin", banned: true }, allowlist)).toBeNull();
  });

  it("rejects malformed users", () => {
    expect(toEditor(null, allowlist)).toBeNull();
    expect(toEditor({ email: "editor@example.com" }, allowlist)).toBeNull();
    expect(toEditor("admin", allowlist)).toBeNull();
  });

  it("falls back to the email as display name", () => {
    expect(toEditor({ ...base, name: "" }, allowlist)?.name).toBe("editor@example.com");
  });
});

describe("safeNextPath", () => {
  it.each([
    ["/admin/videos?status=draft", "/admin/videos?status=draft"],
    ["//evil.example", "/admin"],
    ["/\\evil.example", "/admin"],
    ["https://evil.example", "/admin"],
    ["admin", "/admin"],
    ["/admin\r\nSet-Cookie: x", "/admin"],
    [undefined, "/admin"],
  ])("maps %s to %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });
});
