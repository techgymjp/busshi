// 木・のみ・木くずの描画。ライブラリを使わず WebGL2 だけで描く。
// 木の前面は「高さの表」を 1 枚の画像として渡し、削れた行だけを送り直す。
import { NX, NY, SX, SY, BACK } from './wood.js';
import { C } from './config.js';

// 光と色の決まり。木・のみ・部屋で同じものを使う
const COMMON = `
float hs(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x*7.13+v.y*3.7);}
vec3 tone(vec3 c){ c*=.50; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(.4545)); }
// まわりから来る光。左の障子が明るく、下は作業台の照り返し、右は暗い
vec3 amb(vec3 n){ return vec3(.30,.27,.25)+vec3(.42,.36,.27)*max(0.,dot(n,vec3(-.84,.36,.40)))+vec3(.26,.14,.06)*max(0.,-n.y)+vec3(.07,.08,.10)*max(0.,n.y); }
`;
const VS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 a; uniform sampler2D uH; uniform mat4 uM,uV; uniform vec4 uP; out vec3 p; out vec2 uv; out float side;
float edge(float t,float s){return .035*sin(t*2.3+uP.x*s)+.018*sin(t*6.1+uP.y+s)+.006*sin(t*17.+uP.z*s)+.003*sin(t*41.+uP.w*s);}
void main(){ uv=a.xy; vec2 q=(a.xy-.5)*vec2(${SX},${SY}); float h=textureLod(uH,uv,0.).r;
 float ex=smoothstep(.66,.85,abs(q.x)), ey=smoothstep(1.05,1.2,abs(q.y));
 p=vec3(q, a.z>.5?${BACK}:h-.07*ex*ex*ex-.018*ey*ey*ey); vec3 w=p; w.x+=ex*edge(q.y,sign(q.x)+2.); if(q.y>0.) w.y+=ey*(.05*sin(q.x*2.7+uP.w)+.008*sin(q.x*23.)+.005*sin(q.x*61.));
 side=a.z>.5?1.:0.; gl_Position=uV*uM*vec4(w,1.); }`;
const FS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 p; in vec2 uv; in float side; out vec4 o;
uniform sampler2D uH,uG; uniform vec4 uP,uF,uRip,uTool; uniform vec3 uL,uE; uniform vec2 uD; uniform float uSun,uSide,uTw; uniform int uQ;${COMMON}
float psi(vec2 q){ float dx=q.x-uF.x,dy=q.y-uF.y-.05,ex=q.x-uD.x,ey=q.y-uD.y;
 return q.x+.03*sin(q.y*2.1+uP.x)+.01*sin(q.y*5.3+uP.y)-dx*${C.grainBulge}*exp(-(dx*dx/.3+dy*dy/.62))-ex*${C.decoyBulge}*exp(-(ex*ex/.05+ey*ey/.12)); }
float H(vec2 u){return textureLod(uH,u,0.).r;}
void main(){
 vec2 px=vec2(1./${NX}.,1./${NY}.), wx=vec2(${SX},${SY}); vec4 t=texture(uH,uv); float fresh=t.g, rev=t.b; vec3 n; bool flank=uSide>.5; float bark=0.;
 if(flank){ n=normalize(cross(dFdx(p),dFdy(p))); if(abs(p.x)>.8*${SX / 2}&&abs(n.x)>.35) { n.x=abs(n.x)*sign(p.x); bark=1.; } else n.y=abs(n.y)*sign(p.y); fresh=0.;rev=0.; }
 else { float e=mix(2.2,1.,rev); vec2 q=px*e; if(uQ>1){ float a=H(uv+vec2(-q.x,q.y)),b=H(uv+q),c=H(uv-q),d=H(uv+vec2(q.x,-q.y)); n=vec3((a+c-b-d+2.*(H(uv-vec2(q.x,0.))-H(uv+vec2(q.x,0.))))/(8.*q.x*wx.x),(c+d-a-b+2.*(H(uv-vec2(0.,q.y))-H(uv+vec2(0.,q.y))))/(8.*q.y*wx.y),1.); }
  else n=vec3((H(uv-vec2(q.x,0.))-H(uv+vec2(q.x,0.)))/(2.*q.x*wx.x),(H(uv-vec2(0.,q.y))-H(uv+vec2(0.,q.y)))/(2.*q.y*wx.y),1.); n=normalize(n); }
 // 木の材質。G: 年輪・繊維・導管・むら を 1 枚にまとめた絵を、木目に沿わせて貼る
 float g=psi(p.xy)+p.z*.36+uP.z*.3; vec2 gu=vec2(g,p.y*.36+uP.w);
 bool top=flank&&bark<.5; if(top){ float R=length(vec2(p.x-.35,p.z+1.9)); gu=vec2(R*1.15,atan(p.x-.35,p.z+1.9)*.4); } // 木口は、丸い年輪
 vec4 m=texture(uG,gu), m2=texture(uG,gu*vec2(3.1,2.3)+.37), md=texture(uG,gu+vec2(.0032,0.));
 float late=m.r, fib=m.g*.55+m2.g*.45, pore=m.b;
 vec3 pale=vec3(.74,.45,.25), dark=vec3(.44,.225,.095), c=mix(pale,dark,min(1.,late*mix(1.05,.6,rev))); c*=.80+.40*fib; c*=1.-.35*pore*(1.-rev*.6); c*=.90+.2*m.a;
 vec3 old=mix(vec3(.38,.225,.128),vec3(.10,.048,.022),min(1.,late*1.25))*(.62+.76*fib)*(1.-.6*pore)*(.72+.56*m2.a); old=mix(old,vec3(dot(old,vec3(.33)))*vec3(1.05,1.,.93),.28);
 float fr=clamp(fresh+rev,0.,1.); c=mix(old,c,fr); c=mix(c,vec3(.72,.42,.225)*(1.-.24*late)*(.86+.28*fib),rev*.55);
 float brk=smoothstep(.70,.83,abs(p.x)+.05*(m2.a-.5))*(1.-fr); if(bark>.5) brk=1.; if(brk>0.) c=mix(c,mix(vec3(.10,.058,.036),vec3(.24,.15,.095),m2.a*fib)*(1.-.5*pore),brk*.9);
 if(top) c*=.72;
 // 繊維の細かい凹凸
 float bump=((md.r-m.r)*.9+(md.g-m.g)*1.1+(md.b-m.b)*.5)*mix(mix(.95,.5,fr),.20,rev); n=normalize(n+(top?vec3(0.,0.,bump):vec3(bump,bump*-.06,0.)));
 float sh=1.,ao=1.;
 if(!flank&&fr>.002){ float h=H(uv); vec2 d=uL.xy/max(uL.z,.12)/wx; int N=uQ>1?36:uQ>0?18:7; float st=(uQ>1?.0063:uQ>0?.0125:.031), j=hs(gl_FragCoord.xy)*st;
  for(int i=0;i<N;i++){ float z=.004+j+float(i)*st; float dh=H(uv+d*z)-(h+z); sh=min(sh,1.-smoothstep(-.006-z*.10,.010+z*.12,dh)); }
  float a=0.; int K=uQ>1?12:uQ>0?6:3; for(int i=0;i<K;i++){ float w=(float(i)+hs(gl_FragCoord.yx))*(uQ>1?.5236:uQ>0?1.0472:2.0944); vec2 q=vec2(cos(w),sin(w)); a+=clamp((H(uv+q*.035/wx)-h)*13.,0.,1.)+clamp((H(uv+q*.12/wx)-h)*4.5,0.,1.); }
  ao=1.-.74*a/float(2*K); ao*=ao*.35+.65; }
 // のみが木に落とす影
 if(uTw>0.&&!flank){ vec2 q=p.xy-uTool.xy, e=uTool.zw; float k=clamp(dot(q,e)/dot(e,e),0.,1.); sh*=1.-.85*uTw*(1.-smoothstep(.02+.05*k,.10+.16*k,length(q-e*k)))*smoothstep(0.,.12,k); }
 vec3 v=normalize(uE-p), hf=normalize(uL+v); float nl=dot(n,uL), wrap=max(0.,(nl+.12)/1.12), nh=max(dot(n,hf),0.), nv=max(dot(n,v),0.);
 vec3 sun=vec3(3.1,2.62,1.95)*uSun*mix(vec3(.0),vec3(1.),sh);
 vec3 col=c*(sun*wrap+amb(n)*ao); col+=c*vec3(.55,.22,.07)*sun*(wrap-max(nl,0.))*.6; // 縁に木の赤みがにじむ
 float gl=mix(.05,.11,fr)*(.5+.5*late)*(1.-pore); col+=sun*pow(nh,34.)*gl+amb(reflect(-v,n))*ao*pow(1.-nv,4.)*.10*fr; // かんなをかけたような、にぶいつや
 if(uRip.w>0.&&!flank){ float d=distance(p.xy,uRip.xy), R=(1.-uRip.w)*.95; float e=exp(-pow((d-R*.62)/(.10+R*.34),2.)); float w=.5+.5*cos(6.2832*(d-R)/uRip.z); col=mix(col,vec3(1.9,1.6,1.1),e*smoothstep(.5,.92,w)*uRip.w*.75); }
 o=vec4(tone(col)+(hs(gl_FragCoord.xy+7.)-.5)/255.,1.); }`;
