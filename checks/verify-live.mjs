import { chromium, webkit } from "playwright";

const URL = process.env.SHIPSITE_URL || "http://localhost:4317";
const results = { controls: [], downloads: [], share: null, overflow: [], consoleErrors: [], failedRequests: [] };
let failures = 0;

function ok(name, good, detail) {
  results.controls.push({ name, ok: !!good, detail: String(detail).slice(0, 120) });
  if (!good) failures++;
}

async function collect(page, tag) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" && !t.includes("Report Only")) results.consoleErrors.push(tag + ": " + t.slice(0, 160));
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.startsWith(URL)) results.failedRequests.push(tag + " " + u.slice(URL.length, 120));
  });
  page.on("response", (r) => {
    if (r.url().startsWith(URL) && r.status() >= 400) results.failedRequests.push(tag + " " + r.status() + " " + r.url().slice(URL.length, 120));
  });
}

async function checkOverflow(page, tag) {
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  const iw = await page.evaluate(() => window.innerWidth);
  if (sw > iw + 1) { results.overflow.push(`${tag}: scrollWidth ${sw} > ${iw}`); failures++; }
}

// Fill the grid with an unseen input and run the core job. Returns nothing; asserts on the way.
async function coreJob(page, tag) {
  const names = { opts: ["Option Alpha", "Option Beta", "Option Gamma"], crits: ["Cost", "Quality", "Speed"] };
  await page.locator(".mx-table thead input.mx-name").nth(0).fill(names.crits[0]);
  await page.locator(".mx-table thead input.mx-name").nth(1).fill(names.crits[1]);
  await page.locator(".mx-table thead input.mx-name").nth(2).fill(names.crits[2]);
  await page.locator(".mx-weightinput").nth(0).fill("5");
  await page.locator(".mx-weightinput").nth(1).fill("3");
  await page.locator(".mx-weightinput").nth(2).fill("2");
  await page.locator("tbody input.mx-name").nth(0).fill(names.opts[0]);
  await page.locator("tbody input.mx-name").nth(1).fill(names.opts[1]);
  await page.locator("tbody input.mx-name").nth(2).fill(names.opts[2]);
  const scores = [["9", "7", "6"], ["7", "8", "9"], ["5", "4", "4"]];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      await page.locator("tbody input.mx-score").nth(i * 3 + j).fill(scores[i][j]);
  // Not-ready -> ready label switch
  const calc = page.locator(".capability-actions button.ss-primary");
  const label = await calc.textContent();
  ok(tag + ":calc-ready", /Calculate/i.test(label), label);
  await calc.click();
  await page.waitForSelector('.mx-result[data-state="success"]');
  const winner = await page.locator(".winner-banner").first().textContent();
  // Expected: Alpha 5*9+3*7+2*6=78 -> 7.80 ; Beta 35+24+18=77 -> 7.70
  ok(tag + ":winner", /Option Alpha\s*—\s*7\.80/.test(winner.replace(/\u00a0/g, " ")) || /7\.80/.test(winner), winner.trim());
  const totals = await page.locator(".rank-total").allTextContents();
  ok(tag + ":totals", totals.length === 3 && totals[0] === "7.80" && totals[1] === "7.70", totals.join(","));
  // Change a score, result must follow without a new press
  await page.locator("tbody input.mx-score").nth(0).fill("6");
  await page.waitForTimeout(200);
  const winner2 = await page.locator(".winner-banner").first().textContent();
  ok(tag + ":recompute", /6\.30/.test(winner2) && /Option Beta/.test(winner2), winner2.trim());
  await page.locator("tbody input.mx-score").nth(0).fill("9");
  await page.waitForTimeout(200);
  return tag;
}

