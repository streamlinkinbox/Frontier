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
    await p.route("**/ruins.js*", async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body:
          (await response.text()).replace(
            "renderer.setAnimationLoop(",
            "window.draw=(",
          ) +
          `\nwindow.cross=()=>{keys.add('KeyW');function go(x,z){cam.rotation.y=Math.atan2(p.x-x,p.z-z);for(let k=0;k<110 && Math.hypot(p.x-x,p.z-z)>.1;k++)update(.05);if(Math.hypot(p.x-x,p.z-z)>.1)throw Error('blocked '+[p.x,p.z,x,z])}go(0,0);for(let a=route.get('0,0');a;a=route.get(a)){let [x,y]=a.split(',').map(Number);go(x*3,-y*3)}go(0,-52);return won};draw()`,
      });
    });
    await p.goto("http://localhost:5190/?seed=74");
    await p.waitForFunction(() => window.cross !== undefined);
    await p.screenshot({ path: "ruins.jpg" });
    if (!(await p.evaluate(() => cross()))) throw Error("exit");
    console.log("maze passed");
  } finally {
    await b.close();
  }
})();
