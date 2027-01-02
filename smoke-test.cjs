const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();
const mime = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css" };
const server = http.createServer((req,res) => {
  const pathname = new URL(req.url, "http://127.0.0.1").pathname;
  const file = path.join(root, pathname === "/" ? "index.html" : pathname.slice(1));
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end("Not found"); return; }
  res.setHeader("Content-Type", mime[path.extname(file)] || "text/plain");
  res.end(fs.readFileSync(file));
});

(async () => {
  await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless:true });
  try {
    const page = await browser.newPage({ viewport:{ width:390, height:844 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.addInitScript(() => localStorage.removeItem("leo-strategy-builder-draft"));
    await page.goto("http://127.0.0.1:4173/", { waitUntil:"networkidle" });

    const buyCount = await page.locator("#conditionTree [data-id]").count();
    if (buyCount < 2) throw new Error("Initial BUY rules were not rendered");
    await page.locator('[data-area="sell"]').click();
    if (!(await page.locator("#areaTitle").innerText()).includes("Verkaufs")) throw new Error("SELL tab did not react");
    await page.locator('[data-area="buy"]').click();

    await page.locator("#addCondition").click();
    const afterAdd = await page.locator("#conditionTree .condition-row").count();
    if (afterAdd < 1) throw new Error("Add condition button did not render a condition");

    const checks = page.locator('#conditionTree input[data-select]');
    const checkCount = await checks.count();
    if (checkCount < 2) throw new Error("Group selection checkboxes missing");
    await checks.nth(0).check();
    await checks.nth(1).check();
    await page.locator("#groupSelectedBtn").click();
    if (await page.locator("#conditionTree .nested-group").count() < 1) throw new Error("Grouping selected items failed");

    await page.locator("#saveBtn").click();
    if (!(await page.locator("#toast").innerText()).includes("gespeichert")) throw new Error("Save button did not react");
    if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
    console.log("PASS: page initialization, BUY/SELL tabs, adding condition, grouping, and saving.");
  } finally {
    await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exit(1); });
