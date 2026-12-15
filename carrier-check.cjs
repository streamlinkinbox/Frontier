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
          "\nwindow.onCircuit=()=>scene.children.some(c=>c.isGroup&&c.visible&&c.children.length>15&&c.position.y===0&&Math.abs(c.position.z)>40);window.frame=()=>{tick(last+40);return (drive?bay.car.position:cam.position).toArray()}",
      });
    });
    await p.goto("http://localhost:5186/?seed=74");
    await p.waitForFunction(() => window.frame !== undefined, null, {
      timeout: 12000,
    });
    for (const [key, name] of [
      ["1", "carrier"],
      ["2", "ship"],
      ["v", "garage"],
      ["8", "ramp"],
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
    await p.keyboard.press("7");
    await p.keyboard.press("f");
    await p.evaluate(() => {
      for (let i = 0; i < 38; i++) frame();
    });
    await p.keyboard.press("x");
    await p.evaluate(() => {
      for (let i = 0; i < 14; i++) frame();
      window.draw = true;
      frame();
      window.draw = false;
    });
    await p.screenshot({ path: "dispatch.jpg" });
    await p.evaluate(() => {
      for (let i = 0; i < 620; i++) frame();
      if (!onCircuit()) throw Error("dispatch failed");
    });
    await p.keyboard.press("9");
    await p.evaluate(() => {
      for (let i = 0; i < 77; i++) frame();
      window.draw = true;
      frame();
      window.draw = false;
    });
    await p.screenshot({ path: "race.jpg" });
    await p.keyboard.press("8");
    await p.keyboard.press("v");
    await p.keyboard.down("w");
    const route = await p.evaluate(() => {
      const trace = [];
      for (let i = 0; i < 305; i++) {
        const point = frame();
        if (i % 50 === 0) trace.push(point);
      }
      return trace;
    });
    console.log("drive", route);
    if (
      route[0][1] !== 0 ||
      route[2][1] !== -7 ||
      route[6][1] !== 0 ||
      route[6][2] > -110
    )
      throw Error("ramp traversal failed");
    await p.keyboard.up("w");
    await p.keyboard.press("6");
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
