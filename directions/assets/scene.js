/* Ridge: puts the sky, the land and the moon together, with a thin layer of instruments.
   One moon. It opens just above a notch in the range between Sugarloaf and Bigelow, at tonight's real phase. Scroll, and
   the same moon grows and moves to its place beside the first project, passing behind the hills on the way. From there it
   turns through the rest of its month as you read, and a dial keeps count of the days. When the work ends, it scrolls away.
   On a phone, and a tall narrow screen, the moon sits at the top and the words pass below it. Point at the land, and the
   peaks, a few trees and the valley say what they are. */
function Scene({ sky = {} } = {}) {
  const $ = s => document.querySelector(s), LAND = window.KF_LAND;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ease = t => t * t * (3 - 2 * t), tonight = MoonPhase();
  const LIT = [[.90, .885, .95], [.92, .905, .965], [.96, .945, .99]], SHADE = [[.115, .10, .17], [.085, .078, .118]];

  // How the browser fits a layer of land into its box (object-fit: cover), so a point in the 3600 × 1000 frame can be found on screen.
  const fit = (img, b) => { const s = Math.max(b.width / LAND.W, b.height / LAND.H), pos = parseFloat(getComputedStyle(img).objectPosition) / 100;
    return { s, x: b.left + (b.width - LAND.W * s) * (isNaN(pos) ? .5 : pos), y: b.top + b.height - LAND.H * s }; };

  // Which layer of land is in front at this point (client pixels), if any.
  function landAt(x, y) {
    for (const w of document.querySelectorAll('.woods')) {
      const wb = w.getBoundingClientRect(); if (y < wb.top || y > wb.bottom || x < wb.left || x > wb.right) continue;
      for (const img of [...w.querySelectorAll('img')].reverse()) {   // nearest first
        const b = img.getBoundingClientRect(); if (y >= b.bottom) return 'near';
        const f = fit(img, b), line = LAND.lines[img.dataset.layer], col = Math.floor((x - f.x) / f.s / LAND.W * line.length);
        if (col >= 0 && col < line.length && y >= f.y + line[col] * f.s) return img.dataset.layer;
      }
    }
    return null;
  }
  const behindLand = (x, y) => !!landAt(x, y);

  // What's named at this point of the land: a tree on the knoll, a peak (point near its summit), or the valley.
  function landmark(x, y) {
    const hit = landAt(x, y);
    for (const w of document.querySelectorAll('.woods')) {
      const wb = w.getBoundingClientRect(); if (y < wb.top - 40 || y > wb.bottom || x < wb.left || x > wb.right) continue;
      const img = {}; for (const i of w.querySelectorAll('img')) img[i.dataset.layer] = i;
      const at = (layer, fx, fy) => { const f = fit(img[layer], img[layer].getBoundingClientRect()); return [f.x + fx * f.s, f.y + fy * f.s, f.s]; };
      const say = (k, more) => Object.assign({ name: k.name, tech: k.tech, say: k.say }, more);
      for (const k of LAND.marks) if (k.kind === 'tree') {
        const [cx, top, s] = at(k.layer, k.x, k.y), hw = k.w * s / 2, hh = k.h * s;
        if (Math.abs(x - cx) < hw * .8 && y > top && y < top + hh * .94) return say(k, { x: cx, y: top, cx, cy: top + hh / 2, w: hw * 2, h: hh });
      }
      for (const k of LAND.marks) if (k.kind === 'peak') {
        const [px, py] = at(k.layer, k.x, k.y);
        if (Math.hypot(x - px, y - py) < 30 && (!hit || hit === k.layer)) return say(k, { x: px, y: py, cx: px, cy: py, ret: true });
      }
      if (hit === 'ridge') {
        const k = LAND.marks.find(m => m.kind === 'valley'), line = LAND.lines.ridge, f = fit(img.ridge, img.ridge.getBoundingClientRect());
        const ty = f.y + line[Math.max(0, Math.min(line.length - 1, Math.floor((x - f.x) / f.s / LAND.W * line.length)))] * f.s;
        return say(k, { x, y: ty, cx: x, cy: ty + 16, w: 150, h: 34 });
      }
    }
    return null;
  }

  /* --- the moon --- */
  const canvas = $('.orb canvas'), hero = $('.hero'), work = $('.work'), first = work && work.querySelector('.row'), wrap = work && work.querySelector('.wrap');
  let spot = null;
  // Just above the notch (LAND.spot), clear of every layer, measured in the hero's own coordinates.
  function findSpot() {
    const img = hero.querySelector('img[data-layer=far]'), woods = img.parentElement, n = LAND.lines.far.length;
    const b = { left: woods.offsetLeft + img.offsetLeft, top: woods.offsetTop + img.offsetTop, width: img.offsetWidth, height: img.offsetHeight };
    const f = fit(img, b), c = Math.floor(LAND.spot / LAND.W * n), top = Math.min(...Object.values(LAND.lines).map(l => l[c]));
    spot = { x: f.x + (c + .5) * LAND.W / n * f.s, y: f.y + top * f.s };
  }
  new ResizeObserver(findSpot).observe(hero);

  let dial = null;
  const state = (w, h) => {
    if (!spot) findSpot();
    const cb = canvas.getBoundingClientRect(), ht = hero.getBoundingClientRect().top - cb.top, gone = -ht, narrow = w < 760 || (w < 1100 && h > w * 1.25);
    const r0 = clamp(Math.min(w, h) * .064, 24, 70), x0 = spot.x, y0 = spot.y - r0 * 1.45;
    if (!work) // case study and essay: it drifts up at half your scrolling speed, so the land overtakes it and it sets
      return { x: x0, y: y0 + ht * .5, r: r0, phase: tonight, cut: ht + hero.offsetHeight, keep: 1, lit: LIT[0], shade: SHADE[0], dark: .86, t: 0 };
    // The first stop: the first project's top reaching the top of the screen. Until then the moon grows and moves into place.
    const stop = Math.max(1, first.getBoundingClientRect().top - cb.top + gone), t = clamp(gone / stop), e = ease(t);
    // Where it stops: on a phone, centred at the top, the words below; otherwise in the room right of the words, dial and all.
    let r1, x1, y1;
    if (narrow) { r1 = Math.min(w * .4, h * .22); x1 = w / 2; y1 = r1 * 1.06 + 40; }
    else { const from = wrap.getBoundingClientRect().left - cb.left + Math.min(600, w * .44) + 40, to = w - 24; r1 = Math.min(h * .38, ((to - from) / 2 - 18) / 1.05); x1 = (from + to) / 2; y1 = h / 2; }
    // After it, the moon turns through the rest of its month, until the foot of the work reaches the foot of the screen.
    const foot = work.getBoundingClientRect().bottom - cb.top + gone, prog = clamp((gone - stop) / Math.max(1, foot - h - stop));
    const s = { x: lerp(x0, x1, e), y: lerp(y0, y1, e), r: r0 * Math.pow(r1 / r0, e), phase: tonight + ((tonight < .8 ? .86 : 1.86) - tonight) * prog,
      cut: 0, keep: 0, lit: mix(LIT[0], mix(LIT[1], LIT[2], prog), e), shade: mix(SHADE[0], SHADE[1], e), dark: lerp(.86, .94, e), t };
    if (dial) dial(s, w, h, narrow);
    return s;
  };
  const moon = canvas && Moon(canvas, state);

  /* --- instruments over the work: a dial around the moon for the day of its month, and a readout --- */
  if (moon && work) {
    const view = canvas.parentElement, NS = 'http://www.w3.org/2000/svg';
    const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
    const svg = el('svg', { class: 'dial', 'aria-hidden': 'true' }, view), g = el('g', {}, svg);
    const ticks = el('path', { class: 'ticks' }, g), quarters = el('path', { class: 'quarters' }, g), arc = el('path', { class: 'arc' }, g), mark = el('path', { class: 'mark' }, g);
    const names = ['New', 'First quarter', 'Full', 'Last quarter'], labels = names.map(t => { const e = el('text', {}, g); e.textContent = t; return e; });
    const out = document.createElement('p'); out.className = 'readout'; out.setAttribute('aria-hidden', 'true'); view.appendChild(out);
    const pt = (R, ph) => { const a = ph * 2 * Math.PI - Math.PI / 2; return [R * Math.cos(a), R * Math.sin(a)]; }, f1 = v => v.toFixed(1);
    const line = (R1, R2, ph) => { const [ax, ay] = pt(R1, ph), [bx, by] = pt(R2, ph); return `M${f1(ax)} ${f1(ay)}L${f1(bx)} ${f1(by)}`; };
    let lastR = 0, lastText = '';
    dial = (s, w, h, narrow) => {
      const show = clamp((s.t - .8) / .2); svg.style.opacity = out.style.opacity = show; if (!show) return;
      const R = s.r + Math.max(10, s.r * .05); g.setAttribute('transform', `translate(${f1(s.x)} ${f1(s.y)})`);
      if (Math.abs(R - lastR) > .5) { // a tick for each day of the month, and longer ones at the quarters
        lastR = R; let d = '', q = '';
        for (let i = 0; i < 30; i++) d += line(R, R + (i % 5 ? 5 : 9), i / 29.530588853);
        for (let i = 0; i < 4; i++) q += line(R, R + 16, i / 4);
        ticks.setAttribute('d', d); quarters.setAttribute('d', q);
      }
      // where each quarter's name would sit; it's shown only where it fits on screen and clear of the words
      const textRight = narrow ? w : wrap.getBoundingClientRect().left + Math.min(600, w * .44) + 20, vb = view.getBoundingClientRect(), ob = out.getBoundingClientRect();
      const oL = ob.left - vb.left - 12, oR = ob.right - vb.left + 12, oT = ob.top - vb.top - 12, oB = ob.bottom - vb.top + 12;
      labels.forEach((e, i) => {
        const [x, y] = pt(R + 26, i / 4), wd = names[i].length * 7.8, anchor = i === 1 ? 0 : i === 3 ? 1 : .5, X = s.x + x - wd * anchor, Y = s.y + y + 4;
        const clear = X + wd < oL || X > oR || Y < oT || Y - 12 > oB;   // and clear of the readout
        const fits = !narrow && clear && X > textRight && X + wd < w - 10 && Y > 16 && Y < h - 10;
        e.style.display = fits ? '' : 'none'; if (!fits) return;
        e.setAttribute('x', f1(x)); e.setAttribute('y', f1(y + 4)); e.setAttribute('text-anchor', ['middle', 'start', 'middle', 'end'][i]);
      });
      // the stretch of the month you've scrolled through, and a mark at the moon's day now
      const a0 = tonight % 1, span = Math.min(.999, s.phase - tonight), a1 = a0 + span, [sx, sy] = pt(R - 5, a0), [ex, ey] = pt(R - 5, a1);
      arc.setAttribute('d', span < .002 ? '' : `M${f1(sx)} ${f1(sy)}A${f1(R - 5)} ${f1(R - 5)} 0 ${span > .5 ? 1 : 0} 1 ${f1(ex)} ${f1(ey)}`);
      const half = 6 / (R + 22) / (2 * Math.PI), [mx, my] = pt(R + 20, a1), [lx, ly] = pt(R + 30, a1 - half), [rx, ry] = pt(R + 30, a1 + half);
      mark.setAttribute('d', `M${f1(mx)} ${f1(my)}L${f1(lx)} ${f1(ly)}L${f1(rx)} ${f1(ry)}Z`);
      const m = MoonInfo(s.phase), text = `Day ${m.age.toFixed(1).padStart(4, '0')} of 29.5 · ${m.lit}% lit · ${m.name}`;
      if (text !== lastText) out.textContent = lastText = text;
    };
  }

  /* --- the sky --- */
  const own = (x, y) => {
    const m = moon && moon.at(x, y); if (!m) return landmark(x, y); if (m.t > .15) return null;
    const i = MoonInfo(m.phase), b = canvas.getBoundingClientRect();
    return { name: 'The Moon', tech: `${i.name} · ${i.lit}% lit · 384,400 km`, say: 'This light left 1.3 seconds ago.',
      x: b.left + m.x + m.r * .72, y: b.top + m.y - m.r * .72, cx: b.left + m.x, cy: b.top + m.y, r: m.r };
  };
  const sk = Sky($('.sky canvas'), Object.assign({
    tilt: () => 9 * scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), names: $('.star-name'),
    frame: { show: [[.68, .1], [.7, .3], [.68, .5]], calm: [[.14, .25], [.26, .38], [.40, .45]] },
    cover: (x, y) => behindLand(x, y) || !!(moon && moon.at(x, y)), own,
  }, sky));

  /* --- the readout under the hero: the sky's sidereal time (running fast, like the sky) and tonight's moon --- */
  const lst = $('[data-lst]'), lit = $('[data-moon]'), speed = $('[data-speed]');
  if (lit) lit.textContent = `Moon ${MoonInfo(tonight).lit}% lit`;
  if (lst && sk) {
    const two = v => String(Math.floor(v)).padStart(2, '0');
    const tick = () => { const v = sk.lst(); lst.textContent = `Sidereal time ${two(v)}:${two(v % 1 * 60)}`; if (speed) speed.textContent = KF.paused ? 'Paused' : `Running at ${sk.speed}×`; };
    tick(); setInterval(tick, 250);
  }

  /* --- the pointer's reticle --- */
  if (window.Spotter) Spotter(sk);
}
