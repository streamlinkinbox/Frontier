const c = require("@sparticuz/chromium");
(async () => {
  let b = await require("playwright").chromium.launch({
      args: c.args,
      executablePath: await c.executablePath(),
    }),
    p = await b.newPage({ viewport: { width: 960, height: 740 } });
  p.on("pageerror", console.log);
  p.on("console", (m) => console.log(m.text().slice(0, 250)));
  await p.goto("http://localhost:5173/mech.html?seed=74");
  await p.waitForSelector("#loading", { state: "detached", timeout: 120000 });
  await p.screenshot({ path: "walker.jpg" });
  for (const code of ["w", "a", "s", "d", "q", "e"]) {
    await p.evaluate(() => document.querySelector("#reset").click());
    await p.waitForFunction(
      () =>
        document.querySelector("canvas").dataset.position === "5.6,3.55,7.25",
    );
    await p.keyboard.down(code);
    await p.waitForFunction((key) => {
      const [x, y, z] = document
        .querySelector("canvas")
        .dataset.position.split(",")
        .map(Number);
      return (
        {
          w: 7.25 - z,
          a: 5.6 - x,
          s: z - 7.25,
          d: x - 5.6,
          q: 3.55 - y,
          e: y - 3.55,
        }[key] > 0.05
      );
    }, code);
    await p.keyboard.up(code);
    console.log(code, await p.locator("canvas").getAttribute("data-position"));
  }
  await b.close();
})();
