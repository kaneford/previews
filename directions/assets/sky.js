/* The sky. 9,096 real stars from the Yale Bright Star Catalogue, placed for 45° N (Maine) at the visitor's local time,
   turning faster than life. The Milky Way is painted once along the true galactic plane and then carried by the same rotation.
   The view doesn't follow the pointer: the sky moves on its own, as the real one does. */
function Sky(canvas, o) {
  const g = KF.gl(canvas, { alpha: false }); if (!g) return;
  o = Object.assign({ az: 165, alt: 33, fov: 78, speed: 60, lat: 45, faint: 12000, stars: 1, zenith: [.030, .026, .062], mid: [.105, .088, .175], low: [.40, .335, .47], glow: [.80, .62, .66], glowAz: -45, glowAmt: .8, haze: 1, mw: 1, comet: null, meteors: [9, 22], names: null, frame: null, cover: null, own: null }, o);
  const D = Math.PI / 180, { sin, cos, tan, PI } = Math;

  /* --- data --- */
  const raw = atob(window.KF_STARS), n = raw.length / 6, N = n + o.faint, A = new Float32Array(N * 6), dv = new DataView(Uint8Array.from(raw, c => c.charCodeAt(0)).buffer);
  let sd = 7; const rnd = () => ((sd = Math.imul(sd, 48271) % 2147483647) < 0 ? sd += 2147483647 : sd) / 2147483647;
  for (let i = 0; i < n; i++) {
    const ra = dv.getUint16(i * 6, true) / 65535 * 2 * PI, de = dv.getInt16(i * 6 + 2, true) / 32767 * PI / 2;
    A.set([cos(de) * cos(ra), cos(de) * sin(ra), sin(de), dv.getUint8(i * 6 + 4) / 25 - 1.5, dv.getUint8(i * 6 + 5) / 100 - .4, rnd()], i * 6);
  }
  const G = [[-.0548755604, -.8734370902, -.4838350155], [.4941094279, -.44482963, .7469822445], [-.867666149, -.1980763734, .4559837762]];
  for (let i = n; i < N; i++) { // too faint for the catalogue: scattered, crowding towards the galactic plane
    const l = rnd() * 2 * PI, b = Math.asin(Math.max(-1, Math.min(1, rnd() < .62 ? (rnd() + rnd() + rnd() - 1.5) * .34 : rnd() * 2 - 1))), v = [cos(b) * cos(l), cos(b) * sin(l), sin(b)];
    A.set([0, 1, 2].map(k => G[0][k] * v[0] + G[1][k] * v[1] + G[2][k] * v[2]).concat(6.6 + rnd() * 1.5, rnd() * 1.1, rnd()), i * 6);
  }
  const vao = g.createVertexArray(); g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, A, g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 3, g.FLOAT, false, 24, 12);
  const bare = g.createVertexArray(); g.bindVertexArray(bare);

  /* --- the Milky Way, painted once --- */
  const mw = o.mw ? g.bake(KF.noise + `uniform vec2 R;
void main(){vec2 uv=gl_FragCoord.xy/R;float l=(uv.x-.5)*6.2831853,b=(uv.y-.5)*3.14159265;vec3 d=vec3(cos(b)*cos(l),cos(b)*sin(l),sin(b));
float bulge=exp(-l*l/.45),w=mix(.105,.19,bulge),b2=b+(fbm(d*2.3+3.,4)-.47)*.16;
float band=exp(-b2*b2/(2.*w*w)),wide=exp(-b*b/(2.*w*w*7.));
float c=fbm(d*5.+20.,6),c2=fbm(d*15.+5.,5);
float rift=exp(-b2*b2/.0042)*(.35+.65*smoothstep(-.9,.2,cos(l-.5)));
float dust=smoothstep(.43,.68,fbm(d*6.5+9.,6)+rift*.22)*exp(-b2*b2/(2.*w*w*.8));
float br=band*(.16+1.5*smoothstep(.28,.78,c)*(.45+c2))*(.62+.75*bulge+.2*cos(l-1.2));
br*=1.-.86*dust;br+=wide*.075*(.5+c);
vec3 col=mix(vec3(.60,.58,.86),vec3(.93,.74,.78),clamp(band*.75+bulge*.35-dust*.2,0.,1.));
col=mix(col,vec3(.78,.45,.62),smoothstep(.62,.8,fbm(d*11.+40.,4))*band*.7);
o=vec4(col*br,1.);}`, 2048, 1024, true) : null;

  /* --- programs --- */
  const cam = `uniform vec2 R;uniform float S,T;uniform mat3 C,E;`;
  const bg = g.program(g.full, KF.noise + cam + `uniform sampler2D M;uniform vec3 cz,cm,cl,cg;uniform vec4 k;uniform vec3 gd;out vec4 o;
const mat3 GAL=mat3(-.0548755604,.4941094279,-.8676661490,-.8734370902,-.4448296300,-.1980763734,-.4838350155,.7469822445,.4559837762);
void main(){vec2 X=(gl_FragCoord.xy*2.-R)/R.y/S;float r2=dot(X,X);vec3 w=C*(vec3(X*4.,4.-r2)/(4.+r2));
float a=asin(clamp(w.z,-1.,1.))/1.5708;
vec3 c=mix(cl,cm,smoothstep(-.04,.30,a));c=mix(c,cz,smoothstep(.16,.78,a));
float side=dot(normalize(w.xy),gd.xy)*.5+.5;
c+=cg*k.x*pow(side,3.)*exp(-max(a,0.)*9.);
${o.mw ? `vec3 q=GAL*(transpose(E)*w);vec3 m=textureLod(M,vec2(atan(q.y,q.x)/6.2831853+.5,asin(clamp(q.z,-1.,1.))/3.14159265+.5),0.).rgb;
m*=k.y*smoothstep(.0,.42,a)*(.86+.28*ns(q*140.));m*=.60/(.60+max(m.r,max(m.g,m.b))*.36);c+=m;   // rolls off, so the galactic center never burns out` : ''}
vec3 cp=vec3(normalize(w.xy)*2.3,a*11.-T*.002)+vec3(T*.008,T*.005,0.);
float cl1=smoothstep(.46,.80,fbm(cp,5))*smoothstep(.52,.06,a);
c=mix(c,cl*.82+cg*.10*side,cl1*.42*k.z);
c+=(h2(gl_FragCoord.xy+fract(T))-.5)/200.;o=vec4(c,1.);}`);

  const pts = g.program(cam + `uniform float px,bright;layout(location=0)in vec3 p;layout(location=1)in vec3 q;out vec3 col;out vec2 sz;
