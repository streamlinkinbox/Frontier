// Play the simulation through the browser input handlers with GPU draws suppressed.
const c = require("@sparticuz/chromium");
const assert = require("node:assert/strict");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const page = await b.newPage();
    page.on("pageerror", console.error);
    await page.route("**/lair.js*", async (route) => {
      const response = await route.fetch();
      const body = (await response.text())
        .replace(
          "renderer.setAnimationLoop((now) => {",
          "window.tick=((now) => {",
        )
        .replace("renderer.render(scene, camera);", "");
      await route.fulfill({
        response,
        body:
          body + "\nwindow.trail=axis;window.frame=()=>window.tick(last+50);",
      });
    });
    for (const seed of [74, 75, 123]) {
      await page.goto(`http://localhost:5173/lair.html?cave&seed=${seed}`);
      await page.waitForFunction(() => window.frame !== undefined);
      const out = await page.evaluate(() => {
        const down = (code) =>
            window.dispatchEvent(new KeyboardEvent("keydown", { code })),
          up = (code) =>
            window.dispatchEvent(new KeyboardEvent("keyup", { code }));
        const pos = () =>
            document
              .querySelector("canvas")
              .dataset.position.split(",")
              .map(Number),
          text = (id) => document.querySelector(id).textContent;
        window.frame();
        const range = () =>
            Number(document.querySelector("canvas").dataset.range),
          initial = range();
        for (let j = 0; j < 90; j++) window.frame();
        if (initial - range() < 2 || range() < 5)
          throw Error(`stalk ${initial} -> ${range()}`);
        down("KeyB");
        let bound = false;
        for (let j = 0; j < 165; j++) {
          window.frame();
          if (text("#state").startsWith("BINDING")) bound = true;
        }
        down("KeyL");
        for (let j = 0; j < 240; j++) window.frame();
        const loss = text("#guide");
        down("Enter");
        window.frame();
        down("ShiftLeft");
        down("KeyW");
        let yaw = -0.191,
          blocked = false;
        for (let j = 0; j < 650; j++) {
          let [x, y, z] = pos();
          const target = window.trail(z - 1.2) - (z > 0 ? 2.6 : 0),
            angle = Math.atan2(x - target, 1.2);
          window.dispatchEvent(
            new PointerEvent("pointermove", {
              buttons: 1,
              movementX: (yaw - angle) / 0.0025,
            }),
          );
          yaw = angle;
          if (text("#guide").startsWith("F")) {
            if (!blocked) {
              for (let k = 0; k < 20; k++) window.frame();
              blocked = pos()[2] > -7;
            }
            down("KeyF");
            up("KeyF");
          }
          if (j % 83 === 15) {
            down("Space");
            up("Space");
          }
          window.frame();
          if (text("#guide").startsWith("ESCAPED")) break;
        }
        return {
          bound,
          loss,
          blocked,
          quest: text("#quest"),
          result: text("#guide"),
          pos: pos(),
        };
      });
      console.log(seed, out);
      assert(out.bound);
      assert.match(out.loss, /CAUGHT/);
      assert(out.blocked);
      assert.match(out.result, /ESCAPED/);
    }
  } finally {
    await b.close();
  }
})();
