import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 360, height: 240 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 10000));

await page.evaluate(() => {
  window.__log = [];
  const S = window.__scene, b = S.player.body, W = S.physics.world;
  let lastT = performance.now();
  window.__probe = setInterval(() => {}, 1000);
  const origStep = S.physics.step.bind(S.physics);
  S.physics.step = (dt) => {
    const t0 = performance.now();
    origStep(dt);
    const t1 = performance.now();
    if (window.__log.length < 40) {
      window.__log.push({
        dt: +dt.toFixed(4),
        stepMs: +(t1 - t0).toFixed(2),
        x: +b.position.x.toFixed(3),
        vx: +b.velocity.x.toFixed(2),
        accum: +W.accumulator.toFixed(4),
        sub: W._substeps !== undefined ? W._substeps : null,
      });
    }
  };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
});

await new Promise(r => setTimeout(r, 1500));
const log = await page.evaluate(() => window.__log);
console.log(log.map(l => JSON.stringify(l)).join('\n'));
console.log('--- config ---');
console.log(JSON.stringify(await page.evaluate(() => {
  const S = window.__scene;
  return { dtLimit: 1/20, fps: window.__fps, walk: S.CFG.player.walkSpeed, keys: [...S.player.keys] };
})));
await browser.close();
