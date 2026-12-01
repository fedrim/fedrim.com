(function () {
  'use strict';
  const SH = JSON.parse(document.getElementById('site-hero').textContent), HP = SH.hp || 'ov-hero';
  const $ = (s, r) => (r || document).querySelector(s);
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const moneyM = n => { n = Number(n || 0); return n >= 1e5 ? '$' + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + 'M' : '$' + Math.round(n).toLocaleString('en-US'); };
  function el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) { if (v === null || v === undefined || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v); }
    for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return e;
  }
  const HERO = { nodes: [], links: [], yaw: -0.6, pitch: 0.3, dist: 2.9, raf: 0, sig: '' };
  const heroHash = str => { let h = 0; for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0; return Math.abs(h); };
  function heroGraph() {
    const F = window.FEDRIM_GRAPH; if (!F || !F.n || !F.n.length) return null;
    const nodes = F.n.map(r => ({ id: r[0], hub: !!(r[1] & 1), vas: !!(r[1] & 2), okind: r[2], name: r[3], w: r[4], rn: r[5] })), links = F.l.map(r => ({ a: nodes[r[0]].id, b: nodes[r[1]].id, g: r[2], w: r[3], t: r[4] }));
    let N = nodes; const CAP = Math.min(420, N.filter(n => n.hub).length + 260); if (N.length > CAP) { const keepN = new Set(N.filter(n => n.hub).map(n => n.id)); N.filter(n => !n.hub).sort((x, y) => y.w - x.w).slice(0, Math.max(0, CAP - keepN.size)).forEach(n => keepN.add(n.id)); N = N.filter(n => keepN.has(n.id)); }
    const ids = new Set(N.map(n => n.id)); return { nodes: N, links: links.filter(l => ids.has(l.a) && ids.has(l.b)) };
  }
  function heroLayout(G) {   // a free three-dimensional layout: centers as hubs, partners pulled in by shared records
    const N = G.nodes, L = G.links, idx = new Map(N.map((n, i) => [n.id, i])); const n = N.length;
    const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), VX = new Float64Array(n), VY = new Float64Array(n), VZ = new Float64Array(n);
    N.forEach((d, i) => { const h = heroHash(d.id); X[i] = ((h % 1000) / 500 - 1) * .9; Y[i] = (((h >> 10) % 1000) / 500 - 1) * .9; Z[i] = (((h >> 20) % 1000) / 500 - 1) * .9; });
    const LA = L.map(l => idx.get(l.a)), LB = L.map(l => idx.get(l.b)), LD = L.map(l => .3 + .6 / (1 + Math.log2(1 + l.w))), LS = L.map(l => Math.min(1, .2 + .1 * Math.log2(1 + l.w))), rep = N.map(d => d.hub ? .012 : .0022);
    for (let it = 0; it < 220; it++) { const a = 1 - it / 220, cool = .08 + .5 * a; for (let i = 0; i < n; i++) { VX[i] *= .4; VY[i] *= .4; VZ[i] *= .4; }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i]; let d2 = dx * dx + dy * dy + dz * dz; if (d2 < 1e-4) { dx = 1e-3; dy = 1e-3; dz = -1e-3; d2 = 3e-6; } if (d2 > 1.2) continue; const f = (rep[i] + rep[j]) / (d2 + .002), dd = Math.sqrt(d2); dx /= dd; dy /= dd; dz /= dd; VX[i] -= dx * f; VY[i] -= dy * f; VZ[i] -= dz * f; VX[j] += dx * f; VY[j] += dy * f; VZ[j] += dz * f; }
      for (let k = 0; k < LA.length; k++) { const i = LA[k], j = LB[k]; const dx = X[j] - X[i], dy = Y[j] - Y[i], dz = Z[j] - Z[i]; const dd = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const f = (dd - LD[k]) * LS[k] * .5 / dd, wi = N[i].hub ? .25 : 1, wj = N[j].hub ? .25 : 1; VX[i] += dx * f * wi; VY[i] += dy * f * wi; VZ[i] += dz * f * wi; VX[j] -= dx * f * wj; VY[j] -= dy * f * wj; VZ[j] -= dz * f * wj; }
      for (let i = 0; i < n; i++) { VX[i] -= X[i] * .02; VY[i] -= Y[i] * .02; VZ[i] -= Z[i] * .02; const v = Math.hypot(VX[i], VY[i], VZ[i]), m = v > cool ? cool / v : 1; X[i] += VX[i] * m; Y[i] += VY[i] * m; Z[i] += VZ[i] * m; } }
    { let mx = 0, my = 0, mz = 0; for (let i = 0; i < n; i++) { mx += X[i]; my += Y[i]; mz += Z[i]; } mx /= n || 1; my /= n || 1; mz /= n || 1; for (let i = 0; i < n; i++) { X[i] -= mx; Y[i] -= my; Z[i] -= mz; } }
    const rs = N.map((d, i) => Math.hypot(X[i], Y[i], Z[i])), r90 = rs.slice().sort((a, b) => a - b)[Math.round(.9 * (n - 1))] || 1, kk = .8 / r90;
    N.forEach((d, i) => { let m = kk; const r = rs[i] * kk; if (r > 1) m = kk * (1 + Math.log(r)) / r; d.x = X[i] * m; d.y = Y[i] * m; d.z = Z[i] * m; });
    { const ex = N.map(() => 0), cp = Math.cos(HERO.pitch), sp = Math.sin(HERO.pitch);   // its drawn extent over a full turn, so it is sized once and stays inside the box
      for (let k = 0; k < 24; k++) { const yw = k * Math.PI / 12, c1 = Math.cos(yw), s1 = Math.sin(yw); N.forEach((d, i) => { const x1 = d.x * c1 - d.z * s1, z1 = d.x * s1 + d.z * c1, y2 = d.y * cp - z1 * sp, z2 = d.y * sp + z1 * cp; ex[i] = Math.max(ex[i], Math.hypot(x1, y2) * HERO.dist / (HERO.dist - z2)); }); }
      ex.sort((a, b) => a - b); HERO.ext = ex[Math.round(.97 * (ex.length - 1))] || 1; }
    HERO.nodes = N; HERO.links = L; HERO.LA = LA; HERO.LB = LB;
  }
  function heroGlow(e, W, Hh, x, y, R) {   // the glow behind the graph follows its centre and size
    const k = W + 'x' + Hh; if (!e || HERO.gk === k) return; HERO.gk = k;
    e.style.setProperty('--hx', Math.round(x) + 'px'); e.style.setProperty('--hy', Math.round(y) + 'px'); e.style.setProperty('--hgr', Math.round(R * 1.9) + 'px'); }
  function heroDraw() {
    const cv = $('#' + HP + '-c'); if (!cv || !HERO.nodes.length) return; const dpr = devicePixelRatio || 1, W = cv.clientWidth, Hh = cv.clientHeight; if (!W || !Hh) return; if (HERO.cw !== W) { HERO.cw = W; HERO.cxf = parseFloat(getComputedStyle(cv).getPropertyValue('--hero-cx')) || .72; }
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
    const cy = Math.cos(HERO.yaw), sy = Math.sin(HERO.yaw), cp = Math.cos(HERO.pitch), sp = Math.sin(HERO.pitch), hx0 = W * (HERO.cxf || .72), hy0 = Hh * .45, hR = Math.max(80, Math.min(W - hx0, hy0, Hh - hy0) - 20), sc = hR / (HERO.ext || 1); HERO.cx = hx0; HERO.cy = hy0; HERO.cr = hR; heroGlow(cv.parentElement, W, Hh, hx0, hy0, hR); const nH = HERO.nodes.filter(d => d.hub).length, kR = Math.min(1, Math.sqrt(36 / Math.max(1, nH))), kL = Math.max(.3, Math.min(1, 500 / Math.max(1, HERO.links.length)));
    const P = HERO.nodes.map(d => { const x1 = d.x * cy - d.z * sy, z1 = d.x * sy + d.z * cy; const y2 = d.y * cp - z1 * sp, z2 = d.y * sp + z1 * cp; const per = HERO.dist / (HERO.dist - z2); return { x: hx0 + x1 * sc * per, y: hy0 - y2 * sc * per, z: z2, per }; });
    const GC = { patent: '#4cc9f0', emph: '#ff7a3d', tie: '#c77dff', ctx: '#7c8aa5', crada: '#3ddc97' };
    for (let k = 0; k < HERO.links.length; k++) { const a = P[HERO.LA[k]], b = P[HERO.LB[k]]; const z = (a.z + b.z) / 2; c.strokeStyle = GC[HERO.links[k].g] || GC.ctx; c.globalAlpha = .5 * kL * (.35 + .65 * (z + 1) / 2); c.lineWidth = Math.max(.5, Math.min(4, .6 + Math.log2(1 + HERO.links[k].w) * .9)) * (a.per + b.per) / 2 * .6 * (.5 + .5 * kR); c.shadowBlur = 6; c.shadowColor = c.strokeStyle; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    HERO.P = P; if (HERO.hot != null && HERO.links[HERO.hot]) { const k = HERO.hot, a = P[HERO.LA[k]], b = P[HERO.LB[k]]; c.globalAlpha = 1; c.strokeStyle = '#ffffff'; c.lineWidth = 2.6; c.shadowBlur = 12; c.shadowColor = GC[HERO.links[k].g] || GC.ctx; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
    c.shadowBlur = 0; const ord = HERO.nodes.map((d, i) => i).sort((i, j) => P[i].z - P[j].z);
    for (const i of ord) { const d = HERO.nodes[i], p = P[i]; const r = (d.hub ? Math.max(4, Math.min(26, 3 + 2.2 * Math.sqrt(d.w)) * kR) : Math.max(2, Math.min(11, 1.5 + 1.2 * Math.sqrt(d.w)) * (.6 + .4 * kR))) * p.per * .8; (HERO.R || (HERO.R = []))[i] = r; c.globalAlpha = .5 + .5 * (p.z + 1) / 2; c.fillStyle = d.hub ? '#e9eef6' : d.vas ? GC.ctx : ((d.okind === 'univ' || d.okind === 'hosp') ? GC.patent : (d.okind === 'co' || d.okind === 'large') ? GC.tie : d.okind === 'npc' ? GC.crada : GC.ctx); if (d.hub) { c.shadowBlur = 18 * kR; c.shadowColor = '#4cc9f0'; } c.beginPath(); c.arc(p.x, p.y, r, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0; }
    c.globalAlpha = 1;
    if (HERO.hotN != null && P[HERO.hotN]) { const p = P[HERO.hotN]; c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.beginPath(); c.arc(p.x, p.y, ((HERO.R || [])[HERO.hotN] || 3) + 3, 0, Math.PI * 2); c.stroke(); }
  }
  function heroSpin() { cancelAnimationFrame(HERO.raf); const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!HERO.io && window.IntersectionObserver) { HERO.io = new IntersectionObserver(es => { const v = es[es.length - 1].isIntersecting; HERO.off = !v; if (v && !HERO.raf) heroSpin(); }); HERO.io.observe(document.getElementById(HP)); }   // site
    const step = () => { if (HERO.off) { HERO.raf = 0; return; } const vw = document.getElementById('view-overview'), on = !vw || vw.classList.contains('on'); if (on && !document.hidden) { if (!HERO.hold) HERO.yaw += .0022; heroDraw(); } HERO.raf = requestAnimationFrame(step); };
    if (still) heroDraw(); else HERO.raf = requestAnimationFrame(step); }
  function heroCount(el, target, text) { const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; if (still || !(target > 0)) { el.textContent = text; return; }
    const m = /^([^0-9]*)([0-9.,]+)(.*)$/.exec(text); if (!m) { el.textContent = text; return; } const dec = m[2].includes('.') ? 1 : 0, t0 = performance.now();
    (function step(t) { const k = Math.min(1, (t - t0) / 1100), q = 1 - Math.pow(1 - k, 3); const v = target * q; el.textContent = m[1] + (dec ? v.toFixed(1) : Math.round(v).toLocaleString('en-US')) + m[3]; if (k < 1) requestAnimationFrame(step); else el.textContent = text; })(t0); }
  function renderHero(d, SH) {
    const hero = $('#' + HP + ''); if (!hero) return; hero.hidden = false; { const vw = document.getElementById('view-overview'); if (vw) vw.classList.add('has-hero'); }
    if (!SH.home) $('#' + HP + '-eyebrow').textContent = SH.eyebrow;
    if (!SH.home) { const kh = $('#' + HP + '-k'); kh.replaceChildren();
    { const hh = $('#' + HP + '-h'); if (hh) hh.replaceChildren(el('em', null, SH.em), SH.rest);
      const cue = $('#' + HP + '-cue'); if (cue) cue.textContent = SH.cue; }
    const items = SH.k.map(k => [k[0], fmt(k[0]), k[1], k[2] || '']);
    for (const [n, txt, l, sb] of items) { const v = el('div', { class: 'v' }, txt); kh.append(el('div', { class: 'k' }, v, el('div', { class: 'l' }, l, sb ? el('span', { class: 'sub' }, ' · ' + sb) : ''))); heroCount(v, typeof n === 'number' ? (txt.startsWith('$') ? parseFloat(txt.replace(/[^0-9.]/g, '')) : n) : 0, txt); }
    const rows = SH.firsts;
    const fh = $('#' + HP + '-first'); fh.replaceChildren();
    for (const r of rows) fh.append(el('a', { class: 'fc', href: r.href }, el('b', null, r.site), el('span', null, r.line), el('i', null, r.with))); }
    const tryGraph = (n) => { const G = heroGraph(); if (!G || !G.nodes.length) { if (n < 60) setTimeout(() => tryGraph(n + 1), 500); return; } const sig = d.kind + ':' + (d.id || '') + ':' + G.nodes.length; if (sig !== HERO.sig) { HERO.sig = sig; heroLayout(G); } heroSpin(); };
    tryGraph(0);
  }
  window.addEventListener('resize', () => heroDraw());
  { const box = $('#' + HP + ''), cv = $('#' + HP + '-c'); if (box && cv) {
    const tip = document.createElement('div'); tip.id = HP + '-tip'; tip.setAttribute('role', 'status'); tip.hidden = true; box.append(tip);
    const KIND = { univ: 'University', hosp: 'Hospital or institute', co: 'Company', large: 'Company', npc: 'VA nonprofit or research foundation', fed: 'Federal agency' };
    const seg = (px, py, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1e-6; let t = ((px - a.x) * dx + (py - a.y) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy)); };
    const pick = (px, py, slack) => { const P = HERO.P; if (!P) return null; let bn = -1, bd = 1e9;   // a dot first, then the nearest line; the one nearer the viewer wins a tie
      for (let i = 0; i < P.length; i++) { const r = ((HERO.R || [])[i] || 3) + 2 + slack / 2, d = Math.hypot(px - P[i].x, py - P[i].y); if (d <= r && d - P[i].z * 2 < bd) { bd = d - P[i].z * 2; bn = i; } }
      if (bn >= 0) return { node: bn };
      let bl = -1; bd = 1e9; for (let k = 0; k < HERO.links.length; k++) { const a = P[HERO.LA[k]], b = P[HERO.LB[k]], d = seg(px, py, a, b); if (d <= 5 + slack) { const sc = d - (a.z + b.z) * 1.5; if (sc < bd) { bd = sc; bl = k; } } }
      return bl >= 0 ? { link: bl } : null; };
    const line = (cls, t) => { const d = document.createElement(cls === 'b' ? 'b' : 'div'); if (cls && cls !== 'b') d.className = cls; d.textContent = t; return d; };
    const show = (h, px, py) => { const N = HERO.nodes, kids = [];
      if (h.link != null) { const i = HERO.LA[h.link], j = HERO.LB[h.link], a = N[i], b = N[j], n = HERO.links.reduce((s, m, k) => s + ((HERO.LA[k] === i && HERO.LB[k] === j) || (HERO.LA[k] === j && HERO.LB[k] === i) ? m.w : 0), 0);
        kids.push(line('b', `${a.name || 'VA medical center'} ↔ ${b.name || 'partner'}`), line('m', `${fmt(n)} ${SH.home ? 'patent ' : ''}${n === 1 ? 'record' : 'records'} on this line`)); }
      else { const d = N[h.node]; kids.push(line('b', d.name || 'Unnamed'), line('m', SH.home ? `${fmt(d.rn || 0)} ${d.rn === 1 ? 'patent record' : 'patent records'}` : d.hub ? 'VA medical center' : d.vas ? 'VA medical center outside this scope' : (KIND[d.okind] || 'Partner organization'))); }
      tip.replaceChildren(...kids); tip.hidden = false; const bw = box.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = Math.max(8, Math.min(bw - tw - 8, px + 14)) + 'px'; tip.style.top = (py - th - 12 < 8 ? py + 18 : py - th - 12) + 'px'; };
    const clear = hold => { const ch = HERO.hot != null || HERO.hotN != null; HERO.hot = null; HERO.hotN = null; HERO.hold = !!hold; tip.hidden = true; if (ch) heroDraw(); };
    const move = (e, slack) => { if (e.target && e.target.closest && e.target.closest('a, button')) { clear(false); return; }
      const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, small = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
      if (!(SH.home && window.matchMedia && window.matchMedia('(max-width: 640px)').matches) && ((small && !SH.home) ? py < r.height * .45 : px < r.width * ((HERO.cxf || .72) - .3))) { clear(false); return; }   // the faded part of the picture does not answer
      const inDisk = HERO.cr ? Math.hypot(px - HERO.cx, py - HERO.cy) <= HERO.cr + 24 : false, h = pick(px, py, slack);
      if (!h) { clear(inDisk); return; } HERO.hold = true; const hot = h.link != null ? h.link : null, hn = h.node != null ? h.node : null;
      if (hot !== HERO.hot || hn !== HERO.hotN) { HERO.hot = hot; HERO.hotN = hn; heroDraw(); } show(h, px, py); };
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e, 0); }); box.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') clear(false); });
    box.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { move(e, 9); if (tip.hidden) HERO.hold = false; } });
    box.addEventListener('pointercancel', e => { if (e.pointerType === 'touch') clear(false); });
    document.addEventListener('pointerdown', e => { if (!box.contains(e.target)) clear(false); });
  } }

  renderHero(SH.d, SH);
})();
