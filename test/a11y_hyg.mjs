// axe on the hygiene drawer, revoke modal and exception modal at both widths
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/'; const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
let bad = 0;
for (const [w, h, mob] of [[1440, 900, 0], [390, 844, 1]]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, isMobile: !!mob, hasTouch: !!mob }); await p.bringToFront();
  await p.goto(BASE + '#/hygiene', { waitUntil: 'networkidle0' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' });
  await p.addScriptTag({ path: '/workspace/access_review/test/axe/node_modules/axe-core/axe.min.js' });
  const scan = async name => { await sleep(450); const r = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'] })).violations.map(x => x.id + ':' + x.nodes.length + ' ' + x.nodes[0].target.join(' '))); console.log(w, name, r.length ? r.join(' | ') : 'clean'); bad += r.length; };
  await p.evaluate(() => document.querySelector('.hrow .open.hf').click()); await scan('drawer');
  await p.keyboard.press('Escape'); await sleep(300);
  await p.evaluate(() => document.querySelector('.hrow [data-hrv]').click()); await scan('revoke modal'); await p.keyboard.press('Escape'); await sleep(300);
  await p.evaluate(() => document.querySelector('#watchTop').click()); await sleep(900); await scan('demo player modal'); await p.keyboard.press('Escape'); await sleep(300);
  await p.evaluate(() => document.querySelector('.hrow [data-hex]').click()); await scan('exception modal'); await p.keyboard.press('Escape'); await sleep(300);
  await p.evaluate(() => { document.querySelector('[data-hsel]').click(); }); await scan('bulk bar');
  await p.close();
}
console.log('violations', bad); await b.close();
