import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({executablePath:'/tmp/chromium',headless:'shell',
  args:['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page = await browser.newPage();
await page.setViewport({width:400,height:300});
const errs=[];
page.on('console', m=>{ if(m.type()==='error'||m.text().includes('ERROR:')) errs.push(m.text()); });
page.on('pageerror', e=>errs.push('PAGEERROR '+e.message));
await page.goto('http://localhost:5173/',{waitUntil:'networkidle0',timeout:90000});
await new Promise(r=>setTimeout(r,4000));
// force the curtain + wash + splash to appear so their shaders compile
await page.evaluate(()=>{ window.__scene.greenWater(-20,1.2); window.__scene.lightning.strike(0); });
await new Promise(r=>setTimeout(r,3000));
console.log(errs.join('\n---\n').slice(0,6000) || 'no errors');
await browser.close();
