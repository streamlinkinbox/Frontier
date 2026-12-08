import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 400, height: 300 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 8000));

for (let i = 0; i < 6; i++) {
  const s = await page.evaluate(() => {
    const S = window.__scene, P = S.physics, b = S.player.body;
    const contacts = P.world.contacts.filter(c => c.bi === b || c.bj === b);
    const deckBody = P.shipBodies[0];
    return {
      t: performance.now().toFixed(0),
      y: +b.position.y.toFixed(3),
      vy: +b.velocity.y.toFixed(2),
      sleep: b.sleepState,
      contacts: contacts.length,
      grav: [+P.world.gravity.x.toFixed(2), +P.world.gravity.y.toFixed(2), +P.world.gravity.z.toFixed(2)],
      nBodies: P.world.bodies.length,
      deckTop: +(deckBody.position.y + deckBody.shapes[0].halfExtents.y).toFixed(2),
      deckMask: deckBody.collisionFilterMask,
      deckGroup: deckBody.collisionFilterGroup,
      playerMask: b.collisionFilterMask,
      playerGroup: b.collisionFilterGroup,
      playerShapes: b.shapes.length,
      aabbLower: b.aabb.lowerBound.y.toFixed(2),
    };
  });
  console.log(JSON.stringify(s));
  await new Promise(r => setTimeout(r, 1500));
}
await browser.close();
