import { expect, test } from "@playwright/test";

// Stands in for the visit counter. It reports clicked links the same way, from a capturing listener on the document.
const counter = `
  window.reported = [];
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link) window.reported.push(link.href);
  }, { capture: true });
`;

test("links in the user's text never reach the visit counter", async ({ page, context }) => {
  await page.route("/_i/s.js", (route) => route.fulfill({ contentType: "text/javascript", body: counter }));
  await page.goto("/");
  await page.getByRole("button", { name: "Compare your own" }).click();
  await page.getByRole("textbox", { name: "New text" }).fill("[my link](http://localhost:4398/?secret)");
  await page.getByRole("button", { name: "Preview" }).click();
  const link = page.getByRole("link", { name: "my link" });
  const reported = () => page.evaluate(() => (window as unknown as { reported: string[] }).reported);
  await expect.poll(reported).toEqual([]);
  // Opens in a new tab, so this page is still here to ask.
  const [opened] = await Promise.all([context.waitForEvent("page"), link.click({ modifiers: ["ControlOrMeta"] })]);
  await expect(opened).toHaveURL("http://localhost:4398/?secret");
  expect(await reported()).toEqual([]);

  // The counter does work: a link that isn't the user's own is reported.
  await page.evaluate(() => {
    const ours = Object.assign(document.createElement("a"), { href: "#ours" });
    document.body.append(ours);
    ours.click();
  });
  expect(await reported()).toEqual([expect.stringContaining("#ours")]);
});