const VS_CURL = `#version 300 es
precision highp float; layout(location=0) in vec3 a; uniform mat4 uM,uV; uniform vec4 uC; uniform vec2 uT; out vec3 n; out float s,b,d;
void main(){ float L=uC.x,R=uC.y,q=uC.z,W=uC.w; s=a.x*L; float ro=R-q*s, ph=-(1./q)*log(ro/R); float h=2.2-ph; vec2 A=vec2(cos(2.2),sin(2.2));
 // 対数らせん。∫e^{-iφ}ds を式で解いたもの
 vec2 z=vec2(ro*cos(ph)-R,-ro*sin(ph)); vec2 e=vec2(-q,-1.); z=vec2(z.x*e.x+z.y*e.y,z.y*e.x-z.x*e.y)/dot(e,e); vec2 P=vec2(z.x*A.x-z.y*A.y,z.x*A.y+z.y*A.x);
 vec2 N=vec2(sin(h),-cos(h)); float k=smoothstep(0.,.10,a.x)*smoothstep(1.,.88,a.x); b=a.y; d=ro/R;
 float wob=.012*sin(s*17.+uT.y)+.007*sin(s*43.+uT.y*3.+a.y); P+=N*(a.z*uT.x*(.3+.7*k)+.010*sin(s*31.+uT.y+a.y*1.3)*(1.-k*.5));
 vec3 w=vec3(P,a.y*W*(.74+.26*k)*(1.+wob*2.)+wob+(1.-d)*.05*sin(uT.y*5.)); n=mat3(uM)*vec3(N*sign(a.z+.01),0.); gl_Position=uV*uM*vec4(w,1.); }`;
