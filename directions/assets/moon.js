/* The moon: matte, cratered, lit from the side at a real phase. The page decides where it is, how big, and which phase,
   frame by frame, so scrolling can set it behind the mountains or turn it through its month. No libraries. */
const MoonPhase = (d = new Date()) => { // 0 new, .5 full. Mean lunation from the new moon of 6 January 2000, 18:14 UT
  const x = (d / 864e5 + 2440587.5 - 2451550.26) / 29.530588853; return x - Math.floor(x);
};
const MoonInfo = ph => { // { name: 'first quarter', lit: 62, age: 7.4 } — age in days since new moon
  const p = ((ph % 1) + 1) % 1, names = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
  return { name: names[Math.round(p * 8) % 8], lit: Math.round((1 - Math.cos(p * 2 * Math.PI)) * 50), age: p * 29.530588853 };
};
// state() returns, in CSS pixels from the canvas's top left: { x, y, r, phase, cut, keep, lit, shade, dark }.
// cut and keep clip the moon to one side of a line: keep 1 draws above it, -1 below it, 0 anywhere.
function Moon(canvas, state) {
  const g = KF.gl(canvas, { alpha: true, premultipliedAlpha: true }); if (!g) return null;
  const relief = g.bake(KF.noise + `uniform vec2 R;
float cr(vec3 p,float s,float k){vec3 q=p*s,i=floor(q);float h=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,y,z);
float w=hh(c+s);if(w>k)continue;vec3 o3=vec3(hh(c+1.7),hh(c+5.1),hh(c+9.3));float sh=length(c+o3);if(abs(sh-s)>.5)continue;vec3 ce=(c+o3)/sh*s;float rad=.09+.20*hh(c+3.3);float d=length(q-ce)/rad;
if(d<1.7){float bowl=smoothstep(0.,1.,d)*1.-1.;float rim=.42*exp(-pow((d-1.)*4.2,2.));h+=(d<1.?bowl*.85:0.)*rad+rim*rad;}}return h/s;}
void main(){vec2 uv=gl_FragCoord.xy/R;float l=(uv.x-.5)*6.2831853,b=(uv.y-.5)*3.14159265;vec3 d=vec3(cos(b)*sin(l),sin(b),cos(b)*cos(l));
float sea=smoothstep(.47,.62,fbm(d*1.55+vec3(2.2,7.1,.4),5));
float h=cr(d,1.7,.55)*1.15*(1.-.6*sea)+cr(d,4.2,.42)*(1.-.55*sea)+cr(d,9.5,.26)*(1.-.5*sea)+(fbm(d*3.,4)-.5)*.05*(1.-.7*sea)-sea*.016;
o=vec4(h*10.,sea,0.,1.);}`, 2048, 1024, true);
  const P = g.program(g.full, KF.noise + `uniform vec2 R,c;uniform float r,T,ph,cut,keep,dark;uniform vec3 lit,shade;uniform sampler2D M;out vec4 o;
void main(){vec2 p=(gl_FragCoord.xy-c)/r;float d=length(p);vec4 a=vec4(0);float px=1./r;
float an=ph*6.2831853;vec3 L=normalize(vec3(sin(an),.16,-cos(an)));float w=.5-.5*cos(an);
if(d<1.+px){vec3 n=vec3(p,sqrt(max(1.-d*d,0.)));
 float lx=.13*sin(T*.05),ly=.09*sin(T*.037+1.);   // libration: the real moon rocks slightly too
 vec3 q=n;q.yz=mat2(cos(ly),sin(ly),-sin(ly),cos(ly))*q.yz;q.xz=mat2(cos(lx),sin(lx),-sin(lx),cos(lx))*q.xz;
 vec2 uv=vec2(atan(q.x,q.z)/6.2831853+.5,asin(clamp(q.y,-1.,1.))/3.14159265+.5);vec2 e=vec2(1./2048.,1./1024.);
 vec4 m=textureLod(M,uv,0.);float gx=textureLod(M,uv+vec2(e.x,0),0.).r-textureLod(M,uv-vec2(e.x,0),0.).r,gy=textureLod(M,uv+vec2(0,e.y),0.).r-textureLod(M,uv-vec2(0,e.y),0.).r;
 vec3 tx=normalize(vec3(n.z,0.,-n.x)+1e-4),ty=cross(n,tx);vec3 nn=normalize(n-(tx*gx/max(cos(asin(q.y)),.25)+ty*gy)*4.6);
 float raw=dot(n,L),f=dot(nn,L);float li=smoothstep(-.10,.95,f)*smoothstep(-.16,.10,raw);
 vec3 alb=mix(vec3(1.),vec3(.900,.880,.928),m.g);
 vec3 dk=shade*(.94+.10*n.y+.07*n.z+.05*(f-raw))*(1.-.12*m.g);   // the dark side, faintly lit by the earth
 vec3 col=mix(dk,lit*alb,li)+.05*pow(max(dot(reflect(-L,nn),vec3(0,0,1)),0.),18.)*li+(h2(gl_FragCoord.xy)-.5)/190.;
 float al=mix(dark,1.,li);a=vec4(col*al,al)*smoothstep(1.+px,1.-px,d);}
// a soft glow of light around it, brighter the fuller it is
float gl=max(0.,.16*exp(-(d-1.)*4.)*(.15+.85*w)+(h2(gl_FragCoord.xy)-.5)/150.)*smoothstep(1.-px,1.+px*2.,d);a+=vec4(lit,1.)*gl*(1.-a.a);
float k=keep==0.?1.:clamp((gl_FragCoord.y-cut)*keep+.5,0.,1.);o=a*k;}`);
  let W = 1, H = 1, K = 1, now = null;
  KF.add(canvas, t => {
    g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    const s = now = state(W / K, H / K); if (!s) return;
    const r = s.r * K, x = s.x * K, y = H - s.y * K, cut = H - (s.cut || 0) * K;
    if (y + r * 1.6 < 0 || y - r * 1.6 > H || (s.keep > 0 && y + r * 1.6 < cut) || (s.keep < 0 && y - r * 1.6 > cut)) return;  // nothing to see
    const c = v => typeof v === 'function' ? v() : v;
    g.disable(g.BLEND); g.useProgram(P.p); const u = P.u;
    g.uniform2f(u.R, W, H); g.uniform2f(u.c, x, y); g.uniform1f(u.r, r); g.uniform1f(u.T, t); g.uniform1f(u.ph, s.phase);
    g.uniform1f(u.cut, cut); g.uniform1f(u.keep, s.keep || 0); g.uniform1f(u.dark, s.dark ?? 1); g.uniform3fv(u.lit, c(s.lit)); g.uniform3fv(u.shade, c(s.shade));
    g.bindTexture(g.TEXTURE_2D, relief); g.drawArrays(g.TRIANGLES, 0, 3);
  }, { resize: (w, h, k) => { W = w; H = h; K = k; } });
  // For pointing: is this point (client pixels) on the moon, where it can be seen?
  return {
    at(cx, cy) {
      if (!now) return null; const b = canvas.getBoundingClientRect(), x = cx - b.left, y = cy - b.top;
      if (Math.hypot(x - now.x, y - now.y) > now.r) return null;
      if (now.keep && (y - now.cut) * -now.keep < 0) return null;
      return now;
    },
  };
}
