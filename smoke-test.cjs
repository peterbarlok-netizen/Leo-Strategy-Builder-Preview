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
    await page.addInitScript(() => localStorage.removeItem("leo-strategy-builder-draft"));
    await page.goto("http://127.0.0.1:4173/", { waitUntil:"domcontentloaded" });
    await page.locator("#conditionTree .nested-group").first().waitFor();
    const initialRows = await page.locator("#conditionTree .condition-row").count();
    if (initialRows !== 4) throw new Error("Initial demo conditions did not render: " + initialRows);

    await page.locator('[data-area="sell"]').click();
    if (!(await page.locator("#areaTitle").innerText()).includes("Verkaufs")) throw new Error("SELL tab did not react");
    await page.locator('[data-area="buy"]').click();

    await page.locator("#addCondition").click();
    await page.locator("#conditionForm").waitFor();
    await page.locator("#leftInterval").selectOption("5m");
    await page.locator("#conditionOperator").selectOption("greaterThanOrEqual");
    await page.locator("#rightNumber").fill("42");
    await page.locator("#conditionForm button[type=submit]").click();
    const afterAdd = await page.locator("#conditionTree .condition-row").count();
    if (afterAdd !== initialRows + 1) throw new Error("Add condition/editor did not add exactly one condition");

    const groupLabels = page.locator('#conditionTree > .nested-group > .nested-head label.group-select');
    if (await groupLabels.count() !== 2) throw new Error("Expected two top-level groups");
    await groupLabels.nth(0).click();
    await groupLabels.nth(1).click();
    if (await page.locator("#groupSelectedBtn").isDisabled()) throw new Error("Group action did not enable after selecting groups");
    await page.locator("#groupSelectedBtn").click();
    if (await page.locator("#conditionTree > .nested-group").count() !== 1) throw new Error("Selected groups were not combined into one parent group");

    const orButton = page.locator('#conditionTree button[data-join][data-value="or"]').first();
    await orButton.click();
    if (!(await page.locator('#conditionTree button[data-join][data-value="or"].selected').count())) throw new Error("Per-condition OR connector did not update");

    await page.locator("#saveBtn").click();
    if (!(await page.locator("#toast").innerText()).includes("gespeichert")) throw new Error("Save button did not react");
    if (await page.locator("#samplingRate").inputValue() !== "60") throw new Error("Default live sampling rate is not 60 seconds");
    if (errors.length) throw new Error("Browser errors: " + errors.join(" | "));
    console.log("PASS: render, tab switching, add condition, visible group selection, grouping, AND/OR connector, and save.");
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exit(1); });
