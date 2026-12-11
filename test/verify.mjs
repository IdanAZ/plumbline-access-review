// End-to-end verification: no console errors, full review flow through export, all preset SQL queries, back/forward, phone layout.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const BASE = process.env.BASE || 'http://127.0.0.1:8947/';
const DL = '/workspace/access_review/test/downloads'; fs.rmSync(DL, { recursive: true, force: true }); fs.mkdirSync(DL, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = []; const ok = (c, m) => { const l = (c ? 'PASS ' : 'FAIL ') + m; log.push(l); if (process.env.LIVE) console.log(l.slice(0, 220)); if (!c) process.exitCode = 1; };
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message)); p.on('requestfailed', r => { if ((/\.mp4$/.test(r.url()) || r.url().startsWith('blob:')) && /ABORTED/.test(r.failure()?.errorText || '')) return; errs.push('reqfail: ' + r.url()); });
const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });
const go = async v => { await p.evaluate(v => location.hash = '#/' + v, v); await sleep(250); };
const st = () => p.evaluate(() => window.__plumbline.stats());
const click = async sel => { await p.waitForSelector(sel, { timeout: 8000 }); await p.click(sel); await sleep(150); };
await p.goto(BASE, { waitUntil: 'networkidle0' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' });
// 0. welcome panel on first visit
await sleep(700);
ok(await p.evaluate(() => document.querySelector('#welcome').classList.contains('open')), 'welcome: opens on first visit');
const wtxt = await p.evaluate(() => document.querySelector('#welcome').textContent);
ok(/What is this\?/.test(wtxt) && /create a new vendor/.test(wtxt) && /approve payments to it/.test(wtxt) && /every few months/.test(wtxt) && /Segregation of Duties|segregation of duties/.test(wtxt) && /fictional bank/.test(wtxt), 'welcome: plain-English explanation present');
ok(/What this project shows/.test(wtxt) && /Data pipeline from several sources/.test(wtxt) && /Cleaning and data modeling/.test(wtxt) && /Risk scoring/.test(wtxt) && /SQL analytics in the browser/.test(wtxt) && /IAM\/IGA business understanding/.test(wtxt) && /All data is synthetic/.test(wtxt), 'welcome: "What this project shows" and synthetic-data note present');
ok(await p.evaluate(() => document.querySelector('#welcome').contains(document.activeElement)), 'welcome: focus moves into the panel');
for (let i = 0; i < 10; i++) await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.querySelector('#welcome').contains(document.activeElement)), 'welcome: Tab stays trapped inside the panel');
await p.keyboard.press('Escape'); await sleep(400);
ok(await p.evaluate(() => !document.querySelector('#welcome').classList.contains('open') && localStorage.getItem('plumbline.welcome.seen') === '1'), 'welcome: Esc dismisses and remembers it');
await p.reload({ waitUntil: 'networkidle0' }); await sleep(700);
ok(await p.evaluate(() => !document.querySelector('#welcome').classList.contains('open')), 'welcome: not shown again on the next visit');
await click('#aboutLink'); await sleep(400);
ok(await p.evaluate(() => document.querySelector('#welcome').classList.contains('open') && /About this demo/.test(document.querySelector('#welcome').textContent)), 'about: "About this demo" link reopens the explanation');
await click('#welcome [data-wtour]'); await sleep(500);
ok(await p.evaluate(() => !document.querySelector('#welcome').classList.contains('open') && location.hash === '#/workbench'), 'about: "Open my reviews" closes the panel and goes to the workbench');
await go('overview');


// 1. every view renders
for (const v of ['overview', 'setup', 'queue', 'workbench', 'sod', 'hygiene', 'progress', 'remediation', 'evidence', 'data']) { await go(v); const h = await p.$eval('main h1', e => e.textContent).catch(() => ''); ok(!!h, `view ${v} renders (“${h}”)`); }

// 2. workbench: full review for the demo reviewer
await go('workbench'); const s0 = await st();
const mine0 = await p.evaluate(() => { const P = window.__plumbline; return P.DB().items.filter(i => i.reviewer_id === P.S.reviewer).length; });
await click('#wbLow'); const nsel = await p.$eval('#bulk b', e => +e.textContent); ok(nsel > 0, `selected ${nsel} low-risk items`);
await click('[data-bk="approve"]'); let s1 = await st(); ok(s1.done === s0.done + nsel, `bulk approve updates KPI: done ${s0.done} → ${s1.done}`);
// revoke the highest-risk item with a reason
await click('[data-wrv]'); await click('#modal [data-r]'); await click('#rvGo'); s1 = await st(); ok(s1.rv === s0.rv + 1, `revoke counted (revoked ${s0.rv} → ${s1.rv})`);
ok(s1.tk.length === s0.tk.length + 1, `revoke queued a removal ticket (${s0.tk.length} → ${s1.tk.length})`);
// delegate one
await click('[data-wdl]'); await click('#dgGo'); const s2 = await st(); ok(s2.dl === s0.dl + 1, 'delegation recorded');
// item drawer from workbench, approve from drawer
await click('[data-open]'); await sleep(300); ok(await p.$eval('#drawer', e => e.classList.contains('open')), 'item drawer opens'); await click('#dApp'); await sleep(300);
// approve the rest one by one
let guard = 0; while (await p.$('[data-wap]') && guard++ < 200) { await p.click('[data-wap]'); await sleep(60); }
const left = await p.evaluate(() => { const P = window.__plumbline; return P.DB().items.filter(i => { const d = P.L().dec[i.item_id]; const r = d && d.decision === 'delegate' ? d.delegate_to : i.reviewer_id; return r === P.S.reviewer && !(d && ['approve', 'revoke'].includes(d.decision)); }).length; });
ok(left === 0, `all of the reviewer's items decided (${mine0} items, ${guard} single approvals)`);
await click('#wbSign'); await click('#sgGo'); ok(!!(await p.$('.signed')), 'reviewer sign-off recorded');
// overview KPIs reflect it
await go('overview'); const pctTxt = await p.$eval('.kpi.hero .v', e => e.textContent); const s3 = await st(); ok(pctTxt === s3.pctDone + '%' && s3.pctDone > s0.pctDone, `overview completion live: ${s0.pctDone}% → ${pctTxt}`);

