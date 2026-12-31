import { expect, test } from "@playwright/test";

test("fits a phone and shows changes in one column", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cm-changedText").first()).toBeVisible();
  await page.getByRole("button", { name: "Compare your own" }).click();
  await page.getByRole("textbox", { name: "Old text" }).fill("You are helpful.");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page.getByRole("textbox", { name: "New text" }).fill("You are concise.");
  await page.getByRole("button", { name: "Changes", exact: true }).click();
  await expect(page.locator(".summary")).toContainText("+1 word");
  await expect(page.locator(".editors")).toContainText("concise");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
