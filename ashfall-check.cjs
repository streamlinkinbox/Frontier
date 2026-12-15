const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 800 } });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 650));
    });
    await p.route("**/ashfall.js*", async (r) => {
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
          "\nwindow.run=n=>{while(n--){window.draw=!n;window.tick(last+40)}return [car.p.z,sim.stats,car.state,camera.position.z]}",
      });
    });
    await p.goto("http://localhost:5189/?seed=74");
    await p.waitForFunction(() => window.run !== undefined, null, {
      timeout: 12000,
    });
    console.log(await p.evaluate(() => run(1)));
    await p.screenshot({ path: "ashfall.jpg" });
    await p.keyboard.down("w");
    const free = await p.evaluate(() => run(12));
    if (free[2] !== "ready" || free[3] >= 5) throw Error("camera");
    await p.keyboard.press("Enter");
    console.log(await p.evaluate(() => run(75)));
    await p.screenshot({ path: "crossing.jpg" });
    const result = await p.evaluate(() => run(450));
    console.log(result);
    if (result[2] !== "finished") throw Error("race failed");
  } finally {
    await b.close();
  }
})();