const FS_CURL = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 n; in float s,b,d; out vec4 o; uniform sampler2D uG; uniform vec3 uL; uniform float uSun,uThin; uniform vec2 uT;${COMMON}
void main(){ float ragged=.93+.09*texture(uG,vec2(s*.21+uT.y,.3)).a; if(abs(b)>ragged) discard; vec3 m=normalize(n); if(!gl_FrontFacing) m=-m; vec4 t=texture(uG,vec2(b*.16+uT.y*.3,s*.42)); m=normalize(m+(t.g-.5)*.25);
 vec3 c=mix(vec3(.80,.59,.37),vec3(.55,.32,.15),t.r*.6)*(.8+.4*t.g)*(1.-.25*t.b); float l=dot(m,uL), ao=mix(.45,1.,smoothstep(.25,.95,d));
 vec3 k=c*(vec3(3.0,2.55,1.9)*uSun*(max(l,0.)*ao+uThin*max(-l,0.)*.55*vec3(1.1,.8,.5))+amb(m)*ao); o=vec4(tone(k),1.); }`;
const VS_TOOL = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec3 c; layout(location=2) in vec3 m; uniform mat4 uM,uV; out vec3 w,k,n,l; void main(){ vec4 q=uM*vec4(a,1.); w=q.xyz; k=c; l=a; n=mat3(uM)*m; gl_Position=uV*q; }`;
const FS_TOOL = `#version 300 es
precision highp float; precision highp sampler2D; in vec3 w,k,n,l; out vec4 o; uniform sampler2D uG; uniform vec3 uL; uniform float uD;${COMMON}
void main(){ vec3 m=normalize(n), v=normalize(vec3(0.,0.,uD)-w), r; bool metal=k.b>=k.r*.98; vec3 c=k; float nl; 
 if(metal){ vec4 t=texture(uG,vec2(l.x*2.3+l.z*2.,l.y*.5)); m=normalize(m+vec3((t.g-.5)*.10,0.,0.)); r=reflect(-v,m); float win=smoothstep(.45,.9,dot(r,normalize(vec3(-.8,.35,.5)))), top=smoothstep(-.1,.7,r.y);
  vec3 env=vec3(.10,.085,.075)+vec3(1.7,1.5,1.15)*win+vec3(.35,.33,.32)*top+vec3(.30,.17,.08)*max(0.,-r.y); float hh=max(dot(normalize(uL+v),m),0.); c=k*env*(.82+.36*t.g)*1.25+k*vec3(3.,2.6,2.)*(.12*max(dot(m,uL),0.)+pow(hh,60.)*1.4); }
 else { vec4 t=texture(uG,vec2(atan(l.z,l.x)*.10+.2,l.y*.42)); c=k*(1.-.5*t.r)*(.72+.56*t.g)*(1.-.45*t.b); nl=max(dot(m,uL),0.); float hh=max(dot(normalize(uL+v),m),0.); c=c*(vec3(2.9,2.45,1.85)*nl+amb(m))+vec3(1.,.88,.7)*(pow(hh,42.)*.30+pow(1.-max(dot(m,v),0.),4.)*.08); }
 o=vec4(tone(c),1.); }`;
