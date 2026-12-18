/* The storm report figure: move the line, and the reports change sides. */
document.querySelectorAll('[data-sorter]').forEach(fig => {
  const r = fig.querySelector('input'), dots = [...fig.querySelectorAll('circle')], cut = fig.querySelector('.cut'), v = fig.querySelector('output'), out = fig.querySelector('.sorter-out');
  const set = () => {
    const at = +r.value, x = 20 + (at - 30) / 70 * 960; let n = 0;
    for (const d of dots) { const i = +d.dataset.s >= at; n += i; d.classList.toggle('in', i); }
    cut.setAttribute('x1', x); cut.setAttribute('x2', x); v.textContent = at + '%'; r.style.setProperty('--n', (at - 30) / 70);
    const b = out.querySelectorAll('b'); b[0].textContent = n; b[1].textContent = 100 - n;
  };
  r.addEventListener('input', set); set();
});
