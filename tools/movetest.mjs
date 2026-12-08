import puppeteer from 'puppeteer-core';

const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 320 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 12000));

const state = () => page.evaluate(() => {
  const S = window.__scene;
  const b = S.player.body;
  return {
    pos: [+b.position.x.toFixed(2), +b.position.y.toFixed(2), +b.position.z.toFixed(2)],
    vel: [+b.velocity.x.toFixed(2), +b.velocity.y.toFixed(2), +b.velocity.z.toFixed(2)],
    onGround: S.player.onGround,
    fly: S.player.fly,
    type: b.type,
    cam: S.camera.position.toArray().map(v => +v.toFixed(2)),
    fps: window.__fps,
  };
});

const hold = async (code, ms) => {
  await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keydown', { code: c })), code);
  await new Promise(r => setTimeout(r, ms));
  await page.evaluate(c => window.dispatchEvent(new KeyboardEvent('keyup', { code: c })), code);
};

console.log('START      ', JSON.stringify(await state()));
await hold('KeyW', 2500);
console.log('after W    ', JSON.stringify(await state()));
await hold('KeyD', 2000);
console.log('after D    ', JSON.stringify(await state()));
await hold('KeyS', 2000);
console.log('after S    ', JSON.stringify(await state()));
await hold('KeyA', 2000);
console.log('after A    ', JSON.stringify(await state()));
await hold('Space', 400);
console.log('after jump ', JSON.stringify(await state()));

// fly mode
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyF' })));
await new Promise(r => setTimeout(r, 700));
console.log('after F    ', JSON.stringify(await state()));
await hold('KeyW', 1500);
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })));
await new Promise(r => setTimeout(r, 900));
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })));
console.log('fly +W+Up  ', JSON.stringify(await state()));

await browser.close();
