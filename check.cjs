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
  await p.waitForSelector("#replay:enabled");
  await p.screenshot({ path: "walker.jpg" });
  await b.close();
})();
