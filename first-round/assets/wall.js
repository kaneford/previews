/* A poured-concrete wall. The surface is computed once as a height map (form panels, tie holes, air pockets, the carving),
   then lit every frame by a sun that crosses slowly. The same sun sets --sx/--sy, so every block on the page casts its shadow the same way. */
function Wall(canvas, o) {
  o = Object.assign({ carve: null, depth: 24, cell: () => [630, 420], tone: [.80, .792, .80] }, o);
  const g = KF.gl(canvas, { alpha: false }), root = document.documentElement;
  const sunAt = (t, p) => { const s = t / 70 + .55 + (p.x - .5) * .25; return { a: .62 + .46 * Math.sin(s), e: .60 + .16 * Math.cos(s * .7) }; }; // direction across the wall, and height
  const cast = s => { const len = 1 / Math.tan(s.e) * .62; root.style.setProperty('--sx', (Math.sin(s.a) * len).toFixed(4)); root.style.setProperty('--sy', (Math.cos(s.a) * len).toFixed(4)); };
  if (!g) { cast({ a: .8, e: .6 }); return; }
  let hm = null, W = 1, H = 1, K = 1; const mask = document.createElement('canvas');
  const lit = g.program(g.full, KF.noise + `uniform vec2 R;uniform vec3 L;uniform vec3 tone;uniform float K;uniform sampler2D M;out vec4 o;
void main(){vec2 p=gl_FragCoord.xy,uv=p/R,e=1./R;vec4 m=texture(M,uv);float h=m.r;
vec2 gd=vec2(texture(M,uv+vec2(e.x,0)).r-texture(M,uv-vec2(e.x,0)).r,texture(M,uv+vec2(0,e.y)).r-texture(M,uv-vec2(0,e.y)).r)*.5;
vec3 n=normalize(vec3(-gd,1.));
float sh=1.;                                    // only carved-out places can be in shadow, so only they pay for the search
if(h<-.6){vec2 d=normalize(L.xy);float sl=L.z/length(L.xy),st=max(1.,-h/sl/26.);for(int i=1;i<=28;i++){float s=float(i)*st;float y=h+s*sl;if(y>1.)break;float q=texture(M,uv+d*s*e).r-y;sh=min(sh,1.-smoothstep(-.8,1.6+s*.03,q));}}
float df=max(dot(n,L),0.)/L.z;float ao=mix(1.,.74,smoothstep(0.,-18.*K,h));
vec3 sun=vec3(1.02,1.,.985),amb=vec3(.485,.468,.525);
vec3 c=tone*m.g*(amb*ao*.92+sun*.585*df*sh);
c*=1.+.035*(1.-uv.x)-.05*(1.-uv.y);
c+=(h2(p)-.5)/170.;o=vec4(c,1.);}`);
  function paint() {
    mask.width = W; mask.height = H; const c = mask.getContext('2d'); // blue: the carving. red: places to keep plain, so no hole lands behind words
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'lighter'; c.scale(K, K);
    if (o.quiet) { c.fillStyle = '#f00'; for (const q of o.quiet()) c.fillRect(q.x - 22, q.y - 22, q.w + 44, q.h + 44); }
    if (o.carve) { c.fillStyle = '#00f'; c.save(); o.carve(c, W / K, H / K); c.restore(); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, mask);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
    const old = hm;
    hm = g.bake(KF.noise + `uniform vec2 R;uniform float K,dp;uniform vec2 cell;uniform sampler2D G;
void main(){vec2 uv0=gl_FragCoord.xy/R;vec2 p=gl_FragCoord.xy/K;vec2 q=vec2(p.x,R.y/K-p.y);
float h=0.,a=1.;
vec2 id=floor(q/cell),f=q-id*cell;             // form panels and the joints between them
vec2 jd=min(f,cell-f);float j=min(jd.x,jd.y);h-=2.2*(1.-smoothstep(.6,2.2,j));a*=1.-.10*(1.-smoothstep(.5,2.4,j));
a*=1.+.030*(hh(vec3(id,3.))-.5)*2.;
vec2 tc=vec2(abs(abs(f.x-cell.x*.5)-cell.x*.25),abs(abs(f.y-cell.y*.5)-cell.y*.25));vec2 hc=id*cell+cell*.5+sign(f-cell*.5)*cell*.25;float r=length(tc)+99.*step(.02,texture(G,vec2(hc.x,R.y/K-hc.y)*K/R).r); // four tie holes a panel
h-=11.*(1.-smoothstep(8.5,10.5,r));a*=1.-.10*(1.-smoothstep(9.,16.,r));
float cl=fbm(vec3(q*.0042,1.),5),c2=fbm(vec3(q.x*.030,q.y*.006,7.),4),gr=ns(vec3(q*.9,2.));
a*=.925+.15*cl+.06*(c2-.5)+.035*(gr-.5);
h+=1.1*fbm(vec3(q*.012,4.),3)+.05*ns(vec3(q*.5,9.));
vec2 bi=floor(q/46.),bf=q-bi*46.;vec2 bo=vec2(hh(vec3(bi,11.)),hh(vec3(bi,12.)))*38.+4.;float br=hh(vec3(bi,13.));
if(br>.80&&texture(G,uv0).r<.02)h-=1.8*(1.-smoothstep(.4,1.+1.5*(br-.8)*5.,length(bf-bo)));   // air pockets
float s=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=texture(G,(gl_FragCoord.xy+vec2(x,y)*.8)/R).b;s/=9.;
h=mix(h,-dp+.5*ns(vec3(q*.35,5.)),s);a=mix(a,a*.955,s);
o=vec4(h*K,a,0,1);}`, W, H, true, u => { g.uniform1f(u.K, K); g.uniform1f(u.dp, o.depth); g.uniform2f(u.cell, ...o.cell(W / K, H / K)); g.bindTexture(g.TEXTURE_2D, t); });
    g.deleteTexture(t); if (old) g.deleteTexture(old);
  }
  KF.add(canvas, (t, p) => {
    if (!hm) return; const s = sunAt(t, p); cast(s);
    g.viewport(0, 0, W, H); g.useProgram(lit.p); g.uniform2f(lit.u.R, W, H); g.uniform1f(lit.u.K, K); g.uniform3fv(lit.u.tone, o.tone);
    g.uniform3f(lit.u.L, -Math.sin(s.a) * Math.cos(s.e), Math.cos(s.a) * Math.cos(s.e), Math.sin(s.e));
    g.bindTexture(g.TEXTURE_2D, hm); g.drawArrays(g.TRIANGLES, 0, 3);
  }, { dpr: 1.5, resize: (w, h, k) => { W = w; H = h; K = k; paint(); } });
  return { repaint() { paint(); KF.kick(); } };
}