void main(){vec3 w=E*p,c=transpose(C)*w;float m=q.x,s=q.z;
gl_Position=vec4(2./(1.+c.z)*c.xy*S*vec2(R.y/R.x,1.),0.,1.);if(c.z<-.2||w.z<-.05){gl_Position=vec4(9.);}
float low=1.-smoothstep(.05,.95,w.z),ext=smoothstep(-.03,.34,w.z);
float f=exp(-.56*(m-2.75));
float tw=1.+(.13+.34*low)*(.6*sin(T*(2.1+s*4.7)+s*91.)+.4*sin(T*(5.3+s*6.1)+s*173.));
if(m<2.4)tw*=1.+.20*sin(T*(.55+s*.5)+s*40.);
float core=clamp(.52+.34*pow(f,.46),.5,1.8);sz=vec2(core,m<2.6?core*(3.2+1.6*(2.6-m)):0.)*px;
gl_PointSize=2.*max(sz.x*3.,sz.y*2.4)+2.;
float t=clamp((q.y+.2)/1.9,0.,1.);vec3 k=mix(vec3(.74,.82,1.),vec3(1.,.97,.95),smoothstep(0.,.42,t));k=mix(k,vec3(1.,.72,.55),smoothstep(.42,1.,t));
k=mix(k,vec3(1.),.25);col=k*clamp(.24+f*.62,0.,1.5)*(m>6.5?.62:1.)*tw*ext*bright;}`,
    `in vec3 col;in vec2 sz;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*(2.*max(sz.x*3.,sz.y*2.4)+2.);
float i=exp(-d*d/(2.*sz.x*sz.x*.62));if(sz.y>0.)i+=.16*exp(-d*d/(2.*sz.y*sz.y*.5))+.06*exp(-d/sz.y*1.6);o=vec4(col*i,1.);}`);

  const quad = `uniform vec2 R,a,b;uniform float wd;out vec2 v;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 d=normalize(b-a),nn=vec2(-d.y,d.x);v=vec2(c.x,c.y*2.-1.);
