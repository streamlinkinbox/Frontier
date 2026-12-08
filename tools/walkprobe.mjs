import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 320 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 14000));

await page.evaluate(() => {
  window.__log = [];
  const S = window.__scene, b = S.player.body, P = S.player;
  const orig = S.physics.step.bind(S.physics);
  S.physics.step = (dt) => {
    orig(dt);
    if (window.__log.length < 25) window.__log.push({
      dt: +dt.toFixed(4), x: +b.position.x.toFixed(3),
      vx: +b.velocity.x.toFixed(2),
      keys: [...P.keys].join(','), ground: P.onGround,
    });
  };
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
});
await new Promise(r => setTimeout(r, 4000));
console.log((await page.evaluate(() => window.__log)).map(l => JSON.stringify(l)).join('\n'));
await browser.close();
