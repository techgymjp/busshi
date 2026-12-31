// 木・のみ・木くずの描画。ライブラリを使わず WebGL2 だけで描く。
// 木の前面は「高さの表」を 1 枚の画像として渡し、削れた行だけを送り直す。
import { NX, NY, SX, SY, BACK } from './wood.js';
import { C } from './config.js';
import { headOf } from './solid.js';

const SPLIT = -0.42; // 割矧ぎで割る面の奥行き
// 光と色の決まり。木・のみ・部屋で同じものを使う
const COMMON = `
float hs(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x*7.13+v.y*3.7);}
vec3 tone(vec3 c){ c*=.50; c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.); return pow(c,vec3(.4545)); }
// まわりから来る光。左の障子が明るく、下は作業台の照り返し、右は暗い
vec3 amb(vec3 n){ return vec3(.30,.27,.25)+vec3(.42,.36,.27)*max(0.,dot(n,vec3(-.84,.36,.40)))+vec3(.26,.14,.06)*max(0.,-n.y)+vec3(.07,.08,.10)*max(0.,n.y); }
`;
const VS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
layout(location=0) in vec3 a; uniform sampler2D uH,uB; uniform mat4 uM,uV; uniform float uSide; uniform vec2 uFree; uniform vec4 uP; out vec3 p; out vec2 uv; out float side;
float edge(float t,float s){return .035*sin(t*2.3+uP.x*s)+.018*sin(t*6.1+uP.y+s)+.006*sin(t*17.+uP.z*s)+.003*sin(t*41.+uP.w*s);}
void main(){ uv=a.xy; vec2 q=(a.xy-.5)*vec2(${SX},${SY}); float h=textureLod(uH,uv,0.).r;
 float ex=smoothstep(.66,.85,abs(q.x)), ey=smoothstep(1.05,1.2,abs(q.y));
 p=vec3(q, a.z>1.5?a.z-5.:a.z>.5?${BACK}:h-.07*ex*ex*ex-.018*ey*ey*ey); vec3 w=p; w.x+=ex*edge(q.y,sign(q.x)+2.); if(q.y>0.) w.y+=ey*(.05*sin(q.x*2.7+uP.w)+.008*sin(q.x*23.)+.005*sin(q.x*61.));
 if(uFree.x>.5&&a.z<1.5){ vec4 t=textureLod(uH,uv,0.); float z=uSide>2.5?textureLod(uB,uv,0.).r:t.r; p=vec3(q,z); w=p; }
 side=a.z>.5?1.:0.; gl_Position=uV*uM*vec4(w,1.); }`;
const FS_WOOD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec3 p; in vec2 uv; in float side; out vec4 o;
uniform sampler2D uH,uG,uB; uniform vec2 uFree; uniform vec4 uP,uF,uRip,uTool; uniform vec3 uL,uE; uniform vec2 uD; uniform float uSun,uSide,uTw; uniform int uQ; uniform vec4 uCut,uEye; uniform vec4 uGls;${COMMON}
float psi(vec2 q){ float dx=q.x-uF.x,dy=q.y-uF.y-.05,ex=q.x-uD.x,ey=q.y-uD.y;
 return q.x+.03*sin(q.y*2.1+uP.x)+.01*sin(q.y*5.3+uP.y)-dx*${C.grainBulge}*exp(-(dx*dx/.3+dy*dy/.62))-ex*${C.decoyBulge}*exp(-(ex*ex/.05+ey*ey/.12)); }
float H(vec2 u){return textureLod(uH,u,0.).r;}
void main(){ bool saw=uCut.w>.5; bool free=uFree.x>.5; if(free&&uSide<3.5&&texture(uH,uv).a<.5) discard; if(uCut.y!=0.&&(free?uSide<1.5||uSide>2.5:uSide>.5&&uSide<1.5)&&(p.z-uCut.z+uCut.x*p.y)*uCut.y<0.) discard;
 vec2 px=vec2(1./${NX}.,1./${NY}.), wx=vec2(${SX},${SY}); vec4 t=texture(uH,uv); float fresh=t.g, rev=t.b; vec3 n; bool flank=uSide>.5; float bark=0.;
 if(flank){ n=normalize(cross(dFdx(p),dFdy(p))); if(abs(p.x)>.8*${SX / 2}&&abs(n.x)>.35) { n.x=abs(n.x)*sign(p.x); bark=1.; } else n.y=abs(n.y)*sign(p.y); fresh=0.;rev=0.; if(saw) bark=0.; if(uSide>3.5){ vec2 q=px*2.; n=normalize(vec3(texture(uH,uv-vec2(q.x,0.)).a-texture(uH,uv+vec2(q.x,0.)).a,texture(uH,uv-vec2(0.,q.y)).a-texture(uH,uv+vec2(0.,q.y)).a,.12)); bark=0.; fresh=1.; } else if(uSide>2.5){ vec2 q=px*1.5; n=normalize(vec3((texture(uB,uv+vec2(q.x,0.)).r-texture(uB,uv-vec2(q.x,0.)).r)/(2.*q.x*wx.x),(texture(uB,uv+vec2(0.,q.y)).r-texture(uB,uv-vec2(0.,q.y)).r)/(2.*q.y*wx.y),-1.)); bark=0.; fresh=1.; } else if(uSide>1.5){ n=normalize(vec3(0.,uCut.x,1.))*-uCut.y; bark=0.; fresh=1.; } }
 else { float e=mix(2.2,1.,rev); vec2 q=px*e; if(uQ>1){ float a=H(uv+vec2(-q.x,q.y)),b=H(uv+q),c=H(uv-q),d=H(uv+vec2(q.x,-q.y)); n=vec3((a+c-b-d+2.*(H(uv-vec2(q.x,0.))-H(uv+vec2(q.x,0.))))/(8.*q.x*wx.x),(c+d-a-b+2.*(H(uv-vec2(0.,q.y))-H(uv+vec2(0.,q.y))))/(8.*q.y*wx.y),1.); }
  else n=vec3((H(uv-vec2(q.x,0.))-H(uv+vec2(q.x,0.)))/(2.*q.x*wx.x),(H(uv-vec2(0.,q.y))-H(uv+vec2(0.,q.y)))/(2.*q.y*wx.y),1.); n=normalize(n); }
 // 木の材質。G: 年輪・繊維・導管・むら を 1 枚にまとめた絵を、木目に沿わせて貼る
 float g=psi(p.xy)+p.z*.36+uP.z*.3; if((flank||free)&&saw&&(uSide<1.5||uSide>2.5)) g=(p.z+uCut.x*p.y)*.95+uP.x+.006*sin(p.y*6.); vec2 gu=vec2(g,p.y*.36+uP.w);
 bool top=flank&&bark<.5&&uSide<1.5&&!(saw&&abs(n.y)<.6); if(top){ float R=length(vec2(p.x-.35,p.z+1.9)); gu=vec2(R*1.15,atan(p.x-.35,p.z+1.9)*.4); } // 木口は、丸い年輪
 vec4 m=texture(uG,gu), m2=texture(uG,gu*vec2(3.1,2.3)+.37), md=texture(uG,gu+vec2(.0032,0.));
 float late=m.r, fib=m.g*.55+m2.g*.45, pore=m.b;
 vec3 pale=vec3(.74,.45,.25), dark=vec3(.44,.225,.095), c=mix(pale,dark,min(1.,late*mix(1.05,.6,rev))); c*=.80+.40*fib; c*=1.-.35*pore*(1.-rev*.6); c*=.90+.2*m.a;
 vec3 old=mix(vec3(.38,.225,.128),vec3(.10,.048,.022),min(1.,late*1.25))*(.62+.76*fib)*(1.-.6*pore)*(.72+.56*m2.a); old=mix(old,vec3(dot(old,vec3(.33)))*vec3(1.05,1.,.93),.28);
 float fr=clamp(fresh+rev,0.,1.); c=mix(old,c,fr); c=mix(c,vec3(.72,.42,.225)*(1.-.24*late)*(.86+.28*fib),rev*.55);
 float brk=smoothstep(.70,.83,abs(p.x)+.05*(m2.a-.5))*(1.-fr); if(bark>.5) brk=1.; if(free) brk=0.; if(brk>0.) c=mix(c,mix(vec3(.10,.058,.036),vec3(.24,.15,.095),m2.a*fib)*(1.-.5*pore),brk*.9);
 if(top) c*=.72; if(uFree.x>1.5&&uSide<.5){ float k=abs(texture(uB,uv).g-.5); c=mix(c,vec3(.012,.010,.010),(1.-smoothstep(.10,.26,k))*(.72+.28*fib)); } if((flank||free)&&saw&&!top) c=mix(pale,dark*.62,smoothstep(.25,.75,late))*(.72+.4*fib);
 float glass=0.; vec3 gem=vec3(0.); if(uGls.x>0.&&!flank) for(int i=0;i<2;i++){ vec2 e=i<1?uEye.xy:uEye.zw, d=(p.xy-e)/uGls.y; d=mat2(cos(uGls.w),-sin(uGls.w),sin(uGls.w),cos(uGls.w))*d; float on=i<1?mod(uGls.x,2.):step(1.5,mod(uGls.x,4.));
  if(uGls.z>.5){ float r=length(d*vec2(1.,1.9))/.17, hole=smoothstep(1.,.86,r), rim=smoothstep(1.22,1.,r); c*=1.-.35*rim; c=mix(c,vec3(.006,.004,.003),hole); fresh=mix(fresh,0.,hole); if(on>.5){ float pp=smoothstep(.0,.02,.20-max(abs(d.x),abs(d.y)*1.35)); c=mix(c,vec3(.86,.83,.76)*(.86+.2*m2.a),pp); n=normalize(mix(n,vec3((m2.a-.5)*.2,(m.g-.5)*.2,1.),pp)); late=mix(late,0.,pp); fib=mix(fib,.5,pp); } }
  else if(on>.5){ float lid=.075-.55*d.x*d.x*1.9, q=smoothstep(-.004,.006,lid-abs(d.y-.004))*smoothstep(.3,.8,rev); if(q>0.){ vec3 vw=normalize(uE-p); vec2 k=d-vw.xy/max(vw.z,.3)*.035; float ir=length(k-vec2(0.,.004)); vec3 w=vec3(.80,.76,.66)*(1.-.25*smoothstep(.05,.18,abs(d.x))); w=mix(w,vec3(.17,.075,.03)*(1.+1.2*smoothstep(.02,.055,ir)),smoothstep(.064,.058,ir)); w=mix(w,vec3(.008),smoothstep(.034,.029,ir)); w*=mix(.45,1.,smoothstep(.0,.035,lid-(d.y-.004))); gem=w; glass=q; n=normalize(mix(n,vec3(d.x*3.4,d.y*5.,1.),q)); } } }
 // 繊維の細かい凹凸
 float bump=(1.-glass)*((md.r-m.r)*.9+(md.g-m.g)*1.1+(md.b-m.b)*.5)*mix(mix(.95,.5,fr),.20,rev); n=normalize(n+(top?vec3(0.,0.,bump):vec3(bump,bump*-.06,0.)));
 float sh=1.,ao=1.;
 if(!flank&&fr>.002){ float h=H(uv); vec2 d=uL.xy/max(uL.z,.12)/wx; int N=uQ>1?36:uQ>0?18:9; float st=(uQ>1?.0063:uQ>0?.0125:.024), j=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))*st, pn=uQ>0?0.:.012;
  for(int i=0;i<N;i++){ float z=.004+j+float(i)*st; float dh=H(uv+d*z)-(h+z); sh=min(sh,1.-smoothstep(-.006-pn-z*.10,.010+pn+z*.12,dh)); }
  float a=0.; int K=uQ>1?12:uQ>0?6:3; for(int i=0;i<K;i++){ float w=(float(i)+hs(gl_FragCoord.yx))*(uQ>1?.5236:uQ>0?1.0472:2.0944); vec2 q=vec2(cos(w),sin(w)); a+=clamp((H(uv+q*.035/wx)-h)*13.,0.,1.)+clamp((H(uv+q*.12/wx)-h)*4.5,0.,1.); }
  ao=1.-.74*a/float(2*K); ao*=ao*.35+.65; }
 // のみが木に落とす影
 if(uTw>0.&&!flank){ vec2 q=p.xy-uTool.xy, e=uTool.zw; float k=clamp(dot(q,e)/dot(e,e),0.,1.); sh*=1.-.85*uTw*(1.-smoothstep(.02+.05*k,.10+.16*k,length(q-e*k)))*smoothstep(0.,.12,k); }
 vec3 v=normalize(uE-p), hf=normalize(uL+v); float nl=dot(n,uL), wrap=max(0.,(nl+.12)/1.12), nh=max(dot(n,hf),0.), nv=max(dot(n,v),0.);
 vec3 sun=vec3(3.1,2.62,1.95)*uSun*mix(vec3(.0),vec3(1.),sh);
 vec3 col=c*(sun*wrap+amb(n)*ao); col+=c*vec3(.55,.22,.07)*sun*(wrap-max(nl,0.))*.6; // 縁に木の赤みがにじむ
 float gl=mix(.05,.11,fr)*(.5+.5*late)*(1.-pore); col+=sun*pow(nh,34.)*gl+amb(reflect(-v,n))*ao*pow(1.-nv,4.)*.10*fr; // かんなをかけたような、にぶいつや
 if(glass>0.){ vec3 r=reflect(-v,n); float sp=pow(max(dot(n,hf),0.),220.)*2.6+smoothstep(.80,.93,dot(r,normalize(vec3(-.55,.42,.72))))*1.1; col=mix(col,gem*(vec3(1.9,1.65,1.3)*uSun*(.35+.65*wrap)+amb(n)*.8)+vec3(1.,.95,.85)*sp,glass); }
 if(uRip.w>0.&&!flank){ float d=distance(p.xy,uRip.xy), R=(1.-uRip.w)*.95; float e=exp(-pow((d-R*.62)/(.10+R*.34),2.)); float w=.5+.5*cos(6.2832*(d-R)/uRip.z); col=mix(col,vec3(1.9,1.6,1.1),e*smoothstep(.5,.92,w)*uRip.w*.75); }
 o=vec4(tone(col)+(hs(gl_FragCoord.xy+7.)-.5)/255.,1.); }`;