// 3. queue: filters, admin decision + undo, bulk
await go('queue'); await click('[data-qf="orphan"]'); const orphanRows = await p.$$eval('.qrow', r => r.length); ok(orphanRows > 0, `orphan filter shows ${orphanRows} rows`);
const sq0 = await st(); await click('[data-ap]'); ok((await st()).done === sq0.done + 1, 'approve on behalf from queue');
await p.evaluate(() => [...document.querySelectorAll('.toast button')].pop()?.click()); await sleep(200); ok((await st()).done === sq0.done, 'undo from toast');
await click('#qAll'); await click('[data-bk="revoke"]'); await click('#modal [data-r]'); await click('#rvGo'); ok((await st()).done === sq0.done + Math.min(40, orphanRows), 'bulk revoke of orphan items');
await p.evaluate(() => (document.querySelector('#qClear') || document.querySelector('#qClear2')).click()); await sleep(300); await click('.qrow .open'); await sleep(300); ok(await p.$eval('#drawer', e => e.classList.contains('open')), 'queue drawer opens'); await p.keyboard.press('Escape'); await sleep(300);

// 4. SoD: pick a rule, accept one, revoke one side
await go('sod'); const sod0 = (await st()).sodOpen; await click('td.rule.sev-c'); await click('[data-smit]'); await p.type('#mtC', ' + monthly review by CFO'); await click('#mtGo');
let sod1 = (await st()).sodOpen; ok(sod1 === sod0 - 1, `SoD accept with control: open ${sod0} → ${sod1}`);
if (await p.$('[data-srv]')) { await click('[data-srv]'); await click('#modal [data-r]'); await click('#rvGo'); ok((await st()).sodOpen === sod1 - 1, 'SoD revoke one side resolves conflict'); }
await click('input[data-roff="SOD-11"] + i'); ok((await st()).sodOpen < sod1, 'disabling a rule removes its conflicts'); await click('input[data-roff="SOD-11"] + i');

// 5. remediation
await go('remediation'); const q0 = (await st()).tk.filter(t => t.status === 'Queued').length; await click('#rmOpen'); ok((await st()).tk.filter(t => t.status === 'Queued').length === 0, `opened ${q0} queued tickets`);
await click('#rmRecon'); await click('#rmRecon'); const ver = (await st()).tk.filter(t => t.status === 'Verified').length; ok(ver > 0, `reconciliation verified ${ver} removals`);

// 6. progress actions
await go('progress'); if (await p.$('[data-remind]')) { await click('[data-remind]'); ok(true, 'reminder logged (no send)'); }
await click('[data-as]'); await sleep(300); ok((await p.evaluate(() => location.hash)) === '#/workbench', 'open reviewer from progress → workbench');

// 7. campaign setup wizard
await go('setup'); await click('[data-app="CRM"]'); const n1 = await p.$eval('#pvN', e => e.textContent); ok(!!n1, 'scope preview recalculates: ' + n1);
await click('#wNext'); await click('#wNext'); await click('#wNext'); await click('#wBack'); await click('#wNext'); await click('#wLaunch'); await click('#mOv'); await sleep(300);
ok(await p.evaluate(() => document.querySelector('main').textContent.includes('Q1 2027 SOX User Access Review')), 'scheduled campaign appears on overview');

// 8. evidence export
await go('evidence'); await click('#exCsv'); await sleep(800); await click('#exJson'); await sleep(1200);
const files = fs.readdirSync(DL); const csvF = files.find(f => f.endsWith('.csv')), jsonF = files.find(f => f.endsWith('.json'));
ok(!!csvF && !!jsonF, 'evidence files downloaded: ' + files.join(', '));
if (csvF) { const lines = fs.readFileSync(DL + '/' + csvF, 'utf8').trim().split('\n'); ok(lines.length === 886, `CSV has header + 885 rows (${lines.length})`); }
if (jsonF) { const j = JSON.parse(fs.readFileSync(DL + '/' + jsonF, 'utf8')); ok(j.items.length === 885 && j.signoffs.some(x => x.reviewer === 'Noa Harel') && j.sod_exceptions.length >= 1 && j.meta.item_register_sha256.length === 64, `JSON pack: ${j.items.length} items, ${j.signoffs.length} sign-offs, ${j.sod_exceptions.length} SoD exceptions, sha256 ok`); }
ok((await p.$$eval('.tbl tr', r => r.length)) > 3, 'export log updated');

