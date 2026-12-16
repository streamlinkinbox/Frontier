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
    await p.route("**/gate.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "renderer.setAnimationLoop(render);",
          `window.advance=n=>{while(n--)s.step();render(last+17);return [s.time,s.broken,s.cars[0].s]};advance(0)`,
        ),
      });
    });
    await p.goto("http://localhost:5196/?seed=74");
    await p.waitForFunction(() => window.advance !== undefined);
    for (const [key, n, path] of [
      ["0", 50, "gate.jpg"],
      ["b", 0, "repairs.jpg"],
      ["j", 0, "roller.jpg"],
      ["l", 1, "strike.jpg"],
      ["7", 520, "split.jpg"],
      ["6", 0, "golden.jpg"],
      ["9", 3300, "buckle.jpg"],
    ]) {
      await p.keyboard.press(key);
      console.log(await p.evaluate((n) => advance(n), n));
      await p.screenshot({ path });
      if (errors.length) throw Error(errors.join(" "));
    }
  } finally {
    await b.close();
  }
})();
