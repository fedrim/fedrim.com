(function () {
  'use strict';
  const B = document.querySelector('.tk');
  if (!B) return;
  const V = B.querySelector('.tk-view'), T = B.querySelector('.tk-track'), L = B.querySelector('.tk-list'), P = B.querySelector('.tk-btn');
  const KEY = 'fedrim-ticker', SPEED = 60;
  const still = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
  let paused = false, hover = false, focus = false, held = false, anim = null, copy = null, w = 0, rt = 0, rq = 0, sig = '';
  try { paused = localStorage.getItem(KEY) === 'paused'; } catch (e) {}

  const dur = () => anim.effect.getTiming().duration;
  const keys = a => { try { return a.matches(':focus-visible'); } catch (e) { return true; } };   // focus that came by keyboard, not by a click
  const run = () => { if (anim) { if (paused || hover || focus) anim.pause(); else anim.play(); } };
  const share = () => !anim ? 0 : held ? (V.scrollLeft % w) / w : (anim.currentTime % dur()) / dur();
  const size = () => L.getBoundingClientRect().width.toFixed(1) + '/' + V.clientWidth;
  const bar = () => {
    const d = document.createElement('div');
    d.className = 'tk-sbp';
    d.style.cssText = 'position:absolute;visibility:hidden;width:64px;height:64px;overflow:scroll';
    B.append(d);
    const t = d.offsetHeight - d.clientHeight;
    d.remove();
    return Math.max(0, t);
  };
  const gauge = () => B.style.setProperty('--tk-sb', (B.classList.contains('on') && !held ? bar() : Math.max(0, V.offsetHeight - V.clientHeight)) + 'px');
  function face() {
    const t = paused ? 'Play' : 'Pause';
    P.classList.toggle('paused', paused);
    P.setAttribute('aria-label', t);
    P.querySelector('span').textContent = t;
  }
  function stop() {
    if (anim) { anim.cancel(); anim = null; }
    if (copy) { copy.remove(); copy = null; }
    held = false;
    B.classList.remove('on', 'held');
    P.hidden = true;
    w = 0;
    gauge();
    sig = size();
  }
  const whole = () => {
    const v = V.getBoundingClientRect().left, at = V.scrollLeft + 18;
    for (const item of T.querySelectorAll('.tk-list > li')) {
      const box = item.getBoundingClientRect(), x0 = box.left - v + V.scrollLeft;
      if (x0 + box.width > at + 1) return Math.max(0, Math.round(x0 - 18));
    }
    return V.scrollLeft;
  };
  function hold(v) {
    if (!anim) return;
    if (v && !held) {
      const x = share() * w;
      held = true;
      B.classList.add('held');
      anim.pause();   // paused first: a running animation set to 0 runs on a frame before a pause takes hold, and the row would stand 1-2 px off
      anim.currentTime = 0;
      V.scrollLeft = x;
      const to = whole();
      if (Math.abs(to - V.scrollLeft) > 0.5) {
        if (still.matches || typeof V.scrollTo !== 'function') V.scrollLeft = to;
        else V.scrollTo({ left: to, behavior: 'smooth' });
      }
    } else if (!v && held) {
      const x = share() * w;
      held = false;
      B.classList.remove('held');
      V.scrollLeft = 0;
      anim.currentTime = x / w * dur();
    }
    run();
    gauge();
  }
  function dub() {
    copy = L.cloneNode(true);
    copy.classList.add('tk-copy');
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a').forEach(a => a.setAttribute('tabindex', '-1'));
    copy.addEventListener('mousedown', e => e.preventDefault());
    T.append(copy);
  }
  function set() {
    const fits = L.getBoundingClientRect().width <= V.clientWidth + 1;
    if (still.matches || fits || typeof T.animate !== 'function') { stop(); return; }
    const at = share();   // a resize keeps the place
    if (anim) { anim.cancel(); anim = null; }
    held = false;
    B.classList.remove('held');
    B.classList.add('on');
    V.scrollLeft = 0;
    const w1 = L.getBoundingClientRect().width;   // one row with its trailing gap
    if (!copy) dub();
    w = w1;
    anim = T.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (-w) + 'px)' }], { duration: w / SPEED * 1000, iterations: Infinity });
    anim.currentTime = at * dur();
    P.hidden = false;
    hold(paused);   // sets it running or holds it, and takes the scrollbar's measure
    sig = size();
  }
  function bring(a) {
    const x = Math.max(0, a.closest('li').getBoundingClientRect().left - L.getBoundingClientRect().left);
    if (held) V.scrollLeft = x;
    else { anim.currentTime = x / w * dur(); V.scrollLeft = 0; }
  }
  function show(a) {
    const r = a.getBoundingClientRect(), v = V.getBoundingClientRect();
    if (r.left < v.left || r.right > v.right) V.scrollLeft += r.left - v.left - 8;
  }

  face();
  P.addEventListener('click', () => {
    paused = !paused;
    face();
    try { if (paused) localStorage.setItem(KEY, 'paused'); else localStorage.removeItem(KEY); } catch (e) {}
    hold(paused);
  });
  V.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hover = true; run(); } });
  V.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; run(); } });
  B.addEventListener('focusin', e => {
    const a = e.target.closest && e.target.closest('.tk-list:not(.tk-copy) a'), key = !!a && keys(a);
    focus = key;
    run();
    if (key && anim) bring(a);
    else if (key) requestAnimationFrame(() => show(a));   // after the browser's own scroll to it
  });
  B.addEventListener('focusout', e => { if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tk-list'))) { focus = false; run(); } });
  V.addEventListener('scroll', () => { if (anim && !held && V.scrollLeft) V.scrollLeft = 0; });   // while it moves, the band does not scroll as well
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { if (size() !== sig) set(); }); });
    ro.observe(L);
    ro.observe(V);
  } else addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(set, 150); });
  if (still.addEventListener) still.addEventListener('change', set);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(set);   // the web font changes the row's width
  set();
})();
