import { expect, test, type Page } from "@playwright/test";

const oldText = (page: Page) => page.getByRole("textbox", { name: "Old text" });
const newText = (page: Page) => page.getByRole("textbox", { name: "New text" });
const saved = (page: Page) => expect(page.getByText("Saved in this browser")).toBeVisible();

async function start(page: Page, before = "You are helpful.", after = "You are concise.") {
  await page.goto("/");
  await page.getByRole("button", { name: "Compare your own" }).click();
  await oldText(page).fill(before);
  await newText(page).fill(after);
  await saved(page);
}

async function saveVersion(page: Page, name: string) {
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByLabel("Name it by what changed")).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await expect(page.getByText("Version saved.")).toBeVisible();
}

test("opens on an example that shows the differences", async ({ page }) => {
  // Only the live server has the visit counter.
  await page.route("/_i/s.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("what changed in your Markdown");
  await expect(page.locator(".cm-merge-b .cm-changedText").first()).toBeVisible();
  await expect(page.locator(".summary")).toContainText("words");
  expect(errors).toEqual([]);
});

test("updates the differences while typing on either side", async ({ page }) => {
  await start(page);
  await expect(page.locator(".cm-merge-a .cm-changedText")).toHaveText("helpful");
  await expect(page.locator(".cm-merge-b .cm-changedText")).toHaveText("concise");
  await oldText(page).fill("You are concise.");
  await expect(page.locator(".summary")).toHaveText("No differences");
});

test("compares any two saved versions and continues from an old one", async ({ page }) => {
  await start(page, "", "first");
  await saveVersion(page, "v1, first");
  await newText(page).fill("second");
  await saveVersion(page, "v2, second");
  await newText(page).fill("unsaved work");
  await page.getByRole("button", { name: /^New side shows/ }).click();
  await page.getByRole("menuitem", { name: /v2, second/ }).click();
  await expect(oldText(page)).toHaveText("first");
  await expect(newText(page)).toHaveText("second");
  await page.getByRole("button", { name: "Edit as draft" }).last().click();
  await expect(newText(page)).toHaveText("second");
  await page.getByRole("button", { name: /^New side shows/ }).click();
  await expect(page.getByRole("menuitem", { name: /draft before v2, second/ })).toBeVisible();
});

test("reopens a comparison after months, in a new tab too", async ({ page, context }) => {
  await page.clock.install({ time: new Date("2026-01-01") });
  await start(page);
  await page.clock.setSystemTime(new Date("2026-09-01"));
  await page.reload();
  await expect(newText(page)).toHaveText("You are concise.");
  const other = await context.newPage();
  await other.goto("/");
  await expect(newText(other)).toHaveText("You are concise.");
});

test("a duplicated tab follows the edits and neither text is lost", async ({ page, context }) => {
  await start(page);
  const twin = await context.newPage();
  await twin.goto(page.url());
  await expect(newText(twin)).toHaveText("You are concise.");
  await newText(page).fill("From the first tab");
  await expect(newText(twin)).toHaveText("From the first tab");
  await newText(twin).fill("From the second tab");
  await expect(newText(page)).toHaveText("From the second tab");
});

test("says when the browser can't save, until it can", async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    for (let size = 1 << 20, i = 0; size; ) {
      try { localStorage.setItem(`fill${i++}`, "x".repeat(size)); } catch { size >>= 1; }
    }
  });
  await newText(page).fill("Important. ".repeat(500));
  await expect(page.getByText("Your changes aren’t saved.")).toBeVisible();
  await expect(page.getByText("Saved in this browser")).toBeHidden();
  await page.getByRole("button", { name: "New comparison" }).click();
  await expect(newText(page)).toContainText("Important.");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  expect((await download).suggestedFilename()).toBe("Untitled-comparison.md");
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("fill")).forEach((k) => localStorage.removeItem(k)));
  await newText(page).fill("Important again");
  await saved(page);
});

test("a deleted comparison and a deleted version can be brought back", async ({ page }) => {
  await start(page, "", "keep me");
  await saveVersion(page, "v1");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Manage versions" }).click();
  await page.getByRole("button", { name: "Delete v1" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: /^Old side shows/ }).click();
  await expect(page.getByRole("menuitem", { name: /^v1/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Delete comparison" }).click();
  await expect(newText(page)).not.toHaveText("keep me");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(newText(page)).toHaveText("keep me");
  await page.reload();
  await expect(newText(page)).toHaveText("keep me");
});

test("opens a file on either side and points out changed variables", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Compare your own" }).click();
  for (const [side, text] of [["Old", "Hi {{name}}"], ["New", "Hi {{first_name}}"]]) {
    await page.getByRole("button", { name: new RegExp(`^${side} side shows`) }).click();
    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("menuitem", { name: "Open a file…" }).click();
    await (await chooser).setFiles({ name: `${side}.md`, mimeType: "text/markdown", buffer: Buffer.from(text) });
  }
  await expect(oldText(page)).toHaveText("Hi {{name}}");
  await expect(newText(page)).toHaveText("Hi {{first_name}}");
  await expect(page.getByLabel("Comparison title")).toHaveValue("Old.md");
  await expect(page.locator(".summary")).toContainText("{{first_name}}");
  await saved(page);
});
