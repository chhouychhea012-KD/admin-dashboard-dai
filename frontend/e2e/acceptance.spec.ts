import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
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
  await page.getByRole("button", { name: "English", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /Dashboard|ផ្ទាំងគ្រប់គ្រង/ })).toBeVisible();
  if (await page.getByRole("heading", { name: "ផ្ទាំងគ្រប់គ្រង" }).isVisible()) {
    await page.getByRole("button", { name: "ប្តូរភាសា" }).click();
  }
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}
test.beforeAll(() => {
  if (!process.env.CND_E2E_ADMIN_EMAIL || !process.env.CND_E2E_ADMIN_PASSWORD)
    throw new Error("Set isolated E2E admin credentials.");
});

test("sign-in language selection and password visibility", async ({ page }) => {
  await page.goto("/auth/card/login");
  const english = page.getByRole("button", { name: "English", exact: true });
  const khmer = page.getByRole("button", { name: "ភាសាខ្មែរ", exact: true });
  await expect(khmer).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(async () => {
    await document.fonts.load('700 24px "Battambang"', "ចូលប្រើប្រាស់");
    await document.fonts.ready;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: "h1" });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  expect(
    fonts.some((font) => /Battambang/i.test(font.familyName) && font.glyphCount > 0),
  ).toBeTruthy();
  await cdp.detach();
  await english.click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(english).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Designed & developed by", { exact: false })).toHaveCount(0);
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("example-password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page.reload();
  await expect(english).toHaveAttribute("aria-pressed", "true");
  await khmer.click();
  await expect(page.getByRole("heading", { name: "ចូលប្រើប្រាស់" })).toBeVisible();
});

test("filter cards align with records across screen sizes", async ({ request, page }, info) => {
  if (info.project.name === "desktop") await page.setViewportSize({ width: 1920, height: 1000 });
  const user = await provision(request);
  await signIn(page, user);
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("button", { name: "Switch language" }).click();
  await expect(page.getByRole("heading", { name: "ផ្ទាំងគ្រប់គ្រង" })).toBeVisible();
  for (const path of ["/gifts", "/gifts/given", "/people", "/obligations/payable"]) {
    await page.goto(path);
    const filters = page.locator("main form").first().locator("..");
    await expect(filters).toBeVisible();
    const recordCard = page
      .locator("main")
      .getByRole("heading", { name: /^(Records|កំណត់ត្រា)$/ })
      .last()
      .locator("../../..");
    await expect(recordCard).toBeVisible();
    const filterBox = await filters.boundingBox();
    const recordBox = await recordCard.boundingBox();
    expect(Math.abs(filterBox!.x - recordBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(filterBox!.width - recordBox!.width)).toBeLessThanOrEqual(1);
    const dimensions = await page.locator("main").evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        width: el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        scroll: el.scrollWidth,
        client: el.clientWidth,
      };
    });
    expect(Math.abs(filterBox!.width - dimensions.width)).toBeLessThanOrEqual(2);
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.client + 1);
  }
});
test("administrators manage roles and account lifecycle", async ({ page }) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(10000);
  const password = process.env.CND_E2E_ADMIN_PASSWORD!;
  await signIn(page, { email: process.env.CND_E2E_ADMIN_EMAIL!, password });
  const code = "QA_" + randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  const email = code.toLowerCase() + "@example.test";
  await page.goto("/roles");
  await page.getByRole("button", { name: "Add role" }).click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Role code").fill(code);
  await dialog.getByLabel("Name", { exact: true }).fill("QA reviewer");
  await dialog.getByLabel("View profile", { exact: true }).check();
  await dialog.getByLabel("Reason").fill("Browser test");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByLabel("Current password")
    .fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  const role = page.getByRole("row").filter({ hasText: code });
  await expect(role).toBeVisible();
  await role.getByRole("button", { name: "View" }).click();
  await expect(page.getByRole("dialog", { name: "Role details" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).last().click();
  await role.getByRole("button", { name: "Edit" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("View contributions").check();
  await dialog.getByLabel("Reason").fill("Add ledger access");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByLabel("Current password")
    .fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.goto("/users/new");
  await page.getByLabel("Name", { exact: true }).fill("QA account");
  await page.getByLabel("Email", { exact: true }).fill(email);
  const addUser = page.getByRole("dialog", { name: "Add User" });
  await addUser.getByLabel("Role", { exact: true }).selectOption(code);
  await addUser.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog", { name: "Reauthenticate" }).getByLabel("Password").fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await page
    .getByRole("dialog", { name: "Temporary password" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page).toHaveURL(/\/users$/);
  await page.getByRole("textbox", { name: "Search", exact: true }).fill(email);
  await page.getByRole("button", { name: "Apply filters" }).click();
  const account = page.getByRole("row").filter({ hasText: email });
  await expect(account).toBeVisible();
  await account.getByRole("link", { name: "View" }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("QA account edited");
  await dialog.getByLabel("Role", { exact: true }).selectOption("USER");
  await dialog.getByLabel("Reason").fill("Browser test");
  await dialog.getByRole("button", { name: "Save" }).click();
  await page.getByRole("dialog", { name: "Reauthenticate" }).getByLabel("Password").fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page.getByRole("dialog", { name: "Edit user" })).toBeHidden();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("Browser test");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByRole("dialog", { name: "Reauthenticate" })).toBeHidden();
  await expect(page.getByText("Deleted", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore" }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("Restore test");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm" }).click();
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByLabel("Current password")
    .fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(page.getByText("Active", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reset password" }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("Browser reset");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm" }).click();
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByLabel("Current password")
    .fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await page
    .getByRole("dialog", { name: "Temporary password" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await page.goto("/roles");
  await role.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByLabel("Reason").fill("Test cleanup");
  await page.getByRole("dialog").getByRole("button", { name: "Confirm" }).click();
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByLabel("Current password")
    .fill(password);
  await page
    .getByRole("dialog", { name: "Reauthenticate" })
    .getByRole("button", { name: "Confirm" })
    .click();
  await expect(role).toBeHidden();
  await page.goto("/audit");
  await page.getByRole("button", { name: "View" }).first().click();
  await expect(page.getByRole("dialog", { name: "Activity details" })).toBeVisible();
});
test("create a gift and record a partial return", async ({ request, page }) => {
  const user = await provision(request);
  await signIn(page, user);
  await page.getByRole("link", { name: "Add Gift" }).first().click();
  await expect(page.getByRole("heading", { name: "Add Gift" })).toBeVisible();
  await page.getByRole("button", { name: "Add Person" }).click();
  const dialog = page.getByRole("dialog", { name: "Add Person" });
  await dialog.getByLabel("Full name").fill("Dara Test");
  await dialog.getByLabel("Village").fill("Phnom Penh");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.getByLabel("Search · Person").fill("Dara Test");
  await page
    .getByLabel("Person", { exact: true })
    .selectOption({ label: "Dara Test · Phnom Penh" });
  await page.getByLabel("Amount", { exact: true }).fill("100");
  await page.getByLabel("Paper record reference").fill("Book 2 page 4 line 1");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/gifts\/[0-9a-f-]+$/);
  await expect(page.getByText("Book 2 page 4 line 1")).toBeVisible();
  await page.getByRole("button", { name: "Note", exact: true }).click();
  const note = page.getByRole("dialog", { name: "Note" });
  await note.getByLabel("Paper record reference").fill("Book 2 page 4 line 2");
  await note.getByRole("button", { name: "Save" }).click();
  await expect(note).toBeHidden();
  await expect(page.getByText("Book 2 page 4 line 2")).toBeVisible();
  await page.getByRole("link", { name: /Current outstanding/ }).click();
  await page.getByRole("button", { name: "Record Return" }).click();
  await page.getByRole("dialog").getByLabel("Amount", { exact: true }).fill("40");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("Partial", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "View", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await page.getByRole("link", { name: "View", exact: true }).last().click();
  await expect(page).toHaveURL(/\/gifts\/[0-9a-f-]+$/);
  await page.getByRole("button", { name: "Reverse", exact: true }).click();
  const reverse = page.getByRole("dialog", { name: "Confirm action" });
  await reverse.getByLabel("Reason").fill("Incorrect return");
  await reverse.getByRole("button", { name: "Confirm" }).click();
  await expect(reverse).toBeHidden();
  await expect(page.getByRole("button", { name: "Reverse", exact: true })).toBeHidden();
});

test("record review schedules a linked follow-up", async ({ request, page }) => {
  const user = await provision(request);
  const person = await post(request, "/people", { fullName: "Review Host", village: "Kandal" });
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  await post(
    request,
    "/gifts",
    {
      personId: person.id,
      giftDate: today,
      direction: "GIVEN",
      amount: "125",
      currency: "USD",
      expectReturn: true,
    },
    randomUUID(),
  );
  await signIn(page, user);
  await page.goto("/record-review");
  await expect(page.getByText(/No follow-up date · Review Host/)).toBeVisible();
  await page.getByRole("link", { name: "Schedule reminder" }).click();
  const form = page.getByRole("dialog", { name: "Add notification" });
  await expect(form).toBeVisible();
  await expect(form.getByLabel("Notification type")).toHaveValue("THEY_REPAY");
  await form.getByLabel("Repayment date").fill(today);
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).toBeHidden();
  await page.goto("/record-review");
  await expect(page.getByText("No review items")).toBeVisible();
});

test("calendar records invitation and repayment dates", async ({ request, page }) => {
  const user = await provision(request);
  const person = await post(request, "/people", { fullName: "Calendar Host", village: "Kandal" });
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  await post(
    request,
    "/gifts",
    {
      personId: person.id,
      giftDate: today,
      direction: "GIVEN",
      amount: "100",
      currency: "USD",
      expectReturn: true,
    },
    randomUUID(),
  );
  await signIn(page, user);
  await page.goto("/calendar");
  await page.getByRole("button", { name: "Add notification" }).click();
  const form = page.getByRole("dialog", { name: "Add notification" });
  await form.getByLabel("Search · Person").fill("Calendar Host");
  await form.getByLabel("Person", { exact: true }).selectOption(person.id);
  await form.getByLabel("Person who delivered invitation").fill("Invitation messenger");
  await form.getByLabel("Notification type").selectOption("THEY_REPAY");
  await form.getByLabel("Linked contribution").selectOption({ index: 1 });
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).toBeHidden();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("button", { name: /Calendar Host/ }).first()).toBeVisible();
  await page
    .getByRole("button", { name: /Calendar Host/ })
    .first()
    .click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("Invitation messenger")).toBeVisible();
  await detail.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("dialog", { name: "Edit notification" })).toBeVisible();
  await page
    .getByRole("dialog", { name: "Edit notification" })
    .getByRole("button", { name: "Cancel" })
    .click();
});

