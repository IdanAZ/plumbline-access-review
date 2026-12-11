/* Plumbline · Access Review & SoD Analytics
   Static single-page app. Synthetic data for a fictional company. Decisions live in localStorage. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n).toLocaleString('en-US');
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
const STORE = 'plumbline.v1';
const NOW_DAY = '2026-12-11';
const NOW_TS = '2026-12-11 12:00:00';
const ICON = {
  overview: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM13 3v6h8V3zM3 21h8v-6H3z"/>',
  setup: '<path d="M12 3v3M12 18v3M4.2 7.5l2.6 1.5M17.2 15l2.6 1.5M4.2 16.5l2.6-1.5M17.2 9l2.6-1.5"/><circle cx="12" cy="12" r="3.5"/>',
  queue: '<path d="M4 6h16M4 12h10M4 18h6"/><path d="M17 15l3 3-3 3"/>',
  workbench: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l2 2 4-4M7 15h10"/>',
  sod: '<path d="M7 3v18M17 3v18"/><path d="M3 8h8M13 16h8"/>',
  progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  remediation: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  evidence: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 14l2 2 4-4"/>',
  data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', fwd: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', dl: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>',
  play: '<path d="M7 5l12 7-12 7z"/>', alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.5v.1"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', shield: '<path d="M12 3l7 3v5c0 4.6-3 8.2-7 10-4-1.8-7-5.4-7-10V6z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>'
};
const ic = (k, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICON[k]}</svg>`;
const VIEWS = [
  ['overview', 'Overview', 'Campaign'], ['setup', 'Campaign setup', 'Campaign'],
  ['queue', 'Review queue', 'Review'], ['workbench', 'My reviews', 'Review'], ['sod', 'SoD analysis', 'Review'],
  ['progress', 'Progress & SLA', 'Assurance'], ['remediation', 'Remediation', 'Assurance'], ['evidence', 'Evidence pack', 'Assurance'],
  ['data', 'Data & SQL', 'Platform']
];
const FLAG = { privileged: 'Privileged', dormant: 'Dormant', orphan: 'Orphan', leaver: 'Leaver', sod: 'SoD', outlier: 'Peer outlier', service: 'Service acct' };
const FLAG_WHY = {
  privileged: 'Admin-level or highest-risk permission.', dormant: 'Not used in the last 90 days.', orphan: 'Account has no matching person in HR.',
  leaver: 'Person has left, but the account is still enabled.', sod: 'Combined with another permission this person holds, it breaks a segregation-of-duties rule.',
  outlier: 'Fewer than 8% of teammates have this permission.', service: 'Non-human service account, reviewed by the application owner.'
};
const REASONS = ['No longer needed for the role', 'Moved to another team', 'Unused for more than 90 days', 'Person has left', 'Account not recognised', 'Breaks segregation of duties'];

/* ---------------- data ---------------- */
let DB = null; // indexed data
const S = { view: 'overview', reviewer: null, q: { flags: new Set(), band: '', app: '', status: 'open', text: '', page: 1, size: 40, sort: 'risk', dir: 'desc' }, wb: { tab: 'todo', sel: new Set() }, qsel: new Set(), setup: null, sod: { rule: null }, sql: {}, rem: { filter: 'active' } };
let L = { dec: {}, rem: {}, sign: {}, mitig: {}, ruleOff: {}, camps: [], hist: [], exports: [] };
function loadLocal() { try { const j = JSON.parse(localStorage.getItem(STORE) || 'null'); if (j) L = Object.assign(L, j); } catch (e) { } }
function saveLocal() { try { localStorage.setItem(STORE, JSON.stringify(L)); } catch (e) { } DB.ver++; }
const rows = t => t.rows.map(r => Object.fromEntries(t.cols.map((c, i) => [c, r[i]])));

async function loadData() {
  const b = await (await fetch('data/bundle.json?v=1')).json();
  const D = { meta: b.meta, ver: 1 };
  for (const k of ['identities', 'apps', 'entitlements', 'accounts', 'assignments', 'sod', 'campaigns', 'items', 'decisions', 'remediation']) D[k] = rows(b[k]);
  D.idn = Object.fromEntries(D.identities.map(x => [x.identity_id, x]));
  D.app = Object.fromEntries(D.apps.map(x => [x.app_id, x]));
  D.ent = Object.fromEntries(D.entitlements.map(x => [x.entitlement_id, x]));
  D.acc = Object.fromEntries(D.accounts.map(x => [x.account_id, x]));
  D.asg = Object.fromEntries(D.assignments.map(x => [x.assignment_id, x]));
  D.item = {}; D.items.forEach(it => { it.flagList = it.flags ? it.flags.split('|') : []; it.sodList = it.sod_rules ? it.sod_rules.split('|') : []; it.risk_score = +it.risk_score; it.peer_count = +it.peer_count; it.peer_total = +it.peer_total; D.item[it.item_id] = it; });
  D.seedDec = Object.fromEntries(D.decisions.map(d => [d.item_id, d]));
  D.seedRem = Object.fromEntries(D.remediation.map(r => [r.item_id, r]));
  D.team = {}; D.identities.forEach(p => { (D.team[p.team] = D.team[p.team] || []).push(p); });
  D.reports = {}; D.identities.forEach(p => { if (p.manager_id) (D.reports[p.manager_id] = D.reports[p.manager_id] || []).push(p); });
  // held entitlements per identity (enabled accounts)
  D.held = {}; D.asgByIdEnt = {};
  D.assignments.forEach(a => { const ac = D.acc[a.account_id]; if (!ac.identity_id || ac.status !== 'Enabled') return; (D.held[ac.identity_id] = D.held[ac.identity_id] || new Set()).add(a.entitlement_id); D.asgByIdEnt[ac.identity_id + '|' + a.entitlement_id] = a; });
  D.itemByAsg = Object.fromEntries(D.items.map(it => [it.assignment_id, it]));
  D.camp = D.campaigns.find(c => c.campaign_id === b.meta.campaign);
  return D;
}

/* ---------------- decision model ---------------- */
function dec(id) { return L.dec[id] || DB.seedDec[id] || null; }
function isDone(id) { const d = dec(id); return !!d && (d.decision === 'approve' || d.decision === 'revoke'); }
function revOf(it) { const d = dec(it.item_id); return d && d.decision === 'delegate' && d.delegate_to ? d.delegate_to : it.reviewer_id; }
function statusOf(it) { const d = dec(it.item_id); return d ? d.decision : 'open'; }
function overdue(it) { return !isDone(it.item_id) && it.due_at < NOW_TS; }
function nowTs() { const t = new Date(); return `${NOW_DAY} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`; }
function actor() { return S.view === 'workbench' ? S.reviewer : DB.admin; }
function decide(ids, decision, extra = {}) {
  const by = extra.by || actor(); const at = nowTs(); let n = 0;
  ids.forEach(id => {
    const it = DB.item[id]; if (!it) return;
    const prev = dec(id);
    const rec = { item_id: id, decision, decided_by: by, decided_at: at, comment: extra.comment || '', delegate_to: decision === 'delegate' ? extra.to : '' };
    if (prev && prev.decision === 'delegate' && decision !== 'delegate') rec.delegated_from = prev.decided_by;
    if (extra.onBehalf && revOf(it) !== by) rec.on_behalf_of = revOf(it);
    L.dec[id] = rec; n++;
    L.hist.push({ at, by, item_id: id, action: decision, comment: rec.comment, to: rec.delegate_to || undefined });
    if (decision === 'revoke' && !DB.seedRem[id] && !L.rem[id]) L.rem[id] = { ticket_id: 'REM-' + (5000 + parseInt(id.slice(3), 10)), item_id: id, status: 'Queued', opened_at: '', sla_due: addDays(at, 5), closed_at: '' };
  });
  saveLocal();
  return n;
}
function undo(id) { delete L.dec[id]; if (L.rem[id] && L.rem[id].status === 'Queued' && !DB.seedRem[id]) delete L.rem[id]; L.hist.push({ at: nowTs(), by: actor(), item_id: id, action: 'undo' }); saveLocal(); }
function addDays(ts, d) { const t = new Date(ts.replace(' ', 'T')); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10) + ' ' + ts.slice(11); }
function tickets() {
  const out = [];
  DB.items.forEach(it => {
    const d = dec(it.item_id); if (!d || d.decision !== 'revoke') return;
    const t = Object.assign({}, DB.seedRem[it.item_id] || {}, L.rem[it.item_id] || {});
    if (!t.ticket_id) return; t.decided_at = d.decided_at; t.decided_by = d.decided_by; out.push(t);
  });
  return out;
}
function breached(t) { return t.status !== 'Verified' && t.status !== 'Removed' && t.sla_due < NOW_TS; }

/* stats over the active campaign */
function stats() {
  const its = DB.items; let done = 0, ap = 0, rv = 0, dl = 0, od = 0;
  its.forEach(it => { const s = statusOf(it); if (s === 'approve') { ap++; done++; } else if (s === 'revoke') { rv++; done++; } else { if (s === 'delegate') dl++; if (it.due_at < NOW_TS) od++; } });
  const tk = tickets(); const remOpen = tk.filter(t => t.status !== 'Verified').length; const remBr = tk.filter(breached).length;
  const sv = sodViolations(); const sodOpen = sv.filter(v => v.state === 'open').length;
  return { total: its.length, done, ap, rv, dl, od, open: its.length - done, tk, remOpen, remBr, sodOpen, sodAll: sv.length, pctDone: pct(done, its.length) };
}
function reviewerStats() {
  const m = {};
  DB.items.forEach(it => {
    const r = revOf(it); const o = m[r] = m[r] || { id: r, items: 0, done: 0, od: 0, due: it.due_at, rv: 0 };
    o.items++; if (isDone(it.item_id)) { o.done++; if (statusOf(it) === 'revoke') o.rv++; } else if (it.due_at < NOW_TS) o.od++;
    if (it.due_at < o.due) o.due = it.due_at;
  });
  return Object.values(m).map(o => { o.pct = pct(o.done, o.items); o.signed = !!L.sign[o.id] || (o.done === o.items && !!DB.seedSigned?.[o.id]); o.state = o.done === o.items ? 'Complete' : o.od ? 'Overdue' : (o.due.slice(0, 10) <= '2026-12-13' && o.pct < 50) ? 'At risk' : 'On track'; return o; });
}

/* SoD violations computed live from held access and decisions */
function sodViolations() {
  const out = [];
  DB.sod.forEach(r => {
    if (L.ruleOff[r.rule_id]) return;
    for (const [iid, set] of Object.entries(DB.held)) {
      if (!set.has(r.entitlement_a) || !set.has(r.entitlement_b)) continue;
      const ia = DB.itemByAsg[DB.asgByIdEnt[iid + '|' + r.entitlement_a]?.assignment_id];
      const ib = DB.itemByAsg[DB.asgByIdEnt[iid + '|' + r.entitlement_b]?.assignment_id];
      const revoked = [ia, ib].some(x => x && statusOf(x) === 'revoke');
      const mit = L.mitig[r.rule_id + ':' + iid];
      out.push({ rule: r, iid, ia, ib, state: revoked ? 'resolved' : mit ? 'mitigated' : 'open', mit });
    }
  });
  return out;
}

