import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
});
const page = await browser.newPage();
await page.setViewport({ width: 480, height: 320 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/', { waitUntil: 'load', timeout: 90000 });
await new Promise(r => setTimeout(r, 13000));

const snap = () => page.evaluate(() => {
  const S = window.__scene;
  const cont = S.cargo.items.find(i => i.isContainer && i.body.mass > 0);
  const world = new (cont.mesh.position.constructor)();
  cont.mesh.getWorldPosition(world);
  const camW = new (cont.mesh.position.constructor)();
  S.camera.getWorldPosition(camW);
  return {
    // ship pose in the world
    shipPos: S.motion.pos.toArray().map(v => +v.toFixed(2)),
    roll: +S.motion.roll.toFixed(3),
    // container: local (physics) vs world (rendered)
    local: [+cont.body.position.x.toFixed(2), +cont.body.position.y.toFixed(2), +cont.body.position.z.toFixed(2)],
    world: [+world.x.toFixed(2), +world.y.toFixed(2), +world.z.toFixed(2)],
    camWorld: [+camW.x.toFixed(2), +camW.y.toFixed(2), +camW.z.toFixed(2)],
    camLocalY: +S.camera.position.y.toFixed(2),
    camMode: S.camMode,
    parentIsShip: cont.mesh.parent && cont.mesh.parent.parent ? cont.mesh.parent.parent.name || cont.mesh.parent.parent.type : 'n/a',
  };
});

const a = await snap();
console.log('t0', JSON.stringify(a));
await new Promise(r => setTimeout(r, 4000));
const b = await snap();
console.log('t1', JSON.stringify(b));

// how far did the hull travel, and did the crate travel with it?
const shipDelta = Math.hypot(b.shipPos[0]-a.shipPos[0], b.shipPos[2]-a.shipPos[2]);
const crateDelta = Math.hypot(b.world[0]-a.world[0], b.world[2]-a.world[2]);
const camDelta = Math.hypot(b.camWorld[0]-a.camWorld[0], b.camWorld[2]-a.camWorld[2]);
console.log(`\nship moved ${shipDelta.toFixed(1)} m`);
console.log(`crate moved ${crateDelta.toFixed(1)} m  -> ${Math.abs(crateDelta-shipDelta)<3 ? 'BOUND TO DECK (correct)' : 'DETACHED (bug)'}`);
console.log(`camera moved ${camDelta.toFixed(1)} m -> ${Math.abs(camDelta-shipDelta)<3 ? 'RIDING WITH HULL (correct)' : 'left behind (bug)'}`);

// now try observe mode
await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })));
await new Promise(r => setTimeout(r, 2500));
const c = await snap();
await new Promise(r => setTimeout(r, 3000));
const d = await snap();
const shipD2 = Math.hypot(d.shipPos[0]-c.shipPos[0], d.shipPos[2]-c.shipPos[2]);
const camD2 = Math.hypot(d.camWorld[0]-c.camWorld[0], d.camWorld[2]-c.camWorld[2]);
console.log(`\n[OBSERVE] ship moved ${shipD2.toFixed(1)} m, camera moved ${camD2.toFixed(1)} m -> ${camD2 < 1 ? 'STATIONARY (correct)' : 'still attached (bug)'}`);
await browser.close();
