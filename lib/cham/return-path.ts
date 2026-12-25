const allowed = new Set([
  "dashboard",
  "gifts",
  "obligations",
  "people",
  "ceremonies",
  "reports",
  "users",
  "roles",
  "audit",
  "my-activity",
  "settings",
  "calendar",
  "record-review",
]);
export function safeReturnPath(raw: string | null | undefined) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\"))
    return "/dashboard";
  try {
    const u = new URL(raw, "http://local.invalid");
    if (u.origin !== "http://local.invalid" || !allowed.has(u.pathname.split("/")[1]))
      return "/dashboard";
    return u.pathname + u.search;
  } catch {
    return "/dashboard";
  }
}
