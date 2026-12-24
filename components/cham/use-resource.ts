"use client";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/cham/api";
export function useResource<T>(path: string | null) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error: ApiError | null }>();
  const key = path === null ? null : path + "#" + revision;
  useEffect(() => {
    if (!path || !key) return;
    const abort = new AbortController();
    api<T>(path, { signal: abort.signal })
      .then((data) => setResult({ key, data, error: null }))
      .catch((e) => {
        if (abort.signal.aborted) return;
        const error = e instanceof ApiError ? e : new ApiError(0, "REQUEST_FAILED");
        setResult({ key, error });
        if (error.status === 401)
          window.location.replace(
            "/auth/card/login?returnTo=" + encodeURIComponent(window.location.pathname),
          );
      });
    return () => abort.abort();
  }, [path, key]);
  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error || null,
    loading: key !== null && !current,
    refresh: () => setRevision((n) => n + 1),
  };
}
