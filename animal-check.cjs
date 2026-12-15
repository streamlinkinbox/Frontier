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
    await p.route("**/animal-view.js*", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        body: (await response.text()).replace(
          "renderer.setAnimationLoop(",
          "window.frame=(",
        ),
      });
    });
    await p.goto("http://localhost:5193/");
    for (const [species, k, t, path] of [
      ["bison", 0, 0, "bison"],
      ["bison", 1, 0.25, "walk"],
      ["hippo", 0, 0, "hippo"],
      ["hippo", 4, 0.5, "gape"],
      ["hippo", 5, 0.57, "bite"],
      ["hippo", 5, 0.7, "bite-hit"],
      ["bison", 5, 0.55, "charge"],
      ["bison", 5, 0.69, "charge-hit"],
    ]) {
      await p.evaluate(
        ([species, k, t]) => {
          document.getElementById(species).click();
          const m = document.getElementById("motion");
          m.selectedIndex = k;
          m.onchange();
          const slider = document.getElementById("time");
          slider.value = t;
          slider.dispatchEvent(new Event("input"));
          window.frame();
        },
        [species, k, t],
      );
      await p.screenshot({ path: path + ".jpg" });
    }
  } finally {
    await b.close();
  }
})();
