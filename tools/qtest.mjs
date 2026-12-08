import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 640, height: 400 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });

const snap = () => page.evaluate(() => {
  const S = window.__scene, b = S.player.body;
  return {
    fps: window.__fps,
    realFps: window.__realFps,
    px: +S.renderer.getPixelRatio().toFixed(2),
    x: +b.position.x.toFixed(2),
    z: +b.position.z.toFixed(2),
    size: [S.renderer.domElement.width, S.renderer.domElement.height],
  };
});
for (let i = 0; i < 5; i++) {
  await new Promise(r => setTimeout(r, 7000));
  console.log('t+' + ((i + 1) * 7) + 's', JSON.stringify(await snap()));
}
// now walk for 3 s and measure distance
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })));
const a = await snap();
await new Promise(r => setTimeout(r, 3000));
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })));
const b = await snap();
const dist = Math.hypot(b.x - a.x, b.z - a.z);
console.log('walked in 3s:', dist.toFixed(2), 'm  -> perceived speed', (dist/3).toFixed(2), 'm/s (design 4.4)');
await browser.close();
