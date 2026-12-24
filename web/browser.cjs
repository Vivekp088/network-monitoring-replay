const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.LOCAL_CHROME || undefined });
  try {
    for (const width of [320, 768, 1440]) {
      const p = await browser.newPage({ viewport: { width, height: 860 } });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("dialog", (d) => d.accept());
      p.setDefaultTimeout(6500);
      await p.goto(process.env.LAB_URL || "http://127.0.0.1:8921/");
      const download = async (el) => {
        const [file] = await Promise.all([p.waitForEvent("download"), el.click()]);
        return require("node:fs").readFileSync(await file.path(), "utf8");
      };
      const fits = async () =>
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await fits();
      assert.equal(await p.innerText("#position"), "1 / 8");
      await p.locator("#cursor").press("End");
      assert.match(await p.innerText("#events"), /T\+5.*opened/);
      assert.match(await p.innerText("#events"), /T\+7.*recovered/);
      await p.selectOption("#trace", "outage");
      assert.equal(await p.innerText("#position"), "1 / 8");
      await p.click("#step");
      assert.equal(await p.innerText("#position"), "2 / 8");
      await p.click("#step");
      assert.equal(await p.innerText("#condition"), "Availability incident");
      await p.click("#step");
      await p.click("#step");
      assert.match(await p.innerText("#condition"), /missing.*incident open/);
      await p.locator("#cursor").press("End");
      assert.match(await p.innerText("#events"), /Availability restored/);
      assert(await p.isDisabled("#step"));
      assert(await p.isDisabled("#play"));
      await p.click("#restart");
      await p.selectOption("#speed", "170");
      await p.click("#play");
      await p.waitForSelector("#play:disabled");
      assert.equal(await p.innerText("#position"), "8 / 8");
      assert.match(await p.innerText("#playback"), /End of trace/);
      await p.selectOption("#trace", "gap");
      await p.locator("#cursor").press("End");
      assert.match(await p.innerText("#counter"), /0 latency opens/);
      await p.click("#load");
      await p.setInputFiles("#file", __dirname + "/fleet.csv");
      await p.waitForSelector('#device option[value="edge-04"]', { state: "attached" });
      await p.selectOption("#device", "edge-04");
      await p.locator("#cursor").press("End");
      assert.equal(await p.innerText("#condition"), "Availability incident");
      assert.match(await download(p.locator("#brief")), /Latency Watch · Replay · journal/);
      const data = JSON.parse(await download(p.locator("#packet")));
      assert.equal(data.source, "latency-watch");
      assert.equal(data.schema, "latency-brief/1");
      assert.equal(data.device, "edge-04");
      assert.equal(data.trace, "journal");
      assert.equal(data.down, true);
      assert.equal(new Date(data.exportedAt).toISOString(), data.exportedAt);
      await fits();
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, "passed");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