const VS_DUST = `#version 300 es
precision highp float; layout(location=0) in vec4 a; uniform mat4 uV; uniform float uS; out float f; void main(){ gl_Position=uV*vec4(a.xyz,1.); gl_PointSize=uS*(.7+2.6*fract(a.w*7.))/gl_Position.w; f=a.w; }`;
const FS_DUST = `#version 300 es
precision mediump float; in float f; out vec4 o; void main(){ vec2 p=gl_PointCoord-.5; float c=cos(f*40.),s=sin(f*40.); p=mat2(c,s,-s,c)*p; if(abs(p.x)+p.y*p.x>.44||abs(p.y)>.10+.14*fract(f*5.)) discard; o=vec4(mix(vec3(.95,.84,.66),vec3(.70,.50,.31),fract(f*13.)+p.y),1.); }`;
// 部屋。画面の点ごとに 1 度だけ光をたどる
const VS_FULL = `#version 300 es
void main(){ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }`;
const FS_ROOM = `#version 300 es
precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D uG; uniform vec4 uC,uW; uniform vec3 uL; uniform vec2 uR;${COMMON}
const float FY=-1.2, WZ=-3.6, EZ=2.7;
float box(vec3 p,vec3 d){ vec3 a=vec3(-.83,-1.2,${BACK}),b=vec3(.83,1.17,-.02),t0=(a-p)/d,t1=(b-p)/d,l=min(t0,t1),h=max(t0,t1); return max(max(l.x,l.y),max(l.z,0.))<min(min(h.x,h.y),h.z)?1.:0.; }
float shade(vec3 p,float r){ float s=0.; for(int i=0;i<24;i++){ float a=float(i)*2.4+hs(gl_FragCoord.xy)*6.28, q=sqrt((float(i)+.5)/24.)*r; s+=box(p,normalize(uL+vec3(cos(a),sin(a),0.)*q)); } return 1.-s/24.; }
// 手前の窓から差す光。桟の影がやわらかく落ちる
float pane(vec3 p,float b){ vec2 q=p.xy+uL.xy/uL.z*(6.-p.z); q=(q-vec2(-5.2,4.35))/vec2(2.9,2.5); vec2 e=smoothstep(1.+b,1.-b,abs(q)); vec2 f=abs(fract(q*vec2(1.5,1.5)+.5)-.5); vec2 g=smoothstep(.02,.02+b*1.2,f); return e.x*e.y*mix(.55,1.,g.x*g.y); }
float bar(float x,float n,float w,float b){ float f=abs(fract(x*n+.5)-.5)/n; return smoothstep(w-b,w+b,f); }
vec3 shoji(vec2 p,float b){ vec2 q=(p-uW.xy)/(uW.zw-uW.xy), s=abs(uW.zw-uW.xy); vec2 d=abs(q-.5)*s-s*.5; float in_=1.-smoothstep(-b,b,max(d.x,d.y)); float k=bar(q.x,4.,.018/s.x,b*.7/s.x)*bar(q.y,6.,.014/s.y,b*.7/s.y);
 vec3 c=mix(vec3(1.75,1.40,.92),vec3(2.7,2.35,1.75),smoothstep(0.,1.,q.y)*.7+.3*(1.-q.x)); c*=.9+.2*texture(uG,p*.3).a; return c*in_*mix(.16,1.,k); }
float frame(vec2 p,float b){ vec2 s=abs(uW.zw-uW.xy), c=(uW.xy+uW.zw)*.5, d=abs(p-c)-s*.5; return 1.-smoothstep(.11-b,.11+b,max(d.x,d.y)); }
void main(){ vec2 nd=gl_FragCoord.xy/uR*2.-1.; vec3 ro=vec3(0.,0.,uC.x), rd=normalize(vec3(nd.x*uR.x/uR.y/uC.y,(nd.y-uC.z)/uC.y,-1.)), col; vec3 L=uL;
 float tf=(FY-ro.y)/rd.y, te=(EZ-ro.z)/rd.z; vec3 e=ro+rd*te, p=ro+rd*tf; vec3 win=vec3((uW.xy+uW.zw)*.5,WZ);
 if(rd.y<0.&&e.y<FY){ // 作業台の手前の面
  float dn=FY-e.y; vec4 m=texture(uG,vec2(e.y*.55+.13,e.x*.16)); float ed=smoothstep(0.,.035,dn); vec3 c=mix(vec3(.27,.145,.068),vec3(.12,.056,.025),m.r)*(.7+.6*m.g)*(1.-.5*m.b); vec3 n=normalize(vec3(0.,1.-ed,.2+ed));
  float low=smoothstep(.42,.46,dn); float s=pane(e,.12)*(1.-low); col=c*(vec3(3.0,2.5,1.85)*max(dot(n,L),0.)*s*.12+amb(n)*exp(-dn*1.1)*(1.-.75*low)); }
 else if(rd.y<0.&&p.z>WZ){ // 作業台の上
  float soft=clamp((-p.z-.6)*.8,0.,2.5); vec2 gu=vec2(p.z*.47+.31+floor(p.z/1.55+.28)*.37,p.x*.21+floor(p.z/1.55+.28)*.41); vec4 m=textureLod(uG,gu,max(0.,log2(length(fwidth(p.xz))*512.*.3)+soft)), m2=texture(uG,gu*vec2(3.7,2.9)+.2);
  vec3 c=mix(vec3(.40,.225,.108),vec3(.19,.088,.036),m.r*.9)*(.70+.6*m.g)*(1.-.55*m.b)*(.78+.44*m2.a); float seam=abs(fract(p.z/1.55+.28)-.5); c*=1.-.8*smoothstep(.492,.4985,seam);
  vec3 n=normalize(vec3((m.g-.5)*.05,1.,(m.g-.5)*.12+(m.r-.4)*.05)); float s=pane(p,.10)*shade(p,.10); vec2 bx=max(abs(p.xz-vec2(0.,${BACK / 2}))-vec2(.83,${-BACK / 2}),0.); float ds=length(bx), ao=(1.-.80*exp(-ds*9.))*(1.-.45*exp(-ds*2.2));
  col=c*(vec3(3.1,2.62,1.95)*max(dot(n,L),0.)*s+amb(n)*ao*1.15); vec3 back=win-p; col+=c*vec3(3.6,3.0,2.1)*max(0.,back.y+.3)/pow(length(back),2.)*ao*1.1; // 奥の障子の明かり
  vec3 r=reflect(rd,n); float fz=.016+.5*pow(1.-max(dot(n,-rd),0.),5.); float tw=(WZ-p.z)/min(r.z,-.02); vec3 q=p+r*tw; float hit=box(p+n*.01,r); col+=(hit>.5?vec3(.42,.28,.16):shoji(q.xy,.8)*.8+vec3(.10,.07,.05))*fz*(.55+.5*m.g)*ao; 
  float eg=smoothstep(EZ-.05,EZ,p.z); col*=1.+.35*eg; }
 else { // 板壁。奥なので、少しぼける
  p=ro+rd*((WZ-ro.z)/rd.z); float pw=.62, id=floor(p.x/pw), fx=abs(fract(p.x/pw)-.5); vec4 m=textureLod(uG,vec2(p.x*.55+id*.37,p.y*.22+id*.61),2.6); float r=hs(vec2(id,3.));
  vec3 c=mix(vec3(.23,.135,.078),vec3(.105,.054,.028),m.r)*(.66+.62*m.g)*(.72+.5*r); float gap=smoothstep(.445,.5,fx); c*=1.-.82*gap; vec3 n=normalize(vec3(sign(fract(p.x/pw)-.5)*gap*.8+(m.r-.4)*.1,0.,1.));
  float s=pane(p,.22)*shade(p,.16); col=c*(vec3(2.6,2.1,1.5)*max(dot(n,L),0.)*s*.62+amb(n)*.62); vec2 dw=max(abs(p.xy-win.xy)-abs(uW.zw-uW.xy)*.5,0.); col+=c*vec3(3.4,2.6,1.6)*exp(-length(dw)*1.5)*.5; col*=.62+.38*smoothstep(-1.2,.6,p.y)*1.;
  float b=.028; float fr=frame(p.xy,b); col=mix(col,vec3(.075,.042,.022)*(1.+2.*m.g),fr); vec3 sj=shoji(p.xy,b); vec2 q=(p.xy-uW.xy)/(uW.zw-uW.xy); vec2 dd=abs(q-.5); col=mix(col,sj,1.-smoothstep(.5-.01,.5+.01,max(dd.x,dd.y))); col+=vec3(.75,.56,.33)*exp(-length(dw)*2.6)*.22;
  // 壁の道具（ぼけたのみ）
  if(uR.x>uR.y*.8){ for(int i=0;i<6;i++){ float x=2.15+float(i)*.27, l=.62+.22*hs(vec2(float(i),9.)); vec2 q2=p.xy-vec2(x,1.0); float d1=max(abs(q2.x)-.045,abs(q2.y+l*.3)-l*.3), d2=max(abs(q2.x)-.022-.012*float(i),abs(q2.y+l*.82)-l*.2), sd=max(abs(q2.x-.09)-.05,abs(q2.y+l*.5+.06)-l*.5); col*=1.-.4*(1.-smoothstep(-.06,.07,sd)); col=mix(col,vec3(.36,.20,.10)*(.8+.6*smoothstep(.05,-.05,q2.x)),1.-smoothstep(-.02,.02,d1)); col=mix(col,vec3(.42,.42,.42)*(.5+.9*smoothstep(.04,-.04,q2.x)),1.-smoothstep(-.02,.02,d2)); } float r2=max(abs(p.x-2.83)-.95,abs(p.y-1.02)-.035); col=mix(col,vec3(.16,.09,.05),1.-smoothstep(-.02,.02,r2)); } }
 // 空気の中の光の筋
 vec2 a=vec2(nd.x*uR.x/uR.y,nd.y); vec3 w0=vec3(uW.xy,0.); float beam=0.; { float u=a.x*.80+a.y*.60; vec2 wc=((uW.xy+uW.zw)*.5)*uC.y/(uC.x-WZ)+vec2(0.,uC.z); float c0=wc.x*.80+wc.y*.60, dd=(a.x-wc.x)*.60-(a.y-wc.y)*.80; float sp=(u-c0)/(.30+.16*max(dd,0.)); beam=exp(-sp*sp*2.)*smoothstep(-.1,.35,dd)*exp(-max(dd,0.)*.85)*(.72+.28*sin(sp*7.+1.)); beam*=.8+.4*texture(uG,a*.12+.4).a; } col+=vec3(.55,.42,.26)*beam*.30;
 float vg=1.-.42*dot(nd*vec2(.75,.8),nd*vec2(.75,.8)); col*=max(vg,.2); o=vec4(tone(col)+(hs(gl_FragCoord.xy)-.5)/160.,1.); }`;