test("directory and profile editors use dialogs", async ({ request, page }, info) => {
  const user = await provision(request);
  await signIn(page, user);
  for (const item of [
    {
      route: "/people",
      add: "Add Person",
      edit: "Edit person",
      field: "Full name",
      extra: "Village",
    },
    { route: "/ceremonies", add: "Add Ceremony", edit: "Edit ceremony", field: "Title", extra: "" },
  ]) {
    await page.goto(item.route);
    await page.getByRole("button", { name: item.add, exact: true }).first().click();
    const create = page.getByRole("dialog", { name: item.add });
    await expect(create).toBeVisible();
    const bounds = await create.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBeLessThanOrEqual(610);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await create.getByLabel(item.field, { exact: true }).fill("Dialog test");
    if (item.extra) await create.getByLabel(item.extra, { exact: true }).fill("Test village");
    await create.getByRole("button", { name: "Save", exact: true }).click();
    await expect(create).toBeHidden();
    const row = page.getByRole("row").filter({ hasText: "Dialog test" });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Edit", exact: true }).click();
    const edit = page.getByRole("dialog", { name: item.edit });
    await edit.getByLabel(item.field, { exact: true }).fill("Updated dialog test");
    await edit.getByRole("button", { name: "Save", exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(page.getByRole("row").filter({ hasText: "Updated dialog test" })).toBeVisible();
  }
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Account details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Effective permissions" })).toBeVisible();
  await expect(page.getByText("PROFILE_UPDATE", { exact: true })).toBeVisible();
  const accountCard = page
    .getByRole("heading", { name: "Account details" })
    .locator("xpath=ancestor::div[contains(@class, 'shadow-card')][1]");
  const preferencesCard = page
    .getByRole("heading", { name: "Preferences" })
    .locator("xpath=ancestor::div[contains(@class, 'shadow-card')][1]");
  const accountBox = await accountCard.boundingBox();
  const preferencesBox = await preferencesCard.boundingBox();
  expect(accountBox).toBeTruthy();
  expect(preferencesBox).toBeTruthy();
  if (accountBox && preferencesBox) {
    if (info.project.name === "desktop") expect(accountBox.y).toBeCloseTo(preferencesBox.y, 0);
    else expect(preferencesBox.y).toBeGreaterThan(accountBox.y);
  }
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const profile = page.getByRole("dialog", { name: "Settings & Profile" });
  await expect(profile.getByLabel("Name", { exact: true })).toBeVisible();
  await profile.getByRole("button", { name: "Cancel" }).click();
  await expect(profile).toBeHidden();
});
test("person edits confirm matching records", async ({ request, page }) => {
  const user = await provision(request);
  await signIn(page, user);
  await page.goto("/people");
  for (const name of ["First contact", "Second contact"]) {
    await page.getByRole("button", { name: "Add Person", exact: true }).first().click();
    const dialog = page.getByRole("dialog", { name: "Add Person" });
    await dialog.getByLabel("Full name", { exact: true }).fill(name);
    await dialog.getByLabel("Village", { exact: true }).fill("Same village");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
  }
  await page
    .getByRole("row")
    .filter({ hasText: "Second contact" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  const edit = page.getByRole("dialog", { name: "Edit person" });
  await edit.getByLabel("Full name", { exact: true }).fill("First contact");
  await edit.getByRole("button", { name: "Save", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Confirm duplicate" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Confirm duplicate" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: "First contact" })).toHaveCount(2);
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
    const dir = "../docs/screenshots";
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
  await expect(page.getByText("Designed & developed by", { exact: false })).toHaveCount(0);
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
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "About ChamNongDai" })).toBeVisible();
  await expect(page.getByText("Designed & developed by", { exact: false })).toHaveCount(0);
  await expect(
    page.locator("footer").getByText("Designed & developed by", { exact: false }),
  ).toHaveCount(0);
});