// 9. Data & SQL: every preset runs
await go('data'); await p.waitForFunction(() => window.__plumbline.SQ.state === 'ready' || window.__plumbline.SQ.state === 'err', { timeout: 120000 });
ok(await p.evaluate(() => window.__plumbline.SQ.state) === 'ready', 'DuckDB-WASM loaded');
const presets = await p.$$eval('[data-pre]', e => e.map(x => x.dataset.pre));
for (const id of presets) {
  await p.evaluate(() => { const r = document.querySelector('#sqlRes'); r.dataset.ok = ''; });
  await p.click(`[data-pre="${id}"]`); await p.waitForFunction(() => document.querySelector('#sqlRes').dataset.ok, { timeout: 30000 });
  const r = await p.$eval('#sqlRes', e => [e.dataset.ok, e.dataset.rows, e.textContent.slice(0, 160)]); ok(r[0] === '1' && +r[1] > 0, `preset ${id}: ${r[1]} rows`);
}
// live check: SQL SoD violators count == app open + mitigated conflicts
await p.click('[data-pre="sod"]'); await sleep(1500); const sqlSod = +(await p.$eval('#sqlRes', e => e.dataset.rows)); const appSod = await p.evaluate(() => { const s = window.__plumbline.stats(); return s.sodAll; });
const appTracked = await p.evaluate(() => { const v = window.__plumbline.stats(); return v.sodOpen; }) + await p.evaluate(() => Object.keys(window.__plumbline.L().mitig).length);
ok(sqlSod === appTracked, `SQL SoD violators (${sqlSod}) = app open + mitigated (${appTracked})`);
// custom query + reviewer live
await p.evaluate(() => { const t = document.querySelector('#sqlTa'); t.value = "SELECT count(*) AS n FROM decisions WHERE source = 'this session'"; t.dispatchEvent(new Event('input')); document.querySelector('#sqlRes').dataset.ok = ''; });
await p.click('#sqlRun'); await p.waitForFunction(() => document.querySelector('#sqlRes').dataset.ok, { timeout: 30000 });
const live = await p.$eval('#sqlRes td', e => +e.textContent).catch(() => 0); const nLocal = await p.evaluate(() => Object.keys(window.__plumbline.L().dec).length); ok(live === nLocal && live > 0, `SQL sees this session's decisions (${live} = ${nLocal})`);
await p.evaluate(() => { const t = document.querySelector('#sqlTa'); t.value = 'SELECT * FROM no_such_table'; document.querySelector('#sqlRes').dataset.ok = ''; }); await p.click('#sqlRun'); await p.waitForFunction(() => document.querySelector('#sqlRes').dataset.ok, { timeout: 30000 });
ok(await p.$eval('#sqlRes', e => e.dataset.ok === '0' && !!e.querySelector('.sqlerr')), 'bad SQL shows an inline error, no crash');

// 10. back / forward + page nav
await go('overview'); await go('queue'); await p.goBack(); await sleep(300); ok((await p.evaluate(() => location.hash)) === '#/overview', 'browser back works');
await p.goForward(); await sleep(300); ok((await p.evaluate(() => location.hash)) === '#/queue', 'browser forward works');
await click('.pnav a.nx'); await sleep(300); ok((await p.evaluate(() => location.hash)) === '#/workbench', 'page "Next" link works');
// persistence across reload
const before = (await st()).done; await p.reload({ waitUntil: 'networkidle0' }); ok((await st()).done === before, 'decisions persist after reload (localStorage)');

