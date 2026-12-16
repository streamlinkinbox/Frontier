const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 650));
    });
    await p.route("**/magnetar.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "renderer.setAnimationLoop(render);",
          `window.advance=n=>{while(n--)s.step();render(last+17);return [s.time,s.metal.filter(o=>o.p?.y>6).length,s.cars[0].p.z]};advance(0)`,
        ),
      });
    });
    for (const [port, path] of [[5197, "mine.jpg"]]) {
      await p.goto(`http://localhost:${port}/?seed=74`);
      await p.waitForFunction(() => window.advance !== undefined);
      const key = "6",
        n = 0;
      await p.keyboard.press(key);
      console.log(await p.evaluate((n) => advance(n), n));
      await p.screenshot({ path });
      await p.keyboard.press("8");
      await p.evaluate(() => advance(0));
      await p.screenshot({ path: "drift.jpg" });
      await p.keyboard.press("9");await p.evaluate(()=>advance(32));await p.screenshot({path:"haul.jpg"});
      await p.keyboard.press("7");
      await p.evaluate(() => advance(201));
      await p.screenshot({ path: "cavein.jpg" });
      if (errors.length) throw Error(errors.join(" "));
    }
  } finally {
    await b.close();
  }
})();
