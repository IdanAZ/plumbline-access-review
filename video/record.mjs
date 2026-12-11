import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/';
const OUT = process.env.OUT || '/workspace/access_review/video/work';
const W = 1920, H = 1080;
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/frames', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none', `--window-size=${W},${H}`, '--hide-scrollbars'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const cdp = await p.createCDPSession();
await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT + '/dl' }).catch(() => {});
const overlay = fs.readFileSync(new URL('./overlay.js', import.meta.url), 'utf8');
await p.evaluateOnNewDocument(() => { try { localStorage.setItem('plumbline.welcome.seen', '1'); } catch (e) { } });
await p.goto(BASE, { waitUntil: 'networkidle0' });
await p.evaluate(() => { localStorage.removeItem('plumbline.v1'); });
await p.evaluate(h => { location.hash = h; }, '#/data'); await sleep(600);
// warm DuckDB (not recorded)
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /run/i.test(x.textContent) && x.id); b && b.click(); });
await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 60000 }).catch(() => console.log('warm: no sql result'));
await p.evaluate(() => { location.hash = '#/overview'; window.scrollTo(0, 0); }); await sleep(600);
await p.evaluate(overlay);
await p.mouse.move(1500, 980);

// ---- screencast
const frames = []; let t0 = 0, n = 0;
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const i = n++; const ts = metadata.timestamp; frames.push({ i, ts });
  fs.writeFileSync(`${OUT}/frames/f${String(i).padStart(6, '0')}.jpg`, Buffer.from(data, 'base64'));
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const log = []; const now = () => Date.now() / 1000;
t0 = now();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
const T = () => +(now() - t0).toFixed(2);

// ---- helpers
const ev = (f, ...a) => p.evaluate(f, ...a);
let cx = 1500, cy = 980;
async function glide(x, y, ms = 800) {
  const x0 = cx, y0 = cy; const dx = x - x0, dy = y - y0; const dist = Math.hypot(dx, dy);
  const bend = Math.min(90, dist * 0.12) * (dx > 0 ? -1 : 1);
  const steps = Math.max(10, Math.round(ms / 16));
  const s0 = now();
  for (let i = 1; i <= steps; i++) {
    const u = i / steps, e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const off = Math.sin(Math.PI * e) * bend;
    const nx = x0 + dx * e + (dist ? -dy / dist * off : 0), ny = y0 + dy * e + (dist ? dx / dist * off : 0);
    await p.mouse.move(nx, ny);
    const wait = s0 + (ms / 1000) * u - now(); if (wait > 0) await sleep(wait * 1000);
  }
  cx = x; cy = y;
}
async function box(h) { return await h.evaluate(e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; }); }
async function find(sel, re) {
  const h = await p.evaluateHandle((sel, re) => { const rx = re ? new RegExp(re, 'i') : null; return [...document.querySelectorAll(sel)].find(e => e.offsetParent !== null && (!rx || rx.test(e.textContent))) || null; }, sel, re ? String(re) : null);
  const el = h.asElement(); if (!el) throw new Error('not found: ' + sel + ' ' + re); return el;
}
async function target(h, ox = .5, oy = .5) {
  let r = await box(h);
  const inDrawer = await h.evaluate(e => !!e.closest('#drawer, #modal'));
  if (!inDrawer && (r.y > H - 190 || r.y < 90)) { const d = r.y - 380; await smooth('window', await ev(() => window.scrollY) + d, 600); await sleep(120); r = await box(h); }
  return { r, x: r.x + r.width * ox, y: r.y + r.height * oy };
}
async function hover(h, ms = 700, ox, oy) { const t = await target(h, ox, oy); await glide(t.x, t.y, ms); return t; }
async function click(h, { ms = 650, ox, oy, pre = 200, post = 450 } = {}) {
  const t = await target(h, ox, oy); await glide(t.x, t.y, ms);
  await ev(r => window.__v.hl(r), t.r); await sleep(pre);
  await p.mouse.down(); await sleep(90); await p.mouse.up(); await sleep(post); return t;
}
const sel = (s, re) => find(s, re);
async function say(step, html) { log.push({ t: T(), step, html }); await ev((s, h) => window.__v.cap(s, h), step, html); }
async function quiet() { await ev(() => window.__v.capOff()); await sleep(450); }
async function smooth(selector, to, ms = 900) {
  await ev(async (s, to, ms) => { const el = s === 'window' ? null : document.querySelector(s); const get = () => el ? el.scrollTop : window.scrollY; const set = v => el ? (el.scrollTop = v) : window.scrollTo(0, v); const a = get(), t0 = performance.now(); await new Promise(res => { const f = () => { const u = Math.min(1, (performance.now() - t0) / ms), e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; set(a + (to - a) * e); u < 1 ? requestAnimationFrame(f) : res(); }; f(); }); }, selector, to, ms);
}
const nav = async k => { const h = await sel(`a.navi[data-nav="${k}"]`); await click(h, { ms: 550, pre: 150, post: 350 }); await sleep(150); };

// ================= SCRIPT =================
const marks = {};
// 0 title card
await ev(() => window.__v.title()); log.push({ t: T(), card: 'title' });
await sleep(4000); await ev(() => window.__v.cardOff()); await sleep(800);

// 1 overview
marks.overview = T();
await say('1 · Overview', 'Campaign overview: <b>progress, SLA and top risks</b> in one place');
const kp = await p.$$('.kpi, .kcard');
await hover(kp[0], 700); await sleep(300); await hover(kp[2], 600); await sleep(300); await hover(kp[3], 500); await sleep(300);
await smooth('window', 520, 1000); await sleep(1100); await smooth('window', 0, 600); await sleep(200); await quiet();