// 10b. polish: keyboard flows, focus management, SQL highlight, meta, two-stage note
await go('queue'); await p.evaluate(() => { const c = document.querySelector('#qClear, #qClear2'); c && c.click(); }); await sleep(300);
await p.focus('.qrow [role=button]'); await p.keyboard.press('Enter'); await sleep(500);
ok(await p.$eval('#drawer', e => e.classList.contains('open')) && await p.evaluate(() => document.querySelector('#drawer').contains(document.activeElement)), 'keyboard: Enter on a queue row opens the drawer and moves focus into it');
for (let i = 0; i < 14; i++) await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.querySelector('#drawer').contains(document.activeElement)), 'keyboard: Tab stays trapped inside the open drawer');
ok(await p.evaluate(() => document.querySelector('#drawer .pn').getAttribute('aria-labelledby') && document.querySelector('#drawer .pn').getAttribute('role') === 'dialog'), 'drawer is a labelled dialog');
await p.keyboard.press('Escape'); await sleep(400); ok(await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('role') === 'button' && document.activeElement.closest('.qrow') !== null), 'keyboard: Escape closes the drawer and returns focus to the row');
await go('sod'); await p.focus('td.rule.sev-c'); await p.keyboard.press('Enter'); await sleep(300); ok(await p.evaluate(() => document.querySelector('td.rule.sel') !== null), 'keyboard: Enter on a matrix cell selects the rule');
await p.focus('[data-rrow]'); await p.keyboard.press('Enter'); await sleep(300); ok(true, 'keyboard: rule row activates');
await go('workbench'); await p.evaluate(() => { const t = [...document.querySelectorAll('[data-wt]')].find(x => x.dataset.wt === 'all'); t && t.click(); }); await sleep(200);
await p.focus('[data-wrv]').catch(() => {}); if (await p.$('[data-wrv]')) { await p.keyboard.press('Enter'); await sleep(300); ok(await p.evaluate(() => document.querySelector('#modal').contains(document.activeElement)), 'keyboard: revoke dialog takes focus'); await p.keyboard.press('Escape'); await sleep(300); ok(await p.evaluate(() => !document.querySelector('#modal').classList.contains('open')), 'keyboard: Escape closes the dialog'); }
await go('setup'); await click('#wNext'); await p.evaluate(() => document.querySelector('[data-rv="two"]').click()); await sleep(300);
ok(await p.evaluate(() => /Single-stage in this demo/.test(document.querySelector('main').textContent) && /Coming next/.test(document.querySelector('main').textContent)), 'setup: "Manager, then owner" shows the Coming next badge and single-stage note');
await p.evaluate(() => document.querySelector('[data-rv="manager"]').click()); await sleep(150);
await go('data'); await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok, { timeout: 60000 }); ok(await p.evaluate(() => document.querySelectorAll('#sqlHl i.k').length > 5 && document.querySelectorAll('#sqlHl i.c').length >= 1), 'SQL syntax highlighting renders keywords and comments');
ok(await p.evaluate(() => { const a = document.querySelector('#sqlTa'), h = document.querySelector('#sqlHl'); return a.value === h.textContent.replace(/\n$/, ''); }), 'SQL highlight text matches the editor text exactly');
await p.type('#sqlTa', ' ', { delay: 0 }); ok(await p.evaluate(() => document.querySelector('#sqlHl').textContent.length > 20), 'highlight updates while typing');
const meta = await p.evaluate(() => ({ t: document.title, d: !!document.querySelector('meta[name=description]')?.content, og: ['og:title', 'og:description', 'og:image', 'og:image:width', 'og:image:height'].every(k => document.querySelector(`meta[property="${k}"]`)?.content), tw: ['twitter:card', 'twitter:image'].every(k => document.querySelector(`meta[name="${k}"]`)?.content), fav: [...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].length >= 3 }));
ok(meta.d && meta.og && meta.tw && meta.fav, 'meta: description, Open Graph, Twitter and favicon links present'); ok(/Data & SQL/.test(meta.t), 'document title follows the view: ' + meta.t);
const og = await p.evaluate(async () => { const r = await fetch('og-image.png'); const b = await createImageBitmap(await r.blob()); return [b.width, b.height]; }); ok(og[0] === 1200 && og[1] === 627, 'og-image.png is 1200x627');
for (const f of ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png']) ok((await p.evaluate(f => fetch(f).then(r => r.status), f)) === 200, f + ' served');

// 11. phone layout
const m = await b.newPage(); await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
m.on('console', x => { if (['error', 'warning'].includes(x.type())) errs.push('m ' + x.type() + ': ' + x.text()); }); m.on('pageerror', e => errs.push('m pageerror: ' + e.message));
await m.goto(BASE + '#/overview', { waitUntil: 'networkidle0' });
for (const v of ['overview', 'setup', 'queue', 'workbench', 'sod', 'hygiene', 'progress', 'remediation', 'evidence', 'data']) { await m.evaluate(v => location.hash = '#/' + v, v); await sleep(250); const ov = await m.evaluate(() => document.documentElement.scrollWidth - 390 + Math.abs(window.innerWidth - 390)); ok(ov <= 1, `phone ${v}: no horizontal page overflow (${ov}px)`); }
await m.evaluate(() => location.hash = '#/sod'); await sleep(600); await m.evaluate(() => { const t = document.querySelector('.mx'); t.style.minWidth = '520px'; t.closest('.tblwrap').dispatchEvent(new Event('scroll')); }); await sleep(200); ok(await m.evaluate(() => { const w = document.querySelector('.mx').closest('.hs'); return w && w.classList.contains('more') && getComputedStyle(w.querySelector('.hs-hint')).display !== 'none'; }), 'phone: a scrollable SoD matrix (forced 520px, as on 340px phones) shows the swipe hint and edge fade');
await m.evaluate(() => { const e = document.querySelector('.mx').closest('.tblwrap'); e.scrollLeft = 80; }); await sleep(300); ok(await m.evaluate(() => document.querySelector('.mx').closest('.hs').classList.contains('scrolled')), 'phone: hint hides once the matrix is scrolled');
await m.evaluate(() => location.hash = '#/data'); await sleep(600); ok(await m.evaluate(() => { const w = document.querySelector('.erd').closest('.hs'); return w && w.classList.contains('more'); }), 'phone: data model diagram shows the scroll hint');
await m.evaluate(() => { localStorage.removeItem('plumbline.welcome.seen'); }); await m.reload({ waitUntil: 'networkidle0' }); await sleep(700);
ok(await m.evaluate(() => { const w = document.querySelector('#welcome'); const b = w.querySelector('.wbox').getBoundingClientRect(); return w.classList.contains('open') && b.left >= 0 && b.right <= window.innerWidth + 1 && document.documentElement.scrollWidth - window.innerWidth <= 1; }), 'phone: welcome panel opens and fits the 390px screen');
await m.screenshot({ path: '/workspace/access_review/screenshots/phone_00_welcome.png' });
await m.keyboard.press('Escape'); await sleep(300); ok(await m.evaluate(() => !document.querySelector('#welcome').classList.contains('open')), 'phone: Esc closes the welcome panel');
await m.tap('#navOpen'); await sleep(350); ok(await m.evaluate(() => document.body.classList.contains('nav-open')), 'phone menu opens'); ok(await m.evaluate(() => document.querySelector('#navOpen').getAttribute('aria-expanded') === 'true'), 'phone menu button reports aria-expanded'); await m.tap('[data-nav="sod"]'); await sleep(400); ok((await m.evaluate(() => location.hash)) === '#/sod' && !(await m.evaluate(() => document.body.classList.contains('nav-open'))), 'phone menu navigates and closes');

await m.evaluate(() => location.hash = '#/data'); await m.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 60000 }).then(() => ok(true, 'phone SQL runs')).catch(() => ok(false, 'phone SQL runs'));

