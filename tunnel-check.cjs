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
    await p.route("**/tunnel.js*", async (r) => {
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
              "renderer.render(scene, camera);",
              "if(window.draw)renderer.render(scene, camera);",
            ) +
          "\nwindow.frame=()=>{tick(last+40);return camera.position.toArray()}",
      });
    });
    await p.goto("http://localhost:5187/");
    await p.waitForFunction(() => window.frame !== undefined, null, {
      timeout: 6500,
    });
    await p.evaluate(() => {
      window.draw = true;
      frame();
      window.draw = false;
    });
    await p.screenshot({ path: "tunnel.jpg" });
    await p.keyboard.press("g");
    await p.keyboard.down("w");
    console.log(
      await p.evaluate(() => {
        for (let i = 0; i < 216; i++) frame();
        return frame();
      }),
    );
  } finally {
    await b.close();
  }
})();
