/* Ridge: puts the sky, the land and the moon together.
   The moon sits just above the notch between the twin summits at tonight's real phase. Scroll, and it sets behind them.
   Scroll on into the work and it rises again, larger, and turns through the rest of its month as you read. At the end
   of the work it scrolls away with the section. */
function Scene({ sky = {} } = {}) {
  const $ = s => document.querySelector(s), LAND = window.KF_LAND;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const ease = t => t * t * (3 - 2 * t), tonight = MoonPhase();

  // How the browser fits a layer of land into its box (object-fit: cover), so a point in the 3600 × 1000 frame can be found on screen.
  const fit = (img, b) => { const s = Math.max(b.width / LAND.W, b.height / LAND.H), pos = parseFloat(getComputedStyle(img).objectPosition) / 100;
    return { s, x: b.left + (b.width - LAND.W * s) * (isNaN(pos) ? .5 : pos), y: b.top + b.height - LAND.H * s }; };

  // Is this point (client pixels) behind the land?
  function behindLand(x, y) {
    for (const w of document.querySelectorAll('.woods')) {
      const wb = w.getBoundingClientRect(); if (y < wb.top || y > wb.bottom || x < wb.left || x > wb.right) continue;
      for (const img of w.querySelectorAll('img')) {
        const b = img.getBoundingClientRect(); if (y >= b.bottom) return true;
        const f = fit(img, b), line = LAND.lines[img.dataset.layer], col = Math.floor((x - f.x) / f.s / LAND.W * line.length);
        if (col >= 0 && col < line.length && y >= f.y + line[col] * f.s) return true;
      }
    }
    return false;
  }

  /* --- the moon --- */
  const canvas = $('.orb canvas'), hero = $('.hero'), work = $('.work');
  let spot = null;
  // Just above the notch between the twin summits of the far range, measured in the hero's own coordinates.
  function findSpot() {
    const img = hero.querySelector('img[data-layer=far]'), woods = img.parentElement, line = LAND.lines.far;
    const b = { left: woods.offsetLeft + img.offsetLeft, top: woods.offsetTop + img.offsetTop, width: img.offsetWidth, height: img.offsetHeight };
    b.bottom = b.top + b.height; const f = fit(img, b), cw = LAND.W / line.length;
    let c = 0; for (let i = Math.floor(2600 / cw); i <= Math.floor(2850 / cw); i++) if (line[i] > (line[c] ?? -1) || !c) c = i;
    spot = { x: f.x + (c + .5) * cw * f.s, y: f.y + line[c] * f.s, w: hero.offsetWidth };
  }
  new ResizeObserver(findSpot).observe(hero);

  const state = (w, h) => {
    if (!spot) findSpot();
    const cb = canvas.getBoundingClientRect(), ht = hero.getBoundingClientRect().top - cb.top, narrow = w < 760;
    const wt = work ? work.getBoundingClientRect().top - cb.top : 1e9, k = work ? ease(clamp((h * .55 - wt) / (h * .6))) : 0;
    if (k <= 0) { // in the sky over the hills. It drifts up at half the speed you scroll, so the land overtakes it and it sets
      const r = clamp(Math.min(w, h) * .052, 20, 58);
      return { x: spot.x, y: spot.y - r * 1.5 + ht * .5, r, phase: tonight, cut: ht + hero.offsetHeight, keep: 1,
        lit: [.90, .885, .95], shade: [.115, .10, .17], dark: .86, hero: true };
    }
    // over the work: larger, rising into place, then turning through the month as you scroll
    const r = narrow ? w * .36 : Math.min(h * .41, w * .26), rest = narrow ? h * .26 : h * .5;
    const prog = clamp(-wt / Math.max(1, work.offsetHeight - h)), end = tonight < .8 ? .86 : 1.86;
    return { x: narrow ? w * .8 : w * .78, y: h + r * 1.2 + (rest - h - r * 1.2) * k, r, phase: tonight + (end - tonight) * prog, cut: wt, keep: -1,
      lit: mix([.92, .905, .965], [.96, .945, .99], prog), shade: [.085, .078, .118], dark: .94 };
  };
  const moon = canvas && Moon(canvas, state);

  /* --- the sky --- */
  const own = (x, y) => { const m = moon && moon.at(x, y); return m && m.hero ? 'The Moon, ' + MoonWords(m.phase) + '. This light left 1.3 seconds ago.' : null; };
  Sky($('.sky canvas'), Object.assign({
    tilt: () => 9 * scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), names: $('.star-name'),
    frame: { show: [[.68, .1], [.7, .3], [.68, .5]], calm: [[.14, .25], [.26, .38], [.40, .45]] },
    cover: (x, y) => behindLand(x, y) || !!(moon && moon.at(x, y)), own,
  }, sky));
}