test("exports current report filters directly to CSV and Excel", async ({ request, page }) => {
  const user = await provision(request);
  const suffix = randomUUID().slice(0, 8);
  const usdName = "USD export " + suffix;
  const khrName = "KHR export " + suffix;
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Phnom_Penh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  for (const [name, currency, amount] of [
    [usdName, "USD", "12.50"],
    [khrName, "KHR", "5000"],
  ]) {
    const person = await post(request, "/people", { fullName: name, village: "Phnom Penh" });
    await post(
      request,
      "/gifts",
      {
        personId: person.id,
        giftDate: date,
        direction: "RECEIVED",
        amount,
        currency,
        expectReturn: false,
      },
      randomUUID(),
    );
  }
  await signIn(page, user);
  await page.goto("/reports");
  await page.getByLabel("Currency", { exact: true }).selectOption("USD");
  const csvDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const csv = await csvDownload;
  const csvPath = await csv.path();
  expect(csvPath).toBeTruthy();
  const csvText = await readFile(csvPath!, "utf8");
  expect(csvText).toContain(usdName);
  expect(csvText).not.toContain(khrName);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByText(usdName, { exact: true })).toBeVisible();
  await page.getByLabel("Currency", { exact: true }).selectOption("KHR");
  const excelDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export XLSX" }).click();
  const excel = await excelDownload;
  expect(excel.suggestedFilename()).toMatch(/KHR\.xlsx$/);
  const excelPath = await excel.path();
  expect(excelPath).toBeTruthy();
  const workbook = await readFile(excelPath!);
  expect(workbook.subarray(0, 2).toString()).toBe("PK");
  expect(await excel.failure()).toBeNull();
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
  await page.goto("/users/" + account.account.id);
  await expect(page.getByRole("heading", { name: "Effective permissions" })).toBeVisible();
  await expect(page.getByText("ROLE_MANAGE", { exact: true })).toBeVisible();
  await page.goto("/roles");
  const adminRole = page.getByRole("row").filter({ hasText: "ADMIN" }).first();
  await adminRole.getByRole("button", { name: "View", exact: true }).click();
  const roleDetails = page.getByRole("dialog", { name: "Role details" });
  await expect(roleDetails.getByText("ROLE_MANAGE", { exact: true })).toBeVisible();
  await expect(roleDetails.getByRole("link", { name: "View users" })).toBeVisible();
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
    await mkdir("../docs/screenshots", { recursive: true });
    await page.screenshot({
      path: "../docs/screenshots/dashboard-" + test.info().project.name + "-khmer.png",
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

test("dashboard and report charts use scoped currency data", async ({ request, page }, info) => {
  const user = await provision(request);
  const person = await post(request, "/people", { fullName: "Chart Test", village: "Phnom Penh" });
  const date = (days: number) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Phnom_Penh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(Date.now() - days * 86400000));
  for (const [days, direction, amount, currency] of [
    [2, "GIVEN", "100", "USD"],
    [1, "RECEIVED", "40", "USD"],
    [0, "GIVEN", "50000", "KHR"],
  ] as const) {
    await post(
      request,
      "/gifts",
      {
        personId: person.id,
        giftDate: date(days),
        direction,
        amount,
        currency,
        expectReturn: true,
      },
      randomUUID(),
    );
  }
  await signIn(page, user);
  await page.getByLabel("Date", { exact: true }).selectOption("all");
  const cash = page.getByRole("img", { name: "USD Cash movements" });
  await expect(cash.locator(".recharts-area")).toHaveCount(2);
  await expect(
    page.getByRole("img", { name: "USD Gift count" }).locator(".recharts-bar"),
  ).toHaveCount(1);
  await expect(
    page.getByRole("img", { name: "Obligation status" }).locator(".recharts-bar"),
  ).toHaveCount(1);
  if (process.env.CND_CAPTURE === "1") {
    await mkdir("../docs/screenshots", { recursive: true });
    await page.getByLabel("Date", { exact: true }).selectOption("custom");
    await page.getByLabel("Start date", { exact: true }).fill(date(2));
    await page.getByLabel("End date", { exact: true }).fill(date(0));
    await expect(cash.locator(".recharts-area")).toHaveCount(2);
    if (info.project.name === "desktop") await page.setViewportSize({ width: 1600, height: 1050 });
    await cash.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: "../docs/screenshots/dashboard-charts-" + info.project.name + ".png",
    });
  }
  await page.getByRole("link", { name: "View details" }).first().click();
  await expect(page).toHaveURL(/\/reports\?type=CASH&currency=USD/);
  await expect(page.getByLabel("Currency", { exact: true })).toHaveValue("USD");
  await expect(page.getByRole("heading", { name: "Report overview" })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "USD Cash movements" }).locator(".recharts-area"),
  ).toHaveCount(2);
  const mainBox = await page.locator("main").boundingBox();
  const filterCardBox = await page.locator("main form").first().locator("..").boundingBox();
  expect(filterCardBox!.width).toBeGreaterThan(mainBox!.width * 0.85);
  await page.getByLabel("Currency", { exact: true }).selectOption("");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByRole("img", { name: "USD Cash movements" })).toBeVisible();
  await page.getByLabel("Chart currency").selectOption("KHR");
  await expect(page.getByRole("img", { name: "KHR Cash movements" })).toBeVisible();
  if (process.env.CND_CAPTURE === "1") {
    await page.getByLabel("Chart currency").selectOption("USD");
    await page
      .getByRole("img", { name: "USD Cash movements" })
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: "../docs/screenshots/report-charts-" + info.project.name + ".png",
    });
  }
});
