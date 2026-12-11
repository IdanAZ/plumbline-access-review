(() => {
  if (window.__v) return;
  const css = document.createElement('style');
  css.textContent = `
  #tip{display:none!important}
  #vcur{position:fixed;left:0;top:0;width:34px;height:34px;z-index:2147483000;pointer-events:none;transform:translate(-100px,-100px);will-change:transform}
  #vcur svg{position:absolute;left:0;top:0;filter:drop-shadow(0 2px 3px rgba(20,16,30,.45));transition:transform .12s}
  #vcur.dn svg{transform:scale(.86)}
  #vcur .halo{position:absolute;left:-9px;top:-9px;width:22px;height:22px;border-radius:50%;background:rgba(110,47,120,.18);border:1.5px solid rgba(110,47,120,.55)}
  .vrip{position:fixed;z-index:2147482999;pointer-events:none;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid #6E2F78;background:rgba(110,47,120,.22);animation:vrip .65s ease-out forwards}
  @keyframes vrip{from{transform:scale(.4);opacity:1}to{transform:scale(4.2);opacity:0}}
  .vhl{position:fixed;z-index:2147482998;pointer-events:none;border-radius:8px;border:2.5px solid #6E2F78;box-shadow:0 0 0 6px rgba(110,47,120,.18);animation:vhl 1s ease-out forwards}
  @keyframes vhl{0%{opacity:0;transform:scale(1.04)}15%{opacity:1;transform:scale(1)}70%{opacity:1}100%{opacity:0}}
  #vcap{width:max-content;position:fixed;left:50%;bottom:34px;z-index:2147483100;transform:translate(-50%,14px);opacity:0;transition:opacity .35s,transform .35s;pointer-events:none;display:flex;align-items:center;gap:16px;max-width:1500px;padding:15px 28px 15px 16px;border-radius:16px;background:rgba(24,20,34,.94);box-shadow:0 14px 40px rgba(10,6,20,.38),0 0 0 1px rgba(255,255,255,.07);font:600 26px/1.25 Inter,system-ui,sans-serif;color:#fff;letter-spacing:-.005em}
  #vcap.on{opacity:1;transform:translate(-50%,0)}
  #vcap .st{flex:none;font:700 15px/1 Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;background:#6E2F78;color:#fff;padding:9px 12px;border-radius:9px}
  #vcap .tx b{color:#E3C8E8;font-weight:700}
  #vcard{position:fixed;inset:0;z-index:2147483200;opacity:0;pointer-events:none;transition:opacity .7s;display:flex;align-items:center;justify-content:center;background:radial-gradient(900px 600px at 78% 12%,rgba(120,50,130,.45),transparent 70%),radial-gradient(800px 520px at 8% 100%,rgba(70,50,140,.35),transparent 70%),linear-gradient(160deg,#1B1620 0%,#2A2133 55%,#1a1424 100%);color:#fff;font-family:Inter,system-ui,sans-serif}
  #vcard.on{opacity:1}
  #vcard .in{width:1280px;transform:translateY(10px);transition:transform .9s}
  #vcard.on .in{transform:none}
  #vcard .brand{display:flex;align-items:center;gap:22px}
  #vcard .brand svg{width:84px;height:84px}
  #vcard .brand .n{font:800 84px/1 Inter;letter-spacing:-.03em}
  #vcard h1{font:600 46px/1.15 Inter;letter-spacing:-.02em;margin:34px 0 0;color:#E3C8E8}
  #vcard p{font:400 27px/1.5 Inter;color:rgba(255,255,255,.76);margin:22px 0 0;max-width:980px}
  #vcard .rule{width:96px;height:5px;border-radius:3px;background:#C98A1A;margin-top:38px}
  #vcard .foot{margin-top:44px;font:600 25px/1.4 Inter;color:#fff}
  #vcard .foot span{color:rgba(255,255,255,.62);font-weight:400}
  #vcard .url{margin-top:38px;display:inline-block;font:700 40px/1 Inter;letter-spacing:-.01em;padding:20px 30px;border-radius:14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18)}
  #vcard .meta{display:flex;flex-direction:column;gap:10px;margin-top:30px;font:500 25px/1.3 Inter;color:rgba(255,255,255,.8)}
  #vcard .chip{display:inline-block;margin-top:34px;font:600 18px/1 Inter;letter-spacing:.08em;text-transform:uppercase;padding:9px 14px;border-radius:99px;border:1px solid rgba(255,255,255,.28);color:rgba(255,255,255,.8)}
  `;
  document.head.appendChild(css);
  const cur = document.createElement('div'); cur.id = 'vcur';
  cur.innerHTML = '<div class="halo"></div><svg width="34" height="34" viewBox="0 0 34 34"><path d="M5 3v22.5l5.6-5.3 3.7 8.6 4-1.7-3.7-8.4h8L5 3z" fill="#fff" stroke="#1d1626" stroke-width="2" stroke-linejoin="round"/></svg>';
  const cap = document.createElement('div'); cap.id = 'vcap'; cap.setAttribute('aria-hidden', 'true');
  const card = document.createElement('div'); card.id = 'vcard'; card.setAttribute('aria-hidden', 'true');
  document.body.append(cur, cap, card);
  const mv = e => { cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; };
  document.addEventListener('mousemove', mv, true);
  document.addEventListener('mousedown', e => { cur.classList.add('dn'); const r = document.createElement('div'); r.className = 'vrip'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 800); }, true);
  document.addEventListener('mouseup', () => cur.classList.remove('dn'), true);
  const LOGO = '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#6E2F78"/><path d="M16 5v7" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M16 12l5.5 7L16 27l-5.5-8z" fill="#fff"/></svg>';
  window.__v = {
    cap(step, html) { cap.innerHTML = `<span class="st">${step}</span><span class="tx">${html}</span>`; cap.classList.add('on'); },
    capOff() { cap.classList.remove('on'); },
    title() { card.innerHTML = `<div class="in"><div class="brand">${LOGO}<span class="n">Plumbline</span></div><h1>Access Review &amp; SoD Analytics</h1><p>Find the access nobody needs, catch dangerous combinations, and prove it was fixed. A walkthrough of the working demo, with 13 new identity hygiene controls.</p><div class="rule"></div><div class="foot">Idan Azarya <span>· Data engineering for identity and access management</span></div><span class="chip">Fictional bank · synthetic data</span></div>`; card.classList.add('on'); },
    end() { card.innerHTML = `<div class="in"><div class="brand">${LOGO}<span class="n">Plumbline</span></div><h1>Access Review &amp; SoD Analytics</h1><div class="url">plumbline-access-review.pages.dev</div><div class="meta"><div>Idan Azarya <span style="color:rgba(255,255,255,.55)">· Data engineer, infrastructure and IAM / IGA</span></div><div style="color:rgba(255,255,255,.62)">github.com/IdanAZ/plumbline-access-review &nbsp;·&nbsp; linkedin.com/in/idan-azarya</div></div><span class="chip">Fictional bank · synthetic data</span></div>`; card.classList.add('on'); },
    cardOff() { card.classList.remove('on'); },
    hl(r) { const d = document.createElement('div'); d.className = 'vhl'; Object.assign(d.style, { left: r.x - 5 + 'px', top: r.y - 5 + 'px', width: r.width + 10 + 'px', height: r.height + 10 + 'px' }); document.body.appendChild(d); setTimeout(() => d.remove(), 1100); },
  };
})();
