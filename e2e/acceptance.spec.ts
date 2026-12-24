import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
async function post(api: APIRequestContext, path: string, body: unknown, key?: string) {
  const csrf = await api.get("/api/v1/auth/csrf");
  expect(csrf.ok()).toBeTruthy();
  const { token } = await csrf.json();
  const response = await api.post("/api/v1" + path, {
    data: body,
    headers: { "X-XSRF-TOKEN": token, ...(key ? { "Idempotency-Key": key } : {}) },
  });
  expect(response.ok(), path + " returned " + response.status()).toBeTruthy();
  return response.status() === 204 ? null : await response.json().catch(() => null);
}
async function provision(api: APIRequestContext) {
  const email = "e2e-" + randomUUID() + "@example.test";
  const password = "isolated-e2e-" + randomUUID();
  await post(api, "/auth/login", {
    email: process.env.CND_E2E_ADMIN_EMAIL,
    password: process.env.CND_E2E_ADMIN_PASSWORD,
  });
  const account = await post(api, "/users", {
    name: "Test User",
    email,
    role: "USER",
    locale: "en",
  });
  await post(api, "/auth/login", { email, password: account.temporaryPassword });
  await post(api, "/auth/change-password", {
    currentPassword: account.temporaryPassword,
    newPassword: password,
  });
  await post(api, "/auth/login", { email, password });
  return { email, password };
}
async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/auth/card/login");
  await page.getByRole("button", { name: /Switch language|ប្តូរភាសា/ }).click();
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}
test.beforeAll(() => {
  if (!process.env.CND_E2E_ADMIN_EMAIL || !process.env.CND_E2E_ADMIN_PASSWORD)
    throw new Error("Set isolated E2E admin credentials.");
});
test("create a gift and record a partial return", async ({ request, page }) => {
  const user = await provision(request);
  await signIn(page, user);
  await page.getByRole("link", { name: "Add Gift" }).first().click();
  await expect(page.getByRole("heading", { name: "Add Gift" })).toBeVisible();
  await page.getByRole("button", { name: "Add Person" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Dara Test");
  await dialog.getByLabel("Village").fill("Phnom Penh");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel("Search · Person").fill("Dara Test");
  await page
    .getByLabel("Person", { exact: true })
    .selectOption({ label: "Dara Test · Phnom Penh" });
  await page.getByLabel("Amount", { exact: true }).fill("100");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/gifts\/[0-9a-f-]+$/);
  await page.getByRole("link", { name: /Current outstanding/ }).click();
  await page.getByRole("button", { name: "Record Return" }).click();
  await page.getByRole("dialog").getByLabel("Amount", { exact: true }).fill("40");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Partial", { exact: true }).first()).toBeVisible();
});
test("reports, responsive navigation, and theme", async ({ request, page }, info) => {
  const user = await provision(request);
  await signIn(page, user);
  const person = await post(request, "/people", { fullName: "សុភា Test", village: "ភ្នំពេញ" });
  await post(
    request,
    "/gifts",
    {
      personId: person.id,
      giftDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Phnom_Penh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
      direction: "RECEIVED",
      amount: "50",
      currency: "USD",
      expectReturn: true,
    },
    randomUUID(),
  );
  await page.reload();
  await expect(page.getByText("សុភា Test", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  if (process.env.CND_CAPTURE === "1") {
    const dir = "docs/screenshots";
    await mkdir(dir, { recursive: true });
    await page.screenshot({
      path: dir + "/dashboard-" + info.project.name + "-dark.png",
      fullPage: true,
    });
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await page.screenshot({
      path: dir + "/dashboard-" + info.project.name + "-light.png",
      fullPage: true,
    });
  } else await page.getByRole("button", { name: "Toggle theme" }).click();
  const menu = page.getByRole("button", { name: "Open sidebar" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "Reports", exact: true }).first().click();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("button", { name: "Export CSV" })).toBeVisible();
  await page.evaluate(() => {
    window.print = () => {
      document.body.dataset.printRequested = "true";
    };
  });
  await page.getByRole("button", { name: "Print", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute("data-print-requested", "true");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Preview", exact: true })).toBeHidden();
  await expect(
    page.locator("main").getByText("Designed & developed by DataDropX", { exact: true }),
  ).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.csv$/);
  for (const format of ["XLSX", "PDF"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export " + format }).click();
    const file = await pending;
    expect(file.suggestedFilename()).toMatch(new RegExp("\\." + format.toLowerCase() + "$"));
    expect(await file.failure()).toBeNull();
  }
});

test("all user routes and access boundaries", async ({ request, page }) => {
  test.setTimeout(120000);
  const user = await provision(request);
  const person = await post(request, "/people", { fullName: "សុភា Route", village: "កណ្ដាល" });
  const ceremony = await post(request, "/ceremonies", {
    title: "Route wedding",
    type: "MY_WEDDING",
    ceremonyDate: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Phnom_Penh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  });
  const gift = await post(
    request,
    "/gifts",
    {
      personId: person.id,
      giftDate: new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Phnom_Penh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date()),
      direction: "GIVEN",
      amount: "100",
      currency: "USD",
      expectReturn: true,
    },
    randomUUID(),
  );
  const obligations = await (await request.get("/api/v1/obligations")).json();
  await signIn(page, user);
  const routes = [
    "/dashboard",
    "/gifts",
    "/gifts/given",
    "/gifts/received",
    "/gifts/new",
    "/gifts/" + gift.id,
    "/obligations/payable",
    "/obligations/receivable",
    "/obligations/settled",
    "/obligations/" + obligations.items[0].id,
    "/people",
    "/people/new",
    "/people/" + person.id,
    "/ceremonies",
    "/ceremonies/new",
    "/ceremonies/" + ceremony.id,
    "/reports",
    "/my-activity",
    "/settings",
  ];
  for (const route of routes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("main h1"), route).toBeVisible();
    await expect(page.locator("main").getByRole("alert"), route).toHaveCount(0);
  }
  for (const route of ["/users", "/users/new", "/roles", "/audit"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/dashboard/);
  }
});
test("administrator routes", async ({ request, page }) => {
  await post(request, "/auth/login", {
    email: process.env.CND_E2E_ADMIN_EMAIL,
    password: process.env.CND_E2E_ADMIN_PASSWORD,
  });
  await post(request, "/auth/reauthenticate", { password: process.env.CND_E2E_ADMIN_PASSWORD });
  const email = "e2e-admin-" + randomUUID() + "@example.test";
  const password = "isolated-e2e-" + randomUUID();
  const account = await post(request, "/users", {
    name: "Route Admin",
    email,
    role: "ADMIN",
    locale: "en",
  });
  await post(request, "/auth/login", { email, password: account.temporaryPassword });
  await post(request, "/auth/change-password", {
    currentPassword: account.temporaryPassword,
    newPassword: password,
  });
  await signIn(page, { email, password });
  for (const route of [
    "/users",
    "/users/new",
    "/users/" + account.account.id,
    "/roles",
    "/audit",
  ]) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("main h1"), route).toBeVisible();
    await expect(page.locator("main").getByRole("alert"), route).toHaveCount(0);
  }
});

