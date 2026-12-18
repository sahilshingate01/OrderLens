import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const url = process.env.APP_URL || "http://127.0.0.1:4276/";
const browser = await chromium.launch({
  headless: true,
  args: process.env.SINGLE_PROCESS ? ["--single-process", "--disable-gpu"] : [],
});
const p = await browser.newPage();
const errors = [],
  external = [];
p.setDefaultTimeout(8000);
p.on("pageerror", (e) => errors.push(e.message));
p.on("request", (req) => {
  if (/^https?:/.test(req.url()) && !req.url().startsWith(url))
    external.push(req.url());
});
const button = (name) => p.getByRole("button", { name, exact: true }).first();
const click = (name) => button(name).click();
const assertAI = async () => {
  await p.getByText(/MiniLM on device/).waitFor();
  assert.match(await p.locator(".queue").innerText(), /0 of 4 decided/);
};
const ms = [];
try {
  await p.goto(url);
  await assertAI();
  assert.equal(await button("Finish review").isDisabled(), true);
  for (const width of [360, 390, 768, 912, 1280, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    assert.equal(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      true,
      "overflow " + width,
    );
  }
  await click("Query buyer");
  await click("Save decision");
  await click("Change match");
  await p.locator(".picker select").selectOption("-1");
  await click("Apply and reset decisions");
  assert.match(await p.locator(".queue").innerText(), /0 of 5 decided/);
  await click("New review");
  await click("Load sample");
  await p
    .getByLabel("Your quote file")
    .setInputFiles(process.env.TEST_XLSX || "public/quote.csv");
  await p.getByLabel("Buyer PO file").setInputFiles("public/order.csv");
  await p.locator(".import .green").nth(1).waitFor();
  await click("Compare documents");
  await assertAI();
  for (let n = 0; n < 5; n++) {
    await click("Edit inputs");
    await click("Compare documents");
    await assertAI();
    ms.push(await p.locator(".queuefoot").innerText());
  }
  for (const [n, a] of [
    "Query buyer",
    "Query buyer",
    "Hold internally",
    "Accept change",
  ].entries()) {
    await click(a);
    if (n >= 2) assert.equal(await button("Save decision").isDisabled(), true);
    await p.getByLabel("Internal note").fill("SECRET INTERNAL");
    await click("Save decision");
  }
  await click("Finish review");
  assert.equal(await p.locator("dialog .primary").isDisabled(), true);
  await p.getByRole("checkbox").check();
  await p.locator("dialog .primary").click();
  const msg = await p.locator(".final textarea").inputValue();
  assert.match(msg, /drive shaft/);
  assert.match(msg, /flange/);
  assert.doesNotMatch(msg, /SECRET|bracket|collar/);
  let download = p.waitForEvent("download");
  await click("Download private audit");
  const audit = JSON.parse(
    fs.readFileSync(await (await download).path(), "utf8"),
  );
  assert.ok(audit.model && audit.tokens > 0);
  assert.equal(audit.lines.length, 12);
  console.log({ ms, tokens: audit.tokens, linkSimilarity: audit.scores[4][6] });
  await click("Save");
  await p.reload();
  await click("Saved (1)");
  await click("Open");
  await p.locator(".final").waitFor();
  await click("Reopen review");
  await p.locator(".queue").waitFor();
  await p.route("**/model.onnx", (r) => r.abort());
  await p.reload();
  await p.getByText(/AI unavailable/).waitFor();
  assert.match(await p.locator(".queue").innerText(), /0 of 5 decided/);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  console.log(
    "PASS: model, 6 widths, remap, imports, human gates, restricted draft, JSON, storage, fallback and 0 external HTTP requests",
  );
} finally {
  await browser.close();
}
