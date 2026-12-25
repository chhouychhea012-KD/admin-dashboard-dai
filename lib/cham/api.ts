export type Session = {
  id: string;
  email: string;
  name: string;
  role: string;
  locale: "km" | "en";
  currency: "USD" | "KHR";
  mustChangePassword: boolean;
  permissions: string[];
  avatarRevision?: string;
  expiresAt?: number;
};
export function redirectExpiredSession() {
  if (typeof window === "undefined" || window.location.pathname.startsWith("/auth/")) return;
  const returnTo = window.location.pathname + window.location.search;
  window.location.replace("/auth/card/login?expired=1&returnTo=" + encodeURIComponent(returnTo));
}
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (options.method && !["GET", "HEAD"].includes(options.method.toUpperCase())) {
    const csrf = await fetch("/api/v1/auth/csrf", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!csrf.ok) {
      if (csrf.status === 401) redirectExpiredSession();
      throw new ApiError(csrf.status, "CSRF");
    }
    const { token } = await csrf.json();
    headers.set("X-XSRF-TOKEN", token);
  }
  const res = await fetch("/api/v1" + path, {
    ...options,
    headers,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!res.ok) {
    if (res.status === 401 && path !== "/auth/login") redirectExpiredSession();
    let code =
      (
        {
          403: "FORBIDDEN",
          401: "SESSION_EXPIRED",
          404: "NOT_FOUND",
          409: "CONFLICT",
          500: "SERVICE_UNAVAILABLE",
          502: "SERVICE_UNAVAILABLE",
          503: "SERVICE_UNAVAILABLE",
        } as Record<number, string>
      )[res.status] || "REQUEST_FAILED";
    try {
      code = (await res.json()).code || code;
    } catch {}
    throw new ApiError(res.status, code);
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") return undefined as T;
  const body = await res.text();
  return body ? (JSON.parse(body) as T) : (undefined as T);
}
export const send = <T>(path: string, body: unknown, method = "POST", key?: string) =>
  api<T>(path, {
    method,
    body: JSON.stringify(body),
    headers: key ? { "Idempotency-Key": key } : undefined,
  });
export type Row = Record<string, string | number | boolean | null>;
export type Page = {
  items: Row[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .reduce((a, p) => ({ ...a, [p.type]: p.value }), {} as Record<string, string>);
}
export function businessDate() {
  const p = today();
  return p.year + "-" + p.month + "-" + p.day;
}
