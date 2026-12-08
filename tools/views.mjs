import puppeteer from 'puppeteer-core';
const url = process.argv[2] || 'http://localhost:5173/';
const wait = +(process.argv[3] || 8000);
const views = JSON.parse(process.argv[4] || '[]');
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium', headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,720']
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:720});
const logs=[];
page.on('console', m=>{ const t=m.text(); if(!t.includes('[vite]')) logs.push('['+m.type()+'] '+t); });
page.on('pageerror', e=>logs.push('[pageerror] '+e.message));
await page.goto(url, {waitUntil:'load', timeout:90000}).catch(e=>console.log('goto',e.message));
await new Promise(r=>setTimeout(r, wait));
for (const v of views) {
  await page.evaluate((v)=>{
    const S = window.__scene;
    const cam = S.camera;
    if (v.eval) { try { eval(v.eval); } catch(e){ console.log('evalerr', e.message); } }
    if (v.pos) {
      let yaw = 0, pitch = 0;
      if (v.look) {
        const d = [v.look[0]-v.pos[0], v.look[1]-v.pos[1], v.look[2]-v.pos[2]];
        const len = Math.hypot(d[0],d[2]);
        yaw = Math.atan2(-d[0], -d[2]);
        pitch = Math.atan2(d[1], len);
      }
      window.__camOverride = { pos: v.pos, look: v.look || null, yaw, pitch, fov: v.fov };
    }
  }, v);
  await new Promise(r=>setTimeout(r, v.settle||1200));
  await page.screenshot({path: v.out});
  console.log('shot', v.out);
}
console.log(logs.slice(0,20).join('\n'));
await browser.close();
