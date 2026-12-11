import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8948/'; const OUT = '/workspace/access_review/screenshots'; const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
for (const [n, w, h, mob] of [['desktop', 1440, 900, 0], ['phone', 390, 844, 1]]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: mob ? 3 : 1, isMobile: !!mob, hasTouch: !!mob }); await p.bringToFront();
  await p.goto(BASE, { waitUntil: 'networkidle0' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(500);
  await p.screenshot({ path: `${OUT}/${n}_15_topbar_watch_demo.png`, clip: { x: 0, y: 0, width: w, height: 60 } });
  await p.evaluate(() => document.querySelector('#watchTop').click()); await sleep(1200);
  await p.evaluate(() => { const v = document.querySelector('#demoV'); v.currentTime = 30; }); await sleep(900);
  await p.evaluate(() => { const d = document.querySelector('.vtr'); d.open = true; }); await sleep(300);
  await p.screenshot({ path: `${OUT}/${n}_15_watch_demo_modal.png` });
}
await b.close();
