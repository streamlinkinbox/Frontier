const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1100, height: 700 } });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 650));
    });
    await p.route("**/steel.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text())
          .replace("renderer.setAnimationLoop(", "window.frame=(")
          .replace(
            /}\);\s*}\);/,
            `});window.advance=n=>{while(n--)sim.step();window.frame(last+16);return sim.cars.map(c=>c.B.translation().z)};advance(0);});`,
          ),
      });
    });
    await p.goto("http://localhost:5191/?seed=74");
    await p.waitForFunction(() => window.advance !== undefined);
    await p.screenshot({ path: "steel.jpg" });
    for (const [key, path] of [
      ["6", "edge.jpg"],
      ["7", "scaffold.jpg"],
      ["9", "skybridge.jpg"],
      ["c", "transfer.jpg"],
      ["k", "mixer.jpg"],
      ["l", "elevator.jpg"],
      ["8", "opening.jpg"],
      ["b", "pour.jpg"],
      ["p", "plant.jpg"],
      ["g", "parking.jpg"],
      ["j", "services.jpg"],
    ]) {
      await p.keyboard.press(key);
      await p.evaluate(() => advance(0));
      await p.screenshot({ path });
    }
    await p.keyboard.press("3");
    console.log(await p.evaluate(() => advance(448)));
    await p.screenshot({ path: "launch.jpg" });
  } finally {
    await b.close();
  }
})();
