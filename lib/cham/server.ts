import "server-only";
import { cookies } from "next/headers";
import type { Session } from "./api";
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const res = await fetch(
    (process.env.NEXT_SERVER_API_BASE_URL || "http://127.0.0.1:8080") + "/api/v1/auth/me",
    { headers: { cookie: jar.toString() }, cache: "no-store" },
  );
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error("Authentication service unavailable");
  return res.json();
}
