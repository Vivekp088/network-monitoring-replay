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
        assert(await file.path());
      };
      const fits = async () =>
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await fits();
      assert.match(await p.innerText("#events"), /T\+5.*opened/);
      assert.match(await p.innerText("#events"), /T\+7.*recovered/);
      await p.selectOption("#trace", "outage");
      assert.match(await p.innerText("#events"), /Availability restored/);
      await p.selectOption("#trace", "gap");
      assert.match(await p.innerText("#counter"), /0 latency opens/);
      await p.click("#load");
      await p.setInputFiles("#file", __dirname + "/fleet.csv");
      await p.waitForSelector('#device option[value="edge-04"]', { state: "attached" });
      await p.selectOption("#device", "edge-04");
      assert.equal(await p.innerText("#condition"), "Availability incident");
      await download(p.locator("#brief"));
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
