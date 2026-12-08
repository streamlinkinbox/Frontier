import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 1024, height: 576 });
const errs = [];
page.on('pageerror', e => errs.push(e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 13000));

// external observer framing the hull
await page.evaluate(() => {
  const S = window.__scene;
  S.setCamMode('observe');
  const p = S.motion.pos;
  S.observe.pos.set(p.x - 95, p.y + 46, p.z + 105);
  S.observe.yaw = Math.atan2(-(p.x - S.observe.pos.x), -(p.z - S.observe.pos.z));
  S.observe.pitch = -0.20;
});
await new Promise(r => setTimeout(r, 3500));
await page.screenshot({ path: '/tmp/obs1.png' });
console.log('observe shot done');

// back to walking on deck, looking down the corridor
await page.evaluate(() => {
  const S = window.__scene;
  S.setCamMode('walk');
  S.player.body.position.set(-40, 1.3, 0);
  S.player.body.velocity.set(0,0,0);
  S.player.yaw = -Math.PI/2;
  S.player.pitch = 0.02;
});
await new Promise(r => setTimeout(r, 3500));
await page.screenshot({ path: '/tmp/obs2.png' });
console.log('walk shot done');
console.log('errors:', errs.length ? errs.slice(0,3) : 'none');
await browser.close();