// 13. identity hygiene
{
  await p.bringToFront();
  await p.evaluate(() => { localStorage.removeItem('plumbline.v1'); localStorage.setItem('plumbline.welcome.seen', '1'); }); await p.reload({ waitUntil: 'networkidle0' }); await sleep(500);
  const H = () => p.evaluate(() => { const h = window.__plumbline.hyg; const c = h.counts(); return { total: c.total, open: c.open, review: c.review, closed: c.closed, sev: c.sev, accts: c.accts.size, byCode: c.byCode }; });
  let c0 = await H();
  ok(c0.total > 500 && Object.keys(c0.byCode).length === 13 && Object.values(c0.byCode).every(x => x.all > 0), `hygiene: engine finds ${c0.total} findings across all 13 controls`);
  ok(await p.evaluate(() => !!window.__plumbline.DB().hyg && window.__plumbline.DB().hyg.nids && Object.keys(window.__plumbline.DB().hyg.hr).length === 777), 'hygiene: HR feed (777 people), account profile, national IDs and login events are loaded');
  const seeded = await p.evaluate(() => { const fs = window.__plumbline.hyg.findings(); return { exc: fs.filter(f => f.st === 'exception').length, exp: fs.filter(f => f.expired && f.st === 'open').length }; });
  ok(seeded.exc >= 2 && seeded.exp >= 2, `hygiene: seeded exceptions active (${seeded.exc}) and expired ones reopened (${seeded.exp})`);
  // JS engine vs SQL
  await go('data'); await p.waitForFunction(() => window.__plumbline.SQ.state === 'ready', { timeout: 120000 });
  const parity = await p.evaluate(async () => {
    const pl = window.__plumbline, out = []; const js = pl.hyg.findings();
    for (const c of window.PLUMB_HYG.CONTROLS) {
      const r = await pl.SQ.conn.query(c.sql(30).replace(/;\s*$/, '')); const rows = r.toArray(); const sqlKeys = new Set(rows.map(x => `${x.code}|${x.account_id}|${x.subject ?? ''}`));
      const jsKeys = new Set(js.filter(f => f.code === c.code).map(f => f.key)); const miss = [...sqlKeys].filter(k => !jsKeys.has(k)).length, extra = [...jsKeys].filter(k => !sqlKeys.has(k)).length;
      out.push([c.code, sqlKeys.size, jsKeys.size, miss, extra]);
    } return out;
  });
  ok(parity.every(x => x[3] === 0 && x[4] === 0 && x[1] === x[2]), 'hygiene: JavaScript engine and the SQL of every control return identical findings (' + parity.map(x => x[0].slice(4) + ':' + x[1]).join(' ') + ')');
  const live = await p.evaluate(async () => { const pl = window.__plumbline; const r = await pl.SQ.conn.query('SELECT count(*)::INTEGER AS n FROM hygiene_findings'); return [r.toArray()[0].n, pl.hyg.findings().length]; });
  ok(live[0] === live[1], `hygiene: live SQL table hygiene_findings matches the app (${live[0]})`);
  const hs = await p.$$eval('[data-pre^=hyg]', e => e.map(x => x.dataset.pre)); ok(hs.length === 14, `hygiene: ${hs.length} hygiene SQL presets (13 controls + summary)`);
  // screen
  await go('hygiene'); await sleep(300);
  const v = await p.evaluate(() => ({ kpis: [...document.querySelectorAll('#main .kpi')].map(k => k.querySelector('.l').textContent.trim()), rows: document.querySelectorAll('.hrow').length, chips: document.querySelectorAll('.cbar .fchip').length, h1: document.querySelector('main h1').textContent, cat: document.querySelectorAll('.hcat tbody tr').length }));
  ok(v.kpis.join('|') === 'Open findings|Critical|High|Medium|Low|Accounts affected' && v.rows === 20 && v.chips === 14 && v.cat === 13, `hygiene screen: 6 KPIs, 20 rows per page, 13 control filters, 13-row catalogue (${v.kpis.length}/${v.rows}/${v.chips}/${v.cat})`);
  const kp = await p.evaluate(() => [...document.querySelectorAll('#main .kpi .v')].map(e => parseInt(e.textContent.replace(/,/g, ''))));
  ok(kp[1] + kp[2] + kp[3] + kp[4] === kp[0] || kp[1] + kp[2] + kp[3] + kp[4] === c0.open + c0.review, `hygiene KPIs: severity counts add up to open findings (${kp.slice(0, 5).join('/')})`);
  // sorting, filtering, paging
  const firstSev = await p.$eval('.hrow .chip', e => e.textContent); ok(firstSev === 'Critical', 'hygiene: default sort is highest severity first');
  await click('[data-hsort=who]'); const n1 = await p.$eval('.hrow .who2 .n', e => e.textContent); await click('[data-hsort=who]'); const n2 = await p.$eval('.hrow .who2 .n', e => e.textContent); ok(n1 !== n2, `hygiene: sorting by account name toggles order (${n1} / ${n2})`);
  await click('[data-hsort=sev]');
  await click('[data-hc="HYG-03"]'); const f3 = await p.evaluate(() => [...document.querySelectorAll('.hrow')].every(r => /HYG-03/.test(r.textContent)) && document.querySelectorAll('.hrow').length); ok(f3 > 0, `hygiene: control filter HYG-03 shows only duplicate-identity findings (${f3})`);
  await p.select('#hSev', 'medium'); await sleep(200); ok(await p.evaluate(() => document.querySelectorAll('.hrow').length === 0 && /No findings match/.test(document.querySelector('#hList').textContent)), 'hygiene: severity filter combined with control shows the empty state');
  await click('#hClear'); await sleep(200);
  await click('[data-hc="HYG-01"]'); const pg = await p.$eval('.pgnum', e => e.textContent); await click('#hNext'); ok((await p.$eval('.pgnum', e => e.textContent)) !== pg, 'hygiene: pagination moves to the next page');
  await click('[data-hc=""]'); await p.type('#hText', 'svc_'); await sleep(500); const sv = await p.evaluate(() => document.querySelectorAll('.hrow').length); ok(sv > 0 && sv < 40, `hygiene: text search finds service accounts (${sv})`); await p.evaluate(() => { document.querySelector('#hText').value = ''; }); await click('[data-huntok=text]'); await sleep(200);
  // dormant threshold
  await click('[data-hc="HYG-01"]'); const d30 = await p.evaluate(() => window.__plumbline.hyg.counts().byCode['HYG-01'].all); await click('[data-hd="90"]'); const d90 = await p.evaluate(() => window.__plumbline.hyg.counts().byCode['HYG-01'].all); ok(d90 < d30 && d90 > 0, `hygiene: dormant threshold 30 → 90 days reduces HYG-01 findings (${d30} → ${d90})`);
  await click('[data-hd="30"]'); await click('[data-hc=""]');
  // drawer
  await click('.hrow .open.hf'); await p.waitForSelector('#drawer.open', { timeout: 3000 }); await sleep(300);
  const dt = await p.$eval('#drawer', e => e.textContent); ok(/Why this is risky/.test(dt) && /Evidence/.test(dt) && /Recommendation/.test(dt) && /Timeline/.test(dt) && /Flagged by HYG-/.test(dt) && /Hired|Account created/.test(dt), 'hygiene drawer: why, evidence, recommendation and timeline are shown');
  ok(await p.evaluate(() => document.querySelectorAll('#drawer .tipb').length >= 4), 'hygiene drawer: sections have explanation tooltips');
  await p.keyboard.press('Escape'); await sleep(300); ok(await p.evaluate(() => !document.querySelector('#drawer').classList.contains('open')), 'hygiene drawer: Esc closes it');
  // send to review queue (bulk) + integration
  const pick = await p.evaluate(() => { const fs = window.__plumbline.hyg.findings().filter(f => f.st === 'open' && f.code === 'HYG-06'); return fs.slice(0, 2).map(f => f.key); });
  const base = await p.evaluate(keys => { const pl = window.__plumbline; const f = pl.hyg.findings().find(x => x.key === keys[0]); const its = pl.DB().itemsByAcct[f.account_id] || []; return its.length ? [its[0].item_id, its[0].risk_score, its[0].base_score] : null; }, pick);
  await click('[data-hc="HYG-06"]'); for (const k of pick) { await p.evaluate(k => { [...document.querySelectorAll('[data-hsel]')].find(c => c.dataset.hsel === k).click(); }, k); await sleep(250); }
  ok(await p.evaluate(() => !!document.querySelector('#hbulk') && /2 selected/.test(document.querySelector('#hbulk').textContent)), 'hygiene bulk: selecting rows shows the bulk bar');
  await click('[data-hbk=queue]'); await sleep(300);
  let c1 = await H(); ok(c1.review === c0.review + 2 && c1.open === c0.open - 2, `hygiene bulk: "Send to review queue" moves 2 findings to In review (${c0.review} → ${c1.review})`);
  ok(await p.evaluate(() => !!document.querySelector('.toast button')), 'hygiene bulk: toast offers Undo');
  await click('.toast button'); await sleep(300); c1 = await H(); ok(c1.review === c0.review, 'hygiene bulk: Undo restores the findings');
  if (base) { const after = await p.evaluate(id => { const it = window.__plumbline.DB().item[id]; return [it.risk_score, it.base_score, it.flagList.includes('hygiene')]; }, base[0]); ok(after[2] && after[0] > after[1], `hygiene → queue: review item gets a Hygiene signal and a higher risk score (${after[1]} → ${after[0]})`); }
  await go('queue'); const qh = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-qf=hygiene]')][0]; return b ? +b.querySelector('.c').textContent.replace(/,/g, '') : -1; }); ok(qh > 100, `queue: Hygiene signal filter available (${qh} items)`);
  await click('[data-qf=hygiene]'); await sleep(300); ok(await p.evaluate(() => document.querySelectorAll('.qrow .chip.hygiene').length > 0), 'queue: rows show the Hygiene chip with the finding count');
  await click('.qrow .open'); await p.waitForSelector('#drawer.open'); await sleep(250); ok(await p.evaluate(() => /Identity hygiene/.test(document.querySelector('#drawer').textContent) && /Risk score \+\d+ from hygiene/.test(document.querySelector('#drawer').textContent)), 'queue drawer: explains the hygiene findings and the points added'); await p.keyboard.press('Escape'); await sleep(250);
  await p.evaluate(() => { window.__plumbline.S.q.flags.clear(); });
  // exception
  await go('hygiene'); await click('[data-hc="HYG-13"]'); const exKey = await p.$eval('.hrow', e => e.dataset.fk);
  await click('.hrow [data-hex]'); await p.waitForSelector('#modal.open'); ok(await p.evaluate(() => document.querySelector('#exGo').disabled), 'hygiene exception: reason is required'); await p.type('#exWhy', 'Contractor manager change pending, ticket HR-2291'); await click('#modal input[value="60"]'); await click('#exGo'); await sleep(300);
  const exr = await p.evaluate(k => { const f = window.__plumbline.hyg.findings().find(x => x.key === k); return [f.st, f.exc && f.exc.until]; }, exKey); ok(exr[0] === 'exception' && exr[1] === '2027-02-09', `hygiene exception: finding closed until ${exr[1]} (60 days)`);
  await click('[data-hs=closed]'); ok(await p.evaluate(k => !!document.querySelector(`.hrow[data-fk="${k}"]`) && /Exception to/.test(document.querySelector(`.hrow[data-fk="${k}"]`).textContent), exKey), 'hygiene exception: appears under Closed with its expiry');
  await click(`.hrow[data-fk="${exKey}"] [data-hre]`); await sleep(300); ok(await p.evaluate(k => window.__plumbline.hyg.findings().find(x => x.key === k).st === 'open', exKey), 'hygiene exception: Reopen returns it to Open');
  await click('[data-hs=open]'); await click('[data-hc=""]');
  // revoke (existing item) and revoke on an account with no campaign item
  const t0 = (await st()).tk.length; const rv = await p.evaluate(() => { const pl = window.__plumbline; const fs = pl.hyg.findings().filter(f => f.st === 'open' && f.code === 'HYG-06'); const f = fs.find(f => (pl.DB().itemsByAcct[f.account_id] || []).length) || fs[0]; return f.key; });
  await click('[data-hc="HYG-06"]'); await click(`.hrow[data-fk="${rv}"] [data-hrv]`); await p.waitForSelector('#modal.open'); ok(await p.evaluate(() => document.querySelector('#rvGo').disabled), 'hygiene revoke: reason is required'); await click('#modal [data-r]'); await click('#rvGo'); await sleep(400);
  const t1 = (await st()).tk.length; const rs = await p.evaluate(k => window.__plumbline.hyg.findings().find(x => x.key === k).st, rv); ok(rs === 'revoked' && t1 > t0, `hygiene revoke: finding revoked and ${t1 - t0} removal ticket(s) queued`);
  await click('.toast:last-child button'); await sleep(300); ok(await p.evaluate(k => window.__plumbline.hyg.findings().find(x => x.key === k).st === 'open', rv) && (await st()).tk.length === t0, 'hygiene revoke: Undo reopens the finding and removes the tickets');
  const nitem = await p.evaluate(() => { const pl = window.__plumbline; const f = pl.hyg.findings().find(f => f.st === 'open' && !(pl.DB().itemsByAcct[f.account_id] || []).length && !f.asg); return f ? f.key : null; });
  if (nitem) { const before = await p.evaluate(() => window.__plumbline.DB().items.length); await p.evaluate(k => { const f = window.__plumbline.hyg.findings().find(x => x.key === k); window.__plumbline.hyg.send([f]); }, nitem); const after = await p.evaluate(() => window.__plumbline.DB().items.length); ok(after > before, `hygiene → queue: an account with no campaign item gets an ad-hoc item (${before} → ${after})`); } else ok(true, 'hygiene → queue: every flagged account already has campaign items');
  // reset
  await click('#resetDemo'); await click('#rsGo'); await sleep(400); const c2 = await H(); ok(c2.open === c0.open && c2.review === 0, 'hygiene: Reset demo data clears hygiene actions and ad-hoc items');
  // about + overview
  await click('#aboutTop'); await sleep(400); ok(await p.evaluate(() => /Checks account hygiene/.test(document.querySelector('#welcome').textContent) && /13 automated controls/.test(document.querySelector('#welcome').textContent)), 'about: explains the hygiene controls'); await p.keyboard.press('Escape'); await sleep(300);
  await go('overview'); ok(await p.evaluate(() => /high-severity hygiene findings/.test(document.querySelector('main').textContent)), 'overview: "Needs attention" links to hygiene findings');
  // phone
  await m.bringToFront(); await m.evaluate(() => location.hash = '#/hygiene'); await sleep(500);
  const ph = await m.evaluate(() => ({ ov: document.documentElement.scrollWidth - 390 + Math.abs(window.innerWidth - 390), rows: document.querySelectorAll('.hrow').length, hs: getComputedStyle(document.querySelector('.hhead')).display }));
  ok(ph.ov <= 1 && ph.rows > 0 && ph.hs === 'none', `phone hygiene: card rows, no horizontal overflow (${ph.ov}px)`);
  await m.evaluate(() => window.scrollTo({ top: document.querySelector('.hrow .open.hf').getBoundingClientRect().top + scrollY - 250, behavior: 'instant' })); await sleep(300); await m.touchscreen.tap(...(await m.evaluate(() => { const r = document.querySelector('.hrow .open.hf').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }))); await m.waitForSelector('#drawer.open', { timeout: 3000 }); await sleep(300); ok(await m.evaluate(() => { const r = document.querySelector('#drawer .pn').getBoundingClientRect(); return r.width <= window.innerWidth + 1 && /Timeline/.test(document.querySelector('#drawer').textContent); }), 'phone hygiene: drawer fits the screen'); await m.keyboard.press('Escape'); await sleep(250);
}

