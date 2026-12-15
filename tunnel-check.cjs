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
          "\nwindow.place=(x,z,a)=>{camera.position.set(x,1.74,z);camera.rotation.set(0,a,0)};window.frame=()=>{tick(last+40);return camera.position.toArray()}",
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
    await p.evaluate(() => {
      for (let i = 0; i < 5; i++)
        for (const side of [-1, 1]) {
          place(0, -22.5 - 36 * i, (-side * Math.PI) / 2);
          for (let k = 0; k < 232; k++) frame();
          if (Math.abs(frame()[0] - 43.3 * side) > 0.25)
            throw Error("branch blocked");
        }
      place(0, 0, 0);
      for (let i = 0; i < 930; i++) frame();
      if (frame()[2] > -178) throw Error("main blocked");
      place(-4, -19.5, -1.25);
      window.draw = true;
      frame();
    });
    await p.screenshot({ path: "junction.jpg" });
  } finally {
    await b.close();
  }
})();