// 立体の像。点ごとの形と向きを受け取り、影は光の側から見た奥行きの絵で落とす
const VS_SOLID = `#version 300 es
precision highp float; layout(location=0) in vec3 a; layout(location=1) in vec4 b; layout(location=2) in float c; uniform mat4 uM,uV,uS; out vec3 p0,n,q; out float rev,ao;
void main(){ p0=a; n=b.xyz; rev=b.w; ao=c; vec4 w=uM*vec4(a,1.); q=(uS*vec4(a+b.xyz*.004,1.)).xyz*.5+.5; gl_Position=uV*w; }`;
const FS_SOLID = `#version 300 es
precision highp float; precision highp sampler2D; precision highp sampler2DShadow; in vec3 p0,n,q; in float rev,ao; out vec4 o;
uniform sampler2D uG; uniform sampler2DShadow uD; uniform vec4 uP,uRip; uniform vec3 uL,uE,uTa,uTb; uniform float uSun,uTw,uPx,uRz,uSm,uNt; uniform int uQ; uniform vec4 uCut,uEye,uGls; uniform mat3 uEm; uniform vec3 uEc;${COMMON}
float vis(vec3 c){ if(max(abs(c.x-.5),abs(c.y-.5))>.499) return 1.; int R=uQ>1?3:uQ>0?2:1; float s=0.,k=0.; for(int j=-R;j<=R;j++) for(int i=-R;i<=R;i++){ float w=1.; s+=w*texture(uD,vec3(c.xy+vec2(i,j)*uPx*(uQ>1?.9:1.1),c.z)); k+=w; } return s/k; }
void main(){ float r=clamp(rev,0.,1.), ac=ao; vec3 m=normalize(n), p=p0; bool cut=false;
 if(uCut.w>.5){ if(uCut.y!=0.&&(p.z-uCut.z+uCut.x*p.y)*uCut.y<0.) discard; if(!gl_FrontFacing){ if(uCut.y==0.) discard; cut=true; vec3 e=p-uE; float k=(uCut.z-uE.z-uCut.x*uE.y)/(e.z+uCut.x*e.y); p=uE+e*k; m=normalize(vec3(0.,uCut.x,1.))*-uCut.y; r=0.; ac=1.; } } // 割れ目の奥に見える裏の面を、割れた面として塗る
 float g=p.x+.03*sin(p.y*2.1+uP.x)+.01*sin(p.y*5.3+uP.y)+p.z*.62+uP.z*.3; vec2 gu=vec2(g,p.y*.36+uP.w);
 float cap=smoothstep(.72,.95,abs(m.y)); if(cap>.5){ float R=length(vec2(p.x-.35,p.z+1.9)); gu=vec2(R*1.15,atan(p.x-.35,p.z+1.9)*.4+p.y*.1); }
 vec4 t=texture(uG,gu), t2=texture(uG,gu*vec2(3.1,2.3)+.37), td=texture(uG,gu+vec2(.0032,0.)); float late=t.r, fib=t.g*.55+t2.g*.45, pore=t.b;
 vec3 pale=vec3(.74,.45,.25), dark=vec3(.44,.225,.095), c=mix(pale,dark,min(1.,late*mix(1.05,.50,r))); c*=.80+.40*fib; c*=1.-.35*pore*(1.-r*.6); c*=.90+.2*t.a; c=mix(c,vec3(.72,.42,.225)*(1.-.20*late)*(.88+.24*fib),r*.6);
 if(cut) c=mix(pale,dark*.62,smoothstep(.25,.75,late))*(.72+.4*fib); if(uSm>0.&&length((p.xy-uEye.xy)/vec2(uSm))>1.) c*=1.-.62*(1.-smoothstep(.0018,.0042,min(abs(p.x),abs(p.y)))); // 材の合わせ目
 float glass=0.; vec3 gem=vec3(0.); if(uGls.x>0.) for(int i=0;i<2;i++){ vec2 e=i<1?uEye.xy:uEye.zw, d=(p.xy-e)/uGls.y; d=mat2(cos(uGls.w),-sin(uGls.w),sin(uGls.w),cos(uGls.w))*d; float on=i<1?mod(uGls.x,2.):step(1.5,mod(uGls.x,4.));
  if(uGls.z>.5&&uGls.z<1.5){ float l=length(d*vec2(1.,1.9))/.17, hole=smoothstep(1.,.86,l); c*=1.-.35*smoothstep(1.22,1.,l); c=mix(c,vec3(.006,.004,.003),hole); if(on>.5){ float pp=smoothstep(.0,.02,.20-max(abs(d.x),abs(d.y)*1.35)); c=mix(c,vec3(.86,.83,.76)*(.86+.2*t2.a),pp); } }
  else if(on>.5){ vec3 l=uEm*(p-uEc); if(l.z<.4||(i<1?-l.x:l.x)<0.) continue; d=l.xy-vec2(i<1?-.41:.41,.03); float x=(i<1?-d.x:d.x)/.31, y=l.y, u=.135-.10*x*x+.06*x, b=-.075+.08*x*x+.05*x; if(uGls.z>2.5){ x=((i<1?-d.x:d.x)-.01)/.30; b=-.075+.075*x*x+.03*x; u=b+.115*(1.-x*x); } float k=smoothstep(.0,.010,min(u-.012-y,y-b-.008))*smoothstep(1.,.9,abs(x))*smoothstep(.3,.8,r); if(k>0.){ vec3 vw=normalize(uEm*(uE-p)); vec2 h=d-vec2(0.,(u+b)*.5-.03+.006)-vw.xy/max(vw.z,.3)*.02; float ir=length(h), sz=uGls.z>2.5?.054:.066; vec3 w=vec3(.80,.76,.66)*(1.-.3*smoothstep(.08,.26,abs(d.x))); w=mix(w,vec3(.17,.075,.03)*(1.+1.2*smoothstep(.3,.85,ir/sz)),smoothstep(sz,sz*.9,ir)); w=mix(w,vec3(.008),smoothstep(sz*.52,sz*.44,ir)); gem=w*mix(.4,1.,smoothstep(0.,.05,u-y)); glass=k; m=normalize(mix(m,normalize(vec3(d.x*2.4,(y-.02)*3.4,1.)*uEm),k)); } } }
 float bump=(1.-glass)*((td.r-t.r)*.9+(td.g-t.g)*1.1+(td.b-t.b)*.5)*mix(.55,.12,r); m=normalize(m+vec3(bump,bump*-.06,bump*.6));
 if(uNt>.5){ float w=smoothstep(.30,.62,r)*(1.-.62*smoothstep(1.25,.95,length((p.xy-uEye.xy)/vec2(uGls.y)))), an=atan(p.x,p.z+.36), v0=p.y*21.+.28*sin(an*5.+p.y*3.)+.14*sin(an*13.+p.z*9.), row=floor(v0), u0=an*3.4+hs(vec2(row,3.))*7.+.25*sin(p.y*31.), cu=floor(u0); v0+=(hs(vec2(cu,row))-.5)*.35; vec2 f=vec2(fract(u0),fract(v0))-.5; float eg=smoothstep(.34,.5,abs(f.y)); vec3 tg=normalize(vec3(p.z+.36,0.,-p.x)+1e-4); m=normalize(m+w*(vec3(0.,f.y*1.15,0.)+tg*f.x*.55)); c*=1.+w*(.10*eg-.10*(1.-4.*f.y*f.y)); } // 丸のみの跡
 float nl=dot(m,uL), sh=vis(q-vec3(0.,0.,.0011+.0016*(1.-clamp(nl,0.,1.)))), a=mix(mix(1.,ac,.55),ac*ac*.35+ac*.65,r); a=max(a,.34); if(cut) sh=1.;
 if(uTw>0.){ vec3 k=p-uTa, e=uTb; k-=uL*dot(k,uL); e-=uL*dot(e,uL); float h=clamp(dot(k,e)/max(1e-4,dot(e,e)),0.,1.); sh*=1.-.80*uTw*(1.-smoothstep(.02+.05*h,.10+.16*h,length(k-e*h)))*smoothstep(0.,.12,h)*smoothstep(.5,.2,distance(p,uTa)); }
 vec3 v=normalize(uE-p), hf=normalize(uL+v); float wrap=max(0.,(nl+.12)/1.12), nh=max(dot(m,hf),0.), nv=max(dot(m,v),0.); vec3 sun=vec3(3.1,2.62,1.95)*uSun*sh;
 vec3 col=c*(sun*wrap+amb(m)*a); col+=c*vec3(.55,.22,.07)*sun*(wrap-max(nl,0.))*.6; float gl=mix(.05,.12,r)*(.5+.5*late)*(1.-pore); col+=sun*pow(nh,34.)*gl+amb(reflect(-v,m))*a*pow(1.-nv,4.)*.10; col*=mix(vec3(1.),vec3(.78,.62,.50),(1.-a)*.7);
 if(glass>0.){ vec3 f=reflect(-v,m); float sp=pow(nh,220.)*2.6+smoothstep(.80,.93,dot(f,normalize(vec3(-.55,.42,.72))))*.22; col=mix(col,gem*(vec3(1.9,1.65,1.3)*uSun*(.35+.65*wrap)+amb(m)*.8)+vec3(1.,.95,.85)*sp,glass); }
 if(uRip.w>0.){ float d=distance(p,vec3(uRip.xy,uRz)), R=(1.-uRip.w)*.95; float e=exp(-pow((d-R*.62)/(.10+R*.34),2.)); float w=.5+.5*cos(6.2832*(d-R)/uRip.z); col=mix(col,vec3(1.9,1.6,1.1),e*smoothstep(.5,.92,w)*uRip.w*.75); }
 o=vec4(tone(col)+(hs(gl_FragCoord.xy+7.)-.5)/255.,1.); }`;