/* ---------------- helpers: UI ---------------- */
const itemLbl = it => { const p = DB.idn[it.identity_id]; return `${DB.ent[it.entitlement_id].name} for ${p ? p.full_name : DB.acc[it.account_id].username}`; };
const initials = n => (n || '?').split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
const AVC = ["#5B3A63", "#4A5568", "#3E5468", "#5A4A42", "#4B5563", "#5C4B6B", "#455A55", "#5A4F63"];
function av(id, cls = '') { const p = DB.idn[id]; const n = p ? p.full_name : '?'; const c = p ? AVC[parseInt(id.slice(3), 10) % AVC.length] : "#5F6872"; return `<span class="av ${cls}" style="background:${c}">${p ? initials(n) : '—'}</span>`; }
const pname = id => DB.idn[id]?.full_name || '—';
function who(it) {
  const p = DB.idn[it.identity_id]; const ac = DB.acc[it.account_id];
  if (p) return `<div class="who2">${av(p.identity_id, 's')}<div style="min-width:0"><div class="n">${esc(p.full_name)}</div><div class="t">${esc(p.job_title)}${p.status !== 'Active' ? ` · <span class="${p.status === 'Terminated' ? 'bad-t' : 'amb-t'}">${p.status === 'Terminated' ? 'Left ' + fdate(p.termination_date) : p.status}</span>` : ''}</div></div></div>`;
  return `<div class="who2"><span class="av s o">${ac.account_type === 'Service' ? 'SV' : '?'}</span><div style="min-width:0"><div class="n mono">${esc(ac.username)}</div><div class="t">${ac.account_type === 'Service' ? 'Service account · owner review' : 'No matching person in HR'}</div></div></div>`;
}
function access(it) { const e = DB.ent[it.entitlement_id]; return `<div class="acc" style="min-width:0"><div class="n">${esc(e.name)}</div><div class="t">${esc(DB.app[it.app_id].name)}</div></div>`; }
function riskEl(it) { return `<span class="risk rb-${it.risk_band}" title="Risk score ${it.risk_score} · ${it.risk_band}">${it.risk_score}<i><b style="width:${it.risk_score}%"></b></i></span>`; }
function flagsEl(it, max = 4) { const f = it.flagList.filter(x => x !== 'service' || !it.flagList.includes('orphan')); return f.slice(0, max).map(x => `<span class="chip ${x}" title="${esc(FLAG_WHY[x])}">${FLAG[x]}</span>`).join('') + (f.length > max ? `<span class="chip plain">+${f.length - max}</span>` : ''); }
function stChip(it) {
  const d = dec(it.item_id); const s = d ? d.decision : 'open';
  if (s === 'open') return overdue(it) ? '<span class="chip overdue">Overdue</span>' : '<span class="chip st-open">Open</span>';
  if (s === 'delegate') return `<span class="chip st-delegate" title="Delegated to ${esc(pname(d.delegate_to))}">Delegated</span>`;
  return `<span class="chip st-${s}">${s === 'approve' ? 'Approved' : 'Revoked'}</span>`;
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fdate(s, yr) { if (!s) return '—'; const [y, m, d] = s.slice(0, 10).split('-'); return `${+d} ${MON[+m - 1]}${yr || y !== '2026' ? ' ' + y : ''}`; }
function fdt(s) { return s ? fdate(s) + ' · ' + s.slice(11, 16) : '—'; }
function daysAgo(s) { if (!s) return null; return Math.round((new Date(NOW_DAY) - new Date(s.slice(0, 10))) / 864e5); }
function dueTxt(it) { if (isDone(it.item_id)) return `<span class="dim small">${fdate(dec(it.item_id).decided_at)}</span>`; const d = Math.round((new Date(it.due_at.slice(0, 10)) - new Date(NOW_DAY)) / 864e5); return d < 0 ? `<span class="bad-t small">${-d}d late</span>` : d === 0 ? '<span class="amb-t small">Today</span>' : `<span class="small muted">in ${d}d</span>`; }
function toast(html, undoFn) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<span>${html}</span>` + (undoFn ? '<button>Undo</button>' : '');
  if (undoFn) t.querySelector('button').onclick = () => { undoFn(); t.remove(); };
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 4200);
}
function pageNav(view) {
  const i = VIEWS.findIndex(v => v[0] === view); const p = VIEWS[i - 1], n = VIEWS[i + 1];
  return `<div class="pnav">${p ? `<a href="#/${p[0]}" class="pv"><span>← Previous</span><b>${p[1]}</b></a>` : '<span></span>'}${n ? `<a href="#/${n[0]}" class="nx"><span>Next →</span><b>${n[1]}</b></a>` : `<a href="#/overview" class="nx"><span>Back to start →</span><b>Overview</b></a>`}</div><div class="foot">Plumbline is a portfolio prototype by Idan Azarya · Carmel Ridge Financial is fictional · all identities, accounts and figures are synthetic</div>`;
}
function download(name, text, type) { const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function toCSV(rows, cols) { const q = v => { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return [cols.join(','), ...rows.map(r => cols.map(c => q(r[c])).join(','))].join('\n') + '\n'; }


/* ---------------- About / welcome panel ---------------- */
const WELCOME_KEY = 'plumbline.welcome.seen';
const STEPS = [
  ['data', 'Collects access from every system', 'It pulls who has which permission from 9 systems: the directories (AD, Entra ID), ERP, finance, HR, CRM, payments, treasury and the database console.'],
  ['shield', 'Scores every access by risk', 'Admin rights, access nobody has used for months, accounts of people who left, and accounts with no owner all raise the risk score.'],
  ['sod', 'Flags dangerous combinations', 'It checks every person against segregation-of-duties rules and lists the people who break them.'],
  ['workbench', 'Gives managers a simple screen', 'Each manager sees their team\'s access with hints, and approves or revokes with one click, or several at once.'],
  ['evidence', 'Shows auditors what was reviewed and fixed', 'A dashboard tracks progress, overdue reviews and removals, and produces an audit evidence pack.']
];
const SHOWS = [
  ['Data pipeline from several sources', 'HR, directories and applications are brought together into one view of who can do what.'],
  ['Cleaning and data modeling', 'Identities, accounts, permissions and roles are modeled in linked tables, including orphaned, dormant and departed accounts.'],
  ['Risk scoring', 'A transparent score ranks 885 review items so the riskiest access is reviewed first.'],
  ['SQL analytics in the browser', 'DuckDB runs real SQL on the dataset in the visitor\'s browser, including decisions made in this session.'],
  ['A working product anyone can operate', 'Managers, admins and auditors each get screens they can use without technical knowledge.'],
  ['IAM/IGA business understanding', 'Access certification, segregation of duties, joiner/leaver hygiene, remediation and audit evidence, as used in identity governance.']
];
function welcomeHtml(first) {
  return `<div class="wbk" data-wdismiss></div><div class="wbox" role="dialog" aria-modal="true" aria-labelledby="wTitle">
  <div class="wtop"><div class="wbrand"><svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8"/><path class="l1" d="M16 5v7"/><path class="l2" d="M16 12l5.5 7L16 27l-5.5-8z"/></svg><span>Plumbline · Access Review &amp; SoD Analytics</span></div><button class="iconbtn" data-wclose aria-label="Close introduction">${ic('x')}</button></div>
  <div class="wbody" tabindex="-1">
    <div class="kick">${first ? 'Welcome · first visit' : 'About this demo'}</div>
    <h2 id="wTitle">What is this?</h2>
    <p class="lead">Over time, employees collect access to more and more company systems: new roles, new projects, new tools. A lot of that access is no longer needed. Some combinations are dangerous. For example, if the same person can <b>create a new vendor</b> and also <b>approve payments to it</b>, they could send money to a fake vendor without anyone noticing.</p>
    <p>Banks and other regulated companies must check, every few months, who has access to what, and remove what is no longer needed. This check is called an <b>access review</b>, or access certification. Checking that dangerous combinations don't exist is called <b>segregation of duties (SoD)</b>.</p>
    <h3>What Plumbline does</h3>
    <p>Plumbline runs this review for a fictional bank, Carmel Ridge Financial.</p>
    <ol class="wsteps">${STEPS.map(([k, t, d], i) => `<li><span class="wn">${i + 1}</span><span class="wic">${ic(k)}</span><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ol>
    <h3>What this project shows</h3>
    <ul class="wshows">${SHOWS.map(([t, d]) => `<li><b>${t}.</b> ${d}</li>`).join('')}</ul>
    <div class="note plum wwho"><b>Built by Idan Azarya</b>, portfolio project for data engineering in infrastructure and identity &amp; access management (IAM/IGA).${first ? ' You can reopen this explanation any time from <b>About this demo</b>.' : ''}</div>
    <div class="wsynth"><span class="chip warn">All data is synthetic</span><span>Every person, account and number here is generated. Nothing comes from a real company.</span></div>
  </div>
  <div class="wfoot"><button class="btn" data-wtour>Open my reviews ${ic('fwd')}</button><span style="flex:1"></span><button class="btn pri" data-wclose data-wstart>${first ? 'Start exploring' : 'Close'}</button></div>
  </div>`;
}
function openWelcome(first = false) {
  const w = $('#welcome'); if (!lastFocus || !$('#welcome').classList.contains('open')) lastFocus = document.activeElement === document.body ? null : document.activeElement;
  if ($('#welcome').classList.contains('open')) lastFocus = w._ret || lastFocus;
  w._ret = lastFocus;
  w.innerHTML = welcomeHtml(first); w.classList.add('open'); w.setAttribute('aria-hidden', 'false'); document.body.classList.add('welcome-open');
  $$('[data-wclose],.wbk', w).forEach(b => b.onclick = closeWelcome);
  $('[data-wtour]', w).onclick = () => { closeWelcome(true); location.hash = '#/workbench'; };
  setTimeout(() => { const b = $('[data-wstart]', w); b && b.focus(); }, 60);
}
function closeWelcome(keepFocus) {
  const w = $('#welcome'); if (!w.classList.contains('open')) return;
  w.classList.remove('open'); w.setAttribute('aria-hidden', 'true'); w.innerHTML = ''; document.body.classList.remove('welcome-open');
  try { localStorage.setItem(WELCOME_KEY, '1'); } catch (e) { }
  if (!keepFocus && w._ret && document.contains(w._ret)) w._ret.focus({ preventScroll: true });
}

/* ---------------- drawer & modal ---------------- */
let lastFocus = null;
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]';
function labelDialog(root) { const pn = root.querySelector('[role=dialog]'); const h = pn && pn.querySelector('h2,h3'); if (h) { h.id = h.id || 'dlgTitle'; pn.setAttribute('aria-labelledby', h.id); } }
function openDrawer(html, onBind) { lastFocus = document.activeElement; const d = $('#drawer'); d.innerHTML = `<div class="bk"></div><div class="pn" role="dialog" aria-modal="true">${html}</div>`; labelDialog(d); requestAnimationFrame(() => d.classList.add('open')); d.setAttribute('aria-hidden', 'false'); $('.bk', d).onclick = closeDrawer; $$('[data-close]', d).forEach(b => b.onclick = closeDrawer); onBind && onBind(d); const c = $('.dh .iconbtn', d); c && setTimeout(() => c.focus(), 60); }
function closeDrawer() { const d = $('#drawer'); if (!d.classList.contains('open')) return; d.classList.remove('open'); d.setAttribute('aria-hidden', 'true'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true }); }
function openModal(html, onBind) { lastFocus = document.activeElement; const m = $('#modal'); m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${html}</div>`; m.querySelector('.mbox').setAttribute('role', 'dialog'); const h = m.querySelector('.mh h2'); if (h) { h.id = 'mdlTitle'; m.querySelector('.mbox').setAttribute('aria-labelledby', 'mdlTitle'); } m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); m.onclick = e => { if (e.target === m) closeModal(); }; $$('[data-mclose]', m).forEach(b => b.onclick = closeModal); onBind && onBind(m); const f = m.querySelector('textarea,input:checked,input,.btn.pri,.btn.amb,.btn'); f && setTimeout(() => f.focus(), 30); }
function closeModal() { const m = $('#modal'); if (!m.classList.contains('open')) return; m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); m.innerHTML = ''; if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true }); }
function trap(e, root) { const f = [...root.querySelectorAll(FOCUSABLE)].filter(x => x.offsetParent !== null); if (!f.length) return; const first = f[0], last = f[f.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } else if (!root.contains(document.activeElement)) { e.preventDefault(); first.focus(); } }
function closeNav() { if (document.body.classList.contains('nav-open')) { document.body.classList.remove('nav-open'); $('#navOpen').setAttribute('aria-expanded', 'false'); $('#navOpen').focus({ preventScroll: true }); } }
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if ($('#welcome').classList.contains('open')) { closeWelcome(); return; } if ($('#modal').classList.contains('open')) closeModal(); else if ($('#drawer').classList.contains('open')) closeDrawer(); else closeNav(); return; }
  if (e.key === 'Tab') { if ($('#welcome').classList.contains('open')) trap(e, $('#welcome .wbox')); else if ($('#modal').classList.contains('open')) trap(e, $('#modal .mbox')); else if ($('#drawer').classList.contains('open')) trap(e, $('#drawer .pn')); else if (document.body.classList.contains('nav-open')) trap(e, $('#side')); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button][tabindex],tr.click[tabindex]') && !e.target.closest('button,a,input,select,textarea')) { e.preventDefault(); e.target.click(); }
});

/* revoke / delegate dialogs (shared) */
function askRevoke(ids, after) {
  openModal(`<div class="mh"><h2>Revoke ${ids.length > 1 ? ids.length + ' items' : 'access'}</h2><p>A removal ticket is queued for each item. Pick or write a reason for the audit trail.</p></div>
  <div class="mb"><div class="reasons">${REASONS.map(r => `<button class="fchip" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div><textarea class="ta" id="rvWhy" placeholder="Reason (required)"></textarea></div>
  <div class="mf"><button class="btn" data-mclose>Cancel</button><button class="btn pri" id="rvGo" disabled>Revoke</button></div>`, m => {
    const ta = $('#rvWhy', m), go = $('#rvGo', m);
    const upd = () => go.disabled = !ta.value.trim();
    $$('[data-r]', m).forEach(b => b.onclick = () => { $$('[data-r]', m).forEach(x => x.classList.remove('on')); b.classList.add('on'); ta.value = b.dataset.r; upd(); });
    ta.oninput = upd; ta.focus();
    go.onclick = () => { const prev = ids.map(id => [id, L.dec[id]]); decide(ids, 'revoke', { comment: ta.value.trim(), onBehalf: true }); closeModal(); after && after(); toast(`<b>${ids.length}</b> revoked · removal ${ids.length > 1 ? 'tickets' : 'ticket'} queued`, () => { prev.forEach(([id, v]) => { if (v) L.dec[id] = v; else undo(id); }); saveLocal(); render(); }); };
  });
}
function askDelegate(ids, after) {
  const cur = S.view === 'workbench' ? S.reviewer : revOf(DB.item[ids[0]]); const me = DB.idn[cur];
  const cands = [];
  if (me?.manager_id) cands.push([me.manager_id, 'Your manager']);
  (DB.reports[cur] || []).filter(p => p.job_title.includes('Lead') || p.job_title.includes('Manager')).forEach(p => cands.push([p.identity_id, 'Reports to you']));
  const own = [...new Set(ids.map(id => DB.app[DB.item[id].app_id].owner_id))].filter(x => x !== cur);
  own.forEach(o => cands.push([o, 'Application owner']));
  (DB.team[me?.team] || []).filter(p => p.identity_id !== cur && p.status === 'Active').slice(0, 3).forEach(p => cands.push([p.identity_id, 'Same team']));
  const uniq = [...new Map(cands.map(c => [c[0], c])).values()].slice(0, 7);
  openModal(`<div class="mh"><h2>Delegate ${ids.length > 1 ? ids.length + ' items' : 'this item'}</h2><p>The item moves to the new reviewer's queue. You can't delegate to the person being reviewed.</p></div>
  <div class="mb"><div class="optgrid" style="grid-template-columns:1fr">${uniq.map(([id, why], i) => `<label class="opt ${i === 0 ? 'on' : ''}"><input type="radio" name="dg" value="${id}" ${i === 0 ? 'checked' : ''}><div><b>${esc(pname(id))}</b><span>${esc(DB.idn[id].job_title)} · ${why}</span></div></label>`).join('')}</div>
  <textarea class="ta" id="dgWhy" style="margin-top:10px" placeholder="Note for the new reviewer (optional)"></textarea></div>
  <div class="mf"><button class="btn" data-mclose>Cancel</button><button class="btn amb" id="dgGo">Delegate</button></div>`, m => {
    $$('.opt', m).forEach(o => o.onclick = () => { $$('.opt', m).forEach(x => x.classList.remove('on')); o.classList.add('on'); $('input', o).checked = true; });
    $('#dgGo', m).onclick = () => {
      const to = $('input[name=dg]:checked', m).value;
      const ok = ids.filter(id => DB.item[id].identity_id !== to);
      decide(ok, 'delegate', { to, comment: $('#dgWhy', m).value.trim() || 'Delegated' }); closeModal(); after && after();
      toast(`<b>${ok.length}</b> delegated to ${esc(pname(to))}`);
    };
  });
}

/* ---------------- charts ---------------- */
function campaignDays() { const out = []; const d = new Date('2026-11-30T00:00:00Z'); while (true) { const s = d.toISOString().slice(0, 10); out.push(s); if (s === '2026-12-21') break; d.setUTCDate(d.getUTCDate() + 1); } return out; }
function burndown(h = 230) {
  const days = campaignDays(); const total = DB.items.length; const ti = days.indexOf(NOW_DAY);
  const doneBy = {}; DB.items.forEach(it => { if (!isDone(it.item_id)) return; const d = dec(it.item_id).decided_at.slice(0, 10); doneBy[d] = (doneBy[d] || 0) + 1; });
  let cum = 0; const rem = days.slice(0, ti + 1).map(d => { cum += doneBy[d] || 0; return total - cum; });
  const W = 700, H = h, pl = 44, pr = 14, pt = 14, pb = 28; const x = i => pl + (W - pl - pr) * i / (days.length - 1); const y = v => pt + (H - pt - pb) * (1 - v / total);
  const last = rem[rem.length - 1]; const rate = Math.max(1, (rem[Math.max(0, ti - 5)] - last) / Math.min(5, ti || 1));
  const daysToZero = last / rate; const fx = Math.min(days.length - 1, ti + daysToZero); const fy = Math.max(0, last - rate * (days.length - 1 - ti));
  const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${pl}" x2="${W - pr}" y1="${y(total * f)}" y2="${y(total * f)}" stroke="#EFE8EB"/><text x="${pl - 8}" y="${y(total * f) + 4}" text-anchor="end">${fmt(Math.round(total * f))}</text>`).join('');
  const xl = days.map((d, i) => (i % 3 === 0 || i === days.length - 1) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${fdate(d)}</text>` : '').join('');
  const area = `M${x(0)},${y(total)} ` + rem.map((v, i) => `L${x(i)},${y(v)}`).join(' ') + ` L${x(ti)},${y(0)} L${x(0)},${y(0)}Z`;
  const line = rem.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const end = fx < days.length - 1 ? `L${x(fx)},${y(0)}` : `L${x(days.length - 1)},${y(fy)}`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Burn-down of open review items">
  
  ${grid}${xl}
  <line x1="${x(0)}" y1="${y(total)}" x2="${x(days.length - 1)}" y2="${y(0)}" stroke="#9AA1A9" stroke-dasharray="4 4" stroke-width="1.5"/>
  <path d="${area}" fill="#6E2F78" fill-opacity=".07"/><path d="${line}" fill="none" stroke="#51215A" stroke-width="2" stroke-linejoin="round"/>
  <path d="M${x(ti)},${y(last)} ${end}" fill="none" stroke="#D98A0B" stroke-width="2" stroke-dasharray="5 4"/>
  <line x1="${x(ti)}" x2="${x(ti)}" y1="${pt}" y2="${H - pb}" stroke="#D98A0B" stroke-opacity=".35"/>
  <circle cx="${x(ti)}" cy="${y(last)}" r="5" fill="#fff" stroke="#51215A" stroke-width="2"/>
  <text x="${x(ti) + 8}" y="${y(last) - 9}" style="fill:#2A1030;font-weight:700;font-size:12px">${fmt(last)} open</text>
  <text x="${x(days.length - 1)}" y="${pt + 2}" text-anchor="end" style="fill:#8F5200">Due ${fdate('2026-12-21')}</text>
  </svg></div><div class="legend" style="margin-top:6px"><span><i style="background:#51215A"></i>Open items</span><span><i style="background:#9AA1A9"></i>Ideal pace</span><span><i style="background:#D98A0B"></i>Forecast at current pace${fx < days.length - 1 ? ' · done by ' + fdate(days[Math.ceil(fx)]) : ' · misses due date'}</span></div>`;
}
function dailyBars(h = 150) {
  const days = campaignDays().filter(d => d <= NOW_DAY); const c = {}; DB.items.forEach(it => { const d = dec(it.item_id); if (!d || d.decision === 'delegate') return; const k = d.decided_at.slice(0, 10); c[k] = c[k] || { a: 0, r: 0 }; c[k][d.decision === 'approve' ? 'a' : 'r']++; });
  const mx = Math.max(10, ...days.map(d => (c[d]?.a || 0) + (c[d]?.r || 0))); const W = 700, H = h, pl = 30, pb = 24, bw = (W - pl) / days.length;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Decisions per day">${days.map((d, i) => { const a = c[d]?.a || 0, r = c[d]?.r || 0; const s = (H - pb - 8) / mx; const x = pl + i * bw + bw * .18, w = bw * .64; return `<rect x="${x}" y="${H - pb - a * s}" width="${w}" height="${a * s}" rx="2" fill="#8A4A93"/><rect x="${x}" y="${H - pb - (a + r) * s}" width="${w}" height="${r * s}" rx="2" fill="#A8322A"/>${i % 2 === 0 || d === NOW_DAY ? `<text x="${x + w / 2}" y="${H - 7}" text-anchor="middle">${fdate(d)}</text>` : ''}`; }).join('')}<text x="0" y="12">${mx}</text></svg></div><div class="legend"><span><i style="background:#8A4A93"></i>Approved</span><span><i style="background:#A8322A"></i>Revoked</span></div>`;
}
function ring(p, size = 64, col = '#6E2F78') { const r = 27, c = 2 * Math.PI * r; return `<div class="ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${r}" fill="none" stroke="#F0EAEC" stroke-width="7"/><circle cx="32" cy="32" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * p / 100} ${c}"/></svg><b>${Math.round(p)}%</b></div>`; }

/* ---------------- OVERVIEW ---------------- */
function vOverview() {
  const st = stats(); const c = DB.camp; const rs = reviewerStats();
  const bands = ['critical', 'high', 'medium', 'low'].map(b => { const its = DB.items.filter(i => i.risk_band === b); return [b, its.length, its.filter(i => isDone(i.item_id)).length]; });
  const flagsC = Object.keys(FLAG).filter(f => f !== 'service').map(f => { const its = DB.items.filter(i => i.flagList.includes(f)); return [f, its.length, its.filter(i => !isDone(i.item_id)).length]; });
  const leaversOpen = DB.items.filter(i => i.flagList.includes('leaver') && !isDone(i.item_id)).length;
  const critSod = sodViolations().filter(v => v.state === 'open' && v.rule.severity === 'critical').length;
  const lag = rs.filter(r => r.od).sort((a, b) => b.od - a.od);
  const camps = [...DB.campaigns.slice().reverse(), ...L.camps.slice().reverse()];
  return `<div class="ph"><div><div class="kick">Active campaign · ${esc(c.campaign_id)}</div><h1>${esc(c.name)}</h1><p>SOX user access certification across ${DB.apps.filter(a => +a.sox_in_scope).length} in-scope applications. Launched ${fdate(c.launched_at, 1)}, due ${fdate(c.due_at, 1)}. Day 12 of 22.</p></div>
  <div class="acts"><a class="btn" href="#/queue">${ic('queue')}Review queue</a><a class="btn amb" href="#/workbench">${ic('workbench')}Open my reviews</a></div></div>
  <div class="kpis">
    <div class="kpi hero"><div class="l">Completed</div><div class="v" data-k="pct">${st.pctDone}%</div><div class="bar"><i style="width:${st.pctDone}%"></i></div><div class="d">${fmt(st.done)} of ${fmt(st.total)} items decided</div></div>
    <div class="kpi"><div class="l">Open items</div><div class="v">${fmt(st.open)}</div><div class="d">${st.dl ? st.dl + ' delegated · ' : ''}${fmt(st.total)} in scope</div></div>
    <div class="kpi ${st.od ? 'bad' : ''}"><div class="l">Overdue items</div><div class="v">${fmt(st.od)}</div><div class="d">${lag.length} reviewers behind</div></div>
    <div class="kpi"><div class="l">Revoked</div><div class="v">${fmt(st.rv)}<small>${pct(st.rv, st.done)}%</small></div><div class="d">of decided items</div></div>
    <div class="kpi ${st.sodOpen ? 'warn' : ''}"><div class="l">Open SoD conflicts</div><div class="v">${st.sodOpen}</div><div class="d">${critSod} critical · ${st.sodAll - st.sodOpen} handled</div></div>
    <div class="kpi ${st.remBr ? 'warn' : ''}"><div class="l">Removals pending</div><div class="v">${st.remOpen}</div><div class="d">${st.remBr} past the 5-day SLA</div></div>
  </div>
  <div class="grid g-73">
    <div class="card"><div class="ch"><h2>Burn-down</h2><span class="sub">Open items per day vs. ideal pace</span><div class="r"><a class="btn sm ghost" href="#/progress">Progress &amp; SLA ${ic('fwd')}</a></div></div><div class="cb">${burndown()}</div></div>
    <div class="card"><div class="ch"><h2>Needs attention</h2></div><div class="att" style="margin-top:10px">
      <a href="#/queue?flag=leaver"><span class="ic bad">${ic('user')}</span><span class="tx"><b>${leaversOpen} leaver accounts still enabled</b><span>People who left, with access not yet reviewed</span></span><span class="go">${ic('fwd')}</span></a>
      <a href="#/sod"><span class="ic amb">${ic('sod')}</span><span class="tx"><b>${critSod} critical SoD conflicts open</b><span>Payments, supplier and treasury rules</span></span><span class="go">${ic('fwd')}</span></a>
      <a href="#/progress"><span class="ic plum">${ic('clock')}</span><span class="tx"><b>${lag.length} reviewers overdue</b><span>${lag.slice(0, 3).map(r => esc(pname(r.id))).join(', ') || 'None'}</span></span><span class="go">${ic('fwd')}</span></a>
      <a href="#/remediation"><span class="ic plum">${ic('remediation')}</span><span class="tx"><b>${st.remBr} removals past SLA</b><span>Revoked, but not yet removed in the target system</span></span><span class="go">${ic('fwd')}</span></a>
      <a href="#/queue?flag=orphan"><span class="ic bad">${ic('alert')}</span><span class="tx"><b>${DB.items.filter(i => i.flagList.includes('orphan') && !isDone(i.item_id)).length} orphan account items open</b><span>Accounts with no matching person in HR</span></span><span class="go">${ic('fwd')}</span></a>
    </div></div>
  </div>
  <div class="grid g2 mt">
    <div class="card"><div class="ch"><h2>Risk mix</h2><span class="sub">Decided vs. open, by risk band</span></div><div class="cb">
      ${bands.map(([b, n, d]) => `<div class="rbar" style="margin:9px 0"><span style="width:74px" class="rb-${b}"><b style="text-transform:capitalize">${b}</b></span><div class="pbar"><i class="ap" style="width:${pct(d, n)}%"></i></div><span style="width:92px;text-align:right" class="muted">${d} / ${n}</span></div>`).join('')}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:14px">${flagsC.map(([f, n, o]) => `<a href="#/queue?flag=${f}" class="chip ${f}" style="text-decoration:none">${FLAG[f]} · ${o} open of ${n}</a>`).join('')}</div>
    </div></div>
    <div class="card"><div class="ch"><h2>Campaigns</h2><div class="r"><a class="btn sm" href="#/setup">${ic('plus')}New campaign</a></div></div><div class="cb" style="padding-top:6px"><div class="tblwrap"><table class="tbl">
      <tr><th>Campaign</th><th>Status</th><th class="num">Items</th><th class="num">Done</th><th class="num">Revoked</th></tr>
      ${camps.map(k => { const act = k.campaign_id === c.campaign_id; return `<tr ${act ? 'class="click" tabindex="0" aria-label="Open progress for the active campaign" onclick="location.hash=\'#/progress\'"' : ''}><td><b>${esc(k.name)}</b><div class="small muted">${esc(k.campaign_id)} · ${fdate(k.launched_at || k.start, 1)} → ${fdate(k.due_at || k.end, 1)}</div></td><td><span class="chip ${k.status === 'Active' ? 'warn' : k.status === 'Closed' ? 'good' : 'plain'}">${k.status}</span></td><td class="num">${fmt(act ? st.total : k.items)}</td><td class="num">${act ? st.pctDone : k.completed_pct ?? 0}%</td><td class="num">${act ? pct(st.rv, st.done) : k.revoked_pct || '—'}${(act || k.revoked_pct) ? '%' : ''}</td></tr>`; }).join('')}
    </table></div></div></div>
  </div>${pageNav('overview')}`;
}

/* ---------------- CAMPAIGN SETUP ---------------- */
function setupDefaults() { return { step: 0, apps: new Set(DB.apps.filter(a => +a.sox_in_scope).map(a => a.app_id)), depts: new Set(), minRisk: 1, privOnly: false, birthright: false, orphans: true, service: true, reviewer: 'manager', fallback: 'owner', selfBlock: true, escalate: true, start: '2027-01-04', days: 21, sla: 10, remSla: 5, autoRevoke: false, reminders: true, name: 'Q1 2027 SOX User Access Review' }; }
function scopeCalc(o) {
  const BIRTH = new Set(['AD-USERS', 'AD-VPN', 'EN-LIC', 'HR-ESS', 'HR-MSS']); let n = 0; const ids = new Set(), revs = new Set(), band = [0, 0, 0, 0];
  DB.assignments.forEach(a => {
    const ac = DB.acc[a.account_id]; if (!o.apps.has(ac.app_id)) return; const e = DB.ent[a.entitlement_id]; const p = DB.idn[ac.identity_id];
    if (p && p.status === 'Terminated' && ac.status !== 'Enabled') return;
    if (!o.birthright && BIRTH.has(e.entitlement_id)) return;
    if (+e.risk_level < o.minRisk) return; if (o.privOnly && !+e.privileged && +e.risk_level < 4) return;
    if (!p && ac.account_type === 'User' && !o.orphans) return; if (ac.account_type === 'Service' && !o.service) return;
    if (o.depts.size && (!p || !o.depts.has(p.department))) return;
    n++; if (p) ids.add(p.identity_id); revs.add(p && p.manager_id && o.reviewer !== 'owner' ? p.manager_id : 'own:' + ac.app_id); band[4 - (+e.risk_level)]++;
  });
  return { n, ids: ids.size, revs: revs.size, band, hours: Math.round(n * 25 / 3600) };
}
function vSetup() {
  const o = S.setup = S.setup || setupDefaults(); const sc = scopeCalc(o);
  const stepsL = ['Scope', 'Reviewers', 'Schedule & SLA', 'Review & launch'];
  const depts = [...new Set(DB.identities.map(p => p.department))].sort();
  const acCount = id => DB.accounts.filter(a => a.app_id === id && a.status === 'Enabled').length;
  let body = '';
  if (o.step === 0) body = `<h2 style="font-size:14.5px;margin-bottom:10px">Applications</h2><div class="optgrid">${DB.apps.map(a => `<label class="opt ${o.apps.has(a.app_id) ? 'on' : ''}"><input type="checkbox" data-app="${a.app_id}" ${o.apps.has(a.app_id) ? 'checked' : ''}><div><b>${esc(a.name)}</b><span>${esc(a.category)} · ${fmt(acCount(a.app_id))} accounts${+a.sox_in_scope ? ' · SOX' : ''}</span></div></label>`).join('')}</div>
    <h2 style="font-size:14.5px;margin:20px 0 10px">Departments <span class="muted small" style="font-weight:500">· none selected = whole company</span></h2><div style="display:flex;gap:6px;flex-wrap:wrap">${depts.map(d => `<button class="fchip ${o.depts.has(d) ? 'on' : ''}" data-dept="${esc(d)}">${esc(d)}</button>`).join('')}</div>
    <h2 style="font-size:14.5px;margin:20px 0 4px">Item filters</h2>
    <div class="frow" style="margin:8px 0 6px"><div class="fld"><label>Minimum permission risk</label><select class="sel-in" data-k="minRisk">${[[1, 'All permissions'], [2, 'Medium and above'], [3, 'High and above'], [4, 'Critical only']].map(([v, l]) => `<option value="${v}" ${o.minRisk == v ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div>
    ${tgl('privOnly', 'Privileged access only', 'Admin roles and critical permissions', o.privOnly)}${tgl('birthright', 'Include birthright access', 'Domain sign-in, email, self-service. Usually excluded.', o.birthright)}${tgl('orphans', 'Include orphan accounts', 'Accounts with no matching person in HR go to the app owner', o.orphans)}${tgl('service', 'Include service accounts', 'Non-human accounts, reviewed by the app owner', o.service)}`;
  if (o.step === 1) body = `<h2 style="font-size:14.5px;margin-bottom:10px">Who reviews each item</h2><div class="optgrid">${[['manager', 'Line manager', 'Knows what the person does day to day', 0], ['owner', 'Application owner', 'Knows what the permission allows', 0], ['two', 'Manager, then owner', 'Two-stage review for critical items', 1]].map(([v, t, s, soon]) => `<label class="opt ${o.reviewer === v ? 'on' : ''}"><input type="radio" name="rv" data-rv="${v}" ${o.reviewer === v ? 'checked' : ''}><div><b>${t}${soon ? ' <span class="chip warn" style="margin-left:4px">Coming next</span>' : ''}</b><span>${s}</span></div></label>`).join('')}</div>${o.reviewer === 'two' ? '<div class="note amb" style="margin-top:12px"><b>Single-stage in this demo.</b> The line manager reviews every item. The second stage, where the application owner confirms critical items after the manager, is the next feature on the roadmap. The scope preview already counts it as manager-only.</div>' : ''}
    <h2 style="font-size:14.5px;margin:20px 0 10px">If there's no manager</h2><div class="optgrid">${[['owner', 'Application owner', 'Default for orphan and service accounts'], ['iam', 'Identity governance team', 'Central team triages and reassigns']].map(([v, t, s]) => `<label class="opt ${o.fallback === v ? 'on' : ''}"><input type="radio" name="fb" data-fb="${v}" ${o.fallback === v ? 'checked' : ''}><div><b>${t}</b><span>${s}</span></div></label>`).join('')}</div>
    <div style="margin-top:16px">${tgl('selfBlock', 'Block self-review', 'Nobody can certify their own access. Items are rerouted to the next manager up.', o.selfBlock)}${tgl('escalate', 'Escalate overdue reviews', "After the item SLA, open items go to the reviewer's manager.", o.escalate)}</div>`;
  if (o.step === 2) body = `<div class="frow"><div class="fld"><label>Start date</label><input class="txt-in" type="date" data-k="start" value="${o.start}"></div><div class="fld"><label>Duration (days)</label><input class="txt-in" type="number" min="7" max="60" data-k="days" value="${o.days}"></div><div class="fld"><label>Reviewer SLA per item (days)</label><input class="txt-in" type="number" min="3" max="30" data-k="sla" value="${o.sla}"></div></div>
    <div class="frow" style="margin-top:14px"><div class="fld"><label>Removal SLA after revoke (days)</label><input class="txt-in" type="number" min="1" max="15" data-k="remSla" value="${o.remSla}"></div></div>
    <div style="margin-top:16px">${tgl('reminders', 'Reminders', 'In-app and email nudges at 50%, 80% and 100% of the SLA', o.reminders)}${tgl('autoRevoke', 'Revoke when no response', 'Items still open at the due date are revoked automatically', o.autoRevoke)}</div>
    ${o.autoRevoke ? '<div class="note amb" style="margin-top:10px">Auto-revoke removes access that no one confirmed. Use it for privileged scopes; for wide user reviews it can cut access people still need.</div>' : ''}`;
  if (o.step === 3) { const end = addDays(o.start + ' 00:00:00', +o.days).slice(0, 10); body = `<div class="fld" style="max-width:520px"><label>Campaign name</label><input class="txt-in" data-k="name" value="${esc(o.name)}"></div>
    <div class="kv" style="margin-top:18px"><span>Applications</span><b>${[...o.apps].map(a => esc(DB.app[a].name)).join(', ') || '—'}</b><span>Departments</span><b>${o.depts.size ? [...o.depts].map(esc).join(', ') : 'Whole company'}</b><span>Filters</span><b>${[o.minRisk > 1 ? 'risk ≥ ' + ['', 'low', 'medium', 'high', 'critical'][o.minRisk] : '', o.privOnly ? 'privileged only' : '', o.birthright ? 'incl. birthright' : 'no birthright', o.orphans ? 'orphans' : '', o.service ? 'service accounts' : ''].filter(Boolean).join(' · ')}</b><span>Reviewers</span><b>${{ manager: 'Line manager', owner: 'Application owner', two: 'Manager, then owner (single-stage in this demo: manager only)' }[o.reviewer]} · fallback ${o.fallback === 'owner' ? 'app owner' : 'IGA team'}</b><span>Controls</span><b>${o.selfBlock ? 'No self-review' : 'Self-review allowed'} · ${o.escalate ? 'escalation on' : 'no escalation'}</b><span>Schedule</span><b>${fdate(o.start, 1)} → ${fdate(end, 1)} · ${o.sla}-day item SLA · ${o.remSla}-day removal SLA</b></div>
    ${sc.n ? '' : '<div class="note bad" style="margin-top:14px">The scope is empty. Go back and add at least one application.</div>'}`; }
  return `<div class="ph"><div><div class="kick">New campaign</div><h1>Campaign setup</h1><p>Build the scope, choose reviewers and set the SLA. The preview updates from the live identity data as you change the scope.</p></div><div class="acts"><a class="btn" href="#/overview">${ic('back')}Back to overview</a></div></div>
  <div class="steps">${stepsL.map((l, i) => `<button class="step ${i === o.step ? 'on' : i < o.step ? 'done' : ''}" data-step="${i}"><span class="n">${i < o.step ? '✓' : i + 1}</span><span class="lb">${l}</span></button>`).join('')}</div>
  <div class="grid g-73"><div class="card"><div class="cb" style="padding-top:18px">${body}
    <div class="wfoot">${o.step ? `<button class="btn" id="wBack">${ic('back')}Back</button>` : `<a class="btn" href="#/overview">Cancel</a>`}<span class="sp"></span>${o.step < 3 ? `<button class="btn pri" id="wNext">Next: ${stepsL[o.step + 1]} ${ic('fwd')}</button>` : `<button class="btn amb" id="wLaunch" ${sc.n ? '' : 'disabled'}>${ic('play')}Schedule campaign</button>`}</div></div></div>
  <div><div class="card preview"><div class="ch"><h2>Scope preview</h2><span class="sub">live</span></div><div class="cb"><div class="pv-big" id="pvN">${fmt(sc.n)}</div><div class="muted small">review items</div>
    <div class="mixbar">${sc.band.map((v, i) => `<i style="width:${pct(v, sc.n)}%;background:${['#8E1F3B', '#C2410C', '#D98A0B', '#C7B9C9'][i]}"></i>`).join('')}</div><div class="legend" style="margin-top:8px">${['Critical', 'High', 'Medium', 'Low'].map((l, i) => `<span><i style="background:${['#8E1F3B', '#C2410C', '#D98A0B', '#C7B9C9'][i]}"></i>${l} ${fmt(sc.band[i])}</span>`).join('')}</div>
    <div class="pv-rows"><span>People in scope</span><b>${fmt(sc.ids)}</b><span>Reviewers</span><b>${fmt(sc.revs)}</b><span>Reviewer effort</span><b>≈ ${sc.hours} h total</b><span>Per reviewer</span><b>≈ ${sc.revs ? Math.max(1, Math.round(sc.n / sc.revs)) : 0} items</b></div>
    <div class="note plum" style="margin-top:14px">Effort assumes 25 seconds per item with peer hints and bulk approval of low-risk access.</div></div></div></div></div>${pageNav('setup')}`;
}
function tgl(k, t, s, on) { return `<div class="tgl"><div><b>${t}</b><span>${s}</span></div><label class="sw"><input type="checkbox" data-t="${k}" ${on ? 'checked' : ''} aria-label="${esc(t)}"><i></i></label></div>`; }
function bindSetup() {
  const o = S.setup; const m = $('#main');
  $$('[data-app]', m).forEach(c => c.onchange = () => { c.checked ? o.apps.add(c.dataset.app) : o.apps.delete(c.dataset.app); render(); });
  $$('[data-dept]', m).forEach(b => b.onclick = () => { const d = b.dataset.dept; o.depts.has(d) ? o.depts.delete(d) : o.depts.add(d); render(); });
  $$('[data-t]', m).forEach(c => c.onchange = () => { o[c.dataset.t] = c.checked; render(); });
  $$('[data-k]', m).forEach(c => c.onchange = () => { o[c.dataset.k] = c.type === 'number' || c.tagName === 'SELECT' ? +c.value : c.value; render(); });
  $$('[data-rv]', m).forEach(c => c.onchange = () => { o.reviewer = c.dataset.rv; render(); });
  $$('[data-fb]', m).forEach(c => c.onchange = () => { o.fallback = c.dataset.fb; render(); });
  $$('[data-step]', m).forEach(b => b.onclick = () => { o.step = +b.dataset.step; render(); });
  $('#wBack', m) && ($('#wBack', m).onclick = () => { o.step--; render(); });
  $('#wNext', m) && ($('#wNext', m).onclick = () => { o.step++; render(); window.scrollTo(0, 0); });
  $('#wLaunch', m) && ($('#wLaunch', m).onclick = () => {
    const sc = scopeCalc(o); const id = 'UAR-2027-Q1' + (L.camps.length ? '-' + (L.camps.length + 1) : '');
    const end = addDays(o.start + ' 00:00:00', +o.days).slice(0, 10);
    L.camps.push({ campaign_id: id, name: o.name, status: 'Scheduled', launched_at: o.start, due_at: end, items: sc.n, completed_pct: 0, revoked_pct: '' }); saveLocal();
    openModal(`<div class="mh"><h2>Campaign scheduled</h2><p><b>${esc(o.name)}</b> (${id}) starts on ${fdate(o.start, 1)} with ${fmt(sc.n)} items for ${fmt(sc.revs)} reviewers. Reviewers are notified on the start date.</p></div><div class="mb"><div class="note plum">Demo note: no one is notified. The campaign is saved in this browser only.</div></div><div class="mf"><button class="btn" id="mNew">Set up another</button><button class="btn pri" id="mOv">Go to overview</button></div>`, mm => {
      $('#mOv', mm).onclick = () => { closeModal(); S.setup = null; location.hash = '#/overview'; };
      $('#mNew', mm).onclick = () => { closeModal(); S.setup = setupDefaults(); render(); };
    });
  });
}

/* ---------------- item drawer ---------------- */
function itemDrawer(id) {
  const it = DB.item[id]; const e = DB.ent[it.entitlement_id]; const ac = DB.acc[it.account_id]; const a = DB.asg[it.assignment_id]; const p = DB.idn[it.identity_id]; const d = dec(id);
  const lu = daysAgo(a.last_used_at); const rv = revOf(it);
  const sodTxt = it.sodList.map(r => { const rule = DB.sod.find(x => x.rule_id === r); const other = rule.entitlement_a === it.entitlement_id ? rule.entitlement_b : rule.entitlement_a; return `<div class="note amb" style="margin-bottom:8px"><b>${r} · ${esc(rule.name)}</b> <span class="chip sev-${rule.severity}">${rule.severity}</span><br>Also holds <b>${esc(DB.ent[other].name)}</b> (${esc(DB.app[DB.ent[other].app_id].name)}). ${esc(rule.risk)}<br><span class="muted">Mitigating control: ${esc(rule.mitigating_control)}</span></div>`; }).join('');
  const hist = [d && DB.seedDec[id] && L.dec[id] ? DB.seedDec[id] : null, d].filter(Boolean).map(h => `<div class="small" style="padding:6px 0;border-top:1px solid var(--line2)"><b>${h.decision === 'approve' ? 'Approved' : h.decision === 'revoke' ? 'Revoked' : 'Delegated to ' + esc(pname(h.delegate_to))}</b> by ${esc(pname(h.decided_by))} · ${fdt(h.decided_at)}${h.comment ? `<div class="muted">“${esc(h.comment)}”</div>` : ''}</div>`).join('');
  const tk = tickets().find(t => t.item_id === id);
  openDrawer(`<div class="dh"><div><div class="small muted mono">${it.item_id} · ${it.campaign_id}</div><h2>${esc(e.name)}</h2><div class="s">${esc(DB.app[it.app_id].name)} · ${stChip(it)} ${riskEl(it)}</div></div><button class="iconbtn" data-close aria-label="Close">${ic('x')}</button></div>
  <div class="db">
    <div style="display:flex;gap:5px;flex-wrap:wrap">${flagsEl(it, 9)}</div>
    ${it.flagList.length ? `<div class="dsec"><h4>Why it's ranked here</h4>${it.flagList.map(f => `<div class="small" style="margin:5px 0"><span class="chip ${f}">${FLAG[f]}</span> ${esc(FLAG_WHY[f])}</div>`).join('')}</div>` : ''}
    ${sodTxt ? `<div class="dsec"><h4>Segregation of duties</h4>${sodTxt}</div>` : ''}
    <div class="dsec"><h4>Identity</h4><div class="kv">${p ? `<span>Person</span><b>${esc(p.full_name)} <span class="muted mono small">${p.identity_id}</span></b><span>Role</span><b>${esc(p.job_title)}</b><span>Team</span><b>${esc(p.team)} · ${esc(p.department)}</b><span>HR status</span><b class="${p.status === 'Terminated' ? 'bad-t' : ''}">${p.status}${p.termination_date ? ' · left ' + fdate(p.termination_date, 1) : ''} · ${p.employment_type}</b><span>Manager</span><b>${esc(pname(p.manager_id))}</b>` : `<span>Person</span><b class="bad-t">${ac.account_type === 'Service' ? 'Service account (no person)' : 'No match in HR'}</b>`}</div></div>
    <div class="dsec"><h4>Account &amp; permission</h4><div class="kv"><span>Account</span><b class="mono">${esc(ac.username)}</b><span>Account status</span><b>${ac.status} · ${ac.account_type}</b><span>Last sign-in</span><b>${ac.last_login_at ? fdate(ac.last_login_at, 1) : 'Never'}</b><span>Permission last used</span><b class="${lu === null || lu > 90 ? 'amb-t' : ''}">${a.last_used_at ? fdate(a.last_used_at, 1) + ` · ${lu} days ago` : 'Never used'}</b><span>Granted</span><b>${fdate(a.granted_at, 1)} · via ${a.granted_via}</b><span>Description</span><b style="font-weight:500">${esc(e.description)}</b></div></div>
    ${p ? `<div class="dsec"><h4>Peer access</h4>${peerEl(it, true)}</div>` : ''}
    <div class="dsec"><h4>Review</h4><div class="kv"><span>Reviewer</span><b>${esc(pname(rv))} <span class="muted small">· ${it.reviewer_type}${rv !== it.reviewer_id ? ', delegated' : ''}</span></b><span>Assigned</span><b>${fdt(it.assigned_at)}</b><span>Due</span><b>${fdt(it.due_at)}</b>${tk ? `<span>Removal</span><b>${tk.ticket_id} · ${tk.status}</b>` : ''}</div>${hist ? `<div style="margin-top:10px">${hist}</div>` : ''}</div>
  </div>
  <div class="df">${isDone(id) ? `<button class="btn" id="dUndo">${ic('refresh')}Reopen item</button><span style="flex:1"></span><button class="btn" data-close>Close</button>` : `<button class="btn" data-close>${ic('back')}Back</button><span style="flex:1"></span><button class="dbtn dl" id="dDel">Delegate</button><button class="dbtn rv" id="dRev">${ic('x')}Revoke</button><button class="btn pri" id="dApp">${ic('check')}Approve</button>`}</div>`, dr => {
    $('#dApp', dr) && ($('#dApp', dr).onclick = () => { decide([id], 'approve', { onBehalf: true }); closeDrawer(); render(); toast(`Approved · ${esc(e.name)}`, () => { undo(id); render(); }); });
    $('#dRev', dr) && ($('#dRev', dr).onclick = () => askRevoke([id], () => { closeDrawer(); render(); }));
    $('#dDel', dr) && ($('#dDel', dr).onclick = () => askDelegate([id], () => { closeDrawer(); render(); }));
    $('#dUndo', dr) && ($('#dUndo', dr).onclick = () => { undo(id); closeDrawer(); render(); toast('Item reopened'); });
  });
}
function peerEl(it, long) {
  if (!it.peer_total) return '<span class="small dim">No peers to compare</span>';
  const p = pct(it.peer_count, it.peer_total); const lo = p < 15;
  return `<div class="peer ${lo ? 'lo' : ''}"><span class="pb"><i style="width:${p}%"></i></span><span>${long ? `<b>${it.peer_count} of ${it.peer_total}</b> teammates in ${esc(DB.idn[it.identity_id].team)} have this` : `${it.peer_count}/${it.peer_total} peers`}${lo ? ' · <b class="amb-t">unusual</b>' : p > 80 && long ? ' · common' : ''}</span></div>`;
}

/* ---------------- REVIEW QUEUE ---------------- */
function queueItems() {
  const q = S.q; const t = q.text.trim().toLowerCase();
  const rows = DB.items.filter(it => {
    if (q.status === 'open' && isDone(it.item_id)) return false; if (q.status === 'done' && !isDone(it.item_id)) return false; if (q.status === 'overdue' && !overdue(it)) return false;
    for (const f of q.flags) if (!it.flagList.includes(f)) return false;
    if (q.band && it.risk_band !== q.band) return false; if (q.app && it.app_id !== q.app) return false;
    if (t) { const p = DB.idn[it.identity_id]; const s = ((p ? p.full_name + ' ' + p.team : DB.acc[it.account_id].username) + ' ' + DB.ent[it.entitlement_id].name + ' ' + pname(revOf(it))).toLowerCase(); if (!s.includes(t)) return false; }
    return true;
  });
  const key = { risk: i => i.risk_score, identity: i => (DB.idn[i.identity_id]?.full_name || DB.acc[i.account_id].username).toLowerCase(), access: i => DB.ent[i.entitlement_id].name.toLowerCase(), signals: i => i.flagList.length, reviewer: i => pname(revOf(i)).toLowerCase(), due: i => i.due_at, status: i => statusOf(i) }[q.sort] || (i => i.risk_score);
  const dir = q.dir === 'asc' ? 1 : -1;
  return sortRows(rows, key, dir);
}
function sortRows(rows, key, dir) { return rows.map((r, i) => [r, i]).sort((A, B) => { const a = key(A[0]), b = key(B[0]); return (a < b ? -1 : a > b ? 1 : 0) * dir || A[1] - B[1]; }).map(x => x[0]); }
function sortTh(label, k, cls = '') { const on = S.q.sort === k; return `<span class="${cls}"><button class="sth ${on ? 'on' : ''}" data-sort="${k}" aria-label="Sort by ${label}${on ? (S.q.dir === 'asc' ? ', ascending' : ', descending') : ''}">${label}<svg viewBox="0 0 12 12" aria-hidden="true">${on ? (S.q.dir === 'asc' ? '<path d="M6 2.5v7M3 5.5l3-3 3 3"/>' : '<path d="M6 9.5v-7M3 6.5l3 3 3-3"/>') : '<path d="M4 4.5L6 2.5l2 2M4 7.5l2 2 2-2"/>'}</svg></button></span>`; }
function vQueue() {
  const all = queueItems(); const q = S.q; const size = q.size; const pages = Math.max(1, Math.ceil(all.length / size)); if (q.page > pages) q.page = pages;
  const start = (q.page - 1) * size; const list = all.slice(start, start + size);
  const fc = f => DB.items.filter(i => i.flagList.includes(f) && (q.status !== 'open' || !isDone(i.item_id))).length;
  S.qsel = new Set([...S.qsel].filter(id => all.some(i => i.item_id === id)));
  return `<div class="ph"><div><div class="kick">Campaign admin</div><h1>Review queue</h1><p>Every item in the campaign, ranked by risk: privileged, dormant, orphaned, leaver and SoD signals push items up. Decide here on behalf of a reviewer, or open the reviewer's workbench.</p></div><div class="acts"><a class="btn" href="#/sod">${ic('sod')}SoD analysis</a><a class="btn pri" href="#/workbench">${ic('workbench')}My reviews</a></div></div>
  ${S.qsel.size ? bulkBar(S.qsel.size, 'q') : ''}
  <div class="card"><div class="fbar">
    <div class="tabs">${[['open', 'Open'], ['overdue', 'Overdue'], ['done', 'Decided'], ['all', 'All']].map(([k, l]) => `<button data-qs="${k}" class="${q.status === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${['privileged', 'dormant', 'orphan', 'leaver', 'sod', 'outlier'].map(f => `<button class="fchip ${q.flags.has(f) ? 'on' : ''}" data-qf="${f}">${FLAG[f]} <span class="c">${fc(f)}</span></button>`).join('')}
    <select class="sel-in" id="qBand"><option value="">All risk</option>${['critical', 'high', 'medium', 'low'].map(b => `<option ${q.band === b ? 'selected' : ''} value="${b}">${b[0].toUpperCase() + b.slice(1)}</option>`).join('')}</select>
    <select class="sel-in" id="qApp"><option value="">All applications</option>${DB.apps.filter(a => +a.sox_in_scope).map(a => `<option ${q.app === a.app_id ? 'selected' : ''} value="${a.app_id}">${esc(a.name)}</option>`).join('')}</select>
    <div class="search">${ic('search')}<input class="txt-in" id="qText" placeholder="Search person, access, reviewer" value="${esc(q.text)}"></div>
  </div>${filterTokens(q)}
  <div class="qhead"><span><input type="checkbox" class="cb-box" id="qAll" ${list.length && list.every(i => S.qsel.has(i.item_id)) ? 'checked' : ''} aria-label="Select all shown"></span>${sortTh('Risk', 'risk')}${sortTh('Identity', 'identity')}${sortTh('Access', 'access')}${sortTh('Signals', 'signals')}${sortTh('Reviewer', 'reviewer')}${sortTh('Due', 'due')}<span style="text-align:right">Decision</span></div>
  <div id="qList">${list.map(qRow).join('') || `<div class="empty"><b>Nothing matches</b>Clear a filter to see more items.<div style="margin-top:12px"><button class="btn" id="qClear">Clear filters</button></div></div>`}</div>
  <div class="pager"><span>${all.length ? `${fmt(start + 1)}–${fmt(start + list.length)}` : '0'} of ${fmt(all.length)} items</span>${q.flags.size || q.band || q.app || q.text ? `<button class="btn sm ghost" id="qClear2">Clear filters</button>` : ''}<span class="sp"></span>
    <label class="pgsize">Rows <select class="sel-in" id="qSize" aria-label="Rows per page">${[20, 40, 100].map(n => `<option value="${n}" ${size === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <nav class="pgn" aria-label="Pagination"><button class="pgb" id="qPrev" ${q.page <= 1 ? 'disabled' : ''} aria-label="Previous page">${ic('back')}</button><span class="pgnum">Page ${q.page} of ${pages}</span><button class="pgb" id="qNext" ${q.page >= pages ? 'disabled' : ''} aria-label="Next page">${ic('fwd')}</button></nav></div>
  </div>${pageNav('queue')}`;
}
function qRow(it) {
  const done = isDone(it.item_id); const sel = S.qsel.has(it.item_id);
  return `<div class="qrow ${sel ? 'sel' : ''} ${done ? 'done' : ''}" data-id="${it.item_id}"><span><input type="checkbox" class="cb-box" data-sel="${it.item_id}" ${sel ? 'checked' : ''} aria-label="Select ${esc(itemLbl(it))}"></span><span class="open">${riskEl(it)}</span><span class="open" style="min-width:0" tabindex="0" role="button" aria-label="Open details: ${esc(itemLbl(it))}">${who(it)}</span><span class="open" style="min-width:0">${access(it)}</span><span class="flags open">${flagsEl(it, 3)}</span><span class="small open" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(pname(revOf(it)))}</span><span class="open">${dueTxt(it)}</span><span class="acts">${done ? `${stChip(it)}<button class="dbtn" data-undo="${it.item_id}" title="Reopen" aria-label="Reopen ${esc(itemLbl(it))}">${ic('refresh')}</button>` : `<button class="dbtn ap" data-ap="${it.item_id}" aria-label="Approve ${esc(itemLbl(it))}">${ic('check')}Approve</button><button class="dbtn rv" data-rv="${it.item_id}" aria-label="Revoke ${esc(itemLbl(it))}">${ic('x')}Revoke</button>`}</span></div>`;
}
function bulkBar(n, scope) {
  return `<div class="bulk" id="bulk"><span><b>${n}</b> selected</span><span class="sp"></span><button class="btn sm ghost" data-bk="clear">Clear</button><button class="btn sm" data-bk="delegate">Delegate</button><button class="btn sm" data-bk="revoke" style="color:var(--bad)">${ic('x')}Revoke</button><button class="btn sm amb" data-bk="approve">${ic('check')}Approve ${n}</button></div>`;
}
function bindBulk(set, after) {
  $$('[data-bk]').forEach(b => b.onclick = () => {
    const ids = [...set]; const k = b.dataset.bk;
    if (k === 'clear') { set.clear(); render(); return; }
    if (k === 'approve') { const prev = ids.map(id => [id, L.dec[id]]); decide(ids, 'approve', { onBehalf: true }); set.clear(); render(); toast(`<b>${ids.length}</b> approved`, () => { prev.forEach(([id, v]) => { if (v) L.dec[id] = v; else delete L.dec[id]; }); saveLocal(); render(); }); }
    if (k === 'revoke') askRevoke(ids, () => { set.clear(); render(); });
    if (k === 'delegate') askDelegate(ids, () => { set.clear(); render(); });
  });
}
function bindQueue() {
  const m = $('#main'); const q = S.q; const rr = () => { q.page = 1; render(); };
  $$('[data-qs]', m).forEach(b => b.onclick = () => { q.status = b.dataset.qs; rr(); });
  $$('[data-qf]', m).forEach(b => b.onclick = () => { const f = b.dataset.qf; q.flags.has(f) ? q.flags.delete(f) : q.flags.add(f); rr(); });
  $('#qBand', m).onchange = e => { q.band = e.target.value; rr(); };
  $('#qApp', m).onchange = e => { q.app = e.target.value; rr(); };
  let tmr; $('#qText', m).oninput = e => { clearTimeout(tmr); tmr = setTimeout(() => { q.text = e.target.value; q.page = 1; render(); const i = $('#qText'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 220); };
  const clr = () => { q.flags.clear(); q.band = ''; q.app = ''; q.text = ''; rr(); };
  $('#qClear', m) && ($('#qClear', m).onclick = clr); $('#qClear2', m) && ($('#qClear2', m).onclick = clr);
  $('#qMore', m) && ($('#qMore', m).onclick = () => { q.page++; render(); });
  $('#qAll', m).onchange = e => { const shown = $$('[data-sel]', m).map(c => c.dataset.sel); shown.forEach(id => e.target.checked ? S.qsel.add(id) : S.qsel.delete(id)); render(); };
  $$('[data-sel]', m).forEach(c => c.onchange = () => { c.checked ? S.qsel.add(c.dataset.sel) : S.qsel.delete(c.dataset.sel); render(); });
  $$('.qrow .open', m).forEach(el => el.onclick = () => itemDrawer(el.closest('.qrow').dataset.id));
  $$('[data-ap]', m).forEach(b => b.onclick = () => { const id = b.dataset.ap; decide([id], 'approve', { onBehalf: true }); render(); toast('Approved', () => { undo(id); render(); }); });
  $$('[data-rv]', m).forEach(b => b.onclick = () => askRevoke([b.dataset.rv], render));
  $$('[data-undo]', m).forEach(b => b.onclick = () => { undo(b.dataset.undo); render(); toast('Item reopened'); });
  $$('[data-sort]', m).forEach(b => b.onclick = () => { const k = b.dataset.sort; if (q.sort === k) q.dir = q.dir === 'asc' ? 'desc' : 'asc'; else { q.sort = k; q.dir = ['risk', 'signals'].includes(k) ? 'desc' : 'asc'; } rr(); });
  $('#qSize', m).onchange = e => { q.size = +e.target.value; rr(); };
  $('#qPrev', m).onclick = () => { if (q.page > 1) { q.page--; render(); } };
  $('#qNext', m).onclick = () => { q.page++; render(); };
  $$('[data-untok]', m).forEach(b => b.onclick = () => { const [t, v] = b.dataset.untok.split(':'); if (t === 'flag') q.flags.delete(v); else if (t === 'band') q.band = ''; else if (t === 'app') q.app = ''; else if (t === 'text') q.text = ''; rr(); });
  bindBulk(S.qsel);
}
function filterTokens(q) {
  const t = [];
  q.flags.forEach(f => t.push(['flag:' + f, 'Signal', FLAG[f]]));
  if (q.band) t.push(['band:', 'Risk', q.band[0].toUpperCase() + q.band.slice(1)]);
  if (q.app) t.push(['app:', 'Application', DB.app[q.app].name]);
  if (q.text) t.push(['text:', 'Search', q.text]);
  if (!t.length) return '';
  return `<div class="tokens" aria-label="Active filters"><span class="tl">Filters</span>${t.map(([k, l, v]) => `<span class="token"><span class="tk">${l}</span> ${esc(v)}<button data-untok="${k}" aria-label="Remove filter ${l} ${esc(v)}">${ic('x')}</button></span>`).join('')}</div>`;
}

/* ---------------- WORKBENCH ---------------- */
function myItems(r) { return DB.items.filter(it => revOf(it) === r); }
function vWorkbench() {
  const r = S.reviewer; const me = DB.idn[r]; const mine = myItems(r); const done = mine.filter(i => isDone(i.item_id)).length; const p = pct(done, mine.length);
  const tab = S.wb.tab; const shown = mine.filter(i => tab === 'todo' ? !isDone(i.item_id) : tab === 'done' ? isDone(i.item_id) : true);
  const groups = {}; shown.forEach(it => { const k = it.identity_id || 'acct:' + it.account_id; (groups[k] = groups[k] || []).push(it); });
  const gl = Object.entries(groups).map(([k, its]) => [k, its.sort((a, b) => b.risk_score - a.risk_score)]).sort((a, b) => b[1][0].risk_score - a[1][0].risk_score);
  const due = mine.reduce((m, i) => i.due_at < m ? i.due_at : m, '9999'); const dd = Math.round((new Date(due.slice(0, 10)) - new Date(NOW_DAY)) / 864e5);
  const lowOpen = mine.filter(i => !isDone(i.item_id) && i.risk_band === 'low' && !i.flagList.some(f => ['dormant', 'orphan', 'leaver', 'sod'].includes(f)));
  const revs = reviewerStats().sort((a, b) => pname(a.id).localeCompare(pname(b.id)));
  S.wb.sel = new Set([...S.wb.sel].filter(id => mine.some(i => i.item_id === id) && !isDone(id)));
  const signed = L.sign[r] || DB.seedSigned[r];
  return `<div class="ph"><div><div class="kick">Reviewer workbench</div><h1>My reviews</h1><p>Confirm who should keep each permission. Peer hints show how common the access is in the person's team. High-risk items are listed first.</p></div>
  <div class="acts"><label class="fld" style="min-width:250px"><span class="lbl">Viewing as</span><select class="sel-in" id="wbAs" style="height:36px">${revs.map(o => `<option value="${o.id}" ${o.id === r ? 'selected' : ''}>${esc(pname(o.id))} · ${o.items - o.done} open</option>`).join('')}</select></label></div></div>
  <div class="card" style="margin-bottom:16px"><div class="revhd">${ring(p)}<div style="min-width:0"><div class="big">${esc(me.full_name)}</div><div class="muted small">${esc(me.job_title)} · ${esc(me.department)}</div></div>
    <div style="display:flex;gap:26px;margin-left:auto;flex-wrap:wrap"><div><div class="small muted">To review</div><b style="font-size:18px">${mine.length - done}</b></div><div><div class="small muted">Decided</div><b style="font-size:18px">${done}</b></div><div><div class="small muted">Revoked</div><b style="font-size:18px">${mine.filter(i => statusOf(i) === 'revoke').length}</b></div><div><div class="small muted">Due</div><b style="font-size:18px" class="${dd < 0 ? 'bad-t' : dd <= 2 ? 'amb-t' : ''}">${due === '9999' ? '—' : fdate(due)}</b><div class="small ${dd < 0 ? 'bad-t' : 'muted'}">${due === '9999' ? '' : dd < 0 ? -dd + ' days late' : 'in ' + dd + ' days'}</div></div></div></div>
    ${mine.length && done === mine.length ? (signed ? `<div class="signed">${ic('check', 'x')}<span>Review signed off ${typeof signed === 'string' ? fdt(signed) : ''}. Your decisions are in the evidence pack.</span><span style="flex:1"></span><a class="btn sm" href="#/evidence">Open evidence pack ${ic('fwd')}</a></div>` : `<div class="signoff"><div><b>All ${mine.length} items decided.</b> <span class="muted small">Sign off to attest that the decisions are complete and accurate.</span></div><span class="sp"></span><button class="btn pri" id="wbSign">${ic('shield')}Sign off review</button></div>`) : ''}
  </div>
  ${S.wb.sel.size ? bulkBar(S.wb.sel.size, 'w') : ''}
  <div class="card"><div class="fbar"><div class="tabs">${[['todo', `To review · ${mine.length - done}`], ['done', `Decided · ${done}`], ['all', 'All']].map(([k, l]) => `<button data-wt="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div><span style="flex:1"></span>
    ${lowOpen.length ? `<button class="btn sm" id="wbLow">Select ${lowOpen.length} low-risk, no-signal items</button>` : ''}</div>
  ${gl.length ? gl.map(([k, its]) => wGroup(k, its)).join('') : `<div class="empty"><b>${tab === 'todo' ? 'Nothing left to review' : 'No decided items yet'}</b>${tab === 'todo' ? (mine.length ? 'Every item is decided. Sign off above, then check the evidence pack.' : 'This reviewer has no items in the campaign.') : 'Decisions you make appear here.'}<div style="margin-top:12px;display:flex;gap:8px;justify-content:center"><button class="btn" data-wt="${tab === 'todo' ? 'done' : 'todo'}">${tab === 'todo' ? 'See decided items' : 'Back to items to review'}</button></div></div>`}
  </div>${pageNav('workbench')}`;
}
function wGroup(k, its) {
  const f = its[0]; const p = DB.idn[f.identity_id]; const ac = DB.acc[f.account_id];
  const allSel = its.filter(i => !isDone(i.item_id)).every(i => S.wb.sel.has(i.item_id)) && its.some(i => !isDone(i.item_id));
  const lastIn = p ? DB.accounts.filter(a => a.identity_id === p.identity_id).reduce((m, a) => a.last_login_at > m ? a.last_login_at : m, '') : ac.last_login_at;
  return `<div class="pgroup"><div class="phd">${who(f)}<span class="meta">${p ? `${esc(p.team)} · ${p.employment_type} · last sign-in ${lastIn ? fdate(lastIn) : 'never'}` : `${esc(DB.app[f.app_id].name)} · last sign-in ${lastIn ? fdate(lastIn, 1) : 'never'}`}</span>
    <span class="r">${its.some(i => !isDone(i.item_id)) ? `<label class="small muted" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" class="cb-box" data-gsel="${k}" ${allSel ? 'checked' : ''} aria-label="Select all open items for ${esc(p ? p.full_name : ac.username)}">Select all ${its.filter(i => !isDone(i.item_id)).length}</label>` : ''}</span></div>
    ${its.map(wItem).join('')}</div>`;
}
function wItem(it) {
  const done = isDone(it.item_id); const a = DB.asg[it.assignment_id]; const lu = daysAgo(a.last_used_at); const d = dec(it.item_id);
  const why = [it.flagList.length ? flagsEl(it, 3) : '', `<span class="why">${a.last_used_at ? `Used ${lu === 0 ? 'today' : lu + 'd ago'}` : 'Never used'} · ${a.granted_via}</span>`].join(' ');
  return `<div class="witem ${done ? 'done' : ''}" data-id="${it.item_id}"><span>${done ? '' : `<input type="checkbox" class="cb-box" data-wsel="${it.item_id}" ${S.wb.sel.has(it.item_id) ? 'checked' : ''} aria-label="Select ${esc(itemLbl(it))}">`}</span>
  <span style="min-width:0;cursor:pointer" data-open="${it.item_id}" tabindex="0" role="button" aria-label="Open details: ${esc(itemLbl(it))}">${access(it)}</span><span>${riskEl(it)}</span><span style="display:flex;gap:4px;flex-wrap:wrap;align-items:center">${why}</span><span>${it.identity_id ? peerEl(it) : '<span class="small dim">Owner review</span>'}</span>
  <span class="dec">${done ? `${stChip(it)}${d.comment ? `<span class="small muted" title="${esc(d.comment)}" style="max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.comment)}</span>` : ''}<button class="chg" data-wundo="${it.item_id}" aria-label="Change decision: ${esc(itemLbl(it))}">Change</button>` : `<button class="dbtn dl" data-wdl="${it.item_id}" aria-label="Delegate ${esc(itemLbl(it))}">Delegate</button><button class="dbtn rv" data-wrv="${it.item_id}" aria-label="Revoke ${esc(itemLbl(it))}">${ic('x')}Revoke</button><button class="dbtn ap" data-wap="${it.item_id}" aria-label="Approve ${esc(itemLbl(it))}">${ic('check')}Approve</button>`}</span></div>`;
}
function bindWorkbench() {
  const m = $('#main');
  $('#wbAs', m).onchange = e => { S.reviewer = e.target.value; S.wb.sel.clear(); render(); };
  $$('[data-wt]', m).forEach(b => b.onclick = () => { S.wb.tab = b.dataset.wt; render(); });
  $$('[data-wsel]', m).forEach(c => c.onchange = () => { c.checked ? S.wb.sel.add(c.dataset.wsel) : S.wb.sel.delete(c.dataset.wsel); render(); });
  $$('[data-gsel]', m).forEach(c => c.onchange = () => { const ids = myItems(S.reviewer).filter(i => (i.identity_id || 'acct:' + i.account_id) === c.dataset.gsel && !isDone(i.item_id)).map(i => i.item_id); ids.forEach(id => c.checked ? S.wb.sel.add(id) : S.wb.sel.delete(id)); render(); });
  $('#wbLow', m) && ($('#wbLow', m).onclick = () => { myItems(S.reviewer).filter(i => !isDone(i.item_id) && i.risk_band === 'low' && !i.flagList.some(f => ['dormant', 'orphan', 'leaver', 'sod'].includes(f))).forEach(i => S.wb.sel.add(i.item_id)); render(); });
  $$('[data-open]', m).forEach(el => el.onclick = () => itemDrawer(el.dataset.open));
  $$('[data-wap]', m).forEach(b => b.onclick = () => { const id = b.dataset.wap; decide([id], 'approve'); render(); toast('Approved', () => { undo(id); render(); }); });
  $$('[data-wrv]', m).forEach(b => b.onclick = () => askRevoke([b.dataset.wrv], render));
  $$('[data-wdl]', m).forEach(b => b.onclick = () => askDelegate([b.dataset.wdl], render));
  $$('[data-wundo]', m).forEach(b => b.onclick = () => { undo(b.dataset.wundo); render(); toast('Item reopened. Decide it again.'); });
  $('#wbSign', m) && ($('#wbSign', m).onclick = () => openModal(`<div class="mh"><h2>Sign off your review</h2><p>I confirm that I reviewed each item, that approved access is still needed, and that revoked access should be removed.</p></div><div class="mb"><div class="kv"><span>Reviewer</span><b>${esc(pname(S.reviewer))}</b><span>Items</span><b>${myItems(S.reviewer).length}</b><span>Revoked</span><b>${myItems(S.reviewer).filter(i => statusOf(i) === 'revoke').length}</b><span>Timestamp</span><b>${fdt(nowTs())}</b></div></div><div class="mf"><button class="btn" data-mclose>Cancel</button><button class="btn pri" id="sgGo">${ic('shield')}Sign off</button></div>`, mm => {
    $('#sgGo', mm).onclick = () => { L.sign[S.reviewer] = nowTs(); L.hist.push({ at: L.sign[S.reviewer], by: S.reviewer, action: 'signoff' }); saveLocal(); closeModal(); render(); toast('Review signed off. It is now in the evidence pack.'); };
  }));
  bindBulk(S.wb.sel);
}

/* ---------------- SOD ---------------- */
function vSod() {
  const all = sodViolationsAll(); const v = all.filter(x => !L.ruleOff[x.rule.rule_id]);
  const as = [...new Set(DB.sod.map(r => r.entitlement_a))]; const bs = [...new Set(DB.sod.map(r => r.entitlement_b))];
  const byRule = {}; DB.sod.forEach(r => byRule[r.rule_id] = { open: 0, total: 0 }); all.forEach(x => { byRule[x.rule.rule_id].total++; if (x.state === 'open') byRule[x.rule.rule_id].open++; });
  if (!S.sod.rule) S.sod.rule = DB.sod.slice().sort((a, b) => byRule[b.rule_id].open - byRule[a.rule_id].open)[0].rule_id;
  const rule = DB.sod.find(r => r.rule_id === S.sod.rule); const vio = all.filter(x => x.rule.rule_id === rule.rule_id).sort((a, b) => ({ open: 0, mitigated: 1, resolved: 2 }[a.state] - { open: 0, mitigated: 1, resolved: 2 }[b.state]));
  const sevC = { critical: 'sev-c', high: 'sev-h', medium: 'sev-m' };
  const open = v.filter(x => x.state === 'open'); const people = new Set(open.map(x => x.iid)).size;
  const short = e => DB.ent[e].name;
  return `<div class="ph"><div><div class="kick">Segregation of duties</div><h1>SoD analysis</h1><p>Toxic combinations of permissions, checked live against every enabled account. Revoking either side resolves a conflict; accepting it needs a documented mitigating control.</p></div><div class="acts"><a class="btn" href="#/queue?flag=sod">${ic('queue')}SoD items in queue</a></div></div>
  <div class="kpis"><div class="kpi"><div class="l">Active rules</div><div class="v">${DB.sod.length - Object.values(L.ruleOff).filter(Boolean).length}<small>of ${DB.sod.length}</small></div><div class="d">Finance, payments, HR, treasury, DB</div></div>
  <div class="kpi warn"><div class="l">Open conflicts</div><div class="v">${open.length}</div><div class="d">${people} people affected</div></div>
  <div class="kpi bad"><div class="l">Critical open</div><div class="v">${open.filter(x => x.rule.severity === 'critical').length}</div><div class="d">Payments and treasury</div></div>
  <div class="kpi"><div class="l">Mitigated</div><div class="v">${v.filter(x => x.state === 'mitigated').length}</div><div class="d">Accepted with a control</div></div>
  <div class="kpi"><div class="l">Resolved</div><div class="v">${v.filter(x => x.state === 'resolved').length}</div><div class="d">One side revoked</div></div>
  <div class="kpi"><div class="l">Conflict rate</div><div class="v">${pct(people, DB.identities.filter(p => p.status !== 'Terminated').length)}%</div><div class="d">of active workforce</div></div></div>
  <div class="grid sodgrid">
    <div class="card"><div class="ch"><h2>Conflict matrix</h2><span class="sub">Open conflicts per rule · click a cell</span></div><div class="cb tblwrap"><table class="mx"><tr><th><span class="sr">Rule</span></th>${bs.map(b => `<th class="colh"><div>${esc(short(b))}</div></th>`).join('')}</tr>
      ${as.map(a => `<tr><th class="rowh">${esc(short(a))}</th>${bs.map(b => { const r = DB.sod.find(x => x.entitlement_a === a && x.entitlement_b === b); if (!r) return '<td class="none"></td>'; const n = byRule[r.rule_id].open; const off = L.ruleOff[r.rule_id]; return `<td class="rule ${n ? sevC[r.severity] : 'z'} ${r.rule_id === S.sod.rule ? 'sel' : ''}" data-rule="${r.rule_id}" tabindex="0" role="button" aria-label="${r.rule_id} ${esc(r.name)}: ${n} open conflicts. Show details." title="${r.rule_id} · ${esc(r.name)}${off ? ' (disabled)' : ''}" style="${off ? 'opacity:.35' : ''}">${n}</td>`; }).join('')}</tr>`).join('')}
      </table><div class="legend" style="margin-top:10px"><span><i style="background:var(--crit)"></i>Critical</span><span><i style="background:var(--high)"></i>High</span><span><i style="background:#9A5A00"></i>Medium</span><span><i style="background:var(--ok-soft);border:1px solid var(--ok-line)"></i>Clear</span></div></div></div>
    <div class="card"><div class="ch"><h2>Rule set</h2><span class="sub">${DB.sod.length} rules · click to inspect · switch to exclude</span></div><div class="cb tblwrap"><table class="tbl ruletbl stack"><tr><th>On</th><th>Rule</th><th>Severity</th><th class="num">Open</th><th class="num">Total</th></tr>
    ${DB.sod.map(r => `<tr class="click ${r.rule_id === S.sod.rule ? 'sel' : ''}" data-rrow="${r.rule_id}" tabindex="0" aria-label="${r.rule_id} ${esc(r.name)}. Show violators."><td><label class="sw" onclick="event.stopPropagation()"><input type="checkbox" data-roff="${r.rule_id}" ${L.ruleOff[r.rule_id] ? '' : 'checked'} aria-label="Include rule ${r.rule_id} in analysis"><i></i></label></td><td class="full"><b>${r.rule_id}</b> ${esc(r.name)}<div class="small muted">${esc(short(r.entitlement_a))} × ${esc(short(r.entitlement_b))}</div></td><td><span class="chip sev-${r.severity}">${r.severity}</span></td><td class="num ${byRule[r.rule_id].open ? 'amb-t' : ''}">${byRule[r.rule_id].open}</td><td class="num">${byRule[r.rule_id].total}</td></tr>`).join('')}</table></div></div>
  </div>
  <div class="mt" id="sodDetail">
    <div class="card"><div class="ch"><div><h2>${rule.rule_id} · ${esc(rule.name)}</h2><div class="sub" style="margin-top:3px"><b>${esc(short(rule.entitlement_a))}</b> (${esc(DB.app[DB.ent[rule.entitlement_a].app_id].name)}) × <b>${esc(short(rule.entitlement_b))}</b> (${esc(DB.app[DB.ent[rule.entitlement_b].app_id].name)})</div></div><div class="r"><span class="chip sev-${rule.severity}">${rule.severity}</span></div></div>
      <div class="cb"><div class="note amb" style="margin-bottom:12px"><b>Risk:</b> ${esc(rule.risk)} <span class="muted">· Existing control: ${esc(rule.mitigating_control)}</span></div>
      ${vio.length ? `<div class="tblwrap"><table class="tbl stack"><tr><th>Person</th><th>Last used · A / B</th><th>Status</th><th style="text-align:right">Action</th></tr>${vio.map(x => sodRow(x)).join('')}</table></div>` : '<div class="empty"><b>No one holds both permissions</b>This rule is clean.</div>'}</div></div>
  </div>${pageNav('sod')}`;
}
function sodViolationsAll() { const keep = L.ruleOff; L.ruleOff = {}; const v = sodViolations(); L.ruleOff = keep; return v; }
function sodRow(x) {
  const p = DB.idn[x.iid]; const la = DB.asgByIdEnt[x.iid + '|' + x.rule.entitlement_a]; const lb = DB.asgByIdEnt[x.iid + '|' + x.rule.entitlement_b];
  const lu = a => a && a.last_used_at ? `${fdate(a.last_used_at)} <span class="dim">(${daysAgo(a.last_used_at)}d)</span>` : '<span class="amb-t">Never</span>';
  const st = { open: '<span class="chip sev-high">Open</span>', mitigated: `<span class="chip warn" title="${esc(x.mit?.control || '')}">Mitigated</span>`, resolved: '<span class="chip good">Resolved</span>' }[x.state];
  const btnA = x.ia && !isDone(x.ia.item_id) ? `<button class="dbtn rv" data-srv="${x.ia.item_id}" title="Revoke ${esc(DB.ent[x.rule.entitlement_a].name)}">Revoke A</button>` : '';
  const btnB = x.ib && !isDone(x.ib.item_id) ? `<button class="dbtn rv" data-srv="${x.ib.item_id}" title="Revoke ${esc(DB.ent[x.rule.entitlement_b].name)}">Revoke B</button>` : '';
  return `<tr><td class="full">${who({ identity_id: x.iid, account_id: '' })}</td><td class="small nw"><div><span class="dim">A</span> ${lu(la)}</div><div><span class="dim">B</span> ${lu(lb)}</div></td><td>${st}</td><td><div class="dec">${x.state === 'open' ? `${btnA}${btnB}<button class="dbtn dl" data-smit="${x.rule.rule_id}:${x.iid}">Accept</button>` : x.state === 'mitigated' ? `<button class="chg" data-sunm="${x.rule.rule_id}:${x.iid}">Undo</button>` : '<span class="small dim">One side revoked</span>'}</div></td></tr>`;
}
function bindSod() {
  const m = $('#main');
  $$('[data-rule]', m).forEach(c => c.onclick = () => { S.sod.rule = c.dataset.rule; render(); $('#sodDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-rrow]', m).forEach(c => c.onclick = () => { S.sod.rule = c.dataset.rrow; render(); $('#sodDetail').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-roff]', m).forEach(c => c.onchange = () => { L.ruleOff[c.dataset.roff] = !c.checked; saveLocal(); render(); toast(`${c.dataset.roff} ${c.checked ? 'enabled' : 'disabled'}`); });
  $$('[data-srv]', m).forEach(b => b.onclick = () => askRevoke([b.dataset.srv], render));
  $$('[data-sunm]', m).forEach(b => b.onclick = () => { delete L.mitig[b.dataset.sunm]; saveLocal(); render(); });
  $$('[data-smit]', m).forEach(b => b.onclick = () => { const [rid, iid] = b.dataset.smit.split(':'); const r = DB.sod.find(x => x.rule_id === rid);
    openModal(`<div class="mh"><h2>Accept risk with a mitigating control</h2><p>${esc(pname(iid))} keeps both permissions under ${rid}. The exception is listed in the evidence pack.</p></div><div class="mb"><div class="fld"><label>Mitigating control</label><textarea class="ta" id="mtC">${esc(r.mitigating_control === 'None' ? '' : r.mitigating_control)}</textarea></div><div class="fld" style="margin-top:10px"><label>Exception expires</label><select class="sel-in" id="mtE" style="height:38px"><option>2027-03-31</option><option>2027-06-30</option><option>2026-12-31</option></select></div>${r.mitigating_control === 'None' ? '<div class="note bad" style="margin-top:10px">This rule has no standing control. Describe a compensating control.</div>' : ''}</div><div class="mf"><button class="btn" data-mclose>Cancel</button><button class="btn amb" id="mtGo">Accept risk</button></div>`, mm => {
      const go = $('#mtGo', mm), ta = $('#mtC', mm); const u = () => go.disabled = !ta.value.trim(); ta.oninput = u; u();
      go.onclick = () => { L.mitig[rid + ':' + iid] = { by: DB.admin, at: nowTs(), control: ta.value.trim(), expires: $('#mtE', mm).value }; L.hist.push({ at: nowTs(), by: DB.admin, action: 'sod-accept', rule: rid, identity: iid }); saveLocal(); closeModal(); render(); toast(`${rid} exception recorded for ${esc(pname(iid))}`); };
    }); });
}

/* ---------------- PROGRESS & SLA ---------------- */
function vProgress() {
  const st = stats(); const rs = reviewerStats();
  const decided = DB.items.filter(i => isDone(i.item_id)); const onTime = decided.filter(i => dec(i.item_id).decided_at <= i.due_at).length;
  const hrs = decided.map(i => (new Date(dec(i.item_id).decided_at.replace(' ', 'T')) - new Date(i.assigned_at.replace(' ', 'T'))) / 36e5).filter(h => h >= 0).sort((a, b) => a - b);
  const med = hrs.length ? hrs[Math.floor(hrs.length / 2)] : 0; const signed = rs.filter(r => r.signed).length;
  const order = { Overdue: 0, 'At risk': 1, 'On track': 2, Complete: 3 };
  const filt = S.progF || 'all'; const list = rs.filter(r => filt === 'all' || r.state === filt).sort((a, b) => order[a.state] - order[b.state] || b.od - a.od || a.pct - b.pct);
  const depts = {}; DB.items.forEach(i => { const p = DB.idn[i.identity_id]; const k = p ? p.department : 'Non-human & orphan'; const o = depts[k] = depts[k] || [0, 0]; o[0]++; if (isDone(i.item_id)) o[1]++; });
  const sc = { Overdue: 'bad', 'At risk': 'warn', 'On track': 'plain', Complete: 'good' };
  return `<div class="ph"><div><div class="kick">Assurance</div><h1>Progress &amp; SLA</h1><p>Where the campaign stands against the ${fdate('2026-12-21', 1)} deadline, who is behind, and how fast decisions come in.</p></div><div class="acts"><a class="btn" href="#/workbench">${ic('workbench')}My reviews</a></div></div>
  <div class="kpis"><div class="kpi hero"><div class="l">Completion</div><div class="v">${st.pctDone}%</div><div class="bar"><i style="width:${st.pctDone}%"></i></div><div class="d">${fmt(st.open)} items open</div></div>
  <div class="kpi ${st.od ? 'bad' : ''}"><div class="l">Overdue items</div><div class="v">${st.od}</div><div class="d">past the 10-day item SLA</div></div>
  <div class="kpi"><div class="l">Decided on time</div><div class="v">${pct(onTime, decided.length)}%</div><div class="d">${fmt(onTime)} of ${fmt(decided.length)}</div></div>
  <div class="kpi"><div class="l">Median time to decide</div><div class="v">${med < 48 ? Math.round(med) + '<small>h</small>' : (med / 24).toFixed(1) + '<small>days</small>'}</div><div class="d">from assignment</div></div>
  <div class="kpi"><div class="l">Reviewers</div><div class="v">${rs.length}</div><div class="d">${rs.filter(r => r.state === 'Overdue').length} overdue · ${rs.filter(r => r.state === 'At risk').length} at risk</div></div>
  <div class="kpi"><div class="l">Signed off</div><div class="v">${signed}<small>of ${rs.length}</small></div><div class="d">attestations recorded</div></div></div>
  <div class="grid g2"><div class="card"><div class="ch"><h2>Burn-down</h2></div><div class="cb">${burndown(220)}</div></div><div class="card"><div class="ch"><h2>Decisions per day</h2></div><div class="cb">${dailyBars(205)}</div></div></div>
  <div class="grid mt"><div class="card"><div class="ch"><h2>Reviewers</h2><div class="r"><div class="tabs">${['all', 'Overdue', 'At risk', 'On track', 'Complete'].map(k => `<button data-pf="${k}" class="${filt === k ? 'on' : ''}">${k === 'all' ? 'All' : k}</button>`).join('')}</div></div></div>
    <div class="cb tblwrap"><table class="tbl stack"><tr><th>Reviewer</th><th>Progress</th><th class="num">Items</th><th class="num">Overdue</th><th>Due</th><th>Status</th><th style="text-align:right">Actions</th></tr>
    ${list.map(r => `<tr><td class="full"><div class="who2">${av(r.id, 's')}<div style="min-width:0"><div class="n">${esc(pname(r.id))}</div><div class="t">${esc(DB.idn[r.id].job_title)}</div></div></div></td><td style="min-width:130px"><div class="rbar"><div class="pbar"><i class="ap" style="width:${r.pct}%"></i></div><span class="small" style="width:38px;text-align:right">${Math.round(r.pct)}%</span></div></td><td class="num">${r.items}</td><td class="num ${r.od ? 'bad-t' : 'dim'}">${r.od || '—'}</td><td class="small nw">${fdate(r.due)}</td><td class="nw"><span class="chip ${sc[r.state]}">${r.state}</span>${r.signed ? ' <span class="chip good" title="Signed off">✓ Signed</span>' : ''}</td>
    <td><div class="dec">${r.state === 'Complete' ? '' : `<button class="dbtn" data-remind="${r.id}">Remind</button>${r.state === 'Overdue' ? `<button class="dbtn dl" data-esc="${r.id}">Escalate</button>` : ''}`}<button class="dbtn" data-as="${r.id}">Open</button></div></td></tr>`).join('')}</table></div></div>
    <div class="card"><div class="ch"><h2>By department</h2><span class="sub">items decided</span></div><div class="cb" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 28px">${Object.entries(depts).sort((a, b) => pct(a[1][1], a[1][0]) - pct(b[1][1], b[1][0])).map(([d, [n, k]]) => `<div style="margin:0 0 12px"><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px"><b>${esc(d)}</b><span class="muted">${k}/${n} · ${Math.round(pct(k, n))}%</span></div><div class="pbar"><i class="ap" style="width:${pct(k, n)}%"></i></div></div>`).join('')}</div></div></div>${pageNav('progress')}`;
}
function bindProgress() {
  const m = $('#main');
  $$('[data-pf]', m).forEach(b => b.onclick = () => { S.progF = b.dataset.pf; render(); });
  $$('[data-remind]', m).forEach(b => b.onclick = () => { L.hist.push({ at: nowTs(), by: DB.admin, action: 'reminder', to: b.dataset.remind }); saveLocal(); toast(`Reminder logged for ${esc(pname(b.dataset.remind))} <span style="opacity:.7">(demo: nothing is sent)</span>`); });
  $$('[data-esc]', m).forEach(b => b.onclick = () => { const mg = DB.idn[b.dataset.esc].manager_id; L.hist.push({ at: nowTs(), by: DB.admin, action: 'escalation', to: mg, about: b.dataset.esc }); saveLocal(); toast(`Escalated to ${esc(pname(mg))} <span style="opacity:.7">(demo: nothing is sent)</span>`); });
  $$('[data-as]', m).forEach(b => b.onclick = () => { S.reviewer = b.dataset.as; S.wb.tab = 'todo'; location.hash = '#/workbench'; });
}

/* ---------------- REMEDIATION ---------------- */
const RSTAGES = ['Queued', 'Ticket open', 'Removed', 'Verified'];
function vRemediation() {
  const tk = tickets(); const f = S.rem.filter;
  const cnt = RSTAGES.map(s => tk.filter(t => t.status === s).length); const br = tk.filter(breached);
  const list = tk.filter(t => f === 'all' || (f === 'active' ? t.status !== 'Verified' : f === 'breached' ? breached(t) : t.status === 'Verified')).sort((a, b) => (breached(b) - breached(a)) || RSTAGES.indexOf(a.status) - RSTAGES.indexOf(b.status) || a.sla_due.localeCompare(b.sla_due));
  const closed = tk.filter(t => t.closed_at && t.decided_at); const ds = closed.map(t => (new Date(t.closed_at.replace(' ', 'T')) - new Date(t.decided_at.replace(' ', 'T'))) / 864e5).sort((a, b) => a - b);
  return `<div class="ph"><div><div class="kick">Assurance</div><h1>Remediation</h1><p>Every revoke becomes a removal ticket. It's only closed when the next reconciliation confirms the permission is gone from the target system.</p></div>
  <div class="acts"><button class="btn" id="rmOpen" ${cnt[0] ? '' : 'disabled'}>${ic('fwd')}Open ${cnt[0]} queued ticket${cnt[0] === 1 ? '' : 's'}</button><button class="btn pri" id="rmRecon">${ic('refresh')}Run reconciliation</button></div></div>
  <div class="card" style="margin-bottom:16px"><div class="cb" style="padding-top:16px"><div class="funnel">${RSTAGES.map((s, i) => `<div class="fstage"><div class="l">${['1 · Queued', '2 · Ticket open', '3 · Removed in target', '4 · Verified by reconciliation'][i]}</div><div class="v">${cnt[i]}</div><div class="pbar"><i style="width:${pct(cnt[i], tk.length)}%"></i></div></div>`).join('')}</div>
  <div style="display:flex;gap:22px;flex-wrap:wrap;margin-top:14px;font-size:13px"><span><b>${tk.length}</b> <span class="muted">removal tickets</span></span><span><b class="${br.length ? 'bad-t' : ''}">${br.length}</b> <span class="muted">past the 5-day SLA</span></span><span><b>${ds.length ? ds[Math.floor(ds.length / 2)].toFixed(1) : '—'} days</b> <span class="muted">median revoke → removed</span></span><span><b>${pct(cnt[3], tk.length)}%</b> <span class="muted">verified</span></span></div></div></div>
  <div class="card"><div class="fbar"><div class="tabs">${[['active', 'In progress'], ['breached', `Past SLA · ${br.length}`], ['done', 'Verified'], ['all', 'All']].map(([k, l]) => `<button data-rf="${k}" class="${f === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
  <div class="tblwrap" style="padding:0 16px"><table class="tbl stack"><tr><th>Ticket</th><th>Identity</th><th>Access</th><th>Revoked</th><th>Progress</th><th>SLA</th></tr>
  ${list.map(t => { const it = DB.item[t.item_id]; const si = RSTAGES.indexOf(t.status); return `<tr class="click" data-titem="${t.item_id}" tabindex="0" aria-label="${t.ticket_id}: open item details"><td class="mono small"><b>${t.ticket_id}</b></td><td>${who(it)}</td><td>${access(it)}</td><td class="small">${fdate(t.decided_at)}<div class="muted">${esc(pname(t.decided_by))}</div></td><td><div class="rstep" title="${t.status}">${RSTAGES.map((s, i) => `${i ? `<s class="${i <= si ? 'on' : ''}"></s>` : ''}<i class="${i < si || (i === si && si === 3) ? 'on' : i === si ? 'cur' : ''}"></i>`).join('')}</div><div class="small muted" style="margin-top:4px">${t.status}</div></td><td>${breached(t) ? `<span class="chip bad">${-Math.round((new Date(t.sla_due.slice(0, 10)) - new Date(NOW_DAY)) / 864e5)}d late</span>` : t.status === 'Verified' ? `<span class="chip good">Closed ${fdate(t.closed_at)}</span>` : `<span class="small muted">due ${fdate(t.sla_due)}</span>`}</td></tr>`; }).join('') || `<tr><td colspan="6"><div class="empty"><b>No tickets here</b>Revoke an item in the workbench and it shows up as queued.</div></td></tr>`}
  </table></div></div>${pageNav('remediation')}`;
}
function bindRemediation() {
  const m = $('#main');
  $$('[data-rf]', m).forEach(b => b.onclick = () => { S.rem.filter = b.dataset.rf; render(); });
  $$('[data-titem]', m).forEach(r => r.onclick = () => itemDrawer(r.dataset.titem));
  const setSt = (t, s) => { const o = L.rem[t.item_id] = Object.assign({}, DB.seedRem[t.item_id] || {}, L.rem[t.item_id] || {}); o.status = s; if (s === 'Ticket open') o.opened_at = nowTs(); if (s === 'Removed') o.closed_at = nowTs(); };
  $('#rmOpen', m).onclick = () => { const q = tickets().filter(t => t.status === 'Queued'); q.forEach(t => setSt(t, 'Ticket open')); L.hist.push({ at: nowTs(), by: DB.admin, action: 'tickets-opened', n: q.length }); saveLocal(); render(); toast(`<b>${q.length}</b> removal tickets opened with the service desk`); };
  $('#rmRecon', m).onclick = () => { const tk = tickets(); let v = 0, r = 0; tk.forEach(t => { if (t.status === 'Removed') { setSt(t, 'Verified'); v++; } else if (t.status === 'Ticket open') { setSt(t, 'Removed'); r++; } }); L.hist.push({ at: nowTs(), by: 'system', action: 'reconciliation', verified: v, removed: r }); saveLocal(); render(); toast(`Reconciliation: <b>${r}</b> removals confirmed in target, <b>${v}</b> verified`); };
}

/* ---------------- EVIDENCE ---------------- */
const EV_COLS = ['item_id', 'campaign_id', 'identity_id', 'identity_name', 'department', 'hr_status', 'application', 'account', 'account_type', 'entitlement', 'privileged', 'risk_score', 'risk_band', 'signals', 'sod_rules', 'reviewer_id', 'reviewer_name', 'reviewer_type', 'decision', 'decided_by', 'decided_at', 'on_behalf_of', 'delegated_from', 'comment', 'due_at', 'on_time', 'remediation_ticket', 'remediation_status', 'remediation_closed_at'];
function evidenceRows() {
  const tk = Object.fromEntries(tickets().map(t => [t.item_id, t]));
  return DB.items.map(it => {
    const p = DB.idn[it.identity_id]; const ac = DB.acc[it.account_id]; const e = DB.ent[it.entitlement_id]; const d = dec(it.item_id); const t = tk[it.item_id]; const rv = revOf(it);
    const done = isDone(it.item_id);
    return { item_id: it.item_id, campaign_id: it.campaign_id, identity_id: it.identity_id || '', identity_name: p ? p.full_name : '', department: p ? p.department : '', hr_status: p ? p.status : 'No HR record', application: DB.app[it.app_id].name, account: ac.username, account_type: ac.account_type, entitlement: e.name, privileged: +e.privileged ? 'yes' : 'no', risk_score: it.risk_score, risk_band: it.risk_band, signals: it.flagList.join(';'), sod_rules: it.sodList.join(';'), reviewer_id: rv, reviewer_name: pname(rv), reviewer_type: it.reviewer_type, decision: done ? d.decision : d ? 'delegated (open)' : 'open', decided_by: done ? d.decided_by : '', decided_at: done ? d.decided_at : '', on_behalf_of: d?.on_behalf_of || '', delegated_from: d?.delegated_from || '', comment: d?.comment || '', due_at: it.due_at, on_time: done ? (d.decided_at <= it.due_at ? 'yes' : 'no') : '', remediation_ticket: t?.ticket_id || '', remediation_status: t?.status || '', remediation_closed_at: t?.closed_at || '' };
  });
}
function evidenceChecks(st) {
  const rs = reviewerStats(); const comp = rs.filter(r => r.state === 'Complete'); const signed = comp.filter(r => r.signed);
  const tk = st.tk; const ver = tk.filter(t => t.status === 'Verified').length;
  const selfRev = DB.items.filter(i => i.identity_id && dec(i.item_id)?.decided_by === i.identity_id).length;
  const sv = sodViolations(); const mitNoCtl = sv.filter(v => v.state === 'mitigated' && !v.mit.control).length;
  return [
    [st.done === st.total, 'All items decided', `${fmt(st.done)} of ${fmt(st.total)} decided · ${fmt(st.open)} open`],
    [signed.length === comp.length && comp.length === rs.length, 'Every reviewer signed off', `${signed.length} of ${rs.length} reviewers attested`],
    [selfRev === 0, 'No self-review', selfRev ? `${selfRev} items certified by the person themselves` : 'No one certified their own access'],
    [st.sodOpen === 0 && !mitNoCtl, 'SoD conflicts resolved or mitigated', `${st.sodOpen} open · ${sv.filter(v => v.state === 'mitigated').length} accepted with a control`],
    [ver === tk.length, 'Revocations verified in target systems', `${ver} of ${tk.length} removals verified by reconciliation`],
    [true, 'Decision trail complete', 'Each decision has reviewer, timestamp and reason (revokes)']
  ];
}
async function sha256(text) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { return 'unavailable (needs https)'; } }
function vEvidence() {
  const st = stats(); const ck = evidenceChecks(st); const final = ck.every(c => c[0]); const rows = evidenceRows();
  const sv = sodViolations().filter(v => v.state === 'mitigated');
  return `<div class="ph"><div><div class="kick">Assurance</div><h1>Evidence pack</h1><p>The audit record for the campaign: every item, its decision, who made it and when, SoD exceptions with their controls, and removal status. Export it as CSV for auditors or JSON for the GRC system.</p></div></div>
  <div class="cert"><div class="k">${final ? 'Final evidence' : 'Interim evidence · campaign still open'}</div><h2>${esc(DB.camp.name)}</h2>
    <div class="cg"><div><span>Items</span><b>${fmt(st.total)}</b></div><div><span>Decided</span><b>${st.pctDone}%</b></div><div><span>Revoked</span><b>${fmt(st.rv)}</b></div><div><span>Removals verified</span><b>${st.tk.filter(t => t.status === 'Verified').length} / ${st.tk.length}</b></div></div>
    <div class="hash" id="evHash">SHA-256 of the item register: computing…</div>
    <div class="acts"><button class="btn amb" id="exCsv">${ic('dl')}Download CSV</button><button class="btn" id="exJson">${ic('dl')}Download JSON</button><a class="btn ghost" href="#/data">${ic('data')}Query it in SQL</a></div></div>
  <div class="grid g-37 mt"><div class="card"><div class="ch"><h2>Control checks</h2><span class="sub">${ck.filter(c => c[0]).length} of ${ck.length} passed</span></div><div class="cb checks">${ck.map(([ok, t, s]) => `<div class="check ${ok ? 'ok' : 'no'}"><span class="ci">${ok ? ic('check') : ic('clock')}</span><div><b>${t}</b><span>${s}</span></div></div>`).join('')}</div></div>
    <div class="card"><div class="ch"><h2>Item register preview</h2><span class="sub">first 8 of ${fmt(rows.length)} rows · ${EV_COLS.length} columns</span></div><div class="cb tblwrap"><table class="tbl stack"><tr><th>Item</th><th>Identity</th><th>Entitlement</th><th>Decision</th><th>By</th><th>When</th><th>Removal</th></tr>
    ${rows.filter(r => r.decided_at).sort((a, b) => b.decided_at.localeCompare(a.decided_at)).slice(0, 8).map(r => `<tr><td class="mono small">${r.item_id}</td><td>${esc(r.identity_name || r.account)}</td><td class="small">${esc(r.entitlement)}<div class="muted">${esc(r.application)}</div></td><td><span class="chip st-${r.decision}">${r.decision === 'approve' ? 'Approved' : 'Revoked'}</span></td><td class="small nw">${esc(pname(r.decided_by))}</td><td class="small nw">${fdt(r.decided_at)}</td><td class="small mono">${r.remediation_ticket || '—'}</td></tr>`).join('')}</table></div></div></div>
  <div class="grid g2 mt"><div class="card"><div class="ch"><h2>SoD exceptions</h2><span class="sub">${sv.length} accepted with a control</span></div><div class="cb">${sv.length ? `<div class="tblwrap"><table class="tbl"><tr><th>Rule</th><th>Person</th><th>Control</th><th>Expires</th></tr>${sv.map(v => `<tr><td><b>${v.rule.rule_id}</b></td><td>${esc(pname(v.iid))}</td><td class="small">${esc(v.mit.control)}</td><td class="small">${fdate(v.mit.expires, 1)}</td></tr>`).join('')}</table></div>` : '<div class="muted small">No exceptions accepted yet. Accept or resolve conflicts in <a href="#/sod">SoD analysis</a>.</div>'}</div></div>
  <div class="card"><div class="ch"><h2>Export log</h2></div><div class="cb">${L.exports.length ? `<div class="tblwrap"><table class="tbl"><tr><th>When</th><th>Format</th><th>Rows</th><th>SHA-256</th></tr>${L.exports.slice().reverse().slice(0, 6).map(x => `<tr><td class="small">${fdt(x.at)}</td><td>${x.fmt}</td><td>${fmt(x.rows)}</td><td class="mono small">${x.hash.slice(0, 16)}…</td></tr>`).join('')}</table></div>` : '<div class="muted small">Nothing exported yet.</div>'}</div></div></div>${pageNav('evidence')}`;
}
function bindEvidence() {
  const rows = evidenceRows(); const csv = toCSV(rows, EV_COLS);
  sha256(csv).then(h => { const el = $('#evHash'); if (el) el.textContent = 'SHA-256 of the item register: ' + h; S.evHash = h; });
  const log = (f, h) => { L.exports.push({ at: nowTs(), fmt: f, rows: rows.length, hash: h }); L.hist.push({ at: nowTs(), by: DB.admin, action: 'export', fmt: f }); saveLocal(); };
  $('#exCsv').onclick = async () => { const h = await sha256(csv); download(`evidence_${DB.camp.campaign_id}_${NOW_DAY}.csv`, csv, 'text/csv'); log('CSV', h); render(); toast('Evidence CSV downloaded'); };
  $('#exJson').onclick = async () => {
    const st = stats(); const h = await sha256(csv);
    const pack = { meta: { product: 'Plumbline', tenant: 'Carmel Ridge Financial (fictional, synthetic data)', campaign: DB.camp, generated_at: nowTs(), status: evidenceChecks(st).every(c => c[0]) ? 'final' : 'interim', item_register_sha256: h, columns: EV_COLS },
      totals: { items: st.total, decided: st.done, approved: st.ap, revoked: st.rv, open: st.open, overdue: st.od, sod_open: st.sodOpen, removals: st.tk.length, removals_verified: st.tk.filter(t => t.status === 'Verified').length },
      checks: evidenceChecks(st).map(([ok, name, detail]) => ({ check: name, passed: ok, detail })),
      signoffs: reviewerStats().filter(r => r.signed).map(r => ({ reviewer_id: r.id, reviewer: pname(r.id), items: r.items, signed_at: typeof (L.sign[r.id] || DB.seedSigned[r.id]) === 'string' ? (L.sign[r.id] || DB.seedSigned[r.id]) : '' })),
      sod_exceptions: sodViolations().filter(v => v.state === 'mitigated').map(v => ({ rule_id: v.rule.rule_id, identity_id: v.iid, identity: pname(v.iid), control: v.mit.control, expires: v.mit.expires, accepted_at: v.mit.at })),
      remediation: st.tk.map(t => ({ ticket_id: t.ticket_id, item_id: t.item_id, status: t.status, sla_due: t.sla_due, closed_at: t.closed_at || null })),
      activity_log: L.hist, items: rows };
    download(`evidence_${DB.camp.campaign_id}_${NOW_DAY}.json`, JSON.stringify(pack, null, 2), 'application/json'); log('JSON', h); render(); toast('Evidence JSON downloaded');
  };
}

/* ---------------- DATA & SQL ---------------- */
const DUCK_VER = '1.29.0';
const TABLES = [['identities', 'identities.csv'], ['applications', 'applications.csv'], ['entitlements', 'entitlements.csv'], ['accounts', 'accounts.csv'], ['account_entitlements', 'account_entitlements.csv'], ['roles', 'roles.csv'], ['role_entitlements', 'role_entitlements.csv'], ['sod_rules', 'sod_rules.csv'], ['campaigns', 'campaigns.csv'], ['review_items', 'review_items.csv']];
const PRESETS = [
  { id: 'leavers', t: 'Leavers with enabled access', s: 'HR says they left, the account says otherwise', tag: 'Lifecycle', q: `-- People marked as left in HR whose accounts are still enabled
SELECT i.full_name, i.department, i.termination_date,
       a.app_id, a.username, a.last_login_at,
       date_diff('day', i.termination_date, DATE '2026-12-11') AS days_since_exit
FROM identities i
JOIN accounts a ON a.identity_id = i.identity_id
WHERE i.status = 'Terminated'
  AND a.status = 'Enabled'
ORDER BY days_since_exit DESC;` },
  { id: 'orphans', t: 'Orphan accounts by application', s: 'Accounts with no person behind them', tag: 'Hygiene', q: `-- User accounts with no matching identity in HR
SELECT ap.name AS application,
       count(*) AS orphan_accounts,
       count(*) FILTER (WHERE a.last_login_at IS NULL
                        OR a.last_login_at < DATE '2026-12-11' - INTERVAL 90 DAY) AS also_dormant,
       string_agg(a.username, ', ' ORDER BY a.username) AS usernames
FROM accounts a
JOIN applications ap USING (app_id)
WHERE a.identity_id IS NULL AND a.account_type = 'User'
GROUP BY ap.name
ORDER BY orphan_accounts DESC;` },
  { id: 'sod', t: 'SoD violators (live)', s: 'Joins rules to held access, minus revokes', tag: 'Live', q: `-- Toxic combinations, excluding access already revoked in this campaign
WITH held AS (
  SELECT a.identity_id, ae.entitlement_id
  FROM account_entitlements ae
  JOIN accounts a USING (account_id)
  LEFT JOIN review_items ri ON ri.assignment_id = ae.assignment_id
  LEFT JOIN decisions d ON d.item_id = ri.item_id
  WHERE a.status = 'Enabled'
    AND a.identity_id IS NOT NULL
    AND coalesce(d.decision, '') <> 'revoke'
)
SELECT r.rule_id, r.severity, r.name AS rule,
       i.full_name, i.department, i.job_title
FROM sod_rules r
JOIN held x ON x.entitlement_id = r.entitlement_a
JOIN held y ON y.entitlement_id = r.entitlement_b
           AND y.identity_id = x.identity_id
JOIN identities i ON i.identity_id = x.identity_id
ORDER BY CASE r.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 ELSE 3 END,
         r.rule_id, i.full_name;` },
  { id: 'dormant', t: 'Dormant privileged access', s: 'Admin rights unused for 90+ days', tag: 'Least privilege', q: `-- Privileged or critical permissions not used in 90 days
SELECT coalesce(i.full_name, a.username) AS holder,
       e.name AS entitlement, a.app_id,
       ae.last_used_at,
       date_diff('day', ae.last_used_at, DATE '2026-12-11') AS days_unused
FROM account_entitlements ae
JOIN accounts a USING (account_id)
JOIN entitlements e USING (entitlement_id)
LEFT JOIN identities i ON i.identity_id = a.identity_id
WHERE (e.privileged = 1 OR e.risk_level = 4)
  AND a.status = 'Enabled'
  AND (ae.last_used_at IS NULL
       OR ae.last_used_at < DATE '2026-12-11' - INTERVAL 90 DAY)
ORDER BY days_unused DESC NULLS FIRST;` },
  { id: 'reviewers', t: 'Reviewer completion & overdue', s: 'Uses your decisions from this session', tag: 'Live', q: `-- Completion per original reviewer, including decisions made in this browser
SELECT rv.full_name AS reviewer, rv.department,
       count(*) AS items,
       count(*) FILTER (WHERE d.decision IN ('approve', 'revoke')) AS decided,
       round(100.0 * decided / items, 1) AS pct_done,
       count(*) FILTER (WHERE coalesce(d.decision, 'open') NOT IN ('approve', 'revoke')
                        AND ri.due_at < TIMESTAMP '2026-12-11 12:00:00') AS overdue
FROM review_items ri
JOIN identities rv ON rv.identity_id = ri.reviewer_id
LEFT JOIN decisions d USING (item_id)
GROUP BY ALL
ORDER BY overdue DESC, pct_done;` },
  { id: 'revrate', t: 'Revocation rate by department', s: 'Where access drift is highest', tag: 'Live', q: `-- Share of decided items that were revoked, per department
SELECT coalesce(i.department, '(no HR record)') AS department,
       count(*) FILTER (WHERE d.decision IN ('approve', 'revoke')) AS decided,
       count(*) FILTER (WHERE d.decision = 'revoke') AS revoked,
       round(100.0 * revoked / nullif(decided, 0), 1) AS revoke_rate_pct
FROM review_items ri
LEFT JOIN identities i USING (identity_id)
LEFT JOIN decisions d USING (item_id)
GROUP BY ALL
ORDER BY revoke_rate_pct DESC NULLS LAST;` },
  { id: 'peers', t: 'Peer outliers', s: 'Risky access few teammates hold', tag: 'Role mining', q: `-- Medium+ risk permissions held by under 8% of a team
WITH holders AS (
  SELECT i.team, ae.entitlement_id, count(DISTINCT i.identity_id) AS n
  FROM account_entitlements ae
  JOIN accounts a USING (account_id)
  JOIN identities i ON i.identity_id = a.identity_id
  WHERE i.status <> 'Terminated'
  GROUP BY ALL
), team_size AS (
  SELECT team, count(*) AS size
  FROM identities WHERE status <> 'Terminated'
  GROUP BY team
)
SELECT h.team, e.name AS entitlement, e.app_id,
       h.n AS holders, t.size AS team_size,
       round(100.0 * h.n / t.size, 1) AS pct_of_team
FROM holders h
JOIN team_size t USING (team)
JOIN entitlements e USING (entitlement_id)
WHERE t.size >= 8 AND h.n / t.size < 0.08 AND e.risk_level >= 2
ORDER BY e.risk_level DESC, pct_of_team;` },
  { id: 'remsla', t: 'Remediation SLA', s: 'Removal tickets by status (live)', tag: 'Live', q: `-- Removal tickets created from revokes, with SLA breaches
SELECT status,
       count(*) AS tickets,
       count(*) FILTER (WHERE status NOT IN ('Removed', 'Verified')
                        AND sla_due < TIMESTAMP '2026-12-11 12:00:00') AS past_sla
FROM remediation
GROUP BY status
ORDER BY tickets DESC;` }
];
const SQ = { db: null, conn: null, state: 'idle', err: '', loadedVer: -1, counts: {}, ms: 0 };
async function duckInit() {
  if (SQ.state === 'ready' || SQ.state === 'loading') return SQ.ready;
  SQ.state = 'loading'; updDb();
  SQ.ready = (async () => {
    try {
      const t0 = performance.now();
      const duckdb = await import(`https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@${DUCK_VER}/+esm`);
      const bundles = duckdb.getJsDelivrBundles(); const bundle = await duckdb.selectBundle(bundles);
      const wurl = URL.createObjectURL(new Blob([`importScripts("${bundle.mainWorker}");`], { type: 'text/javascript' }));
      const worker = new Worker(wurl); const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
      await db.instantiate(bundle.mainModule, bundle.pthreadWorker); URL.revokeObjectURL(wurl);
      const conn = await db.connect(); SQ.db = db; SQ.conn = conn;
      await Promise.all(TABLES.map(async ([t, f]) => { const txt = await (await fetch('data/' + f)).text(); await db.registerFileText(f, txt); }));
      for (const [t, f] of TABLES) await conn.query(`CREATE OR REPLACE TABLE ${t} AS SELECT * FROM read_csv('${f}', header = true, auto_detect = true)`);
      await syncLive();
      for (const [t] of [...TABLES, ['decisions'], ['remediation']]) { const r = await conn.query(`SELECT count(*)::INTEGER AS n FROM ${t}`); SQ.counts[t] = r.toArray()[0].n; }
      SQ.state = 'ready'; SQ.loadMs = Math.round(performance.now() - t0); updDb();
    } catch (e) { SQ.state = 'err'; SQ.err = String(e && e.message || e); updDb(); console.warn('DuckDB init failed:', SQ.err); }
  })();
  return SQ.ready;
}
async function syncLive() {
  if (SQ.loadedVer === DB.ver) return;
  const dm = {}; DB.decisions.forEach(d => dm[d.item_id] = d); Object.assign(dm, L.dec);
  const drows = Object.values(dm).map(d => ({ item_id: d.item_id, decision: d.decision, decided_by: d.decided_by, decided_at: d.decided_at, comment: d.comment || '', delegate_to: d.delegate_to || '', source: L.dec[d.item_id] ? 'this session' : 'seed' }));
  const dcsv = toCSV(drows, ['item_id', 'decision', 'decided_by', 'decided_at', 'comment', 'delegate_to', 'source']);
  const rcsv = toCSV(tickets(), ['ticket_id', 'item_id', 'status', 'opened_at', 'sla_due', 'closed_at']);
  await SQ.db.registerFileText('decisions_live.csv', dcsv); await SQ.db.registerFileText('remediation_live.csv', rcsv);
  await SQ.conn.query(`CREATE OR REPLACE TABLE decisions AS SELECT * FROM read_csv('decisions_live.csv', header = true, columns = {'item_id':'VARCHAR','decision':'VARCHAR','decided_by':'VARCHAR','decided_at':'TIMESTAMP','comment':'VARCHAR','delegate_to':'VARCHAR','source':'VARCHAR'})`);
  await SQ.conn.query(`CREATE OR REPLACE TABLE remediation AS SELECT * FROM read_csv('remediation_live.csv', header = true, columns = {'ticket_id':'VARCHAR','item_id':'VARCHAR','status':'VARCHAR','opened_at':'TIMESTAMP','sla_due':'TIMESTAMP','closed_at':'TIMESTAMP'})`);
  SQ.counts.decisions = drows.length; SQ.counts.remediation = tickets().length; SQ.loadedVer = DB.ver;
}
function updDb() {
  const el = $('#dbStat'); if (!el) return;
  el.className = 'dbstat ' + ({ ready: 'ready', loading: 'loading', err: 'err' }[SQ.state] || '');
  el.innerHTML = `<i></i>${SQ.state === 'ready' ? `DuckDB-WASM ${DUCK_VER} · 12 tables · loaded in ${(SQ.loadMs / 1000).toFixed(1)}s` : SQ.state === 'loading' ? 'Loading DuckDB-WASM and the dataset…' : SQ.state === 'err' ? 'DuckDB could not load: ' + esc(SQ.err) : 'Idle'}`;
  const run = $('#sqlRun'); if (run) run.disabled = SQ.state !== 'ready';
  const tl = $('#tList'); if (tl && SQ.state === 'ready') tl.innerHTML = [...TABLES.map(t => t[0]), 'decisions', 'remediation'].map(t => `<button data-tbl="${t}">${t}<span>${fmt(SQ.counts[t] ?? '')}</span></button>`).join(''), bindTables();
  if (SQ.state === 'err') { const r = $('#sqlRes'); if (r) r.innerHTML = `<div class="sqlerr">${esc(SQ.err)}\n\nThe SQL engine is loaded from cdn.jsdelivr.net. Check the connection and retry.</div><div style="padding:12px 18px"><button class="btn" id="dbRetry">${ic('refresh')}Retry</button></div>`; const b = $('#dbRetry'); if (b) b.onclick = () => { SQ.state = 'idle'; duckInit().then(() => runSql()); }; }
}
function bindTables() { $$('[data-tbl]').forEach(b => b.onclick = () => { S.sql.preset = null; S.sql.text = `SELECT *\nFROM ${b.dataset.tbl}\nLIMIT 100;`; $('#sqlTa').value = S.sql.text; hl(); $$('.preset').forEach(p => p.classList.remove('on')); runSql(); }); }
async function runSql() {
  const ta = $('#sqlTa'); if (!ta) return; S.sql.text = ta.value; const res = $('#sqlRes'); const meta = $('#sqlMeta');
  await duckInit(); if (SQ.state !== 'ready') return;
  try {
    await syncLive(); const t0 = performance.now(); const r = await SQ.conn.query(S.sql.text.replace(/;\s*$/, '')); const ms = performance.now() - t0;
    const cols = r.schema.fields.map(f => f.name); const all = r.toArray(); const data = all.slice(0, 500);
    S.sql.last = { cols, rows: all.map(x => Object.fromEntries(cols.map(c => [c, cell(x[c])]))) };
    meta.innerHTML = `<b>${fmt(all.length)}</b> row${all.length === 1 ? '' : 's'} · ${ms.toFixed(0)} ms${all.length > 500 ? ' · showing 500' : ''}`;
    res.innerHTML = all.length ? `<table><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${data.map(x => `<tr>${cols.map(c => { const v = x[c]; const n = typeof v === 'number' || typeof v === 'bigint'; return `<td class="${n ? 'n' : ''}">${v === null || v === undefined ? '<span class="null">null</span>' : esc(cell(v))}</td>`; }).join('')}</tr>`).join('')}</table>` : '<div class="empty"><b>No rows</b>The query ran and returned nothing.</div>';
    $('#sqlCsv').disabled = !all.length; res.dataset.ok = '1'; res.dataset.rows = all.length; tipResults();
  } catch (e) { meta.textContent = 'Error'; res.innerHTML = `<div class="sqlerr">${esc(e.message || e)}</div>`; res.dataset.ok = '0'; }
}
const SQL_KW = new Set('select from where join left right inner outer full cross on using group by order having limit offset with as and or not in is null like between case when then else end distinct union all exists filter over partition desc asc date timestamp interval true false cast create replace table view insert into values update delete'.split(' '));
const SQL_FN = new Set('count sum avg min max round coalesce nullif date_diff string_agg concat lower upper length substr trim row_number rank'.split(' '));
function hlSql(t) {
  return t.replace(/(--[^\n]*)|('(?:[^']|'')*')|\b(\d+(?:\.\d+)?)\b|([A-Za-z_][A-Za-z_0-9]*)|([&<>])/g, (m, c, st, n, w, x) => {
    if (c) return `<i class="c">${esc(c)}</i>`; if (st) return `<i class="s">${esc(st)}</i>`; if (n) return `<i class="n">${n}</i>`;
    if (w) { const l = w.toLowerCase(); return SQL_KW.has(l) ? `<i class="k">${w}</i>` : SQL_FN.has(l) ? `<i class="f">${w}</i>` : w; }
    return esc(x);
  });
}
function hl() { const ta = $('#sqlTa'), pre = $('#sqlHl'); if (!ta || !pre) return; pre.innerHTML = hlSql(ta.value) + '\n'; pre.scrollTop = ta.scrollTop; pre.scrollLeft = ta.scrollLeft; }
function cell(v) { if (v === null || v === undefined) return ''; if (typeof v === 'bigint') return v.toString(); if (v instanceof Date) return v.toISOString().slice(0, 19).replace('T', ' '); if (typeof v === 'number' && !Number.isInteger(v)) return String(Math.round(v * 100) / 100); return String(v); }
function vData() {
  if (!S.sql.text) { S.sql.preset = 'sod'; S.sql.text = PRESETS.find(p => p.id === 'sod').q; }
  return `<div class="ph"><div><div class="kick">Platform</div><h1>Data &amp; SQL</h1><p>The identity warehouse behind the console: HR identities, accounts, entitlements, roles, SoD rules and review items, plus live tables for the decisions and removal tickets from this session. Queries run in your browser with DuckDB-WASM.</p></div><div class="acts"><a class="btn" href="data/review_items.csv" download>${ic('dl')}review_items.csv</a></div></div>
  <div class="card"><div class="ch"><h2>Data model</h2><span class="sub">Star-like model around review items · dark-headed tables are live from this session</span></div><div class="cb erd">${erd()}</div></div>
  <div class="sqlgrid mt"><div class="card" style="align-self:start"><div class="ch"><h2>Preset queries</h2></div><div class="presets">${PRESETS.map(p => `<button class="preset ${S.sql.preset === p.id ? 'on' : ''}" data-pre="${p.id}"><span class="tag">${p.tag}</span><b>${p.t}</b><span>${p.s}</span></button>`).join('')}</div>
    <div class="ch" style="padding-top:6px"><h2>Tables</h2></div><div class="tlist" id="tList"><span class="small dim" style="padding:6px 11px">Loading…</span></div></div>
    <div class="card" style="overflow:hidden"><div class="editor"><div class="edwrap"><pre class="hl" id="sqlHl" aria-hidden="true"></pre><textarea id="sqlTa" spellcheck="false" wrap="off" autocapitalize="off" autocomplete="off" aria-label="SQL editor">${esc(S.sql.text)}</textarea></div>
      <div class="edbar"><span class="dbstat" id="dbStat"><i></i>Idle</span><span class="sp"></span><span class="small">Ctrl + Enter to run</span><button class="btn sm amb" id="sqlRun" disabled>${ic('play')}Run query</button></div></div>
      <div style="display:flex;align-items:center;gap:10px;padding:10px 16px;font-size:12.5px;color:var(--muted)"><span id="sqlMeta">Results appear here</span><span style="flex:1"></span><button class="btn sm" id="sqlCsv" disabled>${ic('dl')}CSV</button></div>
      <div class="res" id="sqlRes" tabindex="0" role="region" aria-label="Query results"></div></div></div>${pageNav('data')}`;
}
function erd() {
  const T = {
    identities: [20, 40, ['identity_id', 'manager_id →', 'full_name', 'department', 'team', 'status', 'termination_date']],
    accounts: [290, 40, ['account_id', 'identity_id →', 'app_id →', 'username', 'account_type', 'status', 'last_login_at']],
    account_entitlements: [560, 40, ['assignment_id', 'account_id →', 'entitlement_id →', 'granted_via', 'last_used_at']],
    entitlements: [830, 40, ['entitlement_id', 'app_id →', 'name', 'privileged', 'risk_level']],
    applications: [830, 300, ['app_id', 'name', 'criticality', 'sox_in_scope', 'owner_id →']],
    sod_rules: [1090, 40, ['rule_id', 'entitlement_a →', 'entitlement_b →', 'severity']],
    role_entitlements: [1090, 200, ['role_id →', 'entitlement_id →']],
    roles: [1090, 320, ['role_id', 'name', 'team']],
    review_items: [560, 270, ['item_id', 'campaign_id →', 'assignment_id →', 'identity_id →', 'reviewer_id →', 'risk_score', 'flags', 'due_at']],
    campaigns: [290, 300, ['campaign_id', 'name', 'status', 'due_at']],
    decisions: [430, 500, ['item_id →', 'decision', 'decided_by', 'decided_at']],
    remediation: [700, 500, ['ticket_id', 'item_id →', 'status', 'sla_due']]
  };
  const W = 210, RH = 17, HH = 24; const box = n => { const [x, y, c] = T[n]; return { x, y, w: n === 'sod_rules' || n === 'role_entitlements' || n === 'roles' ? 180 : W, h: HH + c.length * RH + 8 }; };
  const live = new Set(['decisions', 'remediation']);
  const rel = [['accounts', 'identities'], ['account_entitlements', 'accounts'], ['account_entitlements', 'entitlements'], ['entitlements', 'applications'], ['sod_rules', 'entitlements'], ['role_entitlements', 'entitlements'], ['roles', 'role_entitlements'], ['review_items', 'account_entitlements'], ['review_items', 'campaigns'], ['decisions', 'review_items'], ['remediation', 'review_items']];
  const ctr = n => { const b = box(n); return [b.x + b.w / 2, b.y + b.h / 2]; };
  const edge = (a, b) => { const A = box(a), B = box(b); const [ax, ay] = ctr(a), [bx, by] = ctr(b); let p1, p2;
    if (Math.abs(ax - bx) > Math.abs(ay - by) * 1.2) { p1 = ax < bx ? [A.x + A.w, ay] : [A.x, ay]; p2 = ax < bx ? [B.x, by] : [B.x + B.w, by]; const mx = (p1[0] + p2[0]) / 2; return `M${p1} C${mx},${p1[1]} ${mx},${p2[1]} ${p2}`; }
    p1 = ay < by ? [ax, A.y + A.h] : [ax, A.y]; p2 = ay < by ? [bx, B.y] : [bx, B.y + B.h]; const my = (p1[1] + p2[1]) / 2; return `M${p1} C${p1[0]},${my} ${p2[0]},${my} ${p2}`; };
  return `<svg viewBox="0 0 1290 620" role="img" aria-label="Data model diagram">${rel.map(([a, b]) => `<path class="rel" d="${edge(a, b)}"/>`).join('')}
  ${Object.entries(T).map(([n, [x, y, c]]) => { const b = box(n); return `<g class="tb ${live.has(n) ? 'live' : ''}"><rect class="b" x="${x}" y="${y}" width="${b.w}" height="${b.h}" rx="8"/><rect class="h" x="${x}" y="${y}" width="${b.w}" height="${HH}" rx="8"/><rect class="h" x="${x}" y="${y + HH - 8}" width="${b.w}" height="8"/><text class="t" x="${x + 10}" y="${y + 16}">${n}${live.has(n) ? '  · live' : ''}</text>${c.map((f, i) => `<text class="${i === 0 ? 'k' : f.includes('→') ? 'f' : ''}" x="${x + 10}" y="${y + HH + 15 + i * RH}">${i === 0 ? '◆ ' : ''}${f}</text>`).join('')}</g>`; }).join('')}</svg>`;
}
function bindData() {
  const m = $('#main');
  $$('[data-pre]', m).forEach(b => b.onclick = () => { const p = PRESETS.find(x => x.id === b.dataset.pre); S.sql.preset = p.id; S.sql.text = p.q; $('#sqlTa').value = p.q; hl(); $$('.preset').forEach(x => x.classList.toggle('on', x === b)); runSql(); if (innerWidth < 1100) $('#sqlTa').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#sqlRun', m).onclick = runSql;
  $('#sqlTa', m).onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runSql(); } if (e.key === 'Tab') { e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + '  ' + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 2; hl(); } if (e.key === 'Escape') { e.target.blur(); } };
  $('#sqlTa', m).onscroll = hl; $('#sqlTa', m).oninput = e => { hl(); S.sql.text = e.target.value; S.sql.preset = null; $$('.preset').forEach(x => x.classList.remove('on')); };
  $('#sqlCsv', m).onclick = () => { const l = S.sql.last; if (l) download('query_result.csv', toCSV(l.rows, l.cols), 'text/csv'); };
  hl(); updDb();
  duckInit().then(() => { updDb(); if (SQ.state === 'ready' && S.view === 'data') runSql(); });
}

/* ---------------- shell / router ---------------- */
const VIEWFN = { overview: [vOverview], setup: [vSetup, bindSetup], queue: [vQueue, bindQueue], workbench: [vWorkbench, bindWorkbench], sod: [vSod, bindSod], progress: [vProgress, bindProgress], remediation: [vRemediation, bindRemediation], evidence: [vEvidence, bindEvidence], data: [vData, bindData] };
function navHtml() {
  const st = stats(); const mine = myItems(S.reviewer).filter(i => !isDone(i.item_id)).length;
  const cnt = { queue: [st.open, ''], workbench: [mine, mine ? 'hot' : ''], sod: [st.sodOpen, ''], remediation: [st.remBr, st.remBr ? 'hot' : ''] };
  let sec = ''; return VIEWS.map(([k, l, g]) => { const h = g !== sec ? `<div class="navsec">${g}</div>` : ''; sec = g; const c = cnt[k]; return `${h}<a class="navi ${S.view === k ? 'on' : ''}" href="#/${k}" data-nav="${k}" title="${l}" ${S.view === k ? 'aria-current="page"' : ''}>${ic(k)}<span>${l}</span>${c && c[0] ? `<span class="cnt ${c[1]}">${fmt(c[0])}</span>` : ''}</a>`; }).join('');
}
function decorate() {
  const m = $('#main');
  $$('.tabs button, .fchip', m).forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false'));
  $$('.step', m).forEach(b => b.classList.contains('on') ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
  $$('input:not([aria-label]):not([type=radio]),select:not([aria-label]),textarea:not([aria-label])', m).forEach(x => { const l = x.closest('.fld')?.querySelector('label,.lbl') || x.closest('label.fld')?.querySelector('.lbl'); const t = x.placeholder || (l && l.textContent) || (x.id === 'qBand' ? 'Filter by risk band' : x.id === 'qApp' ? 'Filter by application' : x.id === 'wbAs' ? 'Reviewer to view as' : ''); if (t) x.setAttribute('aria-label', t); });
  addTips(m);
  $$('.tblwrap, .erd', m).forEach(el => { if (el.parentElement.classList.contains('hs')) return; const w = document.createElement('div'); w.className = 'hs'; el.parentNode.insertBefore(w, el); w.appendChild(el); const hint = document.createElement('div'); hint.className = 'hs-hint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = 'Swipe sideways for more →'; w.appendChild(hint); const upd = () => { const more = el.scrollWidth - el.clientWidth - el.scrollLeft > 4; if (el.scrollWidth > el.clientWidth + 4 && !el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); el.setAttribute('role', 'region'); el.setAttribute('aria-label', (el.closest('.card')?.querySelector('.ch h2')?.textContent || 'Table') + ' (scrollable)'); } w.classList.toggle('more', more); w.classList.toggle('scrolled', el.scrollLeft > 4); }; el.addEventListener('scroll', upd, { passive: true }); upd(); setTimeout(upd, 400); });
}
let lastView = null;
function render() {
  const v = S.view; const same = v === lastView; const y = window.scrollY;
  $('#nav').innerHTML = navHtml();
  const V = VIEWS.find(x => x[0] === v);
  $('#crumbs').innerHTML = `<a href="#/overview">Plumbline</a><span class="sep">/</span><span>${esc(V[2])}</span><span class="sep">/</span><b aria-current="page">${esc(V[1])}</b>`;
  $('#crumbR').innerHTML = `<span class="env">Demo environment</span><span>Data as of ${fdate(NOW_DAY)}, 12:00</span>`;
  const st = stats();
  $('#campPill').innerHTML = `<span class="live"></span><span class="gc-id">${DB.camp.campaign_id}</span><span class="gc-s">In progress · ${st.pctDone}%</span>`;
  const me = v === 'workbench' ? S.reviewer : DB.admin;
  $('#who').innerHTML = `<span class="wnx"><b>${esc(pname(me))}</b><span>${v === 'workbench' ? 'Reviewer' : 'Campaign admin'}</span></span>${av(me)}`;
  document.body.classList.toggle('nav-collapsed', NAVC);
  const [fv, fb] = VIEWFN[v]; $('#main').innerHTML = fv(); fb && fb(); decorate(); document.title = V[1] + ' · Plumbline Access Review & SoD';
  window.scrollTo(0, same ? y : 0); lastView = v;
}
function route() {
  const h = location.hash.replace(/^#\/?/, ''); const [v, qs] = h.split('?'); const view = VIEWFN[v] ? v : 'overview';
  if (qs) { const p = new URLSearchParams(qs); if (view === 'queue' && p.get('flag')) { S.q.flags = new Set([p.get('flag')]); S.q.status = 'open'; S.q.page = 1; } history.replaceState(null, '', '#/' + view); }
  S.view = view; document.body.classList.remove('nav-open'); $('#navOpen').setAttribute('aria-expanded', 'false'); lastFocus = null; closeDrawer(); closeModal(); render(); $('#main').focus({ preventScroll: true });
}
let NAVC = false;
function bindGlobalSearch() {
  const inp = $('#gSearch'), box = $('#gResults'); let hi = -1;
  const close = () => { box.hidden = true; hi = -1; };
  const find = t => {
    t = t.trim().toLowerCase(); if (t.length < 2 || !DB || !DB.items) return [];
    const out = [];
    for (const it of DB.items) {
      const p = DB.idn[it.identity_id]; const name = p ? p.full_name : DB.acc[it.account_id].username; const ent = DB.ent[it.entitlement_id].name;
      if ((name + ' ' + ent + ' ' + DB.app[it.app_id].name + ' ' + it.item_id).toLowerCase().includes(t)) out.push(it);
      if (out.length >= 8) break;
    }
    return out;
  };
  const draw = () => {
    const r = find(inp.value);
    if (inp.value.trim().length < 2) { close(); return; }
    box.hidden = false;
    box.innerHTML = r.length ? r.map((it, i) => { const p = DB.idn[it.identity_id]; return `<button class="gr ${i === hi ? 'hi' : ''}" data-gid="${it.item_id}" role="option"><span class="gr-n">${esc(p ? p.full_name : DB.acc[it.account_id].username)}</span><span class="gr-a">${esc(DB.ent[it.entitlement_id].name)} · ${esc(DB.app[it.app_id].name)}</span>${stChip(it)}</button>`; }).join('') + `<button class="gr all" data-gall>Show all matches in the review queue ${ic('fwd')}</button>` : `<div class="gr-empty">No review items match “${esc(inp.value.trim())}”.</div>`;
    $$('[data-gid]', box).forEach(b => b.onclick = () => { close(); itemDrawer(b.dataset.gid); });
    $('[data-gall]', box) && ($('[data-gall]', box).onclick = () => { S.q.text = inp.value.trim(); S.q.status = 'all'; S.q.page = 1; close(); inp.value = ''; if (S.view === 'queue') render(); else location.hash = '#/queue'; });
  };
  inp.oninput = () => { hi = -1; draw(); };
  inp.onfocus = draw;
  inp.onkeydown = e => {
    const items = $$('.gr', box);
    if (e.key === 'Escape') { close(); inp.blur(); }
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); hi = (hi + 1) % items.length; draw(); }
    if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); hi = (hi - 1 + items.length) % items.length; draw(); }
    if (e.key === 'Enter' && items.length) { e.preventDefault(); (items[hi] || items[0]).click(); }
  };
  document.addEventListener('click', e => { if (!e.target.closest('.gsearch')) close(); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); } });
}
async function init() {
  loadLocal();
  $('#navOpen').onclick = () => { document.body.classList.add('nav-open'); $('#navOpen').setAttribute('aria-expanded', 'true'); setTimeout(() => { const a = $('#nav .navi.on') || $('#nav .navi'); a && a.focus(); }, 280); }; $('#navClose').onclick = closeNav; $('#scrim').onclick = closeNav; $('.skip').onclick = e => { e.preventDefault(); $('#main').focus(); };
  $('#aboutLink').onclick = () => { document.body.classList.remove('nav-open'); openWelcome(false); };
  $('#aboutTop').onclick = () => openWelcome(false);
  $('#navCollapse').onclick = () => { NAVC = !NAVC; try { localStorage.setItem('plumbline.navcollapsed', NAVC ? '1' : '0'); } catch (e) { } document.body.classList.toggle('nav-collapsed', NAVC); $('#navCollapse').setAttribute('aria-pressed', NAVC ? 'true' : 'false'); $('#navCollapse').setAttribute('aria-label', NAVC ? 'Expand navigation' : 'Collapse navigation'); $('#navCollapse span').textContent = NAVC ? 'Expand' : 'Collapse'; };
  try { NAVC = localStorage.getItem('plumbline.navcollapsed') === '1'; } catch (e) { }
  if (NAVC) { $('#navCollapse').setAttribute('aria-pressed', 'true'); $('#navCollapse').setAttribute('aria-label', 'Expand navigation'); $('#navCollapse span').textContent = 'Expand'; }
  bindGlobalSearch();
  bindTips();
  loadLocal();
  $('#main').innerHTML = `<div class="ph"><div><div class="skel sk-t"></div><div class="skel sk-h"></div></div></div><div class="kpis">${'<div class="kpi"><div class="skel sk-l"></div><div class="skel sk-v"></div></div>'.repeat(6)}</div><div class="card"><div class="cb loading-msg" role="status"><span class="spin" aria-hidden="true"></span>Loading campaign data…</div></div>`;
  try { DB = await loadData(); } catch (e) { $('#crumbs').innerHTML = '<b>Data unavailable</b>'; $('#main').innerHTML = `<div class="card errbox" role="alert"><div class="erric">${ic('alert')}</div><div><b>Could not load the campaign data</b><p>${esc(e.message)}. Check the connection and try again.</p><button class="btn pri" onclick="location.reload()">${ic('refresh')}Retry</button></div></div>`; return; }
  DB.admin = DB.app.AD.owner_id; S.reviewer = DB.meta.demo_reviewer;
  DB.seedSigned = {}; const by = {}; DB.items.forEach(it => { const o = by[it.reviewer_id] = by[it.reviewer_id] || { n: 0, d: 0, last: '' }; o.n++; const d = DB.seedDec[it.item_id]; if (d && d.decision !== 'delegate') { o.d++; if (d.decided_at > o.last) o.last = d.decided_at; } });
  Object.entries(by).forEach(([r, o]) => { if (o.n === o.d) DB.seedSigned[r] = o.last; });
  $('#resetDemo').onclick = () => openModal(`<div class="mh"><h2>Reset demo data?</h2><p>Clears every decision, sign-off, exception, ticket update and scheduled campaign made in this browser.</p></div><div class="mf"><button class="btn" data-mclose>Cancel</button><button class="btn pri" id="rsGo">Reset</button></div>`, m => { $('#rsGo', m).onclick = () => { localStorage.removeItem(STORE); L = { dec: {}, rem: {}, sign: {}, mitig: {}, ruleOff: {}, camps: [], hist: [], exports: [] }; DB.ver++; S.setup = null; S.sql = {}; closeModal(); render(); toast('Demo data reset'); }; });
  window.addEventListener('hashchange', route); route();
  let seen = false; try { seen = localStorage.getItem(WELCOME_KEY) === '1'; } catch (e) { }
  if (!seen) openWelcome(true);
  window.__plumbline = { S, L: () => L, stats, DB: () => DB, SQ };
}
init();

/* ---------------- Explanations (hover / focus / tap tooltips) ---------------- */
const TIPS = {
  kpi: {
    'Completed': 'Share of review items in this campaign that already have a decision. Calculated as decided items divided by all items in scope.',
    'Completion': 'Share of review items in this campaign that already have a decision. Calculated as decided items divided by all items in scope.',
    'Open items': 'Review items that nobody has decided yet. Items that were delegated are still counted as open until the new reviewer decides.',
    'Overdue items': 'Open items that are past their reviewer deadline. Each item gets 10 days from assignment, and the count includes items whose reviewers are behind.',
    'Revoked': 'Decisions that removed access. The percentage is revokes divided by all decisions made so far.',
    'Open SoD conflicts': 'People who still hold both permissions of a segregation-of-duties rule, where neither side has been revoked or accepted with a control.',
    'Removals pending': 'Removal tickets for revoked access that reconciliation has not yet confirmed as removed. The note counts tickets open longer than the 5-day removal SLA.',
    'Active rules': 'Segregation-of-duties rules currently switched on, out of all rules defined. Switched-off rules are left out of the conflict counts.',
    'Open conflicts': 'Person-and-rule pairs where someone holds both conflicting permissions and nothing has been done yet. One person can appear in several conflicts.',
    'Critical open': 'Open conflicts on rules rated critical, mostly in payments and treasury, where fraud risk is highest.',
    'Mitigated': 'Conflicts accepted with a documented compensating control, such as extra monitoring, instead of removing access.',
    'Resolved': 'Conflicts closed because a reviewer revoked one of the two conflicting permissions.',
    'Conflict rate': 'Share of active employees who are part of at least one open conflict. People with open conflicts divided by everyone not terminated in HR.',
    'Decided on time': 'Share of decisions made before the item deadline. Calculated as on-time decisions divided by all decisions.',
    'Median time to decide': 'The middle value of the time between an item being assigned and being decided. Half of decisions were faster than this and half were slower.',
    'Reviewers': 'Number of reviewers with items in this campaign. Overdue means they have items past the deadline; at risk means they are behind the ideal pace.',
    'Signed off': 'Reviewers who confirmed their finished review, out of all reviewers. Sign-off is only possible once all of a reviewer\'s items are decided.',
  },
  stage: {
    '1 · Queued': 'Revokes waiting for a removal ticket to be opened in the target system.',
    '2 · Ticket open': 'Removal tickets that were opened and are waiting for the system owner to remove the access.',
    '3 · Removed in target': 'Access reported as removed, waiting for the next reconciliation to confirm it is really gone.',
    '4 · Verified by reconciliation': 'Removals confirmed by comparing the target system with the review decisions. Only these tickets are closed.',
  },
  sec: {
    'Overview': 'A summary of the active campaign: how far it has progressed, what is overdue, and which risks need attention first.',
    'Campaign setup': 'A four-step wizard for planning a new campaign. The scope preview is recalculated from the identity data whenever you change the scope.',
    'Review queue': 'Every item in the campaign, sorted by risk score by default. Use the column headers to sort, the filters to narrow the list, and the checkboxes to decide several items at once.',
    'My reviews': 'The reviewer workbench. Items are grouped by person, with hints showing how many teammates have the same access, and high-risk items come first.',
    'SoD analysis': 'Checks every enabled account against the segregation-of-duties rules. A conflict is resolved when one side is revoked, or mitigated when a control is documented.',
    'Progress & SLA': 'Tracks the campaign against its deadline and service levels: completion, overdue items, reviewer pace and how quickly decisions are made.',
    'Remediation': 'Follows each revoke until the access is removed. A ticket closes only when reconciliation confirms the permission is gone from the target system.',
    'Evidence pack': 'The audit record of the campaign, with control checks and a SHA-256 fingerprint. It can be exported as CSV or JSON for auditors.',
    'Data & SQL': 'The data model behind the console and a SQL console that runs DuckDB in your browser, including live tables of decisions made in this session.',
  },
  card: {
    'Burn-down': 'Open review items at the end of each day, compared with the straight ideal pace line to the due date. The dashed forecast extends the recent pace to show whether the campaign will finish on time.',
    'Needs attention': 'The biggest open risks, each linking to the screen where it can be handled. Counts are open items or tickets matching that risk.',
    'Risk mix': 'For each risk band, the filled part of the bar is the share of items already decided. Bands come from the risk score: critical 62+, high 44+, medium 26+, low below 26.',
    'Campaigns': 'All campaigns with their status, number of items, completion and revoke rate. The active campaign uses live numbers from this session.',
    'Scope preview': 'Estimated review items for the scope chosen in the wizard, split by risk band. Effort assumes about 25 seconds per item.',
    'Applications': 'Choose which systems are in scope. The item count comes from enabled accounts and their permissions in each system.',
    'Who reviews each item': 'Choose whether the line manager or the application owner reviews each item. The two-stage option is shown as coming next.',
    'Conflict matrix': 'Each cell is one rule at the crossing of two permissions, and the number is its open conflicts. Darker cells are more severe; click a cell to inspect the rule.',
    'Rule set': 'All segregation-of-duties rules with severity and open conflicts. Use the switch to exclude a rule from the analysis.',
    'Reviewers': 'One row per reviewer with progress, overdue items and status. Overdue means open items past the deadline; at risk means behind the ideal pace.',
    'By department': 'Share of review items decided in each department, lowest first. Calculated as decided items divided by the department\'s items.',
    'Decisions per day': 'Number of decisions recorded on each day, split into approvals and revokes. It shows whether reviewers are keeping up.',
    'Control checks': 'Audit checks that must pass before the evidence is final, such as all items decided, every reviewer signed off and no self-review. Each line shows the current count.',
    'Item register preview': 'A sample of the item register that goes into the export: each item with its decision, who decided and when.',
    'SoD exceptions': 'Conflicts that were accepted with a documented compensating control, listed for the auditor.',
    'Export log': 'Exports made in this browser, with time, format, row count and the SHA-256 fingerprint of the exported file.',
    'Data model': 'The tables behind the console and how they link. Dark-headed tables are live and include decisions and tickets from this session.',
    'Preset queries': 'Ready-made SQL questions. Click one to load it into the editor and run it.',
    'Tables': 'Tables available for SQL, with their row counts. Click a table to preview its columns.',
  },
  other: {
    queue: 'All review items matching the current filters. Risk is a score from 0 to 99 built from permission risk plus privileged, dormant, orphan, leaver, SoD and peer-outlier signals.',
    steps: 'The four steps of campaign setup. You can go back to any earlier step; the scope preview updates as you go.',
    reviewer: 'The selected reviewer\'s progress. The ring shows decided items divided by assigned items, and the due date is the campaign item deadline.',
    funnel: 'Removal tickets by stage, from queued to verified. The bar under each number shows that stage\'s share of all tickets.',
    tickets: 'Removal tickets with their stage and SLA. A ticket is late when it is still open more than 5 days after the revoke.',
    cert: 'Summary of the evidence pack: items, completion, revokes and verified removals. The SHA-256 fingerprint changes if any record in the register changes.',
    workbench: 'Items assigned to this reviewer, grouped by the person who holds the access. Peer hints show how many teammates have the same permission.',
    violators: 'People who break the selected rule, with when they last used each permission. Revoking one side resolves the conflict.',
    sqlres: 'Rows returned by the SQL query. Up to 500 rows are shown; the CSV download includes all rows.',
    sqled: 'Write SQL here and run it with Ctrl+Enter. Queries run in your browser with DuckDB over the campaign data and this session\'s decisions.',
  },
};
let tipSeq = 0, tipCur = null, tipPinned = false, tipHideT = null;
function tipBtn(text, label) {
  return `<button type="button" class="tipb" data-tip="${esc(text)}" aria-label="About ${esc(label)}" aria-expanded="false"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.2v4M8 4.8v.2"/></svg></button>`;
}
function addTips(root = document) {
  const q = (sel) => $$(sel, root);
  q('.kpi').forEach(k => { const l = k.querySelector('.l'); if (!l || l.querySelector('.tipb')) return; const name = l.textContent.trim(); const t = TIPS.kpi[name]; if (t) { l.insertAdjacentHTML('beforeend', tipBtn(t, name)); k.classList.add('hastip'); } });
  q('.fstage').forEach(k => { const l = k.querySelector('.l'); if (!l || l.querySelector('.tipb')) return; const name = l.textContent.trim(); const t = TIPS.stage[name]; if (t) { l.insertAdjacentHTML('beforeend', tipBtn(t, name.replace(/^\d · /, '') + ' stage')); k.classList.add('hastip'); } });
  const h1 = $('#main .ph h1'); if (h1 && root.contains(h1) && !h1.querySelector('.tipb')) { const t = TIPS.sec[VIEWS.find(x => x[0] === S.view)?.[1]]; if (t) h1.insertAdjacentHTML('beforeend', tipBtn(t, 'this page')); }
  q('#main h2').forEach(h => { if (h.closest('.ch') || h.querySelector('.tipb')) return; const key = h.textContent.trim().split(' ·')[0].replace(/\s+/g, ' '); const map = { 'Applications': 'Choose which systems are in scope. The item count comes from enabled accounts and their permissions in each system.', 'Departments': 'Optionally limit the campaign to selected departments. If none are selected, the whole company is in scope.', 'Item filters': 'Narrow which permissions become review items, for example only privileged access or only higher-risk permissions.', 'Who reviews each item': 'Choose whether the line manager or the application owner reviews each item. The two-stage option is shown as coming next.', "If there's no manager": 'Choose who reviews items for people without a manager, such as orphan or service accounts.', 'Schedule & SLA': 'Set the campaign dates and how long reviewers and removal teams have before an item counts as overdue.' }; const t = map[key] || map[h.childNodes[0]?.textContent.trim()]; if (t) h.insertAdjacentHTML('beforeend', tipBtn(t, key)); });
  q('.card > .ch').forEach(ch => { const h = ch.querySelector('h2'); if (!h || ch.querySelector('.tipb')) return; const key = h.textContent.trim(); let t = TIPS.card[key]; const rule = /^SOD-\d+/.test(key); if (!t && rule) t = 'The selected rule: the two permissions that must not be held together, its severity, and the people who hold both. Revoking one side resolves a conflict.'; if (t) { h.insertAdjacentHTML('beforeend', tipBtn(t, rule ? 'this rule' : key)); ch.parentElement.classList.add('hastip'); } });
  const put = (host, where, key, label, prepend) => { if (!host || host.dataset.tipped) return; host.dataset.tipped = '1'; host.classList.add('hastip'); const w = where ? ($(where, host) || host) : host; if (prepend) w.insertAdjacentHTML('afterbegin', tipBtn(TIPS.other[key], label)); else w.insertAdjacentHTML('beforeend', tipBtn(TIPS.other[key], label)); };
  const queueHead = $('.qhead'); if (queueHead) put(queueHead.closest('.card'), '.fbar', 'queue', 'the review queue table');
  put($('.steps'), null, 'steps', 'the setup steps');
  const rev = $('.revhd'); if (rev) put(rev.closest('.card'), '.revhd', 'reviewer', 'reviewer progress');
  put($('.cert'), null, 'cert', 'the evidence summary');
  if (S.view === 'remediation') $$('.card').forEach(c => { if ($('.fbar', c) && c.querySelector('table')) put(c, '.fbar', 'tickets', 'the ticket table'); });
  if (S.view === 'workbench') $$('.card').forEach(c => { if (c.querySelector('.pgroup')) put(c, '.fbar', 'workbench', 'the review list'); });
  if (S.view === 'sod') { const tb = $$('.card table.tbl').find(t => /Person/.test(t.querySelector('th')?.textContent || '') && !t.classList.contains('ruletbl')); const c = tb && tb.closest('.card'); if (c && !$('.ch .tipb', c)) { const h = $('.ch h2', c); if (h) { h.insertAdjacentHTML('beforeend', tipBtn(TIPS.other.violators, 'the violator list')); c.classList.add('hastip'); } else put(c, null, 'violators', 'the violator list', true); } }
  const sq = $('.editor'); if (sq && !sq.dataset.tipped) { sq.dataset.tipped = '1'; sq.insertAdjacentHTML('beforebegin', `<div class="tipline sqltip"><span>SQL editor</span>${tipBtn(TIPS.other.sqled, 'the SQL editor')}</div>`); }
  tipResults();
}
function tipResults() { const r = $('#sqlRes'); if (!r || !r.querySelector('table')) return; const card = r.closest('.card'); if (!card) return; let head = $('.reshead', card) || $('.ch', card); if (!head) { r.insertAdjacentHTML('beforebegin', `<div class="tipline reshead"><span>Query results</span>${tipBtn(TIPS.other.sqlres, 'the query results')}</div>`); } else if (!head.querySelector('.tipb')) head.insertAdjacentHTML('beforeend', tipBtn(TIPS.other.sqlres, 'the query results')); }
function tipEl() { let t = $('#tip'); if (!t) { t = document.createElement('div'); t.id = 'tip'; t.className = 'tip'; t.setAttribute('role', 'tooltip'); t.hidden = true; document.body.appendChild(t); } return t; }
function showTip(btn, pinned = false) {
  clearTimeout(tipHideT); const t = tipEl();
  if (tipCur && tipCur !== btn) tipCur.setAttribute('aria-expanded', 'false');
  if (tipCur && tipCur !== btn) tipCur.removeAttribute('aria-describedby');
  tipCur = btn; tipPinned = pinned; btn.setAttribute('aria-describedby', 'tip');
  t.textContent = btn.dataset.tip; t.id = 'tip'; t.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  const r = btn.getBoundingClientRect(); const pad = 8; t.style.left = '0px'; t.style.top = '0px';
  const w = t.offsetWidth, h = t.offsetHeight; const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  let left = r.left + r.width / 2 - w / 2; left = Math.max(pad, Math.min(left, vw - w - pad));
  let top = r.bottom + 8; let place = 'below';
  if (top + h > vh - pad && r.top - h - 8 > pad) { top = r.top - h - 8; place = 'above'; }
  top = Math.max(pad, Math.min(top, vh - h - pad));
  t.style.left = Math.round(left) + 'px'; t.style.top = Math.round(top) + 'px'; t.dataset.place = place;
  t.style.setProperty('--ax', Math.round(r.left + r.width / 2 - left) + 'px');
}
function hideTip(force = false) { if (tipPinned && !force) return; const t = $('#tip'); if (t) t.hidden = true; if (tipCur) { tipCur.setAttribute('aria-expanded', 'false'); tipCur.removeAttribute('aria-describedby'); } tipCur = null; tipPinned = false; }
function bindTips() {
  document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const b = e.target.closest('.tipb'); const host = e.target.closest('.hastip'); const tb = b || (host && !e.target.closest('a,button,input,select,textarea,label,[role=button],tr.click,.mx td.rule') ? host.querySelector('.tipb') : null); if (tb) showTip(tb, tipPinned && tipCur === tb); });
  document.addEventListener('pointerout', e => { if (e.pointerType === 'touch') return; const from = e.target.closest('.tipb, .hastip'); if (!from) return; const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tipb, .hastip, #tip'); if (to === from || (to && from.contains && from.contains(to))) return; tipHideT = setTimeout(() => hideTip(), 120); });
  document.addEventListener('focusin', e => { const b = e.target.closest('.tipb'); if (b) showTip(b); else if (tipCur && !tipPinned) hideTip(true); });
  document.addEventListener('focusout', e => { if (e.target.closest('.tipb')) hideTip(true); });
  document.addEventListener('click', e => {
    const b = e.target.closest('.tipb');
    if (b) { e.preventDefault(); e.stopPropagation(); if (tipCur === b && tipPinned) hideTip(true); else showTip(b, true); return; }
    if (e.target.closest('#tip')) return;
    if (tipCur) hideTip(true);
    const host = e.target.closest('.hastip');
    if (host && matchMedia('(hover: none)').matches && !e.target.closest('a,button,input,select,textarea,label,[role=button],tr.click,.mx td.rule')) { const tb = host.querySelector('.tipb'); if (tb) showTip(tb, true); }
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && tipCur) { hideTip(true); } });
  window.addEventListener('scroll', () => { if (tipCur && !tipPinned) hideTip(true); else if (tipCur) showTip(tipCur, true); }, true);
  window.addEventListener('resize', () => hideTip(true));
}

})();
