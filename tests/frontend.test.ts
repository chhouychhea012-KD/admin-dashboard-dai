import { test } from "node:test";
import assert from "node:assert/strict";
import { api, ApiError, businessDate, send } from "../lib/cham/api";
import { safeReturnPath } from "../lib/cham/return-path";
import { km } from "../lib/cham/i18n";

test("return paths stay within the application", () => {
  assert.equal(safeReturnPath("/gifts/123?from=search"), "/gifts/123?from=search");
  assert.equal(safeReturnPath("/calendar?notice=123"), "/calendar?notice=123");
  assert.equal(safeReturnPath("/record-review"), "/record-review");
  for (const path of [
    null,
    "https://example.com",
    "//example.com",
    "/\\example.com",
    "/auth/card/login",
    "/gifts/../../outside",
  ]) {
    assert.equal(safeReturnPath(path), "/dashboard");
  }
});

test("writes obtain CSRF and preserve idempotency keys", async (t) => {
  const calls: { url: string; options?: RequestInit }[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, options?: RequestInit) => {
    calls.push({ url, options });
    return Response.json(url.endsWith("/csrf") ? { token: "test-token" } : { id: "gift" });
  });
  assert.deepEqual(await send("/gifts", { amount: "10" }, "POST", "test-key"), { id: "gift" });
  assert.equal(calls[0].url, "/api/v1/auth/csrf");
  assert.equal(calls[1].url, "/api/v1/gifts");
  const headers = new Headers(calls[1].options?.headers);
  assert.equal(headers.get("X-XSRF-TOKEN"), "test-token");
  assert.equal(headers.get("Idempotency-Key"), "test-key");
  assert.equal(calls[1].options?.credentials, "same-origin");
  assert.equal(calls[1].options?.cache, "no-store");
});

test("API errors retain the server status and code", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "NOT_FOUND" }, { status: 404 }),
  );
  await assert.rejects(
    api("/people/missing"),
    (error: unknown) =>
      error instanceof ApiError && error.status === 404 && error.code === "NOT_FOUND",
  );
});

test("Khmer labels and Cambodia business dates are available", () => {
  for (const label of [
    "Dashboard",
    "Reports",
    "Save",
    "Payable Contributions",
    "Receivable Contributions",
  ]) {
    assert.ok(km[label]);
  }
  assert.match(businessDate(), /^\d{4}-\d{2}-\d{2}$/);
});
