/* Shared by all three directions: WebGL2 setup, one clock, pausing, a smoothed pointer. No libraries. */
const KF = (() => {
  const root = document.documentElement, items = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ptr = { x: .5, y: .5, tx: .5, ty: .5 };
  let saved = null; try { saved = localStorage.getItem('kf-motion'); } catch {}
  let paused = saved ? saved === 'off' : still.matches;
  let clock = 0, last = 0, raf = 0, acc = 0, q = 1, slow = 0, seen = 0;

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, .1); last = now; acc += dt;
    const live = !paused && !document.hidden;
    // On a machine that can't keep up, draw fewer pixels rather than fewer frames.
    if (live && q > .4 && ++seen) { if (dt > .034) slow++; if (seen >= 40) { if (slow > 22) { q *= .7; items.forEach(i => i.fit()); } seen = slow = 0; } }
    if (live && acc < 1 / 45) return plan();          // about 30 to 45 frames a second is plenty for a slow sky
    if (live) clock += acc;
    const k = 1 - Math.exp(-acc * 2.2); acc = 0;
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
    for (const it of items) if (it.on || !live) it.draw(clock, ptr);
    if (live && items.some(i => i.on)) plan();
  }
  const plan = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const kick = () => { if (!raf) { last = performance.now(); acc = 1; plan(); } };

  addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth; ptr.ty = e.clientY / innerHeight; }, { passive: true });
  addEventListener('scroll', kick, { passive: true });
  document.addEventListener('visibilitychange', kick);

  function setPaused(v) {
    paused = v; root.classList.toggle('still', v); kick();
    try { localStorage.setItem('kf-motion', v ? 'off' : 'on'); } catch {}
    document.querySelectorAll('[data-motion]').forEach(b => { b.textContent = v ? 'Play motion' : 'Pause motion'; });
  }
  addEventListener('DOMContentLoaded', () => {
    root.classList.toggle('still', paused);
    document.querySelectorAll('[data-motion]').forEach(b => {
      b.hidden = false; b.textContent = paused ? 'Play motion' : 'Pause motion'; b.onclick = () => setPaused(!paused);
    });
  });

  function gl(canvas, opts) {
    const g = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power', ...opts });
    if (!g) { root.classList.add('no-gl'); return null; }
    const sh = (type, src) => {
      const s = g.createShader(type); g.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s) + '\n' + src.slice(0, 200));
      return s;
    };
    g.program = (vs, fs) => {
      const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
      const u = {}; for (let i = g.getProgramParameter(p, g.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); }
      return { p, u };
    };
    g.full = 'void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}';
    // Renders a shader once into a texture, for anything too slow to compute every frame.
    g.bake = (fs, w, h, float, set) => {
      if (float && !g.getExtension('EXT_color_buffer_float')) float = false;
      const { p, u } = g.program(g.full, 'out vec4 o;' + fs), t = g.createTexture(), f = g.createFramebuffer();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texStorage2D(g.TEXTURE_2D, 1, float ? g.RGBA16F : g.RGBA8, w, h);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
      g.viewport(0, 0, w, h); g.disable(g.BLEND); g.useProgram(p); g.uniform2f(u.R, w, h); if (set) set(u);
      g.drawArrays(g.TRIANGLES, 0, 3); g.bindFramebuffer(g.FRAMEBUFFER, null); g.deleteFramebuffer(f); g.deleteProgram(p);
      return t;
    };
    return g;
  }

  function add(canvas, draw, { dpr = 1.5, resize } = {}) {
    const it = { on: true, draw };
    new IntersectionObserver(es => { it.on = es[0].isIntersecting; kick(); }, { rootMargin: '80px' }).observe(canvas);
    it.fit = () => {
      const k = Math.min(devicePixelRatio || 1, dpr) * q, w = Math.max(1, Math.round(canvas.clientWidth * k)), h = Math.max(1, Math.round(canvas.clientHeight * k));
      if (w !== canvas.width || h !== canvas.height) { canvas.width = w; canvas.height = h; if (resize) resize(w, h, k); }
      kick();
    };
    new ResizeObserver(it.fit).observe(canvas);
    items.push(it); kick();
  }

  const noise = `
float hh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=a*ns(p);p=p*2.03+17.1;a*=.5;}return s;}
`;
  return { gl, add, ptr, kick, noise, get paused() { return paused; }, get quality() { return q; }, get clock() { return clock; } };
})();
