import puppeteer from 'puppeteer-core';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/'; const OUT = '/workspace/access_review/screenshots';
import fs from 'fs'; fs.mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'] });
const errs = [];
async function page(w, h, mobile) { const p = await b.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 3 : 1, isMobile: !!mobile, hasTouch: !!mobile }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); await p.goto(BASE + '#/overview', { waitUntil: 'networkidle0' }); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' }); await p.evaluate(() => document.fonts.ready); return p; }
const go = async (p, v) => { await p.evaluate(v => location.hash = '#/' + v, v); await sleep(450); };
// desktop
const d = await page(1440, 900);
const shot = (p, n, full) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: !!full });
await go(d, 'overview'); await d.click('#aboutTop'); await sleep(600); await shot(d, 'desktop_00_about_this_demo'); await d.keyboard.press('Escape'); await sleep(300);
await go(d, 'overview'); await shot(d, 'desktop_01_overview'); await shot(d, 'desktop_01_overview_full', true);
await go(d, 'setup'); await shot(d, 'desktop_02_campaign_setup'); await d.click('#wNext'); await sleep(300); await d.evaluate(() => document.querySelector('[data-rv="two"]').click()); await sleep(300); await shot(d, 'desktop_02b_setup_reviewers');
await go(d, 'queue'); await shot(d, 'desktop_03_review_queue'); await d.click('.qrow .open'); await sleep(500); await shot(d, 'desktop_03b_queue_item_drawer'); await d.keyboard.press('Escape'); await sleep(300);
await go(d, 'queue'); await d.focus('.qrow [role=button]'); await d.keyboard.press('Tab'); await d.focus('.qrow:nth-child(2) [role=button]'); await sleep(200); await shot(d, 'desktop_03c_keyboard_focus');
await go(d, 'workbench'); await d.click('#wbLow'); await sleep(300); await shot(d, 'desktop_04_workbench_bulk');
await d.click('[data-wrv]'); await sleep(300); await d.click('#modal [data-r]'); await sleep(200); await shot(d, 'desktop_04b_revoke_reason'); await d.click('#modal [data-mclose]'); await sleep(200);
await go(d, 'sod'); await shot(d, 'desktop_05_sod_analysis'); await shot(d, 'desktop_05_sod_analysis_full', true);
await go(d, 'progress'); await shot(d, 'desktop_06_progress_sla');
await go(d, 'remediation'); await shot(d, 'desktop_07_remediation');
await go(d, 'evidence'); await sleep(400); await shot(d, 'desktop_08_evidence_pack');
await go(d, 'data'); await d.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 120000 }); await shot(d, 'desktop_09_data_model');
await d.evaluate(() => { const el = document.querySelector('.sqlgrid'); window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 76); }); await sleep(300); await shot(d, 'desktop_09b_sql_console');
// phone
const m = await page(390, 844, true);
for (const [v, n] of [['overview', '01_overview'], ['queue', '03_review_queue'], ['workbench', '04_workbench'], ['sod', '05_sod'], ['progress', '06_progress'], ['remediation', '07_remediation'], ['evidence', '08_evidence']]) { await go(m, v); await shot(m, 'phone_' + n); }
await go(m, 'data'); await m.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 120000 }); await m.evaluate(() => document.querySelector('.editor').scrollIntoView()); await sleep(300); await shot(m, 'phone_09_sql');
await go(m, 'setup'); await shot(m, 'phone_02_setup');
await go(m, 'data'); await m.evaluate(() => document.querySelector('.erd').scrollIntoView({block:'center'})); await sleep(500); await shot(m, 'phone_10_diagram_scroll_hint');
await go(m, 'workbench'); await m.tap('[data-wap]'); await sleep(200); await m.tap('[data-open]'); await sleep(500); await shot(m, 'phone_04b_item_drawer'); await m.keyboard.press('Escape'); await sleep(300);
await m.tap('#navOpen'); await sleep(400); await shot(m, 'phone_00_menu');
await go(m, 'overview'); await m.evaluate(() => document.querySelector('#aboutTop').click()); await sleep(600); await shot(m, 'phone_00_about_this_demo'); await m.keyboard.press('Escape'); await sleep(300);
console.log('errors', JSON.stringify(errs)); await b.close();
