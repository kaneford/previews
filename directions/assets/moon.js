/* One matte moon in the page's own colour. Opens at tonight's real phase; the page can then move it through the month by scrolling. */
const MoonPhase = (d = new Date()) => { // 0 new, .5 full. Mean lunation from the new moon of 6 January 2000, 18:14 UT
  const x = (d / 864e5 + 2440587.5 - 2451550.26) / 29.530588853; return x - Math.floor(x);
};
function Moon(canvas, o) {
  o = Object.assign({ cx: .5, cy: .5, r: .4, phase: () => .3, lit: [.93, .90, .97], shade: [.52, .45, .64], stars: 1, comet: [1.15, .10, -.20, .30], drift: 1 }, o);
  const g = KF.gl(canvas, { alpha: true, premultipliedAlpha: true }); if (!g) return;
  const relief = g.bake(KF.noise + `uniform vec2 R;
float cr(vec3 p,float s,float k){vec3 q=p*s,i=floor(q);float h=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=i+vec3(x,y,z);
float w=hh(c+s);if(w>k)continue;vec3 o3=vec3(hh(c+1.7),hh(c+5.1),hh(c+9.3));float sh=length(c+o3);if(abs(sh-s)>.5)continue;vec3 ce=(c+o3)/sh*s;float rad=.09+.20*hh(c+3.3);float d=length(q-ce)/rad;
if(d<1.7){float bowl=smoothstep(0.,1.,d)*1.-1.;float rim=.42*exp(-pow((d-1.)*4.2,2.));h+=(d<1.?bowl*.85:0.)*rad+rim*rad;}}return h/s;}
void main(){vec2 uv=gl_FragCoord.xy/R;float l=(uv.x-.5)*6.2831853,b=(uv.y-.5)*3.14159265;vec3 d=vec3(cos(b)*sin(l),sin(b),cos(b)*cos(l));
float sea=smoothstep(.47,.62,fbm(d*1.55+vec3(2.2,7.1,.4),5));
float h=cr(d,1.7,.55)*1.15*(1.-.6*sea)+cr(d,4.2,.42)*(1.-.55*sea)+cr(d,9.5,.26)*(1.-.5*sea)+(fbm(d*3.,4)-.5)*.05*(1.-.7*sea)-sea*.016;
o=vec4(h*10.,sea,0.,1.);}`, 2048, 1024, true);
  const P = g.program(g.full, KF.noise + `uniform vec2 R,c;uniform float r,T,ph,K,sk,dr;uniform vec3 lit,shade;uniform vec2 ptr;uniform sampler2D M;out vec4 o;
void main(){vec2 p=(gl_FragCoord.xy-c)/r;float d=length(p);vec4 a=vec4(0);
float px=1./r;
if(d<1.+px){vec3 n=vec3(p,sqrt(max(1.-d*d,0.)));
 float lx=.13*sin(T*.05)*dr+ptr.x*.05,ly=.09*sin(T*.037+1.)*dr+ptr.y*.04;   // libration: the real moon rocks slightly too
 vec3 q=n;q.yz=mat2(cos(ly),sin(ly),-sin(ly),cos(ly))*q.yz;q.xz=mat2(cos(lx),sin(lx),-sin(lx),cos(lx))*q.xz;
 vec2 uv=vec2(atan(q.x,q.z)/6.2831853+.5,asin(clamp(q.y,-1.,1.))/3.14159265+.5);vec2 e=vec2(1./2048.,1./1024.);
 vec4 m=textureLod(M,uv,0.);float gx=textureLod(M,uv+vec2(e.x,0),0.).r-textureLod(M,uv-vec2(e.x,0),0.).r,gy=textureLod(M,uv+vec2(0,e.y),0.).r-textureLod(M,uv-vec2(0,e.y),0.).r;
 vec3 tx=normalize(vec3(n.z,0.,-n.x)+1e-4),ty=cross(n,tx);vec3 nn=normalize(n-(tx*gx/max(cos(asin(q.y)),.25)+ty*gy)*4.6);
 float an=ph*6.2831853;vec3 L=normalize(vec3(sin(an),.16,-cos(an)));
 float raw=dot(n,L),f=dot(nn,L);float li=smoothstep(-.10,.95,f)*smoothstep(-.16,.10,raw);
 vec3 alb=mix(vec3(1.),vec3(.900,.880,.928),m.g);
 vec3 col=mix(shade*(.94+.10*n.y+.07*n.z+.05*(f-raw)),lit*alb,li);
 col+=.05*pow(max(dot(reflect(-L,nn),vec3(0,0,1)),0.),18.)*li;
 col+=(h2(gl_FragCoord.xy)-.5)/190.;
 a=vec4(col,1.)*smoothstep(1.+px,1.-px,d);}
else{ // a soft shadow of light around it, like a frosted lamp
 float an=ph*6.2831853;float w=.5-.5*cos(an);a=vec4(lit,1.)*max(0.,.20*exp(-(d-1.)*5.)*(.25+.75*w)+(h2(gl_FragCoord.xy)-.5)/150.);}
// sparse stars: one candidate per cell, pulsing slowly
for(int s=0;s<2;s++){float cs=(s==0?74.:190.)*K;vec2 gq=gl_FragCoord.xy/cs+vec2(T*.0035,T*.0012)*(s==0?1.4:.6)*dr,i=floor(gq),fq=gq-i;float w=h2(i+float(s)*57.);if(w>(s==0?.34:.30))continue;
 vec2 sp=.15+.7*vec2(h2(i+3.1),h2(i+7.7));float ds=length(fq-sp)*cs/K;float tw=.55+.45*sin(T*(.5+w*5.)+w*60.);
 float sz=s==0?.75+w*1.2:1.5;float b=exp(-ds*ds/(sz*sz))*.85*tw+(s==1?.26*exp(-ds/7.)*tw:0.);a+=vec4(1.)*b*sk*smoothstep(1.,1.04,d)*(1.-a.a);}
o=a;}`);
  const cq = g.program(`uniform vec2 R,a,b;uniform float wd;out vec2 v;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 d=normalize(b-a),n=vec2(-d.y,d.x);v=vec2(c.x,c.y*2.-1.);vec2 p=mix(a,b,c.x)+n*v.y*wd;gl_Position=vec4(p/R*2.-1.,0,1);}`,
    KF.noise + `in vec2 v;uniform float T,i;out vec4 o;void main(){float x=v.x,y=v.y,u=max(x-.1,0.);float rr=length(vec2((x-.1)*6.,y));
float k=exp(-rr*rr*300.)+.22*exp(-rr*8.)*smoothstep(.55,.2,rr);k+=smoothstep(.1,.15,x)*(exp(-pow(y/(.03+.16*u),2.))*exp(-u*3.)*.34*(.6+.7*ns(vec3(x*15.-T*.6,y*8.,1.)))+exp(-pow((y-.6*u*u)/(.06+.42*u),2.))*exp(-u*3.4)*.24);
k*=smoothstep(1.,.6,x)*i;o=vec4(k);}`);
  let W = 1, H = 1, K = 1;
  KF.add(canvas, (t, p) => {
    const m = Math.min(W, H * 1.5), r = (typeof o.r === 'function' ? o.r(W / K, H / K) * K : o.r * m);
    const [cx, cy] = o.at ? o.at(W / K, H / K).map(v => v * K) : [o.cx * W, o.cy * H];
    g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.disable(g.BLEND);
    g.useProgram(P.p); const u = P.u; g.uniform2f(u.R, W, H); g.uniform2f(u.c, cx, H - cy); g.uniform1f(u.r, r); g.uniform1f(u.T, t); g.uniform1f(u.ph, o.phase(t)); g.uniform1f(u.K, K); g.uniform1f(u.sk, o.stars); g.uniform1f(u.dr, o.drift);
    const c = f => typeof f === 'function' ? f() : f; g.uniform3fv(u.lit, c(o.lit)); g.uniform3fv(u.shade, c(o.shade)); g.uniform2f(u.ptr, p.x - .5, p.y - .5); g.bindTexture(g.TEXTURE_2D, relief); g.drawArrays(g.TRIANGLES, 0, 3);
    if (o.comet) { // crosses behind the page about once every two and a half minutes
      const s = ((t + 45) % 150) / 150, [x0, y0, x1, y1] = o.comet, x = (x0 + (x1 - x0) * s) * W, y = H - (y0 + (y1 - y0) * s) * H, L = Math.min(W * .42, 420 * K), a = Math.atan2((y1 - y0) * H, (x0 - x1) * W) * 1.15; g.enable(g.BLEND); g.blendFunc(g.ONE_MINUS_DST_ALPHA, g.ONE);
      g.useProgram(cq.p); g.uniform2f(cq.u.R, W, H); g.uniform1f(cq.u.T, t); g.uniform1f(cq.u.i, .9); g.uniform2f(cq.u.a, x - Math.cos(a) * L * .1, y - Math.sin(a) * L * .1); g.uniform2f(cq.u.b, x + Math.cos(a) * L * .9, y + Math.sin(a) * L * .9); g.uniform1f(cq.u.wd, L * .17); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }
  }, { resize: (w, h, k) => { W = w; H = h; K = k; } });
}
