import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const uri = new URL("../山河逐鹿.html", import.meta.url).href;
const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  offline: true,
});
const tab = await context.newPage();
tab.setDefaultTimeout(45000);
const errors = [],
  requests = [];
tab.on("pageerror", (e) => {
  errors.push(e.message);
  console.error("error", e.message.slice(0, 260));
});
tab.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 260));
});
tab.on("request", (q) => {
  if (!["file:", "data:", "blob:"].includes(new URL(q.url()).protocol))
    requests.push(q.url().slice(0, 128));
});
tab.on("websocket", (ws) => requests.push(ws.url()));
const click = (k) =>
  tab
    .locator('[data-cmd="' + k + '"]:visible')
    .first()
    .click();
const press = (k) => tab.keyboard.press(k);
const wait = (f) => tab.waitForFunction(f);
const ready = () => wait(() => window.stage?.render.info.render.frame > 3);
const snap = async (name) => {
  await tab.waitForTimeout(260);
  await tab.screenshot({ path: "qa/" + name + ".png" });
};
try {
  await tab.goto(uri);
  await ready();
  assert(
    await tab.evaluate(
      () =>
        !navigator.onLine && document.documentElement.hasAttribute("data-solo"),
    ),
  );
  const decoded = await tab.evaluate(async () => {
    const paths = new Set(
      [...document.querySelectorAll(".art")]
        .map((a) => getComputedStyle(a).backgroundImage)
        .concat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--chapter-art",
          ),
        ),
    );
    const sizes = [];
    for (const s of paths) {
      if (!s.includes("blob:")) throw Error("missing image " + s.slice(0, 80));
      const img = new Image();
      img.src = s.substring(s.indexOf("blob:")).split(/[)'"]/)[0];
      await img.decode();
      sizes.push([img.naturalWidth, img.naturalHeight]);
    }
    return sizes;
  });
  assert(decoded.length >= 3);
  console.log("file offline, loaded artwork", decoded);
  await snap("soloStart");
  await press("F10");
  await tab.getByText("离线单机版", { exact: true }).first().waitFor();
  await press("Escape");
  await press("h");
  await click("queue:worker");
  await wait(() => game.tick >= 12);
  await press("F1");
  await press("v");
  await wait(() => u.lens.third);
  await tab.keyboard.down("w");
  await wait(() => game.tick > 24);
  await tab.keyboard.up("w");
  await press("v");
  await press("Space");
  await wait(() => u.pause);
  const stamp = await tab.evaluate(() => game.tick);
  await press("F5");
  await wait(() => u.vault.meta["1"] && !u.vault.pending.has("1"));
  await tab.reload();
  await ready();
  await press("F9");
  await wait(() => game.tick > 5 && u.pause);
  assert.equal(await tab.evaluate(() => game.tick), stamp);
  console.log("reloaded", stamp);
  await press("u");
  await tab.locator("#routeChart[data-ready]").waitFor();
  await snap("soloMap");
  await press("Escape");
  await press("F8");
  await click("tape:sample");
  await wait(() => !!u.film);
  const bar = await tab.locator("#seek").boundingBox();
  await tab.mouse.click(bar.x + bar.width * 0.999, bar.y + bar.height * 0.5);
  await wait(() => u.session?.seeking === undefined && u.pause);
  if (!(await tab.evaluate(() => u.film.finished))) await press("Space");
  await wait(() => u.film?.finished);
  assert(await tab.evaluate(() => u.film.verified));
  await click("tape:return");
  assert.equal(await tab.evaluate(() => game.tick), stamp);
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS queue, ride, save, reload, campaign chart, offline replay verified. No network requests.",
  );
} finally {
  await browser.close();
}
