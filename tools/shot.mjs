import puppeteer from 'puppeteer-core';
const url = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || 'shot.png';
const wait = +(process.argv[4] || 4000);
const browser = await puppeteer.launch({
  executablePath: '/tmp/chromium',
  headless: 'shell',
  args: ['--no-sandbox','--disable-setuid-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--window-size=1280,720']
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:720,deviceScaleFactor:1});
const logs=[];
page.on('console', m=>logs.push('['+m.type()+'] '+m.text()));
page.on('pageerror', e=>logs.push('[pageerror] '+e.message));
await page.goto(url, {waitUntil:'load', timeout:60000}).catch(e=>console.log('goto:',e.message));
await new Promise(r=>setTimeout(r, wait));
await page.screenshot({path: out});
console.log(logs.join('\n').slice(0,4000));
const fps = await page.evaluate(()=>window.__fps||null).catch(()=>null);
console.log('FPS:', fps);
await browser.close();
