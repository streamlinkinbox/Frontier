const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    for (const [port, name] of [
      [5199, "helios"],
      [5200, "selene"],
    ]) {
      const p = await b.newPage({ viewport: { width: 960, height: 600 } }),
        errors = [];
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.log(e.message);
      });
      p.on("console", (m) => {
        if (m.type() === "error") {
          errors.push(m.text());
          console.log(m.text().slice(0, 600));
        }
      });
      await p.route("**/horizon.js*", async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body: (await response.text()).replace(
            "renderer.setAnimationLoop(render);",
            "window.advance=n=>{while(n--)s.step();render(last+17);return s.cars.map(c=>c.finish)};advance(0)",
          ),
        });
      });
      if (port === 5199)
        await p.route("**/shuttle.js*", async (route) => {
          const response = await route.fetch();
          await route.fulfill({
            response,
            body: (await response.text()).replaceAll(
              "requestAnimationFrame(turbineFrame)",
              "void 0",
            ),
          });
        });
      await p.goto(`http://localhost:${port}/?seed=74`);
      if (port === 5199) {
        await p.waitForSelector("canvas[data-ready]");
        await p.screenshot({ path: "shuttle-preview.jpg" });
        await p.mouse.move(480, 300);
        await p.mouse.down();
        await p.mouse.move(365, 300);
        await p.mouse.up();
        await p.screenshot({ path: "shuttle-side.jpg" });
        await p.keyboard.press("e");
        await p.screenshot({ path: "shuttle-engines.jpg" });
        await p.keyboard.press("c");
        await p.screenshot({ path: "shuttle-cabin.jpg" });
        await p.keyboard.press("r");
        await p.screenshot({ path: "shuttle-runway.jpg" });
        await p.keyboard.press("g");
        await p.screenshot({ path: "shuttle-gantry.jpg" });
        for (let i = 0; i < 3; i++) {
          await p.keyboard.press("f");
          await p.screenshot({ path: `shuttle-mast${i}.jpg` });
        }
        for (const key of ["m", "p", "h", "d"]) {
          await p.keyboard.press(key);
          await p.screenshot({ path: `shuttle-${key}.jpg` });
        }
        for (const key of ["a", "b"]) {
          await p.keyboard.press(key);
          await p.screenshot({ path: `shuttle-${key}.jpg` });
        }
        await p.keyboard.press("s");
        await p.screenshot({ path: "shuttle-silos.jpg" });
        await p.keyboard.press("l");
        await p.screenshot({ path: "shuttle-dusk.jpg" });
        if (errors.length) throw Error(errors[0]);
        continue;
      }
      await p.waitForFunction(() => window.advance);
      for (const key of name === "selene"
        ? ["0", "6", "y", "z", "u"]
        : ["0", "6", "7", "8", "9", "3"]) {
        await p.keyboard.press(key);
        await p.evaluate((n) => advance(n), key === "3" ? 255 : 2);
        await p.screenshot({ path: `${name}${key}.jpg` });
      }
      console.log(name, await p.evaluate(() => advance(6300)));
      if (errors.length) throw Error(errors[0]);
    }
  } finally {
    await b.close();
  }
})();
