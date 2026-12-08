import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({executablePath:'/tmp/chromium',headless:'shell',
  args:['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page = await browser.newPage();
await page.setViewport({width:640,height:360});
page.on('pageerror', e=>console.log('[pageerror]', e.message));
await page.goto('http://localhost:5173/',{waitUntil:'networkidle0',timeout:90000});
await new Promise(r=>setTimeout(r,6000));
const snap = async ()=> page.evaluate(()=>{
  const S=window.__scene;
  const cs = S.cargo.items.filter(i=>i.isContainer&&i.body.mass>0);
  return cs.map(i=>({p:[+i.body.position.x.toFixed(1),+i.body.position.y.toFixed(1),+i.body.position.z.toFixed(1)],
    v:+i.body.velocity.length().toFixed(2), sl:i.body.sleepState, m:i.body.mass}));
});
const a = await snap();
await new Promise(r=>setTimeout(r,2500));
const b = await snap();
let moving=0, maxV=0, sleeping=0;
for(let i=0;i<a.length;i++){
  const dx=Math.hypot(b[i].p[0]-a[i].p[0],b[i].p[1]-a[i].p[1],b[i].p[2]-a[i].p[2]);
  if(dx>0.05) moving++;
  maxV=Math.max(maxV, b[i].v);
  if(b[i].sl===2) sleeping++;
}
console.log('dynamic:',a.length,'moving over 2.5s:',moving,'sleeping:',sleeping,'maxV:',maxV.toFixed(2));
console.log('sample:', JSON.stringify(a.slice(0,10)));
console.log('after :', JSON.stringify(b.slice(0,10)));
const heights = a.reduce((m,c)=>{m[c.p[1]]=(m[c.p[1]]||0)+1;return m;},{} );
console.log('y histogram:', JSON.stringify(heights));
await browser.close();