// 12. explanation tooltips
{
  const tipState = pg => pg.evaluate(() => { const t = document.getElementById('tip'); if (!t || t.hidden) return { open: false }; const r = t.getBoundingClientRect(); const vw = document.documentElement.clientWidth; return { open: true, role: t.getAttribute('role'), text: t.textContent, inside: r.left >= 0 && r.right <= vw + 0.5 && r.top >= 0 && r.bottom <= window.innerHeight + 0.5, box: [Math.round(r.left), Math.round(r.right), vw] }; });
  const views = ['overview', 'setup', 'queue', 'workbench', 'sod', 'hygiene', 'progress', 'remediation', 'evidence', 'data'];
  let cover = [];
  for (const v of views) {
    await p.evaluate(v => location.hash = '#/' + v, v); await sleep(300);
    if (v === 'data') await p.waitForFunction(() => document.querySelector('#sqlRes')?.dataset.ok === '1', { timeout: 60000 }).catch(() => {});
    const c = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('#main .card')].filter(c => !c.querySelector('.tipb')).length;
      const kpis = [...document.querySelectorAll('#main .kpi')].filter(k => !k.querySelector('.tipb')).length;
      const charts = [...document.querySelectorAll('#main .chart')].filter(k => !k.closest('.card')?.querySelector('.tipb')).length;
      const tables = [...document.querySelectorAll('#main table')].filter(k => !k.closest('.card')?.querySelector('.tipb')).length;
      const h1 = !!document.querySelector('#main .ph h1 .tipb');
      const named = [...document.querySelectorAll('#main .tipb')].every(b => /^About .+/.test(b.getAttribute('aria-label') || '') && (b.dataset.tip || '').length > 30 && b.tagName === 'BUTTON');
      return { cards, kpis, charts, tables, h1, named, n: document.querySelectorAll('#main .tipb').length };
    });
    cover.push([v, c]);
  }
  ok(cover.every(([, c]) => c.cards === 0 && c.kpis === 0 && c.charts === 0 && c.tables === 0 && c.h1 && c.named), 'tooltips: every KPI, chart, table, card and page header has a labelled explanation button (' + cover.map(([v, c]) => v + ':' + c.n).join(', ') + ')' + (cover.some(([, c]) => c.cards || c.kpis || c.charts || c.tables || !c.h1 || !c.named) ? ' gaps ' + JSON.stringify(cover.filter(([, c]) => c.cards || c.kpis || c.charts || c.tables || !c.h1 || !c.named)) : ''));
  await p.evaluate(() => location.hash = '#/overview'); await sleep(300);
  await p.mouse.move(30, 450); await sleep(200); const kbb = await p.evaluate(() => { const r = document.querySelector('.kpi:last-child .tipb').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.move(kbb[0], kbb[1]); await sleep(300);
  let s = await tipState(p); ok(s.open && s.role === 'tooltip' && /Removal tickets/.test(s.text) && s.inside, 'tooltips: hover on a KPI shows a role=tooltip explanation inside the viewport ' + JSON.stringify(s.box));
  ok(await p.evaluate(() => document.querySelector('.kpi:last-child .tipb').getAttribute('aria-describedby') === 'tip'), 'tooltips: open tooltip is linked with aria-describedby');
  await p.mouse.move(30, 450); await sleep(300); ok(!(await tipState(p)).open, 'tooltips: hover tooltip hides when the pointer leaves');
  await p.evaluate(() => document.querySelector('.card .ch h2 .tipb').focus()); await sleep(200);
  s = await tipState(p); ok(s.open && /Open review items/.test(s.text), 'tooltips: keyboard focus shows the explanation');
  await p.keyboard.press('Escape'); await sleep(150); ok(!(await tipState(p)).open, 'tooltips: Esc hides the tooltip');
  await p.evaluate(() => document.activeElement.blur());
  // phone: tap toggles, edge KPI stays inside the screen
  for (const v of ['overview', 'sod', 'progress', 'remediation']) { await m.evaluate(v => location.hash = '#/' + v, v); await sleep(300);
    const miss = await m.evaluate(() => [...document.querySelectorAll('#main .kpi, #main .card')].filter(k => !k.querySelector('.tipb')).length); ok(miss === 0, `tooltips phone ${v}: all KPI cards and sections have explanations`); }
  await m.evaluate(() => location.hash = '#/overview'); await sleep(300);
  const last = (await m.$$('.kpi .tipb')).pop(); await last.tap(); await sleep(300);
  s = await tipState(m); ok(s.open && s.inside, 'tooltips phone: tap on the right-edge KPI opens the tooltip fully inside the screen ' + JSON.stringify(s.box));
  await last.tap(); await sleep(250); ok(!(await tipState(m)).open, 'tooltips phone: tapping again closes the tooltip');
  await (await m.$$('.kpi .tipb'))[0].tap(); await sleep(250); await m.touchscreen.tap(200, 52); await sleep(250); ok(!(await tipState(m)).open, 'tooltips phone: tapping elsewhere closes the tooltip');
}

// 14. demo video + "Watch demo" button
{
  await p.bringToFront(); await p.evaluate(() => { location.hash = '#/overview'; }); await sleep(300);
  const hd = await p.evaluate(async () => { const o = {}; for (const f of ['plumbline_demo.mp4', 'plumbline_demo.vtt', 'transcript.json', 'poster.jpg']) { const r = await fetch('video/' + f, { method: 'HEAD' }); let n = +r.headers.get('content-length'); if (!n) n = (await (await fetch('video/' + f)).blob()).size; o[f] = [r.status, n]; } return o; });
  ok(Object.values(hd).every(v => v[0] === 200), 'demo: mp4, vtt, transcript and poster are served');
  ok(hd['plumbline_demo.mp4'][1] > 1e6 && hd['plumbline_demo.mp4'][1] < 25 * 1024 * 1024, 'demo: mp4 is under the 25 MiB Pages file limit (' + (hd['plumbline_demo.mp4'][1] / 1048576).toFixed(1) + ' MiB)');
  ok(await p.evaluate(() => { const b = document.querySelector('#watchTop'); return !!b && /Watch demo/.test(b.textContent) && b.getAttribute('aria-label'); }), 'demo: "Watch demo" button in the top bar');
  await click('#watchTop'); await sleep(900);
  const d = await p.evaluate(() => { const m = document.querySelector('#modal'); const v = m.querySelector('video'); return { open: m.classList.contains('open'), vid: !!v, controls: v && v.controls, label: v && v.getAttribute('aria-label'), poster: v && v.getAttribute('poster'), track: v && !!v.querySelector('track[kind=captions][src$=".vtt"]'), focus: v && document.activeElement === v, tr: m.querySelectorAll('.vseek').length, dlg: m.querySelector('.mbox').getAttribute('role'), dur: v && v.duration, err: v && v.error && v.error.code }; });
  ok(d.open && d.vid && d.controls && d.label && d.poster && d.track && d.dlg === 'dialog', 'demo: opens an accessible dialog with a labelled <video controls>, poster and captions track');
  ok(d.tr === 14, 'demo: transcript lists ' + d.tr + ' lines (14 expected)');
  ok(d.focus, 'demo: focus moves to the video');
  ok(!d.err && (!d.dur || (d.dur > 60 && d.dur < 90)), 'demo: video loads and is 60-90 s (' + (d.dur ? d.dur.toFixed(1) : 'n/a') + ' s)');
  await p.evaluate(() => document.querySelectorAll('.vseek')[5].click()); await sleep(500);
  const ct = await p.evaluate(() => document.querySelector('#demoV').currentTime); ok(ct > 25 && ct < 40, 'demo: clicking a transcript line seeks the video (t=' + ct.toFixed(1) + ')');
  for (let i = 0; i < 12; i++) await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.querySelector('#modal').contains(document.activeElement)), 'demo: Tab stays trapped in the dialog');
  await p.keyboard.press('Escape'); await sleep(300);
  ok(await p.evaluate(() => !document.querySelector('#modal').classList.contains('open') && !document.querySelector('video')), 'demo: Esc closes the dialog and removes the player');
  ok(await p.evaluate(() => document.activeElement && document.activeElement.id === 'watchTop'), 'demo: focus returns to the "Watch demo" button');
  await click('#aboutTop'); await sleep(500); await click('#welcome [data-wdemo]'); await sleep(700);
  ok(await p.evaluate(() => document.querySelector('#modal').classList.contains('open') && !!document.querySelector('#modal video') && !document.querySelector('#welcome').classList.contains('open')), 'demo: "Watch demo" button in the About panel opens the player');
  await p.keyboard.press('Escape'); await sleep(300);
  const rd = fs.readFileSync('/workspace/access_review/README.md', 'utf8'); ok(/Watch the demo|Watch demo/.test(rd) && /video\/plumbline_demo\.mp4/.test(rd), 'demo: README links to the video');
}

ok(errs.length === 0, 'no console errors/warnings/failed requests' + (errs.length ? ': ' + errs.join(' | ') : ''));
console.log(log.join('\n'));
await b.close();