const VS_DARK = `#version 300 es
precision highp float; layout(location=0) in vec3 a; uniform mat4 uS; void main(){ gl_Position=uS*vec4(a,1.); }`;
const FS_DARK = `#version 300 es
precision mediump float; void main(){}`;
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
precision highp float; precision highp sampler2D; out vec4 o; uniform sampler2D uG; uniform vec4 uC,uW; uniform vec3 uL; uniform vec2 uR; uniform float uFoot;${COMMON}
const float FY=-1.2, WZ=-3.6, EZ=2.7;
float box(vec3 p,vec3 d){ vec3 a=uFoot>0.?vec3(-uFoot*.72,-1.2,-.56):vec3(-.83,-1.2,${BACK}),b=uFoot>0.?vec3(uFoot*.72,.7,-.16):vec3(.83,1.17,-.02),t0=(a-p)/d,t1=(b-p)/d,l=min(t0,t1),h=max(t0,t1); return max(max(l.x,l.y),max(l.z,0.))<min(min(h.x,h.y),h.z)?1.:0.; }
float shade(vec3 p,float r){ float s=0.; for(int i=0;i<24;i++){ float a=float(i)*2.4+hs(gl_FragCoord.xy)*6.28, q=sqrt((float(i)+.5)/24.)*r; s+=box(p,normalize(uL+vec3(cos(a),sin(a),0.)*q)); } return 1.-s/24.; }
// 手前の窓から差す光。桟の影がやわらかく落ちる
float pane(vec3 p,float b){ vec2 q=p.xy+uL.xy/uL.z*(6.-p.z); q=(q-vec2(-5.2,4.35))/vec2(2.9,2.5); vec2 e=smoothstep(1.+b,1.-b,abs(q)); vec2 f=abs(fract(q*vec2(1.5,1.5)+.5)-.5); vec2 g=smoothstep(.02,.02+b*1.2,f); return e.x*e.y*mix(.55,1.,g.x*g.y); }
float bar(float x,float n,float w,float b){ float f=abs(fract(x*n+.5)-.5)/n; return smoothstep(w-b,w+b,f); }
vec3 shoji(vec2 p,float b){ vec2 q=(p-uW.xy)/(uW.zw-uW.xy), s=abs(uW.zw-uW.xy); vec2 d=abs(q-.5)*s-s*.5; float in_=1.-smoothstep(-b,b,max(d.x,d.y)); float k=bar(q.x,4.,.018/s.x,b*.7/s.x)*bar(q.y,6.,.014/s.y,b*.7/s.y);
 vec3 c=mix(vec3(1.75,1.40,.92),vec3(2.7,2.35,1.75),smoothstep(0.,1.,q.y)*.7+.3*(1.-q.x)); c*=.9+.2*texture(uG,p*.3).a; return c*in_*mix(.16,1.,k); }