vec2 p=mix(a,b,c.x)+nn*v.y*wd;gl_Position=vec4(p/R*2.-1.,0,1);}`;
  const meteor = g.program(quad, `in vec2 v;uniform float i;out vec4 o;void main(){float l=pow(v.x,2.6),s=exp(-v.y*v.y*9./(.15+v.x));float hd=exp(-pow((v.x-.985)*60.,2.)-v.y*v.y*5.);
o=vec4((mix(vec3(.62,.55,.85),vec3(1.,.97,.95),v.x)*l*s*.75+hd)*i,1.);}`);
  // A comet: a round coma, a straight blue gas tail and a curved, paler dust tail.
  const comet = g.program(quad, KF.noise + `in vec2 v;uniform float T;out vec4 o;void main(){float x=v.x,y=v.y;float u=max(x-.12,0.);
float rr=length(vec2((x-.12)*5.,y));float coma=exp(-rr*rr*420.);float halo=.30*exp(-rr*9.)*smoothstep(.58,.25,rr);
float fl=.6+.65*ns(vec3(x*16.-T*.55,y*9.,T*.1));
float st=smoothstep(.12,.17,x);float gas=st*exp(-pow(y/(.03+.15*u),2.))*exp(-u*3.)*fl*.34;
float yc=.62*u*u;float dust=st*exp(-pow((y-yc)/(.06+.42*u),2.))*exp(-u*3.4)*.26*(.8+.4*ns(vec3(x*7.-T*.18,y*5.,2.)));
float e=smoothstep(1.,.6,x)*smoothstep(1.,.7,abs(y));
o=vec4((vec3(1.,.98,.97)*coma+vec3(.72,.82,1.)*(halo+gas)+vec3(1.,.86,.86)*dust)*e,1.);}`);

  /* --- pointing --- */
  const t0 = Date.now(), jd0 = t0 / 864e5 + 2440587.5, lon = -new Date().getTimezoneOffset() / 4; // longitude guessed from the clock only
  const st = { az: o.az, alt: o.alt }; let E, C, S, W = 1, H = 1, K = 1;
  const at = v => { // star vector -> screen pixels
    const w = [0, 1, 2].map(i => E[i] * v[0] + E[i + 3] * v[1] + E[i + 6] * v[2]), c = [0, 1, 2].map(i => C[i * 3] * w[0] + C[i * 3 + 1] * w[1] + C[i * 3 + 2] * w[2]);
    const k = 2 / (1 + c[2]) * S * H / 2; return { x: W / 2 + c[0] * k, y: H / 2 + c[1] * k, z: c[2], alt: w[2] };
  };
  function aim(t) {
    const f = o.tilt ? o.tilt() : 0, az = st.az * D, al = (st.alt + f) * D;
    const lst = (280.46061837 + 360.98564736629 * (jd0 + t * o.speed / 86400 - 2451545) + lon) * D, L = [sin(lst), cos(lst)], P = [sin(o.lat * D), cos(o.lat * D)];
    E = [-L[0], -P[0] * L[1], P[1] * L[1], L[1], -P[0] * L[0], P[1] * L[0], 0, P[1], P[0]];
    const F = [sin(az) * cos(al), cos(az) * cos(al), sin(al)], r = [cos(az), -sin(az), 0], u = [r[1] * F[2], -r[0] * F[2], r[0] * F[1] - r[1] * F[0]];
    C = [...r, ...u, ...F]; S = 1 / (2 * tan(o.fov * D / 4));
  }
  const look = (x, y) => { // screen position (0 to 1) -> star vector
    const X = (x * 2 - 1) * W / H / S, Y = (1 - y * 2) / S, r2 = X * X + Y * Y, c = [X * 4 / (4 + r2), Y * 4 / (4 + r2), (4 - r2) / (4 + r2)];
    const w = [0, 1, 2].map(i => C[i] * c[0] + C[i + 3] * c[1] + C[i + 6] * c[2]); return [0, 1, 2].map(i => E[i * 3] * w[0] + E[i * 3 + 1] * w[1] + E[i * 3 + 2] * w[2]);
  };
  // The stars are where they really are at this hour. Which way to face is a choice: turn until the Milky Way
  // stands where the layout has room for it (o.frame.show) and stays away from the words (o.frame.calm).
  function face() {
    if (!o.frame) return; let best = -9, az = st.az; const glow = v => {
      const [a, b, c] = G.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), lat = Math.asin(c), l = Math.atan2(b, a); return Math.exp(-lat * lat / .05) * (.7 + .5 * Math.exp(-l * l / .45) + .15 * cos(l - 1.2));
    }, sum = q => q.reduce((s, [x, y]) => s + glow(look(x, y)), 0) / Math.max(1, q.length);
    for (let a = 0; a < 360; a += 4) { st.az = a; aim(0); const s = sum(o.frame.show) - .9 * sum(o.frame.calm); if (s > best) { best = s; az = a; } }
    st.az = az;
  }
  function use(P, t) { g.useProgram(P.p); g.uniform2f(P.u.R, W, H); if (P.u.S) g.uniform1f(P.u.S, S); if (P.u.T) g.uniform1f(P.u.T, t); if (P.u.C) g.uniformMatrix3fv(P.u.C, false, C); if (P.u.E) g.uniformMatrix3fv(P.u.E, false, E); }

  let next = 3.5, m = null, cometAt = null, tNow = 0;
  function draw(t) {
    tNow = t; aim(t); g.viewport(0, 0, W, H); g.disable(g.BLEND); g.bindVertexArray(bare);
    use(bg, t); g.uniform3fv(bg.u.cz, o.zenith); g.uniform3fv(bg.u.cm, o.mid); g.uniform3fv(bg.u.cl, o.low); g.uniform3fv(bg.u.cg, o.glow);
    g.uniform4f(bg.u.k, o.glowAmt, o.mw, o.haze, 0); g.uniform3f(bg.u.gd, sin((st.az + o.glowAz) * D), cos((st.az + o.glowAz) * D), 0);
    if (mw) g.bindTexture(g.TEXTURE_2D, mw); g.drawArrays(g.TRIANGLES, 0, 3);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);
    use(pts, t); g.uniform1f(pts.u.px, K * Math.max(.82, Math.min(1.25, H / K / 900))); g.uniform1f(pts.u.bright, o.stars); g.bindVertexArray(vao); g.drawArrays(g.POINTS, 0, N); g.bindVertexArray(bare);
    if (o.comet) { // pinned to a point in the sky, so it rises and sets with the stars
      if (!cometAt) { // choose the sky position that sits where the layout wants it
        cometAt = look(o.comet.x, o.comet.y);
      }
      const q = at(cometAt), L = o.comet.size * Math.min(W, H * 1.4), an = o.comet.angle * D;
      if (q.z > 0) { use(comet, t); g.uniform2f(comet.u.a, q.x - cos(an) * L * .12, q.y - sin(an) * L * .12); g.uniform2f(comet.u.b, q.x + cos(an) * L * .88, q.y + sin(an) * L * .88); g.uniform1f(comet.u.wd, L * .2); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    }
    if (o.meteors && !KF.paused) {
      if (!m && t > next) { const x = .12 + Math.random() * .8, d = Math.random() < .5 ? -1 : 1, an = (-18 - Math.random() * 34) * D; m = { t, x, y: .62 + Math.random() * .34, dx: cos(an) * d, dy: sin(an), L: .16 + Math.random() * .2, s: .7 + Math.random() * .5, i: .55 + Math.random() * .45 }; }
      if (m) {
        const u = (t - m.t) / m.s; if (u > 1) { m = null; next = t + o.meteors[0] + Math.random() * (o.meteors[1] - o.meteors[0]); }
        else { const hd = m.L * u * 1.6, tl = Math.max(0, hd - m.L * .55), q = s => [m.x * W + m.dx * s * H * 1.1, m.y * H + m.dy * s * H * 1.1]; use(meteor, t); g.uniform2f(meteor.u.a, ...q(tl)); g.uniform2f(meteor.u.b, ...q(hd + .002)); g.uniform1f(meteor.u.wd, 2.2 * K); g.uniform1f(meteor.u.i, m.i * sin(PI * Math.min(1, u * 1.05))); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      }
    }
    if (tag && near && near.v) place();
  }
  KF.add(canvas, draw, { resize: (w, h, k) => { W = w; H = h; K = k; cometAt = null; face(); } });

  /* --- point at a star to learn its name, and when the light you're seeing set out. o.cover says what's hidden
     (behind the land, or the moon); o.own names things in front of the sky (the moon, and the land's peaks, trees and
     valley). An own thing that sets ret keeps the label's small reticle; the rest are framed by the pointer's. The label is a small
     technical callout: a reticle on the star, a leader line, and the words, opening away from the nearest edges. --- */
  const tag = o.names && matchMedia('(hover: hover)').matches ? o.names : null; let near = null, spot = null;
  const yr = new Date().getFullYear(), round = (v, n) => Math.round(v / n) * n, num = v => v.toLocaleString('en-US');
  const ago = ly => !ly ? '' : 'This light left ' + (ly <= 45 ? 'in ' + Math.round(yr - ly) : ly <= 120 ? 'in about ' + Math.round(yr - ly)
    : ly <= 1000 ? 'around ' + round(yr - ly, 10) : 'about ' + num(round(ly, 100)) + ' years ago') + '.';
  let parts = null;
  if (tag) {
    tag.innerHTML = '<svg class="ret" viewBox="-14 -14 28 28"><circle r="7"/><path d="M0-13v4M0 9v4M-13 0h4M9 0h4"/></svg>'
      + '<svg class="ldr" viewBox="0 0 44 30"><path d="M0 30L22 8H44"/></svg><span class="lbl"><b></b><span class="tech"></span><span class="say"></span></span>';
    parts = { b: tag.querySelector('b'), tech: tag.querySelector('.tech'), say: tag.querySelector('.say') };
  }
  function pin(x, y) { // x, y in client pixels
    spot = { x, y }; tag.style.transform = `translate(${x}px,${y}px)`;
    tag.classList.toggle('l', x > innerWidth - 370); tag.classList.toggle('d', y < 150);
  }
  function place() { const q = at(near.v); pin(q.x / K, (H - q.y) / K); }
  if (tag) {
    const list = window.KF_NAMES.map(([name, i, ly, c]) => ({ name, ly, con: window.KF_CON[c], mag: A[i * 6 + 3], v: [...A.subarray(i * 6, i * 6 + 3)] }));
    addEventListener('pointermove', e => {
      if (!E) return; const r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * K, y = H - (e.clientY - r.top) * K;
      let best = null;
      if (!e.target.closest('a,button,section:not([data-sky])')) {
        const own = o.own && o.own(e.clientX, e.clientY);
        if (own) best = Object.assign({ own: true }, own);
        else {
          const hits = [];
          for (const s of list) { const q = at(s.v); if (q.z < .2 || q.alt < .02) continue; const d = Math.hypot(q.x - x, q.y - y); if (d < 26 * K) hits.push([d, s, q]); }
          hits.sort((a, b) => a[0] - b[0]);
          for (const [, s, q] of hits) if (!o.cover || !o.cover(q.x / K + r.left, (H - q.y) / K + r.top)) { best = s; break; }
        }
      }
      if ((best && best.name) !== (near && near.name)) {
        near = best; tag.classList.remove('on');
        if (near) {
          parts.b.textContent = near.name; tag.classList.toggle('own', !!near.own && !near.ret);
          parts.tech.textContent = near.own ? near.tech : [near.con, 'mag ' + near.mag.toFixed(1), near.ly ? (near.ly < 100 ? near.ly.toFixed(1) : num(Math.round(near.ly))) + ' ly' : ''].filter(Boolean).join(' · ');
          parts.say.textContent = near.own ? near.say : ago(near.ly);
          void tag.offsetWidth; tag.classList.add('on');      // restart the little draw-in for each new star
        }
      }
      else if (best && best.own) near = best;                // the same thing, a little further along (the valley follows you)
      if (near && near.own) pin(near.x, near.y); else if (near) place();
    }, { passive: true });
  }
  // local sidereal time, in hours, for the sky as drawn (which turns faster than life); and what's named now, for the pointer's reticle
  return { at: v => at(v), target: () => !near ? null : near.own ? { x: near.cx, y: near.cy, r: near.r, w: near.w, h: near.h, name: near.name } : spot && { x: spot.x, y: spot.y, r: 0, name: near.name }, lst: () => (((280.46061837 + 360.98564736629 * (jd0 + tNow * o.speed / 86400 - 2451545) + lon) % 360) + 360) % 360 / 15, speed: o.speed };
}
