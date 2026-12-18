/* The pointer's reticle. A soft dot keeps up with the pointer; a faint ring follows a beat behind with a small satellite
   in orbit. Over anything you can use (a link, a button, the slider) the ring opens into corner brackets that frame it;
   over a named star, the moon, a peak, a tree or the valley the brackets lock onto it. With the keyboard, the brackets move to whatever has focus.
   It never replaces the pointer or the focus outline; it only makes them easier to find and follow.
   Off on touch screens and in forced colours. With motion paused it keeps up without lagging, and the satellite stops. */
function Spotter(sky) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(forced-colors: active)').matches) return;
  const el = document.createElement('div'); el.className = 'spotter'; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<i class="dot"></i><i class="rw"><svg viewBox="-26 -26 52 52"><circle r="17"/><path d="M0-25v6M0 19v6M-25 0h6M19 0h6"/></svg><i class="sat"></i></i>'
    + '<i class="c"></i><i class="c"></i><i class="c"></i><i class="c"></i><i class="ping"></i>';
  document.body.appendChild(el);
  const [dot, rw] = el.children, cs = [...el.querySelectorAll('.c')], ping = el.querySelector('.ping');
  const USE = 'a[href],button,input,select,textarea,summary,label[for],[tabindex]:not([tabindex="-1"])', CORNER = [[-1, -1, 0], [1, -1, 90], [1, 1, 180], [-1, 1, 270]];
  const D = { x: 0, y: 0 }, B = { x: 0, y: 0, w: 22, h: 22 };   // where the dot is, and the box the ring or the brackets are drawn on
  let px = 0, py = 0, seen = false, focus = null, shown = false, held = '', down = false, raf = 0, last = 0;

  // What to frame: what has keyboard focus, or something usable under the pointer, or the star being named, or nothing.
  const ink = e => el.classList.toggle('ink', !!(e && e.closest('.day') && !e.closest('.behave')));   // darker ink on the pale sections
  function goal() {
    if (focus) { ink(focus); const r = focus.getBoundingClientRect(); return { k: 'use', x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width + 12, h: r.height + 12 }; }
    if (!seen) return null;
    const e = document.elementFromPoint(px, py); ink(e);
    const use = e && e.closest(USE);
    if (use) { const r = use.getBoundingClientRect(); return { k: 'use', x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width + 12, h: r.height + 12 }; }
    const s = sky && sky.target && sky.target();
    if (s) { const z = s.r ? s.r * 2 + 18 : 26; return { k: 'star', name: s.name, x: s.x, y: s.y, w: s.w ? s.w + 12 : z, h: s.h ? s.h + 12 : z }; }
    return { k: 'free', x: px, y: py, w: 22, h: 22 };
  }
  const px1 = v => v.toFixed(1) + 'px';
  function frame(now) {
    raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const T = goal(), on = !!T;
    if (on !== shown) { shown = on; el.classList.toggle('on', on); if (on) { Object.assign(B, T); D.x = px; D.y = py; } }
    if (!on) return;
    el.dataset.k = T.k;
    const name = T.k === 'star' ? T.name : '';
    if (name && name !== held) { el.classList.remove('lock'); void el.offsetWidth; el.classList.add('lock'); }   // a small ping on each new lock
    held = name;
    const calm = KF.paused, a = calm ? 1 : 1 - Math.exp(-dt * 13), ad = calm ? 1 : 1 - Math.exp(-dt * 36);
    for (const k of ['x', 'y', 'w', 'h']) B[k] += (T[k] - B[k]) * a;
    D.x += (px - D.x) * ad; D.y += (py - D.y) * ad;
    dot.style.transform = `translate(${px1(D.x)},${px1(D.y)})`;
    rw.style.transform = ping.style.transform = `translate(${px1(B.x)},${px1(B.y)})`;
    const t = down ? 3 : 0, hw = Math.max(4, B.w / 2 - t), hh = Math.max(4, B.h / 2 - t);
    CORNER.forEach(([sx, sy, r], i) => { cs[i].style.transform = `translate(${px1(B.x + sx * hw)},${px1(B.y + sy * hh)}) rotate(${r}deg)`; });
    const left = Math.abs(T.x - B.x) + Math.abs(T.y - B.y) + Math.abs(T.w - B.w) + Math.abs(T.h - B.h) + Math.abs(px - D.x) + Math.abs(py - D.y);
    if (left > .3 || T.k === 'star') kick();   // a star keeps moving with the sky, so stay with it
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (focus && Math.hypot(e.clientX - px, e.clientY - py) > 4) focus = null;   // the pointer takes over from the keyboard
    px = e.clientX; py = e.clientY; seen = true; kick();
  }, { passive: true });
  addEventListener('pointerdown', () => { down = true; kick(); }, { passive: true });
  addEventListener('pointerup', () => { down = false; kick(); }, { passive: true });
  addEventListener('pointerout', e => { if (!e.relatedTarget) { seen = false; kick(); } });
  addEventListener('blur', () => { seen = false; focus = null; kick(); });
  addEventListener('focusin', e => { if (e.target.matches && e.target.matches(':focus-visible')) { focus = e.target; kick(); } });
  addEventListener('focusout', () => { focus = null; kick(); });
  addEventListener('scroll', kick, { passive: true });
}