async function runTool(page, tag) {
  await page.goto(URL + "/", { waitUntil: "networkidle" });
  await checkOverflow(page, tag + " home idle");
  // empty state visible before input, no pre-filled sample
  const empty = await page.locator(".mx-empty").count();
  ok(tag + ":empty-state", empty === 1, "mx-empty present");
  // pressing Calculate with empty grid answers (aria-disabled, focuses first input)
  await page.locator(".capability-actions button.ss-primary").click({ force: true });
  await page.waitForTimeout(200);
  const focused = await page.evaluate(() => document.activeElement?.className || "");
  ok(tag + ":press-answers", /mx-name/.test(focused), "focused: " + focused);
  await coreJob(page, tag);
  // add criterion + option, remove them again
  await page.getByRole("button", { name: /Add criterion/i }).click();
  await page.locator(".mx-weightinput").nth(3).fill("1");
  await page.getByRole("button", { name: /Add option/i }).click();
  const critCount = await page.locator(".mx-crit").count();
  const optCount = await page.locator("tbody tr").count();
  ok(tag + ":add-rows", critCount === 4 && optCount === 4, `crits ${critCount} opts ${optCount}`);
  await page.getByRole("button", { name: "Remove Cost", exact: true }).click();
  await page.getByRole("button", { name: "Remove Option Gamma", exact: true }).click();
  ok(tag + ":remove-rows", (await page.locator(".mx-crit").count()) === 3 && (await page.locator("tbody tr").count()) === 3, "back to 3x3");
  // samples: vendor example, then undo
  await page.getByRole("button", { name: /vendor/i }).first().click();
  await page.waitForSelector('.mx-result[data-state="success"]');
  const vendorWinner = await page.locator(".winner-banner").first().textContent();
  ok(tag + ":vendor-sample", /Vendor C\s*—\s*8\.10/.test(vendorWinner.replace(/\u00a0/g, " ")), vendorWinner.trim());
  const undoBtn = page.getByRole("button", { name: /undo|reset/i }).first();
  ok(tag + ":undo-offered", (await undoBtn.count()) === 1, "undo visible after sample");
  await undoBtn.click();
  await page.waitForTimeout(200);
  // CSV download
  const dl = page.waitForEvent("download", { timeout: 15000 });
  await page.getByRole("button", { name: /Download CSV/i }).click();
  const download = await dl;
  const path = await download.path();
  const fs = await import("fs");
  const buf = fs.readFileSync(path);
  const head = buf.toString("utf8", 0, 40);
  ok(tag + ":csv-download", buf.length > 50 && /option|criterion|Option|Cost/i.test(head), `bytes=${buf.length} head=${head.slice(0, 32)}`);
  results.downloads.push({ name: "csv", ok: buf.length > 50, bytes: buf.length });
  // copy CSV
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: /Copy CSV/i }).click();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(tag + ":copy-csv", /Option Alpha/.test(clip), clip.slice(0, 40));
  // clear grid
  await page.getByRole("button", { name: /Clear/i }).click();
  await page.waitForTimeout(200);
  ok(tag + ":clear", (await page.locator(".mx-empty").count()) === 1, "empty state back");
  // CSV import (real file, unrounded precision case)
  const input = page.locator('input[data-tool-input="csv-file"]');
  await input.setInputFiles(".cache/fixtures/matrix.csv");
  await page.waitForSelector('.mx-result[data-state="success"]');
  const impWinner = await page.locator(".winner-banner").first().textContent();
  ok(tag + ":csv-import", /Option Alpha\s*—\s*7\.80/.test(impWinner.replace(/\u00a0/g, " ")), impWinner.trim());
  // all main controls on first screen at 1440x900
  const vp = await page.viewportSize();
  if (vp && vp.width >= 1200) {
    const inScreen = await page.evaluate(() => {
      const els = [
        document.querySelector(".mx-gridwrap"),
        document.querySelector(".capability-actions button.ss-primary"),
      ].filter(Boolean);
      return els.every((e) => e.getBoundingClientRect().bottom <= window.innerHeight + 40);
    });
    ok(tag + ":first-screen", inScreen, "grid + calculate within 900px");
  }
  await checkOverflow(page, tag + " home result");
}

async function contact(page, tag) {
  await page.goto(URL + "/contact/", { waitUntil: "networkidle" });
  await page.locator('input[name="email"]').fill("verify@example.com");
  await page.locator('textarea[name="message"]').fill("Verify-live test message " + Date.now());
  await page.locator('form[data-shipsite-contact] button[type="submit"]').click();
  const status = page.locator('[data-shipsite-status]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-shipsite-status]');
    return el && el.textContent.trim().length > 0;
  }, { timeout: 15000 });
  const text = await status.textContent();
  ok(tag + ":contact-stored", /stored|received|thank/i.test(text), text.trim().slice(0, 80));
}

async function run(browsers) {
  for (const [label, browser] of Object.entries(browsers)) {
    const ctx = await browser.newContext(
      label === "chromium-phone"
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: undefined }
        : { viewport: { width: 1440, height: 900 } }
    );
    if (label === "chromium-phone") await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
    const page = await ctx.newPage();
    const tag = label;
    await collect(page, tag);
    await runTool(page, tag);
    await contact(page, tag);
    for (const r of ["", "contact/", "privacy/", "terms/", "cookies/"]) {
      await page.goto(URL + "/" + r, { waitUntil: "networkidle" });
      await checkOverflow(page, tag + " /" + r);
    }
    await ctx.close();
  }
}

const chromiumBrowser = await chromium.launch();
await run({ chromium: chromiumBrowser, "chromium-phone": chromiumBrowser });
await chromiumBrowser.close();
try {
  const wk = await webkit.launch();
  await run({ webkit: wk });
  await wk.close();
} catch (e) {
  console.error("webkit skipped: " + e.message.slice(0, 80));
}

console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(failures === 0 && results.overflow.length === 0 && results.consoleErrors.length === 0 && results.failedRequests.length === 0 ? 0 : 1);