export const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
export const LIGHT = [-0.56, 0.45, 0.695];
const MID = BACK / 2; // 像を回す軸の奥行き

// 木の材質の絵。横が木目を横切る向き、縦が木目に沿う向き。どちらもつながる
// R:年輪の濃い線 G:繊維 B:導管やしみ A:大きなむら
const GW = 512, GH = 256; let lumber = null;
function makeLumber() {
  const h = (x, y, s) => { let a = Math.imul(x, 374761393) + Math.imul(y, 668265263) + s * 974711 | 0; a = Math.imul(a ^ a >>> 13, 1274126177); return ((a ^ a >>> 16) >>> 0) / 4294967296; };
  const nz = (u, v, px, py, s) => { const x = u * px, y = v * py, i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const i0 = (i % px + px) % px, i1 = (i0 + 1) % px, j0 = (j % py + py) % py, j1 = (j0 + 1) % py; return (h(i0, j0, s) * (1 - a) + h(i1, j0, s) * a) * (1 - b) + (h(i0, j1, s) * (1 - a) + h(i1, j1, s) * a) * b; };
  // 年輪の間隔は、広い年と狭い年がある
  const lines = []; let q = 0; for (let i = 0; q < 1; i++) { lines.push([q, 0.45 + 0.55 * h(i, 5, 1)]); q += 0.022 + 0.034 * h(i, 1, 1) ** 1.4; } const end = q;
  const d = new Uint8Array(GW * GH * 4);
  for (let j = 0, k = 0; j < GH; j++) for (let i = 0; i < GW; i++, k += 4) {
    const u = i / GW, v = j / GH; let x = ((u + 0.012 * (nz(u, v, 6, 4, 2) - 0.5) + 0.004 * (nz(u, v, 20, 12, 3) - 0.5)) % 1 + 1) % 1 * end, r = 0;
    for (let n = 0; n < lines.length; n++) { const a = lines[n][0], b = n + 1 < lines.length ? lines[n + 1][0] : end; if (x >= a && x < b) { const t = (x - a) / (b - a); r = (t < 0.9 ? Math.max(0, (t - 0.25) / 0.65) ** 2.6 : (1 - t) / 0.1) * lines[n][1]; break; } }
    const f = 0.5 * nz(u, v, 256, 10, 4) + 0.3 * nz(u, v, 128, 6, 5) + 0.2 * nz(u, v, 48, 5, 6), pr = nz(u, v, 220, 26, 7) * nz(u, v, 40, 5, 8), a = 0.6 * nz(u, v, 5, 3, 9) + 0.4 * nz(u, v, 14, 7, 10);
    d[k] = r * 255; d[k + 1] = Math.min(255, Math.max(0, (f - 0.5) * 1.7 + 0.5) * 255); d[k + 2] = Math.min(1, Math.max(0, pr - 0.5) * 3.6) * 255; d[k + 3] = a * 255;
  }
  return d;
}

