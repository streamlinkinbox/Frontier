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

const out = await page.evaluate(() => {
  const S = window.__scene, P = S.physics, W = P.world, b = S.player.body;
  const deck = P.shipBodies[0];
  const p1 = [], p2 = [];
  W.broadphase.collisionPairs(W, p1, p2);
  const pairWithPlayer = p1.filter((x, i) => x === b || p2[i] === b).length;

  // manual overlap test between deck aabb and player aabb
  b.updateAABB(); deck.updateAABB();
  const ab = b.aabb, db = deck.aabb;
  const overlap =
    ab.lowerBound.x <= db.upperBound.x && ab.upperBound.x >= db.lowerBound.x &&
    ab.lowerBound.y <= db.upperBound.y && ab.upperBound.y >= db.lowerBound.y &&
    ab.lowerBound.z <= db.upperBound.z && ab.upperBound.z >= db.lowerBound.z;

  return {
    bpType: W.broadphase.constructor.name,
    totalPairs: p1.length,
    pairWithPlayer,
    playerAABB: [ab.lowerBound.toArray().map(v=>+v.toFixed(2)), ab.upperBound.toArray().map(v=>+v.toFixed(2))],
    deckAABB: [db.lowerBound.toArray().map(v=>+v.toFixed(2)), db.upperBound.toArray().map(v=>+v.toFixed(2))],
    overlap,
    playerTypes: { type: b.type, mass: b.mass, sleep: b.sleepState },
    deckTypes: { type: deck.type, mass: deck.mass, sleep: deck.sleepState },
    filterOK: (b.collisionFilterGroup & deck.collisionFilterMask) !== 0 && (deck.collisionFilterGroup & b.collisionFilterMask) !== 0,
    needBp: W.broadphase.needBroadphaseCollision(b, deck),
    worldContacts: W.contacts.length,
    reusesAB: typeof b.updateAABB,
  };
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
