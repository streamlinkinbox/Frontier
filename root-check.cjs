const c = require("@sparticuz/chromium");
(async () => {
  const b = await require("playwright").chromium.launch({
    args: c.args,
    executablePath: await c.executablePath(),
  });
  try {
    const p = await b.newPage({ viewport: { width: 1120, height: 700 } });
    p.on("pageerror", console.error);
    p.on("console", (m) => {
      if (m.type() === "error") console.error(m.text().slice(0, 500));
    });
    await p.goto("http://localhost:5188/");
    await p.waitForFunction(
      () =>
        document.querySelector("#startup-status")?.dataset.state === "ready",
      null,
      { timeout: 24000 },
    );
    await p.evaluate(() => {
      if (!radicle.paused) document.getElementById("pause").click();
    });
    await p.screenshot({ path: "root-collapse.jpg" });
    console.log(
      await p.evaluate(() => {
        const before = radicle.simulation.time;
        document.querySelector("#step").click();
        const after = radicle.simulation.time;
        if (!(after > before)) throw Error("growth failed");
        document.querySelector("#switch-demo").click();
        document.querySelector("[data-study=clearance]").click();
        document.querySelector("#drive-mode").click();
        return [before, after, radicle.activeStudy, radicle.vehicle.distance];
      }),
    );
    await p.keyboard.down("w");
    await p.waitForFunction(() => radicle.vehicle.distance > 0.01, null, {
      timeout: 12000,
    });
  } finally {
    await b.close();
  }
})();
