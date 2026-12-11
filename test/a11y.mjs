// axe-core scan of every view (desktop + phone) plus keyboard-flow checks.
import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/'; const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const out = []; let bad = 0;
for (const [w, h, mob] of [[1440, 900, 0], [390, 844, 1]]) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h, isMobile: !!mob, hasTouch: !!mob });
  await p.goto(BASE, { waitUntil: 'networkidle0' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' });
  await p.addScriptTag({ path: '/workspace/access_review/test/axe/node_modules/axe-core/axe.min.js' });
  for (const v of ['overview', 'setup', 'queue', 'workbench', 'sod', 'hygiene', 'progress', 'remediation', 'evidence', 'data']) {
    await p.evaluate(v => location.hash = '#/' + v, v); await sleep(500);
    if (v === 'data') await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 90000 });
    const r = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'], resultTypes: ['violations'] })).violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, ex: x.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + (n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || '').slice(0, 110)) })));
    const real = r.filter(x => x.impact !== 'minor' || x.id !== 'region');
    out.push(`${w}px ${v}: ${real.length ? real.map(x => `${x.id}(${x.impact},${x.n}) ${x.ex.join(' | ')}`).join('\n    ') : 'clean'}`); bad += real.length;
  }
  await p.close();
}
console.log(out.join('\n')); console.log('TOTAL violation types:', bad); await b.close();
