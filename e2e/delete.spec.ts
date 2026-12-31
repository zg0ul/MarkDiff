import { expect, test, type Page } from "@playwright/test";

const newText = (page: Page) => page.getByRole("textbox", { name: "New text" });
const undo = (page: Page) => page.getByRole("button", { name: "Undo" });
const saved = (page: Page) => expect(page.getByText("Saved in this browser")).toBeVisible();

async function write(page: Page, text: string) {
  await page.getByRole("button", { name: /^(Compare your own|New comparison)$/ }).first().click();
  await newText(page).fill(text);
}
async function more(page: Page, item: string) {
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: item }).click();
}
async function saveVersion(page: Page) {
  await page.keyboard.press("ControlOrMeta+s");
  await page.keyboard.press("Enter");
}
const blockStorage = (page: Page) =>
  page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
/** Keeps an edit waiting, so another tab can save before it does. */
const holdAutosave = (page: Page) =>
  page.evaluate(() => {
    const original = window.setTimeout;
    window.setTimeout = ((run: () => void, ms?: number) => (ms === 300 ? 0 : original(run, ms))) as typeof window.setTimeout;
  });
const stored = (page: Page) => page.evaluate(() => Object.values(localStorage).join("\n"));

test.beforeEach(({ page }) => page.goto("/"));

test("deleting never removes what another tab saved in the meantime", async ({ page }) => {
  await write(page, "start");
  await saved(page);
  await holdAutosave(page);
  await newText(page).fill("my pending edit");
  await page.evaluate(() => {
    const key = location.hash.replace("#", "markdiff:comparison:");
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage[key]), draft: "from the other tab", rev: "newer" }));
  });
  await more(page, "Delete comparison");
  expect(await stored(page)).toContain("from the other tab");
  await undo(page).click();
  await expect(newText(page)).toHaveText("my pending edit");
  expect(await stored(page)).toContain("from the other tab");
});

test("text that was never stored can be brought back too", async ({ page }) => {
  await blockStorage(page);
  await write(page, "only in this tab");
  await expect(page.getByText("Your changes aren’t saved.")).toBeVisible();
  await more(page, "Delete comparison");
  await undo(page).click();
  await expect(newText(page)).toHaveText("only in this tab");
  await expect(page.getByText("Your changes aren’t saved.")).toBeVisible();
});

test("Undo stays while it can't be carried out", async ({ page }) => {
  await write(page, "first");
  await saved(page);
  await more(page, "Delete comparison");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Object.assign(window, { unblock: () => (Storage.prototype.setItem = original) });
  });
  await blockStorage(page);
  await newText(page).fill("second");
  await expect(page.getByText("Your changes aren’t saved.")).toBeVisible();
  await undo(page).click();
  await expect(newText(page)).toHaveText("second");
  await page.evaluate(() => (window as unknown as { unblock: () => void }).unblock());
  await undo(page).click();
  await expect(newText(page)).toHaveText("first");
  expect(await stored(page)).toContain("second");
});

test("a deleted version returns to the comparison it came from", async ({ page }) => {
  await write(page, "with a version");
  await saveVersion(page);
  await saved(page);
  await more(page, "Manage versions");
  await page.getByRole("button", { name: "Delete v1" }).click();
  await write(page, "another comparison");
  await saved(page);
  await undo(page).click();
  const versions = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith("markdiff:")).map((k) => JSON.parse(localStorage[k])).map((c) => [c.draft, c.versions.length]),
  );
  expect(Object.fromEntries(versions)).toEqual({ "with a version": 1, "another comparison": 0 });
});

test("a version that couldn't be stored isn't announced as saved", async ({ page }) => {
  await write(page, "draft");
  await saved(page);
  await blockStorage(page);
  await saveVersion(page);
  await expect(page.getByText("Your changes aren’t saved.")).toBeVisible();
  await expect(page.getByText("Version saved.")).toBeHidden();
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText(/already saved/)).toBeHidden();
});

test("a deleted version returns to the copy when a conflict made one", async ({ page }) => {
  await write(page, "mine");
  await saveVersion(page);
  await saved(page);
  await holdAutosave(page);
  await more(page, "Manage versions");
  await page.getByRole("button", { name: "Delete v1" }).click();
  await page.evaluate(() => {
    const key = location.hash.replace("#", "markdiff:comparison:");
    localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage[key]), draft: "theirs", versions: [], left: null, rev: "newer" }));
  });
  await page.getByRole("button", { name: "New comparison" }).click();
  await undo(page).click();
  const versions = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith("markdiff:")).map((k) => JSON.parse(localStorage[k])).map((c) => [c.draft, c.versions.length]),
  );
  expect(Object.fromEntries(versions)).toEqual({ mine: 1, theirs: 0 });
});

test("text kept after another tab deleted it is saved before moving on", async ({ page, context }) => {
  await write(page, "still open here");
  await saved(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await more(other, "Delete comparison");
  await other.close();
  await expect(page.getByText("This comparison was deleted in another tab.")).toBeVisible();
  expect(await stored(page)).not.toContain("still open here");
  await page.getByRole("button", { name: "New comparison" }).click();
  await expect(newText(page)).toHaveText(/Paste or write/);
  expect(await stored(page)).toContain("still open here");
});
