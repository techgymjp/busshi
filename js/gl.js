// 木・のみ・木くずの描画。ライブラリを使わず WebGL2 だけで描く。
// 木の前面は「高さの表」を 1 枚の画像として渡し、削れた行だけを送り直す。
import { NX, NY, SX, SY, BACK } from './wood.js';
import { C } from './config.js';

const VS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 a; uniform sampler2D uH; uniform mat4 uM,uV; uniform vec4 uP; out vec3 p; out vec2 uv; out float side;
float edge(float t,float s){return .035*sin(t*2.3+uP.x*s)+.018*sin(t*6.1+uP.y+s)+.007*sin(t*17.+uP.z*s);}
void main(){ uv=a.xy; vec2 q=(a.xy-.5)*vec2(${SX},${SY}); float h=textureLod(uH,uv,0.).r;
 float ex=smoothstep(.62,.85,abs(q.x)), ey=smoothstep(.95,1.2,abs(q.y));
 p=vec3(q, a.z>.5?${BACK}:h-.05*ex*ex*ex-.03*ey*ey*ey); vec3 w=p; w.x+=ex*edge(q.y,sign(q.x)+2.)*step(abs(q.x),2.); if(q.y>0.) w.y+=ey*(.05*sin(q.x*2.7+uP.w)+.012*sin(q.x*19.));
 side=a.z>.5?1.:0.; gl_Position=uV*uM*vec4(w,1.); }`;
const FS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 p; in vec2 uv; in float side; out vec4 o;
uniform sampler2D uH; uniform vec4 uP,uF,uRip; uniform vec3 uL,uE; uniform vec2 uD; uniform float uSun,uSide; uniform int uQ;
float hs(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x*7.13+v.y*3.7);}
float ns(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
float psi(vec2 q){ float dx=q.x-uF.x,dy=q.y-uF.y-.05,ex=q.x-uD.x,ey=q.y-uD.y;
 return q.x+.03*sin(q.y*2.1+uP.x)+.01*sin(q.y*5.3+uP.y)-dx*${C.grainBulge}*exp(-(dx*dx/.3+dy*dy/.62))-ex*${C.decoyBulge}*exp(-(ex*ex/.05+ey*ey/.12)); }
float H(vec2 u){return textureLod(uH,u,0.).r;}
void main(){
 vec2 px=vec2(1./${NX}.,1./${NY}.), wx=vec2(${SX},${SY}); vec4 t=texture(uH,uv); float fresh=t.g, rev=t.b; vec3 n;
 bool flank=uSide>.5;
 if(flank){ n=normalize(cross(dFdx(p),dFdy(p))); if(abs(p.x)>.8*${SX / 2}&&abs(n.x)>.4) n.x=abs(n.x)*sign(p.x); else n.y=abs(n.y)*sign(p.y); fresh=0.;rev=0.; }
 else { float e=mix(1.3,.9,rev); n=normalize(vec3((H(uv-vec2(px.x*e,0.))-H(uv+vec2(px.x*e,0.)))/(2.*e*px.x*wx.x),(H(uv-vec2(0.,px.y*e))-H(uv+vec2(0.,px.y*e)))/(2.*e*px.y*wx.y),1.)); }
 // 木目
 float g=psi(p.xy)+p.z*.42, nz=ns(vec2(g*9.,p.y*.7+uP.z*9.));
 float r=fract(g*19.+nz*1.1), late=smoothstep(.35,.93,r)*(1.-smoothstep(.93,1.,r));
 float fib=ns(vec2(g*210.,p.y*5.))*.6+ns(vec2(g*90.+7.,p.y*2.3))*.4;
 vec3 pale=vec3(.78,.55,.31), dark=vec3(.50,.255,.095), old=vec3(.36,.225,.125), oldD=vec3(.12,.058,.024);
 vec3 c=mix(pale,dark,late*mix(.72,.42,rev)+(fib-.5)*.2), k=mix(old,oldD,late*.92+(fib-.5)*.42)*(.8+.4*ns(p.xy*3.+uP.xy));
 c=mix(k,c,clamp(fresh+rev,0.,1.)); c=mix(c,vec3(.72,.46,.235)*(1.-.18*late),rev*.6);
 // 光。高さの表をたどって、のみ跡や鼻の影を落とす
 float sh=1.,ao=1.;
 if(!flank){ float h=p.z; vec2 d=uL.xy/max(uL.z,.12)/wx; int N=uQ>0?10:5; float st=(uQ>0?.022:.036), hz=.006;
  for(int i=0;i<N;i++){ float z=hz+float(i)*st; float dh=H(uv+d*z)-(h+z); sh=min(sh,1.-smoothstep(-.004,.022,dh)); }
  float a=0.; for(int i=0;i<(uQ>0?8:4);i++){ float w=float(i)*(uQ>0?.785:1.571)+.4; vec2 q=vec2(cos(w),sin(w)); a+=clamp((H(uv+q*.05/wx)-h)*9.,0.,1.)+clamp((H(uv+q*.13/wx)-h)*4.,0.,1.); }
  ao=1.-.62*a/(uQ>0?16.:8.); }
 float nl=max(dot(n,uL),0.); vec3 v=normalize(uE-p), hf=normalize(uL+v);
 float fill=max(dot(n,normalize(vec3(-uL.x*1.3,uL.y*.9+.2,.55))),0.); sh=mix(.16,1.,sh);
 vec3 col=c*(vec3(2.15,1.82,1.36)*uSun*nl*sh+vec3(.62,.50,.38)*fill*ao+vec3(.25,.27,.32)*ao*(.7+.3*n.y)+vec3(.25,.15,.08)*ao*max(0.,.4-n.y*.5));
 col+=vec3(1.,.85,.6)*pow(max(dot(n,hf),0.),26.)*.10*sh*uSun*(fresh+rev);
 // たたいた時の波紋。近いほど細かい
 if(uRip.w>0.&&!flank){ float d=distance(p.xy,uRip.xy), R=(1.-uRip.w)*.95; float e=exp(-pow((d-R*.62)/(.10+R*.34),2.)); float w=.5+.5*cos(6.2832*(d-R)/uRip.z); col=mix(col,vec3(1.,.93,.76),e*smoothstep(.5,.92,w)*uRip.w*.8); }
 o=vec4(pow(col/(1.+col*.3),vec3(.4545)),1.); }`;
