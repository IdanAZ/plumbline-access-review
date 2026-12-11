// Builds og-image.png (1200x627) from a real screenshot of the running app, plus PNG favicons.
import puppeteer from 'puppeteer-core'; import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/'; const SITE = '/workspace/access_review/site';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--font-render-hinting=none'] });
// 1. real screen: overview at 1440x900, clean state
const a = await b.newPage(); await a.setViewport({ width: 1440, height: 900 }); await a.goto(BASE + '#/overview', { waitUntil: 'networkidle0' });
await a.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await a.reload({ waitUntil: 'networkidle0' }); await a.evaluate(() => document.fonts.ready); await sleep(500);
const shot = (await a.screenshot({ type: 'png' })).toString('base64'); await a.close();
// 2. compose
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 627, deviceScaleFactor: 1 }); await p.goto(BASE, { waitUntil: 'networkidle0' }); await p.evaluate(() => document.fonts.ready);
await p.evaluate(shot => {
  document.documentElement.style.cssText = 'overflow:hidden;background:#F4F5F6'; document.body.innerHTML = `
  <style>
   body{margin:0;width:1200px;height:627px;overflow:hidden;background:#F4F5F6;font-family:Inter,system-ui,sans-serif;color:#1B1F24;position:relative}
   .l{position:absolute;left:64px;top:58px;width:430px}
   .br{display:flex;align-items:center;gap:12px}.br svg{width:36px;height:36px}.br b{font-size:24px;font-weight:700;letter-spacing:-.01em}
   h1{font-weight:700;font-size:42px;line-height:1.12;letter-spacing:-.025em;margin:56px 0 0}
   h1 em{font-style:normal;color:#51215A}
   p{font-size:18px;line-height:1.5;color:#545B64;margin:20px 0 0}
   .tags{position:absolute;left:64px;bottom:50px;display:flex;gap:8px}
   .tags span{border:1px solid #D5D9DE;border-radius:4px;padding:5px 10px;font-size:13px;white-space:nowrap;font-weight:600;color:#3A4149;background:#fff}
   .top{position:absolute;left:0;right:0;top:0;height:6px;background:#1F2328}.fr{position:absolute;left:548px;top:64px;width:1000px;height:640px;border-radius:6px;overflow:hidden;box-shadow:0 12px 32px rgba(15,20,26,.14),0 0 0 1px #D5D9DE}
   .fr img{width:1000px;display:block}
   .fr::before{content:"";position:absolute;left:0;right:0;top:0;height:26px;background:#2A1030;z-index:2;display:none}
   .fade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(30,11,34,.0) 70%,rgba(30,11,34,.0))}
   .url{position:absolute;right:46px;bottom:30px;font-size:13px;color:#A98BAC;letter-spacing:.04em}
  </style>
  <div class="top"></div><div class="l"><div class="br"><svg viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#64306E"/><path d="M16 5v7" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M16 12l5.5 7L16 27l-5.5-8z" fill="#fff"/></svg><b>Plumbline</b></div>
   <h1>Access reviews that <em>close</em>, with proof.</h1><p>Risk-ranked certification, SoD conflicts, removal tracking and SQL over the identity data.</p></div>
  <div class="tags"><span>Access certification</span><span>SoD analytics</span><span>Live SQL</span></div>
  <div class="fr"><img src="data:image/png;base64,${shot}"></div>`;
}, shot);
await sleep(400); await p.screenshot({ path: SITE + '/og-image.png', type: 'png' });
// 3. favicons from svg
const svg = fs.readFileSync(SITE + '/favicon.svg', 'utf8');
for (const [n, sz] of [['favicon-32.png', 32], ['apple-touch-icon.png', 180]]) { const f = await b.newPage(); await f.setViewport({ width: sz, height: sz }); await f.setContent(`<body style="margin:0;background:${sz > 100 ? '#64306E' : 'transparent'}"><div style="width:${sz}px;height:${sz}px">${svg.replace('<svg ', `<svg width="${sz}" height="${sz}" `)}</div></body>`); await f.screenshot({ path: SITE + '/' + n, omitBackground: sz < 100 }); await f.close(); }
await b.close(); console.log('assets ok');
