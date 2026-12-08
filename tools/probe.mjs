import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({executablePath:'/tmp/chromium',headless:'shell',
  args:['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page = await browser.newPage();
await page.setViewport({width:640,height:360});
page.on('pageerror', e=>console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/',{waitUntil:'networkidle0',timeout:90000});
await new Promise(r=>setTimeout(r,7000));
const out = await page.evaluate(()=>{
  const S=window.__scene;
  const conts = S.cargo.items.filter(i=>i.isContainer).slice(0,6).map(i=>({
    p:[i.body.position.x.toFixed(1),i.body.position.y.toFixed(1),i.body.position.z.toFixed(1)],
    mass:i.body.mass
  }));
  const bb = new (S.scene.constructor ? Object : Object)();
  const box = S.ship.group.children[0] && S.ship.group.children[0].geometry ? (S.ship.group.children[0].geometry.computeBoundingBox(), S.ship.group.children[0].geometry.boundingBox) : null;
  return {
    fps: window.__fps,
    shipPos: S.motion.pos.toArray().map(v=>+v.toFixed(2)),
    shipRot: [S.motion.pitch, S.motion.roll, S.motion.rot.y].map(v=>+v.toFixed(3)),
    heave: +S.motion.heave.toFixed(2),
    nContainers: S.cargo.items.filter(i=>i.isContainer).length,
    nDynamic: S.cargo.items.filter(i=>i.isContainer&&i.body.mass>0).length,
    conts,
    hullBB: box ? {min:box.min.toArray().map(v=>+v.toFixed(1)),max:box.max.toArray().map(v=>+v.toFixed(1))} : null,
    childCount: S.ship.group.children.length,
    camPos: S.camera.position.toArray().map(v=>+v.toFixed(1)),
    playerPos: [S.player.body.position.x,S.player.body.position.y,S.player.body.position.z].map(v=>+v.toFixed(2)),
    playerType: S.player.body.type,
    oceanMesh: S.ocean.mesh.position.toArray(),
  };
});
console.log(JSON.stringify(out,null,1));
await browser.close();
