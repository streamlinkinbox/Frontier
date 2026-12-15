const c = require("@sparticuz/chromium");
(async () => {
  let b = await require("playwright").chromium.launch({
      args: c.args,
      executablePath: await c.executablePath(),
    }),
    p = await b.newPage({ viewport: { width: 800, height: 480 } });
  p.on("pageerror", console.log);
  p.on("console", (m) => console.log(m.text().slice(0, 250)));
  await p.goto("http://localhost:5173/?seed=123");
  await p.waitForSelector("#goal:not(:empty)");
  await p.screenshot({ path: "shot.jpg" });
  await b.close();
})();