test("language persists and failed saves preserve the form", async ({ request, page }) => {
  const user = await provision(request);
  const person = await post(request, "/people", {
    fullName: "សុភា សម្រាប់ការសាកល្បងវែង",
    village: "កណ្ដាល",
  });
  await signIn(page, user);
  await page.getByRole("button", { name: "Switch language" }).click();
  await expect(page.getByRole("heading", { name: "ផ្ទាំងគ្រប់គ្រង" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "ផ្ទាំងគ្រប់គ្រង" })).toBeVisible();
  if (process.env.CND_CAPTURE === "1") {
    await mkdir("docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "docs/screenshots/dashboard-" + test.info().project.name + "-khmer.png",
      fullPage: true,
    });
  }
  await page.getByRole("button", { name: "ប្តូរភាសា" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.goto("/gifts/new?personId=" + person.id);
  await page.getByLabel("Amount", { exact: true }).fill("37");
  await page.route("**/api/v1/gifts", async (route) => {
    if (route.request().method() === "POST")
      await route.fulfill({ status: 503, json: { code: "SERVICE_UNAVAILABLE" } });
    else await route.continue();
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Service unavailable");
  await expect(page.getByLabel("Amount", { exact: true })).toHaveValue("37");
  await page.unroute("**/api/v1/gifts");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/gifts\/[0-9a-f-]+$/);
});