// 2 queue
marks.queue = T();
await nav('queue');
await say('2 · Review queue', 'Risk-ranked review queue: <b>every permission scored, riskiest first</b>');
await hover(await sel('.qrow'), 700, .5, .5); await sleep(1500);
await click(await sel('[data-qf="hygiene"]'), { ms: 800 }); await sleep(500);
await say('2 · Review queue', 'Hygiene findings <b>raise an item’s risk score</b>');
await hover(await sel('.qrow'), 600, .3, .5); await sleep(1700); await quiet();

// 3 hygiene
marks.hygiene = T();
await nav('hygiene');
await say('3 · Identity hygiene', '<b>13 automated controls</b> flag accounts that need a keep-or-remove decision');
const hk = await p.$$('.kpi'); await hover(hk[0], 700); await sleep(300); await hover(hk[1], 500); await sleep(300); await hover(hk[2], 500); await sleep(500);
await click(await sel('[data-hc="HYG-01"]'), { ms: 700 }); await sleep(300);
await say('3 · Identity hygiene', '<b>Dormant user:</b> no sign-in for 30+ days, with a clear recommendation');
const person = await p.evaluateHandle(() => [...document.querySelectorAll('.hrow')].slice(0, 9).find(r => { const a = r.querySelector('.av'); return a && /^[A-Z]{2}$/.test(a.textContent.trim()); }) || document.querySelector('.hrow'));
await hover(person.asElement(), 800, .5, .5); await sleep(1900);
await click(await sel('[data-hc="HYG-03"]'), { ms: 800 }); await sleep(300);
await say('3 · Identity hygiene', '<b>Duplicate ID:</b> one national ID on two enabled accounts in the same application');
await hover(await sel('.hrow'), 700); await sleep(1900); await quiet();

// 4 drawer
marks.drawer = T();
const rv = await p.evaluateHandle(() => [...document.querySelectorAll('.hrow')].slice(0, 9).find(r => /Revoke/.test(r.textContent) && !/Revoked/.test(r.textContent)) || document.querySelector('.hrow'));
await say('4 · Evidence', 'Every finding opens <b>evidence, a plain-English risk and a timeline</b>');
await click(await rv.asElement().$('.open.hf'), { ms: 750, post: 700 }); await sleep(500);
await hover(await sel('#drawer .db'), 500, .5, .3); await sleep(1300);
await smooth('#drawer .db', 9999, 1800); await sleep(1200);
await smooth('#drawer .db', 0, 700); await sleep(200); await quiet();

// 5 revoke
marks.revoke = T();
await say('5 · Decision', 'Revoke with a reason: <b>a removal ticket is queued automatically</b>');
await click(await sel('#drawer button', '^\\s*Revoke\\s*$'), { ms: 800, post: 600 }); await sleep(300);
await click(await sel('#modal [data-r]', 'Duplicate'), { ms: 650 }); await sleep(700);
await click(await sel('#rvGo'), { ms: 600, post: 600 }); await sleep(1600); await quiet();

// 6 SoD
marks.sod = T();
await nav('sod');
await say('6 · Segregation of duties', 'SoD analysis: <b>11 rules</b>, a conflict matrix and the people who break them');
await sleep(700);
const rules = await p.$$('.rule[data-rule]'); await hover(rules[0], 600); await sleep(300); await click(rules[1] || rules[0], { ms: 600 }); await sleep(500);
await smooth('window', 480, 1000); await sleep(1500); await smooth('window', 0, 500); await quiet();

// 7 remediation
marks.remediation = T();
await nav('remediation');
await say('7 · Remediation', 'Remediation tracking: <b>queued → ticket open → removed → verified</b>');
await sleep(1000);
await click(await sel('#rmOpen'), { ms: 700, post: 700 }); await sleep(500);
await click(await sel('#rmRecon'), { ms: 650, post: 700 }); await sleep(1500); await quiet();

// 8 evidence
marks.evidence = T();
await nav('evidence');
await say('8 · Evidence pack', 'Evidence pack: <b>control checks and a SHA-256 fingerprint</b> for the auditor');
await sleep(800); await hover(await sel('#evHash'), 700).catch(() => {}); await sleep(600);
await click(await sel('#exCsv'), { ms: 700, post: 700 }); await sleep(1500); await quiet();

// 9 SQL
marks.sql = T();
await nav('data');
await say('9 · SQL', 'Every control is <b>plain SQL</b>, running in the browser with DuckDB');
await sleep(500);
const pre = await sel('.sqlgrid button, .presets button, [data-pre]', 'Duplicate identity|HYG-03|Duplicate'); await click(pre, { ms: 700, post: 500 });
await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 20000 }).catch(() => {});
await smooth('window', await ev(() => { const el = document.querySelector('.sqlgrid'); return el.getBoundingClientRect().top + scrollY - 76; }), 700); await sleep(2800); await quiet();

// 10 end card
marks.end = T();
await ev(() => window.__v.end()); log.push({ t: T(), card: 'end' });
await sleep(4200);
const tEnd = T();
await cdp.send('Page.stopScreencast'); await sleep(300);
fs.writeFileSync(OUT + '/frames.json', JSON.stringify({ t0, frames, tEnd, log, marks, errs }));
console.log('frames', frames.length, 'dur', tEnd, 'fps', (frames.length / tEnd).toFixed(1), 'errs', JSON.stringify(errs));
await b.close();