const VS_CURL = `#version 300 es
precision highp float; layout(location=0) in vec3 a; uniform mat4 uM,uV; uniform vec4 uC; uniform vec2 uT; out vec3 n; out float s,b;
void main(){ float L=uC.x,R=uC.y,q=uC.z,W=uC.w; s=a.x*L; float ro=R-q*s, ph=-(1./q)*log(ro/R); float h=2.2-ph; vec2 A=vec2(cos(2.2),sin(2.2));
 // 対数らせん。∫e^{-iφ}ds を式で解いたもの
 vec2 z=vec2(ro*cos(ph)-R,-ro*sin(ph)); vec2 d=vec2(-q,-1.); z=vec2(z.x*d.x+z.y*d.y,z.y*d.x-z.x*d.y)/dot(d,d); vec2 P=vec2(z.x*A.x-z.y*A.y,z.x*A.y+z.y*A.x);
 vec2 N=vec2(sin(h),-cos(h)); float e=smoothstep(0.,.12,a.x)*smoothstep(1.,.86,a.x); P+=N*a.z*uT.x*(.35+.65*e); b=a.y;
 float wob=sin(s*23.+uT.y)*.012; vec3 w=vec3(P,a.y*W*(.8+.2*e)+wob); n=mat3(uM)*vec3(N*sign(a.z+.01),0.); gl_Position=uV*uM*vec4(w,1.); }`;
const FS_CURL = `#version 300 es
precision highp float; in vec3 n; in float s,b; out vec4 o; uniform vec3 uL; uniform float uSun,uThin;
void main(){ vec3 m=normalize(n); if(!gl_FrontFacing) m=-m; float l=dot(m,uL), g=fract(b*3.1+sin(s*3.)*.12+.2); vec3 c=mix(vec3(.86,.62,.36),vec3(.60,.34,.14),smoothstep(.5,.95,g)*.6);
 vec3 k=c*(vec3(2.9,2.2,1.8)*uSun*(max(l,0.)+uThin*max(-l,0.)*.6)+vec3(.36,.37,.42)); o=vec4(pow(k/(1.+k*.18),vec3(.4545)),1.); }`;
