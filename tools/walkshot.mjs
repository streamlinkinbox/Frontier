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
await new Promise(r => setTimeout(r, 12000));
await page.evaluate(() => {
  const S = window.__scene;
  S.player.body.position.set(-40, 1.3, 0);
  S.player.body.velocity.set(0,0,0);
  S.player.yaw = -Math.PI/2;
  S.player.pitch = 0.03;
});
await new Promise(r => setTimeout(r, 4000));
await page.screenshot({ path: '/tmp/walk1.png' });
console.log('walk shot done, errors:', errs.length ? errs.slice(0,3) : 'none');
await browser.close();
