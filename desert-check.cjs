const c = require("@sparticuz/chromium");
(async () => {
  let b = await require("playwright").chromium.launch({
      args: c.args,
      executablePath: await c.executablePath(),
    }),
    p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on("pageerror", console.log);
  p.on("console", (m) => console.log(m.text().slice(0, 1200)));
  await p.goto("http://localhost:5173/desert.html?seed=73");
  await p.waitForSelector("#loading", { state: "detached", timeout: 120000 });
  const pos = () =>
    p
      .locator("canvas")
      .evaluate((c) => c.dataset.position.split(",").map(Number));
  const a = await pos();
  await p.evaluate(() =>
    window.dispatchEvent(
      new PointerEvent("pointermove", { buttons: 1, movementY: -330 }),
    ),
  );
  await p.keyboard.down("w");
  await p.waitForFunction(
    (z) =>
      Number(document.querySelector("canvas").dataset.position.split(",")[2]) <
      z - 0.03,
    a[2],
    { timeout: 45000 },
  );
  await p.keyboard.up("w");
  const bpos = await pos();
  if (a[1] !== bpos[1]) throw Error("pitch changed depth");
  await p.keyboard.down("e");
  await p.waitForFunction(
    (y) =>
      Number(document.querySelector("canvas").dataset.position.split(",")[1]) >
      y,
    a[1],
    { timeout: 45000 },
  );
  console.log(a, bpos, await pos());
  await b.close();
})();
