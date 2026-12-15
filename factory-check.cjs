const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 512 } });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await p.route("**/factory.js*", async (r) => {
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
              "renderer.setRenderTarget(target);",
              "if(!window.draw)return;renderer.setRenderTarget(target);",
            ) +
          "\nwindow.place=(x,z,a)=>{camera.position.set(x,1.74,z);camera.rotation.set(0,a,0)};window.frame=()=>{tick(last+40);return camera.position.toArray()}",
      });
    });
    await p.goto("http://localhost:5188/");
    await p.waitForFunction(() => window.frame !== undefined, null, {
      timeout: 16000,
    });
    await p.evaluate(() => {
      window.draw = true;
      frame();
      window.draw = false;
    });
    await p.screenshot({ path: "factory.jpg" });
    await p.keyboard.press("g");
    await p.keyboard.down("w");
    console.log(
      await p.evaluate(() => {
        for (let i = 0; i < 216; i++) frame();
        return frame();
      }),
    );
    await p.evaluate(() => {
      if (frame()[2] < 3 || frame()[2] > 3.5) throw Error("platform collision");
    });
  } finally {
    await b.close();
  }
})();
