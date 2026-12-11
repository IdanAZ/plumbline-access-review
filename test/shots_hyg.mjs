import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/'; const OUT = '/workspace/access_review/screenshots';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'] });
const errs = [];
async function page(w, h, mobile) { const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, isMobile: !!mobile, hasTouch: !!mobile }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); await p.goto(BASE + '#/overview', { waitUntil: 'networkidle0' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' }); await p.bringToFront(); return p; }
const go = async (p, v) => { await p.evaluate(v => location.hash = '#/' + v, v); await sleep(450); };
const shot = (p, n, full) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: !!full });
const ev = (p, f, ...a) => p.evaluate(f, ...a);
const d = await page(1440, 900);
await go(d, 'hygiene'); await shot(d, 'desktop_14_hygiene'); await shot(d, 'desktop_14b_hygiene_full', true);
// duplicate identity drawer
await d.click('[data-hc="HYG-03"]'); await sleep(300); await shot(d, 'desktop_14c_hygiene_duplicate_filter');
await d.click('.hrow .open.hf'); await sleep(600); await shot(d, 'desktop_14d_hygiene_drawer_duplicate');
await ev(d, () => { const b = document.querySelector('#drawer .db'); b.scrollTop = b.scrollHeight; }); await sleep(250); await shot(d, 'desktop_14e_hygiene_drawer_timeline');
await d.keyboard.press('Escape'); await sleep(300);
// dormant + bulk bar
await d.click('[data-hc="HYG-01"]'); await sleep(300);
for (let i = 0; i < 3; i++) { await ev(d, i => document.querySelectorAll('[data-hsel]')[i].click(), i); await sleep(250); }
await shot(d, 'desktop_14f_hygiene_dormant_bulk');
await d.click('[data-hbk=exc]'); await sleep(300); await d.type('#exWhy', 'Seasonal staff, access needed again in January. Ticket CHG-5102'); await d.click('#modal input[value="90"]'); await sleep(200); await shot(d, 'desktop_14g_hygiene_exception_modal'); await d.click('#modal [data-mclose]'); await sleep(250);
await d.click('[data-hbk=revoke]'); await sleep(300); await d.click('#modal [data-r]'); await sleep(200); await shot(d, 'desktop_14h_hygiene_revoke_modal'); await d.click('#modal [data-mclose]'); await sleep(250);
// catalogue
await ev(d, () => { const el = document.querySelector('.hcat'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 90); }); await sleep(300); await shot(d, 'desktop_14i_hygiene_control_catalogue');
// sql
await ev(d, () => { window.__plumbline.S.sql = {}; }); await go(d, 'hygiene'); await d.click('.hcat [data-hsql="HYG-03"]'); await d.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 120000 }); await sleep(500);
await ev(d, () => { const el = document.querySelector('.sqlgrid'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 76); }); await sleep(300); await shot(d, 'desktop_14j_hygiene_sql_control');
// queue integration
await go(d, 'queue'); await ev(d, () => { const q = window.__plumbline.S.q; q.flags = new Set(['hygiene']); q.status = 'open'; q.page = 1; }); await go(d, 'queue'); await sleep(300); await shot(d, 'desktop_14k_queue_hygiene_signals');
await d.click('.qrow .open'); await sleep(600); await ev(d, () => { const b = document.querySelector('#drawer .db'); b.scrollTop = 120; }); await sleep(200); await shot(d, 'desktop_14l_queue_item_hygiene_section'); await d.keyboard.press('Escape'); await sleep(300);
await ev(d, () => { window.__plumbline.S.q.flags = new Set(); }); await go(d, 'overview'); await sleep(300); await shot(d, 'desktop_14m_overview_hygiene_attention');
await d.click('#aboutTop'); await sleep(600); await ev(d, () => { const el = document.querySelector('.wsteps'); document.querySelector('.wbody').scrollTop = el.offsetTop - 40; }); await sleep(250); await shot(d, 'desktop_14n_about_hygiene'); await d.keyboard.press('Escape');
// phone
const m = await page(390, 844, true);
await go(m, 'hygiene'); await shot(m, 'phone_12_hygiene'); await shot(m, 'phone_12b_hygiene_full', true);
await ev(m, () => { window.scrollTo({ top: document.querySelector('.hrow .open.hf').getBoundingClientRect().top + scrollY - 200, behavior: 'instant' }); }); await sleep(300); await shot(m, 'phone_12c_hygiene_rows');
const pt = await ev(m, () => { const r = document.querySelector('.hrow .open.hf').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await m.touchscreen.tap(...pt); await sleep(700); await shot(m, 'phone_12d_hygiene_drawer'); await m.keyboard.press('Escape'); await sleep(400);
await ev(m, () => document.querySelector('[data-hsel]').click()); await sleep(300); await shot(m, 'phone_12e_hygiene_bulk');
console.log('errors', JSON.stringify(errs)); await b.close();
