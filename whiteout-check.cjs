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
    await p.route("**/whiteout.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "renderer.setAnimationLoop(render);",
          `window.advance=n=>{if(n===-1){for(let i=0;i<3000&&!s.stats.strikes;i++)s.step();const p=s.waves[0].p;for(let i=0;i<22;i++)s.step();follow=0;cam.position.set(p.x+19,14,p.z+26);cam.lookAt(p.x,2,p.z)}else while(n--)s.step();render(last+30);return [s.stats,s.floes.length,cam.position.y,renderer.info.render.triangles]};advance(0);`,
        ),
      });
    });
    await p.goto("http://localhost:5192/?seed=74");
    await p.waitForFunction(() => window.advance !== undefined);
    for (const [key, n, path] of [
      ["0", 0, "whiteout.jpg"],
      ["6", 0, "pod.jpg"],
      ["0", -1, "breach.jpg"],
      ["]", 0, "strait.jpg"],
    ]) {
      await p.keyboard.press(key);
      const result = await p.evaluate((n) => advance(n), n);
      console.log(result);
      if (
        (key === "6" && result[2] >= 0) ||
        (n && (!result[0].strikes || !result[1]))
      )
        throw Error("simulation");
      if (errors.length) throw Error(errors.join("\n"));
      await p.screenshot({ path });
    }
  } finally {
    await b.close();
  }
})();