// ---- 工房の道具と建具。形は距離の式で表し、影も陰りも同じ式から求める ----
float bx(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cy(vec3 p,float r,float h){ vec2 d=vec2(length(p.xz)-r,abs(p.y)-h); return min(max(d.x,d.y),0.)+length(max(d,0.))-.006; }
vec3 rt(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }
vec2 mn(vec2 a,vec2 b){ return a.x<b.x?a:b; }
// のみ。長さは y の向き。刃は下
vec2 nomi(vec3 p,float w,float l){ float k=.040+.007*cos(clamp(p.y,0.,.42)*9.); vec2 d=vec2(cy(p-vec3(0.,.22,0.),k,.2),1.); d=mn(d,vec2(cy(p-vec3(0.,.012,0.),.035,.026),2.)); d=mn(d,vec2(cy(p-vec3(0.,.425,0.),.047,.012),2.)); d=mn(d,vec2(cy(p+vec3(0.,.07,0.),.017,.07),2.)); vec3 q=p+vec3(0.,.13+l*.5,0.); float th=.016*clamp((q.y+l*.5)/.10,.1,1.); return mn(d,vec2(bx(q,vec3(w,l*.5,th),.002),2.)); }
vec2 onWall(vec3 p){ vec2 c=(uW.xy+uW.zw)*.5, s=abs(uW.zw-uW.xy)*.5; vec3 q=p-vec3(c,WZ);
 vec2 d=vec2(max(bx(q,vec3(s+.10,.10),.012),-max(abs(q.x)-s.x,abs(q.y)-s.y)),3.); d.x=min(d.x,bx(q+vec3(0.,s.y+.12,-.05),vec3(s.x+.17,.035,.13),.01)); // 窓わくと敷居
 vec2 g=s*2./vec2(4.,6.), f=abs(q.xy-g*vec2(floor(q.x/g.x+.5),floor(q.y/g.y+.5))); float in_=max(max(abs(q.x)-s.x,abs(q.y)-s.y),abs(q.z-.035)-.022); d=mn(d,vec2(max(min(f.x-.013,f.y-.010),in_),4.));
 d=mn(d,vec2(bx(p-vec3(uW.x-.42,0.,WZ),vec3(.13,4.,.13),.02),3.)); d=mn(d,vec2(bx(p-vec3(1.62,0.,WZ),vec3(.13,4.,.13),.02),3.)); d=mn(d,vec2(bx(p-vec3(0.,c.y+s.y+.40,WZ),vec3(9.,.10,.09),.015),3.)); // 柱と長押
 if(p.x>1.7){ d=mn(d,vec2(bx(p-vec3(2.86,1.02,WZ+.05),vec3(.95,.05,.05),.012),3.)); float i=clamp(floor((p.x-2.16)/.28+.5),0.,5.); d=mn(d,nomi(p-vec3(2.16+i*.28,.60-.05*hs(vec2(i,9.)),WZ+.15),.022+.011*i,.20+.10*hs(vec2(i,4.))));
  d=mn(d,vec2(bx(p-vec3(2.86,-.36,WZ+.17),vec3(1.0,.028,.17),.008),3.)); d=mn(d,vec2(bx(rt(p-vec3(2.30,-.13,WZ+.17),.3),vec3(.15,.20,.12),.012),5.)); d=mn(d,vec2(bx(rt(p-vec3(2.72,-.20,WZ+.16),-.2),vec3(.19,.13,.11),.012),5.)); d=mn(d,vec2(cy(p-vec3(3.20,-.17,WZ+.17),.11,.16),5.)); }
 return d; }
vec2 onDesk(vec3 p){ vec3 q=rt(p-vec3(-.40,FY+.05,1.42),.34); vec2 d=nomi(q.yxz*vec3(1.,-1.,1.)+vec3(0.,.02,0.),.055,.26); q=rt(p-vec3(.60,FY+.05,1.02),-.62); d=mn(d,nomi(q.yxz+vec3(0.,.02,0.),.032,.22));
 q=rt(p-vec3(.52,FY+.13,1.92),.5); d=mn(d,vec2(cy(q.yxz,.125,.17),5.)); d=mn(d,vec2(cy(q.xzy*vec3(1.,1.,1.)-vec3(0.,.42,-.0),.030,.40),1.)); // 木づち
 if(abs(p.x)>1.05){ d=mn(d,vec2(bx(rt(p-vec3(-2.35,FY+.24,-1.5),.35),vec3(.42,.24,.26),.015),5.)); d=mn(d,vec2(bx(rt(p-vec3(-2.28,FY+.60,-1.52),-.12),vec3(.27,.12,.2),.015),5.)); d=mn(d,vec2(bx(rt(p-vec3(-1.62,FY+.07,.55),-.5),vec3(.34,.07,.11),.012),6.)); d=mn(d,vec2(cy(p-vec3(2.05,FY+.30,-1.6),.24,.30),5.)); d=mn(d,vec2(bx(rt(p-vec3(1.72,FY+.09,.5),.45),vec3(.30,.09,.13),.012),5.)); }
 return d; }
vec2 march(vec3 ro,vec3 rd,float a,float b,int w){ float t=a; for(int i=0;i<64&&t<b;i++){ vec3 p=ro+rd*t; vec2 d=w>0?onWall(p):onDesk(p); if(d.x<.0016) return vec2(t,d.y); t+=d.x*.86; } return vec2(-1.); }
float dark(vec3 p,int w){ float k=1.,t=.02; for(int i=0;i<16;i++){ vec3 q=p+uL*t; if(w>0?q.z>WZ+.5:q.y>FY+.8) break; float d=(w>0?onWall(q):onDesk(q)).x; k=min(k,.5+.5*d/(.05*t+.003)); if(k<.02) break; t+=clamp(d,.012,.12); } return smoothstep(0.,1.,k); }
float occ(vec3 p,vec3 n,int w){ float a=0.,k=1.; for(int i=1;i<5;i++){ float h=.045*float(i); a+=(h-min(h,(w>0?onWall(p+n*h):onDesk(p+n*h)).x))*k; k*=.7; } return clamp(1.-3.2*a,.12,1.); }
vec3 thing(vec3 p,vec3 rd,float id,int w){ vec2 e=vec2(.0012,-.0012);
#define F(q) (w>0?onWall(q):onDesk(q)).x
 vec3 n=normalize(e.xyy*F(p+e.xyy)+e.yyx*F(p+e.yyx)+e.yxy*F(p+e.yxy)+e.xxx*F(p+e.xxx)); float s=pane(p,w>0?.22:.10)*shade(p,.12)*dark(p+n*.004,w), ao=occ(p,n,w); vec3 a=abs(n); vec2 u=w>0?(id==3.&&(abs(p.y-uW.w-.40)<.2||p.y<-.3)?vec2(p.y*.7+p.z*.6,p.x*.2):vec2(p.x*.7+p.z*.6,p.y*.2+floor(p.x))):vec2(p.y*.9+p.z*.55,p.x*.35+p.z*.1);
 vec4 m=textureLod(uG,u+id*.23,w>0?1.6:.6); vec3 c; float gl=.05;
 if(id==2.){ c=vec3(.20,.205,.21)*(.75+.4*m.a); vec3 r=reflect(rd,n), h=normalize(uL-rd); vec3 v=amb(r)*.9*ao+vec3(3.1,2.6,1.9)*s*pow(max(dot(n,h),0.),60.)*1.4; v+=vec3(1.5,1.25,.9)*smoothstep(.1,.7,-r.x*.7+r.y*.4)*.35*ao; return c*v*2.1+c*vec3(3.,2.5,1.8)*max(dot(n,uL),0.)*s*.25; }
 if(id==1.) c=mix(vec3(.50,.26,.11),vec3(.30,.135,.05),m.r)*(.7+.5*m.g), gl=.3; else if(id==3.) c=mix(vec3(.17,.092,.05),vec3(.08,.04,.02),m.r)*(.6+.75*m.g)*(1.-.4*m.b); else if(id==4.) c=vec3(.30,.18,.09)*(.7+.5*m.g); else if(id==6.) c=vec3(.20,.21,.20)*(.8+.35*m.a); else { c=mix(vec3(.58,.36,.19),vec3(.34,.17,.075),m.r)*(.72+.5*m.g)*(1.-.4*m.b); if(a.y>.8&&w<1){ float R=length(p.xz-vec2(-2.3,-1.9)); c*=.8+.35*texture(uG,vec2(R*.9,.3)).g; } }
 vec3 h=normalize(uL-rd), col=c*(vec3(3.1,2.62,1.95)*max(dot(n,uL),0.)*s*(w>0?.75:1.)+amb(n)*ao); col+=vec3(3.,2.5,1.8)*s*pow(max(dot(n,h),0.),40.)*gl; vec3 b=vec3((uW.xy+uW.zw)*.5,WZ+.2)-p; col+=c*vec3(3.2,2.5,1.6)*max(0.,dot(n,normalize(b))*.6+.4)/(1.+dot(b,b)*1.4)*ao*.55; return col; }
void main(){ vec2 nd=gl_FragCoord.xy/uR*2.-1.; vec3 ro=vec3(0.,0.,uC.x), rd=normalize(vec3(nd.x*uR.x/uR.y/uC.y,(nd.y-uC.z)/uC.y,-1.)), col; vec3 L=uL;
 float tf=(FY-ro.y)/rd.y, te=(EZ-ro.z)/rd.z; vec3 e=ro+rd*te, p=ro+rd*tf; vec3 win=vec3((uW.xy+uW.zw)*.5,WZ);
 if(rd.y<0.&&e.y<FY){ // 作業台の手前の面
  float dn=FY-e.y; vec4 m=texture(uG,vec2(e.y*.55+.13,e.x*.16)); float ed=smoothstep(0.,.035,dn); vec3 c=mix(vec3(.27,.145,.068),vec3(.12,.056,.025),m.r)*(.7+.6*m.g)*(1.-.5*m.b); vec3 n=normalize(vec3(0.,1.-ed,.2+ed));
  float low=smoothstep(.42,.46,dn); float s=pane(e,.12)*(1.-low); col=c*(vec3(3.0,2.5,1.85)*max(dot(n,L),0.)*s*.12+amb(n)*exp(-dn*1.1)*(1.-.75*low)); }
 else if(rd.y<0.&&p.z>WZ){ // 作業台の上
  float soft=clamp((-p.z-.6)*.8,0.,2.5); vec2 gu=vec2(p.z*.47+.31+floor(p.z/1.55+.28)*.37,p.x*.21+floor(p.z/1.55+.28)*.41); vec4 m=textureLod(uG,gu,max(0.,log2(length(fwidth(p.xz))*512.*.3)+soft)), m2=texture(uG,gu*vec2(3.7,2.9)+.2);
  vec3 c=mix(vec3(.40,.225,.108),vec3(.19,.088,.036),m.r*.9)*(.70+.6*m.g)*(1.-.55*m.b)*(.78+.44*m2.a); float seam=abs(fract(p.z/1.55+.28)-.5); c*=1.-.8*smoothstep(.492,.4985,seam);
  vec3 n=normalize(vec3((m.g-.5)*.05,1.,(m.g-.5)*.12+(m.r-.4)*.05)); float s=pane(p,.10)*shade(p,.10)*dark(p+vec3(0.,.004,0.),0); vec2 bx=max(abs(p.xz-vec2(0.,${BACK / 2}))-vec2(.83,${-BACK / 2}),0.); float ds=uFoot>0.?max(length((p.xz-vec2(0.,${BACK / 2}))/vec2(uFoot,.31))-1.,0.)*.33:length(bx), ao=(1.-(uFoot>0.?.80:.55)*exp(-ds*9.))*(1.-(uFoot>0.?.45:.25)*exp(-ds*2.2))*occ(p,n,0)*smoothstep(-.25,.5,p.z-WZ);
  col=c*(vec3(3.1,2.62,1.95)*max(dot(n,L),0.)*s+amb(n)*ao*1.15); vec3 back=win-p; col+=c*vec3(3.6,3.0,2.1)*max(0.,back.y+.3)/pow(length(back),2.)*ao*1.1; // 奥の障子の明かり
  vec3 r=reflect(rd,n); float fz=.016+.5*pow(1.-max(dot(n,-rd),0.),5.); float tw=(WZ-p.z)/min(r.z,-.02); vec3 q=p+r*tw; float hit=box(p+n*.01,r); col+=(hit>.5?vec3(.42,.28,.16):shoji(q.xy,.8)*.8+vec3(.10,.07,.05))*fz*(.55+.5*m.g)*ao; 
  float eg=smoothstep(EZ-.05,EZ,p.z); col*=1.+.35*eg; }
 else { // 板壁。奥なので、少しぼける
  p=ro+rd*((WZ-ro.z)/rd.z); float pw=.46, id=floor(p.x/pw), fr=fract(p.x/pw)-.5, fx=abs(fr); float r=hs(vec2(id,3.)), r2=hs(vec2(id,8.)); vec4 m=textureLod(uG,vec2(p.x*.62+id*.37,p.y*.17+id*.61),1.3), m2=textureLod(uG,vec2(p.x*.23+.4,p.y*.31),3.);
  vec2 kn=vec2(fr*pw-(r-.5)*.26,mod(p.y+r2*2.7,2.7)-1.35)*vec2(1.,.62); float kd=length(kn), knot=smoothstep(.040,.018,kd); // 節
  vec3 c=mix(vec3(.225,.132,.077),vec3(.095,.048,.025),clamp(m.r+.35*exp(-kd*16.)*sin(kd*150.),0.,1.))*(.62+.72*m.g)*(.62+.62*r)*(1.-.4*m.b)*(.75+.5*m2.a); c=mix(c,vec3(.055,.026,.014),knot*.85); c=mix(c,vec3(dot(c,vec3(.333)))*vec3(1.08,1.,.9),.35*r2);
  float gap=smoothstep(.470,.492,fx), bev=smoothstep(.40,.47,fx)*(1.-gap); vec3 n=normalize(vec3(sign(fr)*bev*.75+(m.r-.4)*.14,0.,1.)); c*=1.-.93*gap; vec2 nl=vec2(fx*pw-.17,abs(mod(p.y+.45,1.5)-.75)); c=mix(c,vec3(.05,.045,.04),smoothstep(.013,.008,length(nl))*.9); // 目地と釘
  float s=pane(p,.20)*shade(p,.16)*dark(p+vec3(0.,0.,.004),1), ao=occ(p,vec3(0.,0.,1.),1); col=c*(vec3(2.9,2.35,1.65)*max(dot(n,L),0.)*s*.72+amb(n)*.62*ao); vec2 dw=max(abs(p.xy-win.xy)-abs(uW.zw-uW.xy)*.5,0.); float dl=length(dw); col+=c*vec3(3.4,2.6,1.6)*exp(-dl*1.7)*.55*ao; col*=.50+.50*smoothstep(-1.25,.7,p.y); col*=1.-.55*exp(-max(p.y-FY,0.)*7.);
  vec2 q=(p.xy-uW.xy)/(uW.zw-uW.xy), dd=abs(q-.5); if(max(dd.x,dd.y)<.5){ // 障子紙。繊維と、外の枝の影がうすく透ける
   vec2 z=abs(uW.zw-uW.xy); vec4 k=textureLod(uG,p.xy*vec2(.9,1.3),.6), k2=textureLod(uG,p.yx*vec2(.8,.6)+.3,1.); float br=0.; for(int i=0;i<4;i++){ float fi=float(i); vec2 v=(q-vec2(-.1+fi*.10,1.12-fi*.22))*z; float an=-.50+.27*fi; v=vec2(cos(an)*v.x-sin(an)*v.y,sin(an)*v.x+cos(an)*v.y); v.y+=.05*sin(v.x*5.+fi*2.); br+=smoothstep(.075,.0,abs(v.y))*smoothstep(-.1,.1,v.x)*smoothstep(z.x*1.05,z.x*.3,v.x)*.55; for(int j=0;j<5;j++){ vec2 lf=v-vec2(.22+.21*float(j),.07*sin(float(j)*2.4+fi)); br+=smoothstep(.10,.02,length(lf*vec2(.8,1.6)))*.35; } }
   col=mix(vec3(1.05,.80,.50),vec3(1.95,1.66,1.20),smoothstep(-.1,1.,q.y*.75+.35*(1.-q.x)))*(.90+.10*k.g+.12*(k2.a-.5))*(1.-.34*min(br,1.))*(.72+.28*smoothstep(.5,.40,max(dd.x,dd.y))); }
  }
 // 立体の道具と建具
 { float ts=rd.y<0.?(FY-ro.y)/rd.y:1e3, tw=(WZ-ro.z)/rd.z, tf2=min(rd.y<0.&&e.y<FY?0.:ts,tw); vec2 h=vec2(-1.); int w=0; float ta=(FY+.86-ro.y)/rd.y; if(rd.y<0.) h=march(ro,rd,max(ta,te),tf2,0); if(h.x<0.){ w=1; h=march(ro,rd,(WZ+.45-ro.z)/rd.z,tf2,1); } if(h.x>0.) col=thing(ro+rd*h.x,rd,h.y,w); if(rd.y>=0.||p.z<=WZ+.01){ vec2 dw=max(abs(p.xy-win.xy)-abs(uW.zw-uW.xy)*.5,0.); col+=vec3(.75,.56,.33)*exp(-length(dw)*2.4)*.10; } }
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
    this.pw = this.prog(VS_WOOD, FS_WOOD); this.pc = this.prog(VS_CURL, FS_CURL); this.pt = this.prog(VS_TOOL, FS_TOOL); this.pd = this.prog(VS_DUST, FS_DUST); this.pr = this.prog(VS_FULL, FS_ROOM); this.ps = this.prog(VS_SOLID, FS_SOLID); this.pk = this.prog(VS_DARK, FS_DARK); this.sol = null;
    // 前面の格子
    const GX = this.low ? 96 : 148, GY = this.low ? 136 : 208, v = new Float32Array(GX * GY * 3), ix = new Uint16Array((GX - 1) * (GY - 1) * 6); let k = 0;
    for (let j = 0, i = 0; j < GY; j++) for (let c = 0; c < GX; c++) { v[i++] = c / (GX - 1); v[i++] = j / (GY - 1); v[i++] = 0; }
    for (let j = 0; j < GY - 1; j++) for (let c = 0; c < GX - 1; c++) { const a = j * GX + c; ix.set([a, a + 1, a + GX, a + 1, a + GX + 1, a + GX], k); k += 6; }
    this.front = this.mesh(v, ix, [3]); this.GX = GX; this.GY = GY; this.rim = this.mesh(new Float32Array(9), null, [3]); this.rim.n = 0;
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
    this.cap = this.mesh(new Float32Array(12), null, [3]); this.dustBuf = this.mesh(new Float32Array(4 * 80), null, [4]);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, NX, NY);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    this.texB = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texB); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG16F, NX, NY); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.activeTexture(gl.TEXTURE0);
    { const z = this.dn = this.low ? 1024 : 2048; this.dep = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.dep); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, z, z); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); // 影の絵
      this.dfb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.dfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.dep, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); }
    this.px = new Float32Array(NX * NY * 4); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  }
  setWood(w) { this.wood = w; this.rip[3] = 0; if (w.solid) { w.moved = true; return; } w.dirtyB = true; w.dirty = [0, NY - 1]; this.rip[3] = 0; }
  // 立体の像の点を GPU に渡す。変わった時だけ
  form(w) {
    const gl = this.gl; if (this.sol?.mesh !== w.mesh) { if (this.sol) { for (const b of this.sol.b) gl.deleteBuffer(b); gl.deleteVertexArray(this.sol.v); } const b = [0, 1, 2, 3].map(() => gl.createBuffer()), v = gl.createVertexArray(); gl.bindVertexArray(v);
      [[w.pos, 3, gl.FLOAT, false], [w.nor, 4, gl.SHORT, true], [w.mesh.ao, 1, gl.UNSIGNED_BYTE, true]].forEach(([a, n, t, q], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b[i]); gl.bufferData(gl.ARRAY_BUFFER, a, i < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, q, 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b[3]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, w.mesh.ix, gl.STATIC_DRAW); gl.bindVertexArray(null); this.sol = { mesh: w.mesh, b, v }; w.moved = true; }
    if (!w.moved) return; w.moved = false; gl.bindBuffer(gl.ARRAY_BUFFER, this.sol.b[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, w.pos); gl.bindBuffer(gl.ARRAY_BUFFER, this.sol.b[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, w.nor); this.dkey = '';
  }
  solid(w, M, ll) {
    const gl = this.gl, n = w.mesh.ix.length, f = (x, y) => x.reduce((s, q, i) => s + q * y[i], 0); this.form(w);
    // 光の側から見る枠。像のまわりだけ、顔を大きく見ている時は顔のまわりだけを写す
    const zm = this.zoom, c = zm && zm.k > 1.6 ? [0, zm.y, MID] : [0, 0, MID], r = zm && zm.k > 1.6 ? 1.35 / zm.k + 0.12 : 1.32, up = Math.abs(ll[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], z = ll, x0 = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], l = Math.hypot(...x0), x = x0.map(q => q / l), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], D = 1.7;
    const S = new Float32Array([x[0] / r, y[0] / r, -z[0] / D, 0, x[1] / r, y[1] / r, -z[1] / D, 0, x[2] / r, y[2] / r, -z[2] / D, 0, -f(x, c) / r, -f(y, c) / r, f(z, c) / D, 1]), key = [...ll, r].map(q => q.toFixed(4)).join();
    gl.bindVertexArray(this.sol.v);
    if (key !== this.dkey) { this.dkey = key; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, null); gl.useProgram(this.pk.p); gl.uniformMatrix4fv(this.pk.u.uS, false, S); gl.bindFramebuffer(gl.FRAMEBUFFER, this.dfb); gl.viewport(0, 0, this.dn, this.dn); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); }
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.dep); gl.activeTexture(gl.TEXTURE0); const { p, u } = this.ps; gl.useProgram(p); gl.uniformMatrix4fv(u.uM, false, M); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniformMatrix4fv(u.uS, false, S); gl.uniform1i(u.uG, 1); gl.uniform1i(u.uD, 3); gl.uniform1f(u.uPx, 1 / this.dn); gl.uniform4fv(u.uP, w.phase); gl.uniform4fv(u.uRip, this.rip); gl.uniform1f(u.uRz, this.ripz || 0);
    gl.uniform3fv(u.uL, ll); gl.uniform3fv(u.uE, this.toLocal(0, 0, this.D)); gl.uniform1f(u.uSun, this.sun); gl.uniform1i(u.uQ, this.sharp ? 2 : this.q); { const t = this.tool; gl.uniform1f(u.uTw, t ? 1 : 0); if (t) { gl.uniform3f(u.uTa, t[12], t[13], t[14]); gl.uniform3f(u.uTb, t[4] * 1.45, t[5] * 1.45, t[6] * 1.45); } }
    const e = this.eye, cu = this.cut, h = w.mesh.face; gl.uniform1f(u.uNt, w.scoop ? 1 : 0); gl.uniform1f(u.uSm, w.joined && !e ? h.s * 1.15 : 0); if (e) { gl.uniform4f(u.uEye, ...e.p[0], ...e.p[1]); gl.uniform4f(u.uGls, e.on + 4, h.s, e.back ? 1 : w.kind === 'muchaku' ? 3 : 2, h.rot); if (!e.back) { const q = headOf(h); gl.uniformMatrix3fv(u.uEm, false, q.m); gl.uniform3fv(u.uEc, q.c); } } else { gl.uniform4f(u.uEye, h.cx, h.cy, 0, 0); gl.uniform4f(u.uGls, 0, h.s, 0, 0); }
    if (!cu) gl.enable(gl.CULL_FACE); for (const s of cu && cu.gap > 0 ? [1, -1] : [0]) { // 割矧ぎの時は、割れ目の前と後ろを、別々に動かして描く
      if (s) { const T = new Float32Array(M), d = cu.gap * (s > 0 ? 0.35 : -0.65); for (let i = 0; i < 3; i++) T[12 + i] += M[8 + i] * d; gl.uniformMatrix4fv(u.uM, false, T); const R = this.M; this.M = T; gl.uniform3fv(u.uE, this.toLocal(0, 0, this.D)); this.M = R; }
      gl.uniform4f(u.uCut, cu ? cu.tilt : 0, s, cu ? cu.z ?? SPLIT : 0, cu ? 1 : 0); gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0); } gl.disable(gl.CULL_FACE);
  }
  upload() {
    const w = this.wood, d = w?.dirty; if (!d) return; w.dirty = null; let [a, b] = d; const P = this.px, near = w.free && w.stage ? w.near : null; if (near) { a = Math.max(0, a - 9); b = Math.min(NY - 1, b + 9); }
    for (let i = a * NX, e = (b + 1) * NX; i < e; i++) { P[i * 4] = w.H[near ? near[i] : i]; P[i * 4 + 1] = w.fresh[i]; P[i * 4 + 2] = w.rev[i]; P[i * 4 + 3] = w.free ? w.M[i] : 1; }
    const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, NX, b - a + 1, gl.RGBA, gl.FLOAT, P, a * NX * 4);
    if (w.free && w.dirtyB) { w.dirtyB = false; const Q = new Float32Array(NX * NY * 2); for (let i = 0; i < NX * NY; i++) { Q[i * 2] = w.B[i]; Q[i * 2 + 1] = w.ink[i]; } gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texB); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NX, NY, gl.RG, gl.FLOAT, Q); gl.activeTexture(gl.TEXTURE0); }
    if (w.free) this.wall(w);
  }
  // 輪郭の面。表と裏の間を、像の輪郭に沿ってふさぐ
  wall(w) {
    const { GX, GY } = this, P = this.px, B = w.B, n = GX * GY, F = this.gz ??= new Float32Array(n), K = this.gb ??= new Float32Array(n), out = this.rimData ??= [], M = w.M; out.length = 0;
    const at = (a, s, o, u, v) => { u = Math.min(NX - 1.001, Math.max(0, u * NX - 0.5)); v = Math.min(NY - 1.001, Math.max(0, v * NY - 0.5)); const i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * NX + i; return (a[k * s + o] * (1 - p) + a[(k + 1) * s + o] * p) * (1 - q) + (a[(k + NX) * s + o] * (1 - p) + a[(k + NX + 1) * s + o] * p) * q; };
    for (let j = 0, k = 0; j < GY; j++) for (let i = 0; i < GX; i++, k++) { F[k] = at(P, 4, 0, i / (GX - 1), j / (GY - 1)); K[k] = at(B, 1, 0, i / (GX - 1), j / (GY - 1)); }
    const tri = (a, u, v) => { u = Math.min(GX - 1.001, u * (GX - 1)); v = Math.min(GY - 1.001, v * (GY - 1)); const i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * GX + i; return p + q < 1 ? a[k] + (a[k + 1] - a[k]) * p + (a[k + GX] - a[k]) * q : a[k + GX + 1] + (a[k + GX] - a[k + GX + 1]) * (1 - p) + (a[k + 1] - a[k + GX + 1]) * (1 - q); };
    const L = 0.64, m = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NY ? 0 : M[j * NX + i]), pt = (i, j, a, k, l, b) => { const t = (L - a) / (b - a), u = Math.min(1, Math.max(0, (i + (k - i) * t + 0.5) / NX)), v = Math.min(1, Math.max(0, (j + (l - j) * t + 0.5) / NY)); return [u, v, tri(F, u, v) + 5, tri(K, u, v) + 5]; };
    for (let j = -1; j < NY; j++) for (let i = -1; i < NX; i++) {
      const a = m(i, j), b = m(i + 1, j), c = m(i + 1, j + 1), d = m(i, j + 1), s = (a > L) + (b > L) + (c > L) + (d > L); if (!s || s === 4) continue; const e = [];
      if (a > L !== b > L) e.push(pt(i, j, a, i + 1, j, b)); if (b > L !== c > L) e.push(pt(i + 1, j, b, i + 1, j + 1, c)); if (c > L !== d > L) e.push(pt(i + 1, j + 1, c, i, j + 1, d)); if (d > L !== a > L) e.push(pt(i, j + 1, d, i, j, a));
      for (let q = 0; q + 1 < e.length; q += 2) { const A = e[q], C = e[q + 1]; out.push(A[0], A[1], A[2], A[0], A[1], A[3], C[0], C[1], C[2], C[0], C[1], C[2], A[0], A[1], A[3], C[0], C[1], C[3]); }
    }
    const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.rim.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); this.rim.n = out.length / 3;
  }
  resize(w, h, dpr) { this.sharp = false; this.w = w; this.h = h; this.dpr = dpr; this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.camera(); }
  // 止まっている時だけ使う、いちばん細かい描き方
  fine(on, dpr) { if (this.sharp === on) return; this.sharp = on; const d = on ? dpr : this.dpr, w = Math.round(this.w * d), h = Math.round(this.h * d); if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  camera() {
    const { w, h, pad } = this, f = 3.6, av = Math.max(160, h - pad.top - pad.bottom); // f は望遠寄り
    const zm = this.zoom, scale = Math.min(w * 0.84 / SX, av / (SY * 1.05)) * (zm ? zm.k : 1); // 1 単位あたりの画素
    const D = this.D = f * h / 2 / scale, cy = (pad.top + av / 2) / h * 2 - 1; // 画面の中での縦の位置（下向き正）
    const n = 0.5, z = D + 6; this.scale = scale; this.f = f; this.oy = -cy - (zm ? f * zm.y / D : 0);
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
  // 全身の像は、細い所や穴があるので、視線を少しずつ進めて最初に当たる所を探す
  hit(e, d) { const w = this.wood, x0 = w.deepen && !w.stage ? w.deepen : 0; let q = null; for (let k = 0; k <= 90; k++) { const z = x0 + 0.02 + (BACK - x0 - 0.02) * k / 90, t = (z - e[2]) / d[2], x = e[0] + d[0] * t, y = e[1] + d[1] * t; if (!w.on(x, y)) continue; const i = w.idx(x, y); if (z <= MID && !q) q = [x, y, z]; if (w.M[i] >= 0.5 && w.H[i] >= z) return [x, y, w.H[i]]; } return q; }
  pick(sx, sy) {
    this.model(); const nx = sx / this.w * 2 - 1, ny = 1 - sy / this.h * 2; const d = this.dirLocal(nx * this.w / this.h / this.f, (ny - this.oy) / this.f, -1), e = this.toLocal(0, 0, this.D);
    if (this.wood.solid) return this.wood.ray(e, d); if (d[2] > -0.05) return null; if (this.wood.free) return this.hit(e, d); let z = 0, x, y; for (let i = 0; i < 3; i++) { const t = (z - e[2]) / d[2]; x = e[0] + d[0] * t; y = e[1] + d[1] * t; if (this.wood.on(x, y)) z = this.wood.height(x, y); }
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
    gl.useProgram(p); gl.disable(gl.DEPTH_TEST); gl.uniform1i(u.uG, 1); gl.uniform4f(u.uC, this.D, this.f, this.oy, 0); gl.uniform4f(u.uW, a[0], a[1], b[0], b[1]); gl.uniform3fv(u.uL, LIGHT); gl.uniform2f(u.uR, this.cv.width, this.cv.height); { const o = this.wood; gl.uniform1f(u.uFoot, o?.free && o.stage ? o.foot : 0); }
    gl.bindVertexArray(this.empty); gl.enable(gl.SCISSOR_TEST); for (let i = 0; i < 10; i++) { const a = Math.floor(this.cv.height * i / 10); gl.scissor(0, a, this.cv.width, Math.floor(this.cv.height * (i + 1) / 10) - a); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.flush(); } gl.disable(gl.SCISSOR_TEST); // 帯に分け、弱い GPU を長く止めない
    gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
  }
  still(list) { if (this.gl.isContextLost()) return; this.begin(); const s = this.sun; this.sun = 1; this.curls(list, null); this.sun = s; this.gl.bindVertexArray(null); }

  render() {
    const gl = this.gl; if (gl.isContextLost() || !this.wood) return; if (!this.wood.solid) this.upload();
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.textures(); const M = this.model(), L = this.light || LIGHT, w = this.wood, f = w.face, ll = this.dirLocal(...L);
    let p, u; if (w.solid) this.solid(w, M, ll); else { p = this.pw; u = p.u; gl.useProgram(p.p); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniformMatrix4fv(u.uM, false, M); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform4fv(u.uP, w.phase); gl.uniform4f(u.uF, f.cx, f.cy, 0, 0); gl.uniform2fv(u.uD, w.decoy); gl.uniform4fv(u.uRip, this.rip);
    gl.uniform3fv(u.uL, ll); gl.uniform3fv(u.uE, this.toLocal(0, 0, this.D)); gl.uniform1f(u.uSun, this.sun); gl.uniform1i(u.uQ, this.sharp ? 2 : this.q);
    gl.uniform1i(u.uG, 1); gl.uniform1i(u.uB, 2); gl.uniform2f(u.uFree, w.free ? (w.stage === 0 ? 2 : 1) : 0, 0); if (w.free) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.texB); gl.activeTexture(gl.TEXTURE0); }
    { const t = this.tool; gl.uniform1f(u.uTw, t ? 1 : 0); if (t) { const b = [0, 1, 2].map(i => t[12 + i] + t[4 + i] * 1.45), k = Math.max(0, b[2]) / Math.max(0.2, ll[2]); gl.uniform4f(u.uTool, t[12], t[13], b[0] - ll[0] * k - t[12], b[1] - ll[1] * k - t[13]); } }
    const e = this.eye, c = this.cut; if (e) { gl.uniform4f(u.uEye, ...e.p[0], ...e.p[1]); gl.uniform4f(u.uGls, e.on + 4, f.s, e.back ? 1 : 0, f.rot); } else gl.uniform4f(u.uGls, 0, 1, 0, 0);
    // 割矧ぎの時は、割れ目の前と後ろを、別々に動かして描く
    for (const s of c && c.gap > 0 ? [1, -1] : [0]) {
      if (s) { const T = new Float32Array(M), d = c.gap * (s > 0 ? 0.35 : -0.65); for (let i = 0; i < 3; i++) T[12 + i] += M[8 + i] * d; gl.uniformMatrix4fv(u.uM, false, T); }
      gl.uniform4f(u.uCut, c ? c.tilt : 0, s, SPLIT, c ? 1 : 0);
      if (w.free) { gl.bindVertexArray(this.front.v); for (const q of M[10] > 0.985 && !c ? [0] : [0, 3]) { gl.uniform1f(u.uSide, q); gl.drawElements(gl.TRIANGLES, this.front.n, gl.UNSIGNED_SHORT, 0); } gl.uniform1f(u.uSide, 4); gl.bindVertexArray(this.rim.v); gl.drawArrays(gl.TRIANGLES, 0, this.rim.n); }
      else if (s >= 0) { gl.uniform1f(u.uSide, 0); gl.bindVertexArray(this.front.v); gl.drawElements(gl.TRIANGLES, this.front.n, gl.UNSIGNED_SHORT, 0); }
      if (!w.free) gl.uniform1f(u.uSide, 1), gl.bindVertexArray(this.sides.v), gl.drawArrays(gl.TRIANGLES, 0, this.sides.n);
      if (s) { const x = 0.03, z = q => SPLIT - c.tilt * q * SY / 2 + 5; gl.uniform1f(u.uSide, 2); gl.bindVertexArray(this.cap.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.cap.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([x, 0.02, z(-1), 1 - x, 0.02, z(-1), x, 0.985, z(1), 1 - x, 0.985, z(1)])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }
    gl.uniform4f(u.uCut, 0, 0, 0, 0); gl.uniformMatrix4fv(u.uM, false, M); }
    this.curls(this.chips, M);
    if (this.tool) { p = this.pt; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniformMatrix4fv(u.uM, false, mul(M, this.tool)); gl.uniform3fv(u.uL, L); gl.uniform1i(u.uG, 1); gl.uniform1f(u.uD, this.D); gl.bindVertexArray(this.toolMesh.v); gl.drawArrays(gl.TRIANGLES, 0, this.toolMesh.n); }
    if (this.dust.length) {
      const n = Math.min(80, this.dust.length), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set(this.dust[i].p, i * 4);
      p = this.pd; u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uV, false, this.V); gl.uniform1f(u.uS, this.dpr * this.scale * this.D * 0.011); gl.bindVertexArray(this.dustBuf.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.dustBuf.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.drawArrays(gl.POINTS, 0, n);
    }
    gl.bindVertexArray(null);
  }
}