export class View {
  constructor(canvas, low) {
    this.cv = canvas; this.low = low;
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
    this.pw = this.prog(VS_WOOD, FS_WOOD); this.pc = this.prog(VS_CURL, FS_CURL); this.pt = this.prog(VS_TOOL, FS_TOOL); this.pd = this.prog(VS_DUST, FS_DUST); this.pr = this.prog(VS_FULL, FS_ROOM);
    // 前面の格子
    const GX = this.low ? 96 : 148, GY = this.low ? 136 : 208, v = new Float32Array(GX * GY * 3), ix = new Uint16Array((GX - 1) * (GY - 1) * 6); let k = 0;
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
    // のみ（刃・首・口金・樫の柄・かつら）
    const steel = [0.60, 0.62, 0.65], hi = [0.95, 0.97, 1.0], iron = [0.20, 0.205, 0.215], oak = [0.52, 0.30, 0.145], oakD = [0.40, 0.21, 0.095], T = [], W = C.bladeHalf, NS = 28;
    // [位置, 横幅, 厚み, 色, 角ばり]。同じ位置に 2 つ置くと、そこで角が立つ
    const sec = [[0, W, 0.002, hi, 7], [0.075, W, 0.022, hi, 7], [0.075, W, 0.022, steel, 7], [0.36, W * 0.95, 0.027, steel, 6], [0.44, W * 0.72, 0.03, iron, 4], [0.5, 0.05, 0.034, iron, 3], [0.66, 0.036, 0.036, iron, 2], [0.7, 0.05, 0.05, iron, 2], [0.7, 0.068, 0.068, iron, 2], [0.72, 0.074, 0.074, iron, 2], [0.8, 0.079, 0.079, iron, 2], [0.8, 0.077, 0.077, oak, 2], [0.86, 0.085, 0.085, oak, 2], [1.02, 0.099, 0.099, oak, 2], [1.2, 0.099, 0.099, oak, 2], [1.4, 0.086, 0.086, oakD, 2], [1.4, 0.092, 0.092, iron, 2], [1.46, 0.092, 0.092, iron, 2], [1.46, 0.08, 0.08, oakD, 2], [1.5, 0.078, 0.078, oakD, 2], [1.52, 0.055, 0.055, oakD, 2], [1.525, 0.001, 0.001, oakD, 2]];
    const at = ([y, w, t, , k], i) => { const a = i / NS * 6.2832, c = Math.cos(a), q = Math.sin(a), e = 2 / k; return [Math.sign(c) * Math.abs(c) ** e * w, y, Math.sign(q) * Math.abs(q) ** e * t]; };
    const nor = (s0, s1, i) => { const p = at(s0, i), q = at(s1, i), a = at(s0, i - 0.5), b = at(s0, i + 0.5), u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [b[0] - a[0], 0, b[2] - a[2]], n = [v[2] * u[1], v[0] * u[2] - v[2] * u[0], -v[0] * u[1]], l = Math.hypot(...n) || 1; const m = n.map(x => x / l); return m[0] * p[0] + m[2] * p[2] < 0 ? m.map(x => -x) : m; };
    for (let i = 0; i < sec.length - 1; i++) { const A = sec[i], B = sec[i + 1]; if (A[0] === B[0] && Math.abs(A[1] - B[1]) < 1e-6) continue; const P = sec[i - 1] && sec[i - 1][0] < A[0] ? sec[i - 1] : null, Q = sec[i + 2] && sec[i + 2][0] > B[0] ? sec[i + 2] : null;
      const nA = e => { const n = nor(A, B, e); if (P && P[3] === A[3]) { const m = nor(P, A, e); return n.map((x, k) => (x + m[k]) / 2); } return n; }, nB = e => { const n = nor(A, B, e); if (Q && Q[3] === B[3]) { const m = nor(B, Q, e); return n.map((x, k) => (x + m[k]) / 2); } return n; };
      for (let e = 0; e < NS; e++) { const V = [[at(A, e), nA(e)], [at(B, e), nB(e)], [at(A, e + 1), nA(e + 1)], [at(B, e + 1), nB(e + 1)]]; for (const k of [0, 1, 2, 2, 1, 3]) T.push(...V[k][0], ...A[3], ...V[k][1]); } }
    this.toolMesh = this.mesh(new Float32Array(T), null, [3, 3, 3]);
    this.empty = gl.createVertexArray(); this.lum = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.lum); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, lumber ??= makeLumber()); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); { const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x && !this.low) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    this.dustBuf = this.mesh(new Float32Array(4 * 80), null, [4]);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, NX, NY);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.px = new Float32Array(NX * NY * 4); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  }
  setWood(w) { this.wood = w; w.dirty = [0, NY - 1]; this.rip[3] = 0; }
  upload() {
    const w = this.wood, d = w?.dirty; if (!d) return; w.dirty = null; const [a, b] = d, P = this.px;
    for (let i = a * NX, e = (b + 1) * NX; i < e; i++) { P[i * 4] = w.H[i]; P[i * 4 + 1] = w.fresh[i]; P[i * 4 + 2] = w.rev[i]; }
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, NX, b - a + 1, gl.RGBA, gl.FLOAT, P, a * NX * 4);
  }
  resize(w, h, dpr) { this.sharp = false; this.w = w; this.h = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.camera(); }
  // 止まっている時だけ使う、いちばん細かい描き方
  fine(on, dpr) { if (this.sharp === on) return; this.sharp = on; const d = on ? dpr : this.dpr, w = Math.round(this.w * d), h = Math.round(this.h * d); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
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

  textures() { const gl = this.gl; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.lum); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); }
  curls(list, M) {
    if (!list.length) return; const gl = this.gl, { p, u } = this.pc; gl.useProgram(p); gl.uniform1i(u.uG, 1); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform3fv(u.uL, LIGHT); gl.uniform1f(u.uSun, this.sun); gl.bindVertexArray(this.curl.v);
    for (const c of list) { if (c.L < 0.02) continue; const q = Math.min(0.13, 0.72 * c.R / c.L); gl.uniformMatrix4fv(u.uM, false, c.world || !M ? c.m : mul(M, c.m)); gl.uniform4f(u.uC, c.L, c.R, q, c.W); gl.uniform2f(u.uT, c.th, c.seed); gl.uniform1f(u.uThin, Math.max(0.12, 1 - c.th * 50)); gl.drawArrays(gl.TRIANGLES, 0, this.curl.n); }
  }
  project(x, y, z) { const w = this.D - z; return [(this.V[0] * x / w + 1) / 2 * this.w, (1 - (this.f * y / w + this.oy)) / 2 * this.h]; }
  begin() { const gl = this.gl; gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.textures(); }
  // 部屋を 1 度だけ描く。直後に room.js が写し取る
  room(winY) {
    const gl = this.gl; if (gl.isContextLost()) return; this.begin(); const { p, u } = this.pr, { w, h } = this, z = this.D + 3.6, at = (x, y) => [(x / w * 2 - 1) * z * w / h / this.f, (1 - y / h * 2 - this.oy) * z / this.f];
    const half = 0.85 * this.scale, wide = w > 760, ww = Math.min(w * 0.42, 300), x1 = wide ? w / 2 - half * 1.45 : w / 2 - half * 0.42, floor = this.project(0, -1.2, -3.6)[1], y1 = Math.min(floor - 24, winY + Math.min(h * 0.36, 330)), a = at(x1 - ww, y1), b = at(x1, winY + 8);
    gl.useProgram(p); gl.disable(gl.DEPTH_TEST); gl.uniform1i(u.uG, 1); gl.uniform4f(u.uC, this.D, this.f, this.oy, 0); gl.uniform4f(u.uW, a[0], a[1], b[0], b[1]); gl.uniform3fv(u.uL, LIGHT); gl.uniform2f(u.uR, this.cv.width, this.cv.height);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
  still(list) { if (this.gl.isContextLost()) return; this.begin(); const s = this.sun; this.sun = 1; this.curls(list, null); this.sun = s; this.gl.bindVertexArray(null); }

  render() {
    const gl = this.gl; if (gl.isContextLost() || !this.wood) return; this.upload();
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.textures(); const M = this.model(), L = this.light || LIGHT, w = this.wood, f = w.face, ll = this.dirLocal(...L);
    let p = this.pw, u = p.u; gl.useProgram(p.p); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(u.uM, false, M); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform4fv(u.uP, w.phase); gl.uniform4f(u.uF, f.cx, f.cy, 0, 0); gl.uniform2fv(u.uD, w.decoy); gl.uniform4fv(u.uRip, this.rip);
    gl.uniform3fv(u.uL, ll); gl.uniform3fv(u.uE, this.toLocal(0, 0, this.D)); gl.uniform1f(u.uSun, this.sun); gl.uniform1i(u.uQ, this.sharp ? 2 : this.q);
    gl.uniform1i(u.uG, 1);
    { const t = this.tool; gl.uniform1f(u.uTw, t ? 1 : 0); if (t) { const b = [0, 1, 2].map(i => t[12 + i] + t[4 + i] * 1.45), k = Math.max(0, b[2]) / Math.max(0.2, ll[2]); gl.uniform4f(u.uTool, t[12], t[13], b[0] - ll[0] * k - t[12], b[1] - ll[1] * k - t[13]); } }
    gl.uniform1f(u.uSide, 0); gl.bindVertexArray(this.front.v); gl.drawElements(gl.TRIANGLES, this.front.n, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(u.uSide, 1); gl.bindVertexArray(this.sides.v); gl.drawArrays(gl.TRIANGLES, 0, this.sides.n);
    this.curls(this.chips, M);
    if (this.tool) { p = this.pt; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniformMatrix4fv(u.uM, false, mul(M, this.tool)); gl.uniform3fv(u.uL, L); gl.uniform1i(u.uG, 1); gl.uniform1f(u.uD, this.D); gl.bindVertexArray(this.toolMesh.v); gl.drawArrays(gl.TRIANGLES, 0, this.toolMesh.n); }
    if (this.dust.length) {
      const n = Math.min(80, this.dust.length), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(this.dust[i].p, i * 4);
      p = this.pd; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform1f(u.uS, this.dpr * this.scale * this.D * 0.011); gl.bindVertexArray(this.dustBuf.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.drawArrays(gl.POINTS, 0, n);
    }
    gl.bindVertexArray(null);
  }
}
