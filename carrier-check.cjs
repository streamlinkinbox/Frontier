const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1080, height: 700 } });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await p.route("**/carrier.js*", async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body:
          (await response.text())
            .replace(
              "renderer.setAnimationLoop((now) => {",
              "window.tick=((now) => {",
            )
            .replace(
              "renderer.render(scene, cam);",
              "if(window.draw)renderer.render(scene, cam);",
            ) +
          "\nwindow.frame=()=>{tick(last+40);return cam.position.toArray()}",
      });
    });
    await p.goto("http://localhost:5186/?seed=74");
    await p.waitForFunction(() => window.frame !== undefined, null, {
      timeout: 12000,
    });
    for (const [key, name] of [
      ["1", "carrier"],
      ["2", "ship"],
      ["6", "fittings"],
    ]) {
      await p.keyboard.press(key);
      await p.evaluate(() => {
        window.draw = true;
        frame();
        window.draw = false;
      });
      await p.screenshot({ path: name + ".jpg" });
    }
    await p.keyboard.press("f");
    await p.keyboard.press("g");
    await p.evaluate(() => {
      for (let i = 0; i < 24; i++) frame();
    });
    await p.keyboard.down("w");
    const inside = await p.evaluate(() => {
      for (let i = 0; i < 48; i++) frame();
      return frame();
    });
    await p.keyboard.up("w");
    console.log("access bay", inside);
    if (inside[0] < 19 || inside[0] > 21.2) throw Error("access blocked");
    await p.keyboard.press("3");
    await p.keyboard.down("w");
    console.log(
      await p.evaluate(() => {
        const a = frame();
        for (let i = 0; i < 1500; i++) frame();
        return [a, frame()];
      }),
    );
  } finally {
    await b.close();
  }
})();
