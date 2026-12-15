const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1000, height: 680 } });
    p.on("pageerror", console.error);
    await p.route("**/inspection.js*", async (r) => {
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
          "\nwindow.directed=()=>marker.visible&&target.position.distanceTo(goal)<.15;window.advance=n=>{while(n--){tick(last+40);if(lab.mode===1&&impact>0&&impact<1.3&&target.position.distanceTo(spider.grip())>.001)throw Error('lost grip')}return hits}",
      });
    });
    await p.goto("http://localhost:5173/lair.html");
    await p.waitForFunction(() => window.advance !== undefined);
    await p.evaluate(() => {
      window.draw = true;
      advance(1);
      window.draw = false;
    });
    await p.screenshot({ path: "orb.jpg" });
    await p.selectOption("#rate", "1");
    await p.selectOption("#objectType", "Ball");
    await p.keyboard.press("1");
    const hits = await p.evaluate(() => advance(350));
    console.log(hits);
    await p.mouse.click(780, 530);
    await p.evaluate(() => {
      let reached = false;
      const before = advance(0);
      for (let i = 0; i < 350; i++) {
        const grabs = advance(1);
        reached ||= directed();
        if (reached && grabs > before) return;
      }
      throw Error("directed capture failed");
    });
    await p.keyboard.press("3");
    await p.evaluate(() => {
      window.draw = true;
      advance(1);
    });
    await p.screenshot({ path: "entrance.jpg" });
    for (const [key, name] of [
      ["2", "cobweb"],
      ["4", "sheet"],
    ]) {
      await p.keyboard.press(key);
      await p.evaluate(() => advance(1));
      await p.screenshot({ path: name + ".jpg" });
    }
    await p.evaluate(() => {
      window.draw = false;
    });
    for (let i = 1; i <= 7; i++) {
      await p.selectOption(
        "#objectType",
        i === 1 ? "Ball" : i === 2 ? "Bike" : i === 4 ? "Truck" : "Car",
      );
      await p.selectOption("#attack", String(i));
      const result = await p.evaluate(() => advance(240));
      console.log("move", i, result);
      if (!result) throw Error("no contact " + i);
    }
    await p.keyboard.press("1");
    await p.selectOption("#objectType", "Trail pickup");
    await p.keyboard.press("c");
    await p.selectOption("#attack", "2");
    await p.evaluate(() => {
      for (let i = 0; i < 250 && !advance(1); i++) {}
      advance(18);
      window.draw = true;
      advance(1);
    });
    await p.screenshot({ path: "grapple.jpg" });
    if (hits < 2) throw Error("decoy missed");
  } finally {
    await b.close();
  }
})();
