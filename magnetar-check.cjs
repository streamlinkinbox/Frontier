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
    await p.goto("http://localhost:5195/?seed=74");
    await p.waitForFunction(() => window.advance !== undefined);
    for (const [key, n, path] of [
      ["h", 0, "rustwater-shacks.jpg"],
      ["j", 0, "rustwater-roofs.jpg"],
      ["u", 0, "rustwater-lines.jpg"],
      ["0", 30, "magnetar.jpg"],
      ["p", 0, "airramp.jpg"],
      ["6", 0, "arcade.jpg"],
      ["7", 0, "salvager.jpg"],
      ["8", 0, "airfield.jpg"],
      ["9", 0, "scrapcity.jpg"],
      ["]", 140, "lift.jpg"],
      ["[", 0, "field.jpg"],
      ["3", 152, "chase.jpg"],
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
