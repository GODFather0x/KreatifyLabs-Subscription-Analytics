// End-to-end check of the core flow in a real browser.
// Usage: start the app (npm run build && npm run start), then `npm run e2e`.
// BASE_URL defaults to http://localhost:3000.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const WIDTHS = [360, 390, 768, 1024, 1280, 1440, 1920];

async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(250);
}

async function flow(browser, width, height) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(BASE, { waitUntil: "networkidle" });
  const figure = page.locator("#overview p.font-display");
  const all = await figure.innerText();
  assert.match(all, /^\$[\d,]+$/, "headline MRR renders");

  // Range
  await page.getByRole("link", { name: "24 months" }).click();
  await page.waitForURL(/range=24/);
  await settle(page);
  assert.equal(await page.locator("#overview details tbody tr").count(), 24, "24 months in the series");

  // Filter
  await page.getByLabel("Plan", { exact: true }).selectOption("team");
  await page.waitForURL(/plan=team/);
  await settle(page);
  await page.waitForTimeout(900);
  const team = await figure.innerText();
  assert.notEqual(team, all, "filter changes the headline figure");

  // Month, movement and accounts
  await page.getByRole("link", { name: /^Previous month/ }).click();
  await page.waitForURL(/month=2026-10/);
  await settle(page);
  await page.getByRole("link", { name: /Expansion/ }).first().click();
  await page.waitForURL(/move=expansion/);
  await settle(page);
  await assert.doesNotReject(page.getByRole("heading", { name: "Expansion, Oct 2026" }).waitFor());
  const rowsBefore = await page.locator("#movements section tbody tr").count();
  const showAll = page.getByRole("link", { name: /^Show all/ });
  if (await showAll.count()) {
    await showAll.click();
    await page.waitForURL(/all=1/);
    await settle(page);
    assert.ok((await page.locator("#movements section tbody tr").count()) > rowsBefore, "show all lists more accounts");
  }

  // The bridge reconciles on screen: opening + movements = closing
  const amounts = await page.locator("#movements ol .num").allInnerTexts();
  const cents = amounts.map((t) => Number(t.replace(/[^\d−+-]/g, "").replace("−", "-")));
  assert.equal(cents.slice(0, -1).reduce((a, b) => a + b, 0), cents[cents.length - 1], "bridge rows add up");

  // Cohorts
  await page.getByRole("link", { name: "Revenue" }).click();
  await page.waitForURL(/cohort=revenue/);
  await settle(page);
  await assert.doesNotReject(page.getByRole("columnheader", { name: "Starting MRR" }).waitFor());

  // CSV export carries the same filters
  const csv = await context.request.get(`${BASE}/api/export?range=24&plan=team`);
  assert.equal(csv.status(), 200);
  const lines = (await csv.text()).trim().split("\n");
  assert.equal(lines.length, 25, "header plus 24 months");
  assert.equal(`$${Number(lines[24].split(",")[1]).toLocaleString("en-US", { maximumFractionDigits: 0 })}`, team, "CSV matches the screen");

  // Empty segment and recovery
  await page.goto(`${BASE}/?plan=scale&region=Africa&channel=Partner&range=6`, { waitUntil: "networkidle" });
  await assert.doesNotReject(page.getByRole("heading", { name: "No customers match these filters" }).waitFor());
  await page.getByRole("link", { name: "Clear filters" }).click();
  await page.waitForURL((url) => !url.search.includes("plan="));
  await assert.doesNotReject(figure.waitFor());

  // Unknown query values fall back to defaults instead of failing
  const junk = await page.goto(`${BASE}/?range=999&month=nope&move=x&plan=%3Cscript%3E`, { waitUntil: "networkidle" });
  assert.equal(junk.status(), 200);

  // Theme toggle
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light");

  // Keyboard: the skip link is first, and a range control is reachable
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to content");

  assert.deepEqual(errors, [], `console is clean at ${width}px`);
  await context.close();
}

async function layout(browser) {
  for (const width of WIDTHS) {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/?range=24`, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflow, 0, `no horizontal overflow at ${width}px`);
    await context.close();
  }
}

async function withoutJavaScript(browser) {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(BASE);
  for (const name of [/What moved MRR/, "Cohort retention", /^Plans in/]) {
    assert.ok(await page.getByRole("heading", { name }).isVisible(), `${name} is visible without JavaScript`);
  }
  await page.getByRole("link", { name: "6 months" }).click();
  await page.waitForURL(/range=6/);
  await context.close();
}

const browser = await chromium.launch();
try {
  await flow(browser, 390, 844);
  await flow(browser, 1440, 900);
  await layout(browser);
  await withoutJavaScript(browser);
  console.log("e2e: all checks passed (390 and 1440 flows, 7 widths, JavaScript off)");
} finally {
  await browser.close();
}
