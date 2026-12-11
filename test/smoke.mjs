import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/';
const OUT = process.env.OUT || '/workspace/access_review/test/shots';
import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const views = (process.env.VIEWS || 'overview,setup,queue,workbench,sod,progress,remediation,evidence,data').split(',');
const W = +(process.env.W || 1440), H = +(process.env.H || 900);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: W < 600 ? 2 : 1, isMobile: W < 600, hasTouch: W < 600 });
const errs = []; p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
p.on('requestfailed', r => errs.push('reqfail: ' + r.url() + ' ' + r.failure()?.errorText));
await p.goto(BASE + '#/overview', { waitUntil: 'networkidle0' });
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' });
for (const v of views) {
  await p.evaluate(v => location.hash = '#/' + v, v); await new Promise(r => setTimeout(r, 400));
  if (v === 'data') { await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok, { timeout: 90000 }).catch(e => errs.push('sql timeout')); }
  await p.screenshot({ path: `${OUT}/${W}_${v}.png`, fullPage: process.env.FULL === '1' });
}
console.log(JSON.stringify(errs, null, 1));
await b.close();