const VS_TOOL = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 c; uniform mat4 uM,uV; out vec3 w,k; void main(){ vec4 q=uM*vec4(a,1.); w=q.xyz; k=c; gl_Position=uV*q; }`;
const FS_TOOL = `#version 300 es
precision highp float; in vec3 w,k; out vec4 o; uniform vec3 uL; void main(){ vec3 n=normalize(cross(dFdx(w),dFdy(w))); float m=step(k.r,k.b); vec3 h=normalize(uL+vec3(0,0,1));
 vec3 c=k*(vec3(2.6,2.2,1.7)*max(dot(n,uL),0.)+vec3(.45,.48,.55))+m*pow(max(dot(n,h),0.),14.)*.6; o=vec4(pow(c/(1.+c*.18),vec3(.4545)),1.); }`;
const VS_DUST = `#version 300 es
precision highp float; layout(location=0) in vec4 a; uniform mat4 uV; uniform float uS; out float f; void main(){ gl_Position=uV*vec4(a.xyz,1.); gl_PointSize=uS*(1.+3.*fract(a.w*7.))/gl_Position.w; f=a.w; }`;
const FS_DUST = `#version 300 es
precision mediump float; in float f; out vec4 o; void main(){ vec2 p=gl_PointCoord-.5; float c=cos(f*40.),s=sin(f*40.); p=mat2(c,s,-s,c)*p; if(abs(p.x)>.42||abs(p.y)>.2) discard; o=vec4(mix(vec3(.93,.80,.60),vec3(.72,.52,.32),fract(f*13.)),1.); }`;

export const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const MID = BACK / 2; // 像を回す軸の奥行き

export class View {
  constructor(canvas) {
    this.cv = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance', premultipliedAlpha: true });
    if (!gl) throw new Error('webgl2');
    this.yaw = this.pitch = 0; this.sun = 1; this.rip = [0, 0, 0.1, 0]; this.q = 1; this.chips = []; this.dust = []; this.tool = null;
    this.pad = { top: 90, bottom: 130 };
    this.init();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.init(); if (this.wood) this.setWood(this.wood); this.onrestore?.(); });
  }
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  mesh(data, idx, layout) {
    const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const st = layout.reduce((a, c) => a + c) * 4; let off = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); off += n * 4; });
    if (idx) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); }
    gl.bindVertexArray(null); return { v, b, n: idx ? idx.length : data.length / (st / 4) };
  }
  init() {
    const gl = this.gl;
    this.pw = this.prog(VS_WOOD, FS_WOOD); this.pc = this.prog(VS_CURL, FS_CURL); this.pt = this.prog(VS_TOOL, FS_TOOL); this.pd = this.prog(VS_DUST, FS_DUST);
    // 前面の格子
    const GX = 104, GY = 144, v = new Float32Array(GX * GY * 3), ix = new Uint16Array((GX - 1) * (GY - 1) * 6); let k = 0;
    for (let j = 0, i = 0; j < GY; j++) for (let c = 0; c < GX; c++) { v[i++] = c / (GX - 1); v[i++] = j / (GY - 1); v[i++] = 0; }
    for (let j = 0; j < GY - 1; j++) for (let c = 0; c < GX - 1; c++) { const a = j * GX + c; ix.set([a, a + 1, a + GX, a + 1, a + GX + 1, a + GX], k); k += 6; }
    this.front = this.mesh(v, ix, [3]);
    // 側面の帯
    const s = [], N = 48, ring = []; for (let i = 0; i < N; i++) ring.push([i / N, 0]); for (let i = 0; i < N; i++) ring.push([1, i / N]); for (let i = 0; i < N; i++) ring.push([1 - i / N, 1]); for (let i = 0; i <= N; i++) ring.push([0, 1 - i / N]);
    for (let i = 0; i < ring.length - 1; i++) { const [a, b] = ring[i], [c, d] = ring[i + 1]; s.push(a, b, 0, a, b, 1, c, d, 0, c, d, 0, a, b, 1, c, d, 1); }
    this.sides = this.mesh(new Float32Array(s), null, [3]);
    // 木くず（厚みのある帯）
    const cs = [], M = 44, cr = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (let i = 0; i < M; i++) for (let e = 0; e < 4; e++) { const a = i / M, b = (i + 1) / M, [y0, z0] = cr[e], [y1, z1] = cr[e + 1]; cs.push(a, y0, z0, b, y0, z0, a, y1, z1, a, y1, z1, b, y0, z0, b, y1, z1); }
    this.curl = this.mesh(new Float32Array(cs), null, [3]);
    // のみ
    const steel = [0.42, 0.45, 0.5], hi = [0.75, 0.78, 0.84], iron = [0.13, 0.135, 0.15], oak = [0.5, 0.3, 0.15], oakD = [0.33, 0.17, 0.08], T = [], W = C.bladeHalf;
    const sec = [[0, W, 0.004, hi, 1], [0.13, W, 0.03, steel, 1], [0.42, W * 0.94, 0.034, steel, 1], [0.52, 0.045, 0.034, iron, 1], [0.68, 0.045, 0.04, iron, 1], [0.69, 0.075, 0.075, iron, 0], [0.75, 0.078, 0.078, iron, 0], [0.76, 0.085, 0.085, oak, 0], [1.05, 0.1, 0.1, oak, 0], [1.42, 0.088, 0.088, oakD, 0], [1.44, 0.095, 0.095, iron, 0], [1.5, 0.095, 0.095, iron, 0]];
    const ringOf = ([y, w, t, , box]) => Array.from({ length: 12 }, (_, i) => { const a = i / 12 * 6.2832 + 0.26, c = Math.cos(a), q = Math.sin(a); return box ? [Math.max(-1, Math.min(1, c * 1.6)) * w, y, Math.max(-1, Math.min(1, q * 1.6)) * t] : [c * w, y, q * t]; });
    for (let i = 0; i < sec.length - 1; i++) { const A = ringOf(sec[i]), B = ringOf(sec[i + 1]), c = sec[i][3]; for (let e = 0; e < 12; e++) { const f = (e + 1) % 12; for (const p of [A[e], B[e], A[f], A[f], B[e], B[f]]) T.push(...p, ...c); } }
    { const L = ringOf(sec.at(-1)); for (let e = 1; e < 11; e++) for (const p of [L[0], L[e], L[e + 1]]) T.push(...p, ...iron); }
    this.toolMesh = this.mesh(new Float32Array(T), null, [3, 3]);
    this.dustBuf = this.mesh(new Float32Array(4 * 80), null, [4]);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, NX, NY);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.px = new Float32Array(NX * NY * 4); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  }
  setWood(w) { this.wood = w; w.dirty = [0, NY - 1]; this.rip[3] = 0; }
  upload() {
    const w = this.wood, d = w?.dirty; if (!d) return; w.dirty = null; const [a, b] = d, P = this.px;
    for (let i = a * NX, e = (b + 1) * NX; i < e; i++) { P[i * 4] = w.H[i]; P[i * 4 + 1] = w.fresh[i]; P[i * 4 + 2] = w.rev[i]; }
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, NX, b - a + 1, gl.RGBA, gl.FLOAT, P, a * NX * 4);
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.camera(); }
  camera() {
    const { w, h, pad } = this, f = 3.6, av = Math.max(160, h - pad.top - pad.bottom); // f は望遠寄り
    const scale = Math.min(w * 0.84 / SX, av / (SY * 1.05)); // 1 単位あたりの画素
    const D = this.D = f * h / 2 / scale, cy = (pad.top + av / 2) / h * 2 - 1; // 画面の中での縦の位置（下向き正）
    const n = 0.5, z = D + 6; this.scale = scale; this.f = f; this.oy = -cy;
    // 視点は (0,0,D)。縦のずらしはレンズの平行移動で行い、像をゆがめない
    this.V = new Float32Array([f * h / w, 0, 0, 0, 0, f, 0, 0, 0, -this.oy, (z + n) / (n - z), -1, 0, this.oy * D, (z + n) / (n - z) * -D + 2 * z * n / (n - z), D]);
  }
  model() {
    const a = Math.cos(this.yaw), b = Math.sin(this.yaw), c = Math.cos(this.pitch), d = Math.sin(this.pitch);
    // R = Rx(pitch) * Ry(yaw)、軸は (0,0,MID)
    const m = [a, d * b, -c * b, 0, 0, c, d, 0, b, -d * a, c * a, 0]; const t = [-m[8] * MID, -m[9] * MID, -m[10] * MID + MID];
    return this.M = new Float32Array([...m, ...t, 1]);
  }
  toLocal(x, y, z) { const M = this.M; x -= M[12]; y -= M[13]; z -= M[14]; return [M[0] * x + M[1] * y + M[2] * z, M[4] * x + M[5] * y + M[6] * z, M[8] * x + M[9] * y + M[10] * z]; }
  dirLocal(x, y, z) { const M = this.M; return [M[0] * x + M[1] * y + M[2] * z, M[4] * x + M[5] * y + M[6] * z, M[8] * x + M[9] * y + M[10] * z]; }
  // 画面の点 → 木の前面の点
  pick(sx, sy) {
    this.model(); const nx = sx / this.w * 2 - 1, ny = 1 - sy / this.h * 2; const d = this.dirLocal(nx * this.w / this.h / this.f, (ny - this.oy) / this.f, -1), e = this.toLocal(0, 0, this.D);
    if (d[2] > -0.05) return null; let z = 0, x, y; for (let i = 0; i < 3; i++) { const t = (z - e[2]) / d[2]; x = e[0] + d[0] * t; y = e[1] + d[1] * t; if (this.wood.on(x, y)) z = this.wood.height(x, y); }
    return [x, y, z];
  }
  screen(p) { const m = this.M || this.model(), q = [0, 1, 2].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i]), V = this.V, w = this.D - q[2]; return [(V[0] * q[0] / w + 1) / 2 * this.w, (1 - (V[5] * q[1] + V[9] * q[2] + V[13]) / w) / 2 * this.h]; }

  render() {
    const gl = this.gl; if (gl.isContextLost() || !this.wood) return; this.upload();
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const M = this.model(), L = [-0.56, 0.45, 0.695], w = this.wood, f = w.face, ll = this.dirLocal(...L);
    let p = this.pw, u = p.u; gl.useProgram(p.p); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(u.uM, false, M); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform4fv(u.uP, w.phase); gl.uniform4f(u.uF, f.cx, f.cy, 0, 0); gl.uniform2fv(u.uD, w.decoy); gl.uniform4fv(u.uRip, this.rip);
    gl.uniform3fv(u.uL, ll); gl.uniform3fv(u.uE, this.toLocal(0, 0, this.D)); gl.uniform1f(u.uSun, this.sun); gl.uniform1i(u.uQ, this.q);
    gl.uniform1f(u.uSide, 0); gl.bindVertexArray(this.front.v); gl.drawElements(gl.TRIANGLES, this.front.n, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(u.uSide, 1); gl.bindVertexArray(this.sides.v); gl.drawArrays(gl.TRIANGLES, 0, this.sides.n);
    if (this.chips.length) {
      p = this.pc; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform3fv(u.uL, L); gl.uniform1f(u.uSun, this.sun); gl.bindVertexArray(this.curl.v);
      for (const c of this.chips) { if (c.L < 0.02) continue; const q = Math.min(0.13, 0.72 * c.R / c.L); gl.uniformMatrix4fv(u.uM, false, c.world ? c.m : mul(M, c.m)); gl.uniform4f(u.uC, c.L, c.R, q, c.W); gl.uniform2f(u.uT, c.th, c.seed); gl.uniform1f(u.uThin, Math.max(0, 1 - c.th * 45)); gl.drawArrays(gl.TRIANGLES, 0, this.curl.n); }
    }
    if (this.tool) { p = this.pt; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniformMatrix4fv(u.uM, false, mul(M, this.tool)); gl.uniform3fv(u.uL, L); gl.bindVertexArray(this.toolMesh.v); gl.drawArrays(gl.TRIANGLES, 0, this.toolMesh.n); }
    if (this.dust.length) {
      const n = Math.min(80, this.dust.length), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(this.dust[i].p, i * 4);
      p = this.pd; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform1f(u.uS, this.dpr * this.scale * this.D * 0.011); gl.bindVertexArray(this.dustBuf.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.drawArrays(gl.POINTS, 0, n);
    }
    gl.bindVertexArray(null);
  }
}
