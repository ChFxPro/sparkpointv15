/* The New Year hero's painting (temporary, see docs/rules/homepage.md).
   The Resilience Hub, painted in layers. Every light was painted separately, so this file can
   switch them on live. Words, clock and buttons are React's (NewYearHero.tsx) and never wait for it.

   mountScene(root, opts) draws into root's [data-ny] elements and returns { sync, replay, toggle,
   toggleSound, tilt, destroy }. destroy() stops the frame loop, timers, listeners, sound and WebGL.
   opts: base (asset folder), calm (reduced motion), left() (seconds to midnight Eastern),
   onPhase, onNum, onState({ playing, scene, sound, tilt }), onReady, onFail. */
/* eslint-disable */
export function mountScene(root, opts) {
const $=i=>root.querySelector(`[data-ny="${i}"]`), cvs=$('c');
const ac=new AbortController(), {signal}=ac, timers=new Set(), later=(f,ms)=>{const t=setTimeout(()=>{timers.delete(t);f()},ms);timers.add(t)};
let tiltIs='none', dead=false, raf=0, AC=null, seen=null;
const NY={scene:false,left:opts.left,num:opts.onNum,phase:opts.onPhase};
const tell=()=>opts.onState({playing:S.play,scene:NY.scene,sound:!!on,tilt:tiltIs});
const gl=cvs.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const calm=opts.calm;
const mixf=(a,b,t)=>a+(b-a)*t, clamp=(x,a,b)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const ASP=16/9, F=29.5/36, SHX=-.03, SHY=.052, EYE=1.55;            // the Blender camera
if(!gl){opts.onFail();return{sync(){},replay(){},toggle(){},toggleSound(){},tilt(){},destroy(){}}}
const half=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');

/* ---- shaders ---- */
const HEAD='#version 300 es\nprecision highp float;precision highp int;\n';
const CAM=`uniform vec3 uCam;uniform float uPin,uZoom,uE,uSlot,uPeel,uRise,uGap;uniform vec2 uFit,uPan;
const float F=${F.toFixed(5)},A=${ASP.toFixed(5)},SX=${SHX.toFixed(3)},SY=${SHY.toFixed(3)};
vec3 world(vec2 uv,float z){vec2 q=vec2(uv.x-.5+SX,(.5-uv.y)/A+SY)/F;return vec3(q.x*z,z,q.y*z);}
vec4 lens(vec3 w){vec3 p=w-uCam;float z=max(p.y,.05);vec2 q=p.xz*F+uCam.xz*F*z/uPin;q-=vec2(SX,SY)*z;
  q=(q-uPan*z)*uZoom;return vec4(q.x*2.*uFit.x,q.y*A*2.*uFit.y,z-.6,z);}
vec4 both(vec4 a,vec4 b,float e){return vec4(mix(a.xyz/a.w,b.xyz/b.w,e),1.);}
uniform float uWind;vec3 sway(vec3 w,float t){float h=clamp((w.z-2.5)/2.4,0.,1.),s=1.-pow(clamp(abs(w.x-1.)/7.4,0.,1.),2.);float a=h*s*(1.+uWind*2.5);w.x+=a*(.045*sin(t*.7+w.y*.8)+.012*sin(t*1.5+w.x*.3+w.y))+h*s*uWind*.12;w.z+=a*.022*sin(t*.9+w.x*.5+w.y*2.);return w;}
vec4 peel(vec2 uv){vec3 p=vec3((uv.x-.5)*1.6,(.5-uv.y)*.9,(uSlot-3.5)*uGap);p=vec3(p.x*.60+p.z*.80,p.y+uRise*(3.5-uSlot),-p.x*.80+p.z*.60);
  p=vec3(p.x,p.y*.98-p.z*.17,p.y*.17+p.z*.98);return vec4((p.x-uGap*.22)*uPeel,(p.y+.05)*uPeel,0.,5.2-p.z);} // layers pulled apart, seen from the side
`;
const LAYV=HEAD+CAM+`layout(location=0)in vec2 g;layout(location=1)in float d;uniform vec4 uR;uniform float uT,uSq,uAsp,uProp,uEdge;uniform vec4 uFr,uRig,uEar[2];uniform vec3 uTl;uniform vec2 uHop,uEarA;uniform float uBase;out vec2 t,suv;out vec3 w;out float z;
void main(){t=g;suv=uR.xy+g*uR.zw;z=d;vec2 r=suv;const vec2 I=vec2(1.7778,1.);
  if(uSq>.5&&uSq<1.5){float h=clamp((.935-r.y)/.33,0.,1.);r.y-=uRig.w*.0034*h;r.x+=(r.x-.36)*uRig.w*.013*h*(1.-h)*4.;}       // breathing
  if(uSq>1.5&&uSq<2.5){vec2 q=(r-uRig.xy)*I;float l=clamp(length(q)/.62,0.,1.15),a=uTl.x*l+uTl.y*l*l+uTl.z*sin(l*3.1416);q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));r=uRig.xy+q/I;}   // the tail bends along its length
  if(uSq>2.5){for(int i=0;i<2;i++){vec4 e=uEar[i];vec2 b=e.xy*I,x=e.zw*I-b,p=r*I-b;float L=length(x),s=dot(p,x)/(L*L),c=abs(p.x*x.y-p.y*x.x)/(L*L),w=smoothstep(-.05,.5,s)*smoothstep(1.15,.75,c),a=uEarA[i]*w;p=vec2(p.x*cos(a)-p.y*sin(a),p.x*sin(a)+p.y*cos(a));r=(b+p)/I;}
    vec2 q=(r-uRig.xy)*I;float a=uRig.z;q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));r=uRig.xy+q/I;r.y-=uRig.w*.0034;}
  if(uSq>.5){r.y=.935+(r.y-.935)*(1.-uHop.y);r.x=.36+(r.x-.36)*(1.+uHop.y*.6);r.y-=uHop.x;}
  vec2 uv=r;if(uFr.z!=0.)uv=vec2(uFr.y,uBase)+(r-vec2(uFr.x,.935))*vec2(uFr.z,uFr.w);if(uFr.z>0.)uv.y+=smoothstep(.78,1.,g.y)*.3;
  uv.x+=(step(.999,g.x)-step(g.x,.001))*.16*uEdge;uv.y+=(step(.999,g.y)*.12-step(g.y,.001)*.1)*uEdge;w=world(uv,d);if(uProp>.5)w=sway(w,uT);vec4 a=lens(w),b=peel(suv);b.x/=uAsp;gl_Position=both(a,b,uE);}`;
const LIGHT=`uniform vec3 uAmb,uHaze;uniform float uFog,uShop,uUp,uLamp,uStr,uT;
vec3 dec(vec3 e){vec3 t=min(e*e,vec3(.985));return t/(1.-t);}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
uniform float uSoft,uWin;uniform vec2 uWv;float gate(vec3 w){float c=floor(w.y/5.2)+(w.x>1.?31.:0.),r=fract(sin(c*91.7)*4375.85);return smoothstep(r-.03,r+.03,uWin*1.06-.03);}float wave(float y){return max(1.-smoothstep(uWv.x-5.,uWv.x+5.,y),smoothstep(uWv.y-5.,uWv.y+5.,y))*(1.+1.7*exp(-pow((y-uWv.y)/7.,2.)));}
float sw(float on,vec3 w,float k){float n=vn(vec2(w.y*.16*k+3.,w.x>1.?9.:2.));return smoothstep(n-.08,n+.08,on*1.24-.12)*wave(w.y)*uSoft;}`;
const LAYF=HEAD+LIGHT+`in vec2 t,suv;in vec3 w;in float z;uniform sampler2D A0,B0,C0,A1,B1,C1;uniform vec2 uPx;uniform float uMix,uIn,uE,uSq,uBlink,uHour,uClk;uniform vec3 uEye[2];uniform float uLid,uRel,uBld,uWall,uSec;uniform vec2 uLd,uRes;uniform vec3 uPtr;uniform float uMir;out vec4 o;
float folk(vec3 w){float side=step(1.,w.x),c=floor(w.y/6.),s=0.,h=w.z+1.55;for(int i=0;i<2;i++){float r=hash(vec2(c+float(i)*17.,side+3.));float y=(c+.5)*6.+2.1*sin(uT*(.10+.12*r)+r*40.+float(i)*2.);float d=abs(w.y-y),H=.90+.14*r;
    float b=smoothstep(.05,-.05,d-(.27-.10*smoothstep(1.05,1.42,h/H)))*smoothstep(1.47,1.38,h/H),hd=smoothstep(.04,-.04,length(vec2(d,(h/H-1.60)))-.125);s=max(s,max(b,hd)*step(.25,r));}return s;}
void main(){vec2 u=t;
//
  if(uSq>2.5&&uBlink>0.)for(int i=0;i<2;i++){vec3 E=uEye[i];if(E.z<=0.)continue;vec2 e=(suv-E.xy)*vec2(1.7778,1.)/E.z;float g=mix(-1.3,.12,uBlink)+.42*(1.-e.x*e.x);if(length(e)<1.12&&(e.y<g||uBlink>.8))u.y+=uLid*E.z;}
  vec4 c1=texture(C1,u).rgbr;float ord=c1.g,m=smoothstep(ord-.02,ord+.02,uMix*1.3-.15);
  vec4 a=mix(texture(A0,u),texture(A1,u),m);float al=smoothstep(.12,.88,a.a);if(al<.02){discard;}
  vec3 b=mix(texture(B0,u).rgb,texture(B1,u).rgb,m),c=mix(texture(C0,u).rgb,c1.rgb,m);
  vec3 alb=dec(a.rgb),L=dec(vec3(b));float S=dec(vec3(c.r)).x,lm=max(dot(alb,vec3(.25,.62,.13)),.012);vec3 ch=pow(alb/lm,vec3(.9));
  float sh=gate(w)*uShop*uSoft,up=gate(w+vec3(0.,2.6,0.))*uUp*uSoft,st=uStr*wave(w.y)*uSoft,lp=uLamp*wave(w.y);if(uClk>.5&&length(vec2(w.x-1.2,w.z-19.63))<1.3)lp=max(uLamp,.8)*1.15;
  vec3 k=alb*uAmb+ch*(L.r*sh*vec3(1.,.60,.30)*.62+L.g*up*vec3(1.,.60,.32)*.60+L.b*lp*vec3(1.,.60,.27)*1.25+S*st*vec3(1.,.60,.27)*.72);
  if(uBld>.5){if(abs(w.x-1.)>7.)k*=1.-.80*folk(w)*smoothstep(.8,2.4,L.r)*sh;float wet=(1.-m)*smoothstep(-1.1,-1.35,w.z)*step(abs(w.x-1.),7.);k*=1.+wet*.45*(vn(vec2(w.x*2.2+sin(uT*.7)*.3,w.y*1.1-uT*.55))-.5)*2.;}
  if(uWall>.5){vec2 q=(suv-vec2(.295,.934))/vec2(.115,.020);k*=1.-.62*exp(-dot(q,q));}
  if(uClk>.5){vec2 q=vec2(w.x-1.2,w.z-19.63)*1.5;float r=length(q);if(r<1.75){float h=0.;for(int i=0;i<2;i++){float an=i==0?uHour/12.*6.28318:fract(uHour)*6.28318;vec2 dr=vec2(sin(an),cos(an));float al2=dot(q,dr),pr=abs(dot(q,vec2(dr.y,-dr.x)));h=max(h,smoothstep(.17,.07,pr)*step(-.2,al2)*step(al2,i==0?.95:1.42));}
    float an=atan(q.x,q.y)/6.28318*12.;h=max(h,smoothstep(.1,.05,abs(fract(an+.5)-.5)*r*.52)*step(1.32,r)*step(r,1.6));k=mix(k,vec3(.02,.02,.035),h*.93);float sa=uSec*6.28318;vec2 sd=vec2(sin(sa),cos(sa));k=mix(k,vec3(.75,.03,.10),smoothstep(.07,.02,abs(dot(q,vec2(sd.y,-sd.x))))*step(-.3,dot(q,sd))*step(dot(q,sd),1.5));}}
  if(uSq>2.5)for(int i=0;i<2;i++){vec3 E=uEye[i];if(E.z<=0.)continue;vec2 e=(suv-E.xy)*vec2(1.7778,1.)/E.z;k*=mix(1.,smoothstep(.10,.5,lm)*.8+.3,smoothstep(1.,.8,length(e))*(1.-step(.02,uBlink)*max(step(.8,uBlink),step(e.y,mix(-1.3,.12,uBlink)+.42*(1.-e.x*e.x)))));if(uBlink>.02&&abs(e.x)<.95)k*=1.-.85*smoothstep(.17,.07,abs(e.y-(mix(-1.3,.12,uBlink)+.42*(1.-e.x*e.x))))*smoothstep(.95,.75,abs(e.x));}
  float f=(1.-exp(-max(min(z,240.)-3.,0.)*.0068*uFog))*(1.-min(uSq,1.));vec3 hz=uHaze*(1.+.25*sin(w.y*.1))+vec3(1.,.5,.22)*.07*uLamp*exp(-abs(w.z-2.)*.22)*smoothstep(160.,30.,z);k=mix(k,hz,f);float f1=f;
  vec2 e=1.5*uPx;float hx=texture(C1,u+vec2(e.x,0.)).b-texture(C1,u-vec2(e.x,0.)).b,hy=texture(C1,u+vec2(0.,e.y)).b-texture(C1,u-vec2(0.,e.y)).b;
  float rl=dot(vec2(hx*uMir,hy),uLd);k*=clamp(1.+rl*uRel,.5,1.75);k+=k*pow(max(rl,0.),1.6)*uRel*.7;
  {vec2 f=gl_FragCoord.xy/uRes*2.-1.,d=(uPtr.xy-f)*vec2(uRes.x/uRes.y,1.);float dd=dot(d,d);vec2 n=normalize(d+1e-4);n.y=-n.y;n.x*=uMir;float re=dot(vec2(hx,hy),-n);k+=alb*vec3(1.,.60,.30)*uPtr.z*(1.-.6*min(uSq,1.))*(exp(-dd*7.)*clamp(1.+re*3.,.35,2.2)+.35*exp(-dd*1.6))*(1.-.5*f1);}
  float rv=smoothstep(ord-.03,ord+.03,uIn*1.3-.15);k=mix(vec3(.085,.055,.05)*(.8+.5*c.b),k,rv);
  o=vec4(k*al,al);}`;
const SKYV=HEAD+CAM+`layout(location=0)in vec2 g;uniform float uAsp;out vec2 t;void main(){t=g;vec2 uv=g*1.0;vec3 w=world(uv,900.);vec4 a=lens(w),b=peel(g);b.x/=uAsp;gl_Position=both(a,b,uE);}`;
const SKYF=HEAD+`in vec2 t;uniform vec2 uLd;uniform vec3 uFc[5],uFp[5];float hash(vec2 p);float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}uniform sampler2D S;uniform vec3 uTop,uMid,uHor;uniform float uT,uStars,uIn,uFog;out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 u=t;vec3 s=texture(S,u).rgb;s.g*=.72+.5*vn(t*vec2(3.,5.)+vec2(uT*.03,0.));float y=clamp(s.r*.92,0.,1.);vec3 k=y<.5?mix(uTop,uMid,smoothstep(0.,1.,y*2.)):mix(uMid,uHor,smoothstep(0.,1.,y*2.-1.));
  k=mix(k,mix(uMid,uHor,.35)*1.25,s.g*(.35+.4*min(uFog,1.)));
  vec2 g=t*vec2(150.,84.);vec2 i=floor(g);float h=hash(i);if(h>.955){vec2 c=vec2(hash(i+3.),hash(i+7.))*.6+.2;float d=length(fract(g)-c);float m=(h-.955)/.045;k+=vec3(.85,.9,1.)*smoothstep(.10+.16*m*m,0.,d)*(.25+1.1*m*m)*uStars*(.75+.25*sin(uT*(1.+m*2.)+h*900.))*(1.-s.g)*smoothstep(.62,.2,t.y);}
  vec2 e=vec2(1./1600.,1./900.);float hx=texture(S,u+vec2(e.x,0.)).b-texture(S,u-vec2(e.x,0.)).b,hy=texture(S,u+vec2(0.,e.y)).b-texture(S,u-vec2(0.,e.y)).b;k*=clamp(1.+(hx*uLd.x+hy*uLd.y)*1.5,.6,1.6);
  for(int i=0;i<5;i++){vec2 d=(t-uFp[i].xy)*vec2(1.7778,1.);k+=uFc[i]*(.36*exp(-dot(d,d)/(uFp[i].z*uFp[i].z))+.03)*(.55+.9*s.b);}
  k=mix(vec3(.085,.055,.05)*(.7+.6*s.b),k,smoothstep(-.03,.03,uIn*1.3-.15-hash(floor(t*vec2(26.,15.)+s.rb*4.))*.9));o=vec4(k,1.);}`;
// soft light around every lamp, window and bulb
const GLOV=HEAD+CAM+LIGHT+`layout(location=0)in vec2 g;layout(location=1)in vec4 p;layout(location=2)in float kind;uniform float uIn;out vec2 q;out vec3 c;
void main(){q=g;float on=kind<.5?uLamp*wave(p.y):kind<1.5?gate(p.xyz)*uShop*uSoft:kind<2.5?gate(p.xyz+vec3(0.,2.6,0.))*uUp*uSoft:kind<3.5?sw(uStr,p.xyz,.8):kind<4.5?max(uLamp,.8):sw(uStr,p.xyz,.8);float s=p.w;vec3 col=vec3(1.,.62,.3);float a=.0;
  if(kind<.5){a=.30+.08*uFog;}else if(kind<1.5){a=.03+.02*uFog;}else if(kind<2.5){a=.02+.015*uFog;}else if(kind<3.5){a=1.1*(.72+.28*sin(uT*(1.1+hash(p.xy)*1.6)+hash(p.zx)*40.));col=vec3(1.,.70,.38);}else if(kind<4.5){a=.10;col=vec3(1.,.8,.55);}else{float k=kind-5.;a=1.2*(.6+.4*sin(uT*(.8+hash(p.xz))+hash(p.zx)*40.));col=k<.5?vec3(1.,.62,.25):k<1.5?vec3(1.,.16,.09):k<2.5?vec3(.22,.75,.28):vec3(.35,.55,1.);}
  vec3 pw=p.xyz;if(kind>2.5&&kind<3.5)pw.x+=.045*sin(uT*.8+pw.y*.6)*(1.+uWind*2.)*.7;vec4 v=lens(pw);v.xy+=g*s*F*2.*uZoom*vec2(uFit.x,uFit.y*A);gl_Position=v;c=col*a*on*uIn*pow(1.-uE,8.);}`;
const GLOF=HEAD+`in vec2 q;in vec3 c;out vec4 o;void main(){float d=length(q);if(d>1.)discard;float f=1.-d;o=vec4(c*(f*f*f*.55+.6*exp(-d*d*42.)),0.);}`;
// snow: dabs of paint falling through the real space of the street
const SNOV=HEAD+CAM+LIGHT+`layout(location=0)in vec2 g;layout(location=1)in vec4 r;uniform vec4 uBox;uniform vec3 uL[12];uniform float uFall,uGust,uSize;out vec2 q;out vec4 c;
void main(){float z=mix(uBox.x,uBox.y,r.y),W=z*.75+.25,H=z*.62+.3;float vs=.55+.35*r.w;float yy=fract(r.z-uT*vs/(2.*H)),xx=fract(r.x+(uT*.10+uGust*(.7+.6*r.w))/(2.*W)+.03*sin(uT*(.5+r.w)+r.z*30.));
  vec3 w=vec3((xx*2.-1.)*W+.1*z,z,${EYE.toFixed(2)}+(yy*2.-1.)*H-1.55+.15*z);if(uBox.z>.5&&w.z+1.55<0.05)w.z=-99.;
  float li=0.;for(int i=0;i<12;i++){vec3 d=w-uL[i];li+=1.6/(1.+dot(d,d)*.55)*wave(uL[i].y);}
  float sz=uSize*(.55+.9*r.w);float px=max(sz,.0011*z);vec4 v=lens(w);float an=r.x*6.28+uT*.3;vec2 e=vec2(g.x*cos(an)-g.y*sin(an)*.72,g.x*sin(an)+g.y*cos(an)*.72);v.xy+=e*px*F*2.*uZoom*vec2(uFit.x,uFit.y*A);gl_Position=v;q=g;
  float on=smoothstep(r.w*.0+fract(r.x*7.+r.z*3.)-.02,fract(r.x*7.+r.z*3.)+.02,uFall/1.5);c=vec4(uAmb*1.05+uHaze*.15+vec3(1.,.64,.34)*li*uLamp*1.1,on*(1.-uE)*(uBox.w));}`;
const SNOF=HEAD+`in vec2 q;in vec4 c;uniform float uSoft;out vec4 o;void main(){float d=length(q);float a=smoothstep(1.,1.-uSoft,d)*c.a;if(a<.004)discard;o=vec4(c.rgb*a,a);}`;
// the town, out for a walk: painted 8-frame figures standing in the real depth of the street
const FOLV=HEAD+CAM+`layout(location=0)in vec2 g;uniform vec4 uAt;uniform vec4 uCell;uniform float uKind;out vec2 t,t2,q;out float z;void main(){q=g;vec2 s=vec2(.9,1.165);vec3 w=uAt.xyz;
  if(uKind>1.5){w.x+=g.x*.62;w.y+=g.y*.55;}else{w.x+=g.x*s.x;w.z+=(g.y*s.y+1.065)*(uKind>.5?-.92:1.);}z=uAt.y;vec4 v=lens(w);v.z=v.w-.628;gl_Position=v;
  vec2 h=vec2(g.x*.5+.5,.5-g.y*.5);t=(uCell.xy+h)*vec2(1./8.,1./11.);t2=(uCell.zw+h)*vec2(1./8.,1./11.);}`;
const FOLF=HEAD+LIGHT+`in vec2 t,t2,q;uniform float uSub;in float z;uniform sampler2D A0,B0;uniform float uKind,uA,uE,uLit;out vec4 o;void main(){if(uKind>1.5){float a=smoothstep(1.,.1,length(q))*.42*uA;o=vec4(uAmb*.03*a,a);return;}
  vec4 a=mix(texture(A0,t),texture(A0,t2),uSub);float al=smoothstep(.25,.75,a.a)*uA;if(al<.02)discard;vec3 alb=dec(a.rgb);float l=dec(mix(texture(B0,t).rgb,texture(B0,t2).rgb,uSub)).x*wave(z),lm=max(dot(alb,vec3(.25,.62,.13)),.012);
  vec3 k=alb*uAmb+pow(alb/lm,vec3(.9))*l*vec3(1.,.58,.27)*uLit;float f=1.-exp(-max(z-3.,0.)*.0085*uFog);k=mix(k,uHaze+vec3(1.,.5,.22)*.05*uLamp,f);if(uKind>.5){al*=.34*smoothstep(1.,-.8,q.y);}o=vec4(k*al,al);}`;
const SMOV=HEAD+CAM+`layout(location=0)in vec2 g;layout(location=1)in vec4 p;uniform float uT;out vec2 q;out float a,z,id;void main(){q=g;id=fract(p.w*7.31);float l=fract(p.w+uT*.045);vec3 w=p.xyz;w.x+=l*l*(2.2+uWind*3.)+.35*sin(l*7.+p.w*30.);w.z+=l*3.6;w.y+=.3*sin(p.w*50.);float s=.28+l*1.25,an=.5*sin(p.w*40.)+l*.8;
  a=smoothstep(0.,.12,l)*smoothstep(1.,.35,l);z=w.y;vec4 v=lens(w);vec2 e=vec2(g.x*cos(an)-g.y*sin(an)*.62,g.x*sin(an)+g.y*cos(an)*.62);v.xy+=e*s*F*2.*uZoom*vec2(uFit.x,uFit.y*A);gl_Position=v;}`;
const SMOF=HEAD+LIGHT+`in vec2 q;in float a,z,id;uniform float uE,uA;out vec4 o;void main(){float st=vn(vec2(q.x*2.+id*40.,q.y*13.))*.7+.3*vn(q*4.+id*90.),d=length(q);float al=a*uA*.34*smoothstep(1.,.35,d+(st-.5)*.5)*(.45+.55*st);if(al<.004)discard;o=vec4((uHaze*1.1+uAmb*.55+vec3(1.,.55,.25)*.10*uLamp)*(.75+.5*st)*al,al);}`;
// fireworks: every spark is one brushstroke laid along its own path
const STARV=`const vec2 ST[16]=vec2[16](vec2(-0.011,0.978),vec2(-0.174,0.293),vec2(-0.489,0.478),vec2(-0.326,0.152),vec2(-1.000,0.000),vec2(-0.315,-0.163),vec2(-0.489,-0.489),vec2(-0.163,-0.315),vec2(0.000,-0.989),vec2(0.152,-0.315),vec2(0.478,-0.489),vec2(0.304,-0.163),vec2(0.989,0.000),vec2(0.304,0.163),vec2(0.489,0.489),vec2(0.163,0.293));`,FIRV=HEAD+CAM+STARV+`layout(location=0)in vec2 g;layout(location=1)in vec4 r;uniform vec4 uS;uniform vec2 uK;out vec2 q;out float a,hot;uniform float uAge;
void main(){q=g;float lag=float(gl_InstanceID%5)*.075,t=uAge-lag;vec3 d;float th=r.x*6.2832,cz=r.y*2.-1.,sz=sqrt(1.-cz*cz);d=vec3(sz*cos(th),sz*sin(th),cz)*(.82+.18*r.z);
  if(uK.x>.5&&uK.x<1.5){float s=r.x*16.,k=floor(s),f=s-k;int i=int(k)%16;vec2 p=mix(ST[i],ST[(i+1)%16],f);d=vec3(p.x,0.,p.y)*(.97+.06*r.z);}
  else if(uK.x>2.5){d=vec3(cos(th),.2*sin(th),sin(th)*.45+cos(th)*.35)*(.95+.1*r.z);}
  float dr=uK.x>1.5&&uK.x<2.5?1.3:2.1,gr=uK.x>1.5&&uK.x<2.5?3.4:1.5;vec3 p=uS.xyz,v;
  if(t<0.){p.z+=t*30.;p.x+=(r.x-.5)*.3;v=vec3(0.,0.,16.);a=step(-1.1,t)*step(r.w,.04)*.35;}else{p+=d*uS.w*(1.-exp(-dr*t));p.z-=gr*t*t;v=d*uS.w*dr*exp(-dr*t)-vec3(0.,0.,2.*gr*t);float L=uK.y*(.75+.5*r.w);a=smoothstep(L,L*.35,t)*(1.-lag*1.9);a*=mix(1.,step(.35,fract(sin(floor(uAge*14.)+r.w*91.)*437.)),smoothstep(L*.5,L*.8,t)*.8);}
  hot=t<0.?0.:exp(-t*2.6);vec4 c=lens(p);vec2 dir=normalize(v.xz+vec2(1e-4)),n=vec2(-dir.y,dir.x);float ln=.55+min(length(v)*.075,1.7),wd=.17+.10*r.z;vec2 e=dir*g.x*ln+n*g.y*wd;c.xy+=e*F*2.*uZoom*vec2(uFit.x,uFit.y*A);gl_Position=c;}`;
const FIRF=HEAD+`in vec2 q;in float a,hot;uniform vec3 uC;uniform float uE;out vec4 o;void main(){float b=.75+.25*sin(q.y*9.+q.x*3.);float k=smoothstep(1.,.5,abs(q.y))*smoothstep(1.,.2,abs(q.x))*b*a*(1.-uE);if(k<.004)discard;o=vec4(mix(uC,vec3(1.,.93,.8),hot*.75)*k*(1.7+3.*hot),0.);}`;
// sparks thrown off the sparkler and the travelling light
const SPKV=HEAD+`layout(location=0)in vec2 g;layout(location=1)in vec4 r;uniform vec2 uAt,uVel;uniform float uSz,uAsp,uT,uTail;out vec2 q;out float a;void main(){q=g;float k=uT*(2.2+r.w*2.)+r.z*9.,l=fract(k),id=floor(k);float an=fract(sin(id*12.9+r.x*78.2)*437.5)*6.2832,sp=.35+.75*fract(sin(id*3.1+r.y*41.)*917.);vec2 d=vec2(cos(an),sin(an));
  vec2 p=d*sp*l*uSz-uVel*l*uTail+vec2(0.,-.55*l*l*uSz*(1.+uTail*3.)),n=vec2(-d.y,d.x);float ln=uSz*.11*(1.-l*.5),wd=uSz*.016;p+=d*g.x*ln+n*g.y*wd;a=(1.-l)*smoothstep(0.,.08,l);
  if(gl_InstanceID==0){p=g*uSz*.62;a=-1.;}gl_Position=vec4(uAt+p*vec2(1./uAsp,1.),0.,1.);}`;
const SPKF=HEAD+STARV+`in vec2 q;in float a;uniform float uA,uT;uniform vec3 uTint;out vec4 o;
float star(vec2 p){float d=1e9,s=1.;for(int i=0,j=15;i<16;j=i++){vec2 e=ST[j]-ST[i],w=p-ST[i],b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));bvec3 c=bvec3(p.y>=ST[i].y,p.y<ST[j].y,e.x*w.y>e.y*w.x);if(all(c)||all(not(c)))s=-s;}return s*sqrt(d);}
void main(){if(a<0.){float r=length(q),f=max(0.,1.-r);float d=star(q*3.3/(1.+.05*sin(uT*9.)));vec3 c=vec3(1.,.36,.22)*f*f*f*.75+vec3(1.,.55,.16)*exp(-max(d,0.)*3.2)*.8*f+mix(vec3(1.,.70,.22),vec3(1.,.96,.86),smoothstep(0.,-.22,d))*smoothstep(.05,-.05,d)*3.2;o=vec4(c*uA,0.);return;}
  float k=smoothstep(1.,.3,abs(q.y))*smoothstep(1.,.1,abs(q.x))*a*uA;o=vec4(uTint*k*3.,0.);}`;
// sparks that settle into the logo
const LOGV=HEAD+`layout(location=0)in vec2 g;layout(location=1)in vec4 p;layout(location=2)in float cl;uniform vec3 uAt;uniform float uAsp,uP,uT;out vec2 q;out vec3 c;out float a;void main(){q=g;float r=fract(p.z*7.13+p.w*3.7),k=clamp(uP*1.5-r*.5,0.,1.);k=1.-pow(1.-k,3.);float an=p.z*6.2832;
  vec2 from=vec2(cos(an),sin(an))*(.5+1.1*p.w),at=mix(from,p.xy,k)+vec2(sin(uT*2.+an*3.),cos(uT*1.7+an))*.10*(1.-k);vec2 dir=normalize(p.xy-from+1e-4),n=vec2(-dir.y,dir.x);float ln=.018+.10*(1.-k)*smoothstep(0.,.1,k),wd=.017;vec2 e=dir*g.x*ln+n*g.y*wd;gl_Position=vec4(uAt.xy+(at+e)*uAt.z*vec2(1./uAsp,1.),0.,1.);
  float t=clamp(cl,0.,1.);c=t<.35?mix(vec3(.96,.46,.02),vec3(.92,.12,.055),t/.35):t<.75?mix(vec3(.92,.12,.055),vec3(.75,.03,.29),(t-.35)/.4):mix(vec3(.75,.03,.29),vec3(.40,.08,.34),(t-.75)/.25);a=smoothstep(0.,.05,uP);}`;
const LOGF=HEAD+`in vec2 q;in vec3 c;in float a;uniform float uA;out vec4 o;void main(){float k=smoothstep(1.,.2,length(q))*a*uA;o=vec4(c*k*2.6,0.);}`;
const STKF=HEAD+`in vec2 q;uniform float uA;out vec4 o;void main(){o=vec4(vec3(.09,.06,.05)*uA,uA);}`;
const STKV=HEAD+`layout(location=0)in vec2 g;uniform vec4 uL;uniform float uAsp;out vec2 q;void main(){q=g;vec2 d=(uL.zw-uL.xy)*vec2(uAsp,1.),n=normalize(vec2(-d.y,d.x))*.0035;gl_Position=vec4(mix(uL.xy,uL.zw,g.x*.5+.5)+n*g.y/vec2(uAsp,1.),0.,1.);}`;
const QV=HEAD+`layout(location=0)in vec2 g;out vec2 t;void main(){t=g;gl_Position=vec4(g*2.-1.,0.,1.);}`;
const BLF=HEAD+`in vec2 t;uniform sampler2D S;uniform vec2 uD;uniform float uCut;out vec4 o;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);vec3 c=min(texture(S,t+uD*float(i)).rgb,vec3(6.));if(uCut>0.)c*=smoothstep(uCut,uCut*3.,max(c.r,max(c.g,c.b)));s+=c*k;w+=k;}o=vec4(s/w,1.);}`;
const FIF=HEAD+`in vec2 t;uniform sampler2D S,B1,B2;uniform vec2 uRes;uniform float uExp,uT,uE;out vec4 o;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54);}
void main(){vec3 c=texture(S,t).rgb+texture(B1,t).rgb*.16+texture(B2,t).rgb*.20;c*=uExp*.62;
  float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,1.18);c=max(c,0.);float mx=max(c.r,max(c.g,c.b))+1e-5;vec3 pc=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float tm=(mx*(2.51*mx+.03))/(mx*(2.43*mx+.59)+.14);vec3 hp=c/mx*tm;hp=mix(hp,vec3(tm)*vec3(1.,.93,.78),smoothstep(1.3,9.,mx)*.8);c=mix(pc,hp,.8);c=mix(c,c*c*(3.-2.*c),.38);
  c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 p=gl_FragCoord.xy;float we=.5+.5*sin(p.x*1.9)*sin(p.y*1.9);c*=.985+.022*we; // linen
  vec2 v=(t-.5)*vec2(1.,.9);c*=1.-.55*smoothstep(.3,.85,length(v))*(1.-.5*uE);c+=(hash(p)-.5)*.010;o=vec4(c,1.);}`;
// the Hub, cut into planes that sit at their true distances. uOn runs outward from the front door; uSign is the logo on the gable
const HUBV=HEAD+CAM+`layout(location=0)in vec2 g;layout(location=1)in float d;uniform vec4 uR;out vec2 t,s;out float z;void main(){t=g;s=uR.xy+g*uR.zw;z=d;vec4 v=lens(world(s,d));v.z=v.w-.6;gl_Position=v;}`;
const HUBF=HEAD+`in vec2 t,s;in float z;uniform sampler2D A0,B0,C0;uniform vec3 uAmb,uHaze;uniform vec2 uPx,uLd,uRes;uniform vec3 uPtr;uniform float uOn,uSign,uT,uGlass,uLo;out vec4 o;
vec3 dec(vec3 e){vec3 q=min(e*e,vec3(.985));return q/(1.-q);}
void main(){vec4 a=texture(A0,t);float al=smoothstep(.10,.90,a.a);if(al<.02)discard;vec3 alb=dec(a.rgb),L=dec(texture(B0,t).rgb),c=texture(C0,t).rgb;
  float d=abs(s.x-.562)*2.1+(c.g-.5)*.12,on=smoothstep(d-.09,d+.05,uOn*1.12-.06);vec3 k=alb*uAmb+L*mix(uLo,1.,on)*(1.0+.03*sin(uT*7.+s.x*40.));
  vec2 q=(s-vec2(.562,.408))*vec2(1.7778,1.);k+=alb*c.r*uSign*2.4+alb*vec3(1.,.30,.42)*uSign*.55*exp(-dot(q*vec2(.75,1.5),q*vec2(.75,1.5))*70.);
  if(uGlass>.5){float b=fract(s.x*3.1-s.y*2.3+uCam.x*.35);k+=vec3(.05,.055,.14)*(smoothstep(.0,.1,b)*smoothstep(.34,.2,b)+.5*smoothstep(.42,.46,b)*smoothstep(.56,.5,b))*(1.-.75*on);}
  vec2 e=1.5*uPx;float hx=texture(C0,t+vec2(e.x,0.)).b-texture(C0,t-vec2(e.x,0.)).b,hy=texture(C0,t+vec2(0.,e.y)).b-texture(C0,t-vec2(0.,e.y)).b;float rl=dot(vec2(hx,hy),uLd);k*=clamp(1.+rl*1.6,.55,1.7);
  float f=1.-exp(-max(z-22.,0.)*.0042);k=mix(k,uHaze*1.15,f*.62);
  vec2 v=gl_FragCoord.xy/uRes*2.-1.,p=(uPtr.xy-v)*vec2(uRes.x/uRes.y,1.);float dd=dot(p,p);vec2 n=normalize(p+1e-4);n.y=-n.y;k+=alb*vec3(1.,.60,.30)*uPtr.z*(1.-f)*(exp(-dd*7.)*clamp(1.-dot(vec2(hx,hy),n)*5.,.2,2.6)+.30*exp(-dd*1.6));
  o=vec4(k*al,al);}`.replace('uniform sampler2D A0','uniform vec3 uCam;uniform sampler2D A0');
// the wires the bulbs hang on
const WIRV=HEAD+CAM+`layout(location=0)in vec2 g;layout(location=1)in vec4 p;uniform float uT;void main(){vec3 w=p.xyz;float s=.045*sin(uT*.8+w.y*.6)*(1.+uWind*2.);w.x+=s*p.w;vec4 v=lens(w);v.y+=g.y*max(.014,.0009*v.w)*F*2.*uZoom*uFit.y*A;gl_Position=v;}`;
const WIRF=HEAD+`uniform vec3 uAmb;out vec4 o;void main(){o=vec4(uAmb*.10+.004,1.);}`;
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error(gl.getProgramInfoLog(p));const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=[gl.getUniformLocation(p,a.name),a.type]}return{p,u}}
const P={hub:prog(HUBV,HUBF),wir:prog(WIRV,WIRF),lay:prog(LAYV,LAYF),sky:prog(SKYV,SKYF),glo:prog(GLOV,GLOF),sno:prog(SNOV,SNOF),fol:prog(FOLV,FOLF),smo:prog(SMOV,SMOF),fir:prog(FIRV,FIRF),spk:prog(SPKV,SPKF),log:prog(LOGV,LOGF),stk:prog(STKV,STKF),bl:prog(QV,BLF),fin:prog(QV,FIF)};
function use(q,vals){gl.useProgram(q.p);for(const k in vals){const u=q.u[k];if(!u)continue;const v=vals[k],[l,t]=u;
  if(t===gl.FLOAT)gl.uniform1f(l,v);else if(t===gl.FLOAT_VEC2)gl.uniform2fv(l,v);else if(t===gl.FLOAT_VEC3)gl.uniform3fv(l,v);else if(t===gl.FLOAT_VEC4)gl.uniform4fv(l,v);else gl.uniform1i(l,v)}}
function bind(ts){ts.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t)})}
const buf=(d,t=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b};

/* ---- geometry ---- */
const GX=161,GY=91,grid=new Float32Array(GX*GY*2),idx=new Uint16Array((GX-1)*(GY-1)*6);
for(let j=0,k=0;j<GY;j++)for(let i=0;i<GX;i++){const n=j*GX+i;grid[n*2]=i/(GX-1);grid[n*2+1]=j/(GY-1);if(i<GX-1&&j<GY-1){idx[k++]=n;idx[k++]=n+1;idx[k++]=n+GX;idx[k++]=n+1;idx[k++]=n+GX+1;idx[k++]=n+GX}}
const gridB=buf(grid),idxB=(gl.bindVertexArray(null),buf(idx,gl.ELEMENT_ARRAY_BUFFER));
function meshVAO(z){const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gridB);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  if(z){buf(z);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,0,0)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idxB);gl.bindVertexArray(null);return v}
function instVAO(quad,data,stride,split){const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array(quad));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  if(data){buf(new Float32Array(data));gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,stride*4,0);gl.vertexAttribDivisor(1,1);if(split){gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,stride*4,16);gl.vertexAttribDivisor(2,1)}}gl.bindVertexArray(null);return v}
const Q2=[-1,-1,1,-1,-1,1,1,1],Q1=[0,0,1,0,0,1,1,1],full=instVAO(Q1),skyV=meshVAO();
const rnd=(s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(7);
const flakes=n=>{const a=[];for(let i=0;i<n*4;i++)a.push(rnd());return{n,v:instVAO(Q2,a,4)}};
const small=Math.min(innerWidth,innerHeight)<600;
const folkV=instVAO(Q2),fireV=flakes(900),sparkV=flakes(110),SN=[flakes(small?900:1700),flakes(small?900:1700),flakes(small?500:900),flakes(26)];

/* ---- loading ---- phones get a half-size set of the same painting */
const DIR=opts.base+(small?'s/':'l/');
async function tex(name){const r=await fetch(name,{signal});if(!r.ok)throw new Error(name);const im=await createImageBitmap(await r.blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'});if(dead){im.close();throw new Error('unmounted')}
  const t=gl.createTexture(),f=name.endsWith('webp')?gl.RGBA:gl.RGB;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,f,f,gl.UNSIGNED_BYTE,im);t.w=im.width;t.h=im.height;im.close();
  for(const[a,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,v);return t}
let SQ,HB,wire,bulbs,SC,DZ,LG,skyT,folkT,smoke,logoV,logoN,L={},pose=[],GLO={};
const set=async n=>Promise.all([n+'-a.webp',n+'-b.jpg',n+'-c.jpg'].map(f=>tex(DIR+f)));
const depth=n=>{const q=atob(DZ[n]),b=new Uint16Array(q.length/2);for(let i=0;i<b.length;i++)b[i]=q.charCodeAt(i*2)|q.charCodeAt(i*2+1)<<8;return meshVAO(Float32Array.from(b,v=>2**((v-3000)/1000)))};
// each plane gets its real distance; the roof leans back and the lot runs out to your feet
const plane=h=>{const a=new Float32Array(GX*GY);for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const u=h.r[0]+h.r[2]*i/(GX-1),v=h.r[1]+h.r[3]*j/(GY-1);let z=h.z;if(!z)z=clamp(2.258/Math.max(v-.592,.02),3,21);else if(z===20){const g=.303+Math.abs(u-.5615)*1.05-v;if(u>.318&&u<.368&&v<.412)z=22.2;else if(g>0&&v<.42)z+=Math.min(1,(.42-v)/.085)*5*Math.min(1,g/.07)}a[j*GX+i]=z}return meshVAO(a)};
async function load(){
  [SC,DZ,LG,HB,SQ]=await Promise.all(['scene.json','depth.json','logo.json','hub.json','squirrel.json'].map(f=>fetch(opts.base+f,{signal}).then(r=>r.json())));
  const job=[tex(DIR+'sky.jpg').then(t=>skyT=t),Promise.all([tex(DIR+'folk-a.webp'),tex(DIR+'folk-b.jpg')]).then(t=>folkT=t)];
  job.push(set('ledge').then(t=>L.ledge={t,z:depth('ledge1'),r:SC.rect.ledge1}),...Object.keys(HB).map(n=>set(n).then(t=>L[n]={t,r:HB[n].r,z:plane(HB[n])})));
  // festoon lights run from the eaves out over the lot, past the visitor's shoulders
  const wv=[],bv=[],hang=(a,b,n,sag)=>{for(let i=0;i<=40;i++){const k=i/40,p=a.map((v,j)=>mixf(v,b[j],k));p[2]-=sag*4*k*(1-k);for(const s of[-1,1])wv.push(0,s,...p,k*(1-k)*4)}for(let i=1;i<n;i++){const k=i/n,p=a.map((v,j)=>mixf(v,b[j],k));bv.push(p[0],p[1],p[2]-sag*4*k*(1-k)-.10,.25,3)}};
  const ev=(u,v,z)=>wuv(u,v,z);hang(ev(.452,.428,19.8),[-4.6,4.2,3.5],16,.55);wv.brk=[wv.length/6];hang(ev(.672,.428,19.8),[6.4,4.0,3.7],16,.6);wv.brk.push(wv.length/6);hang(ev(.30,.43,19.8),[-7.4,6.5,2.9],12,.5);wv.brk.push(wv.length/6);
  {const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array(wv));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,24,8);gl.bindVertexArray(null);wire={v,b:wv.brk}}
  bulbs={n:bv.length/5,v:instVAO(Q2,bv,5,1)};
  {const a=[],c=wuv(.342,.305,21.5);for(let i=0;i<18;i++)a.push(c[0],c[1],c[2],(i+rnd()*.6)/18);smoke={n:18,v:instVAO(Q2,a,4)}}
  const flat=z=>meshVAO(new Float32Array(GX*GY).fill(z));job.push(set('sqtail').then(t=>L.sqtail={t,r:SQ.rT,z:flat(1.21)}),set('sqbody').then(t=>L.sqbody={t,r:SQ.rB,z:flat(1.14)}));{const z=flat(1.07);for(let i=0;i<5;i++)job.push(set('sqhead'+i).then(t=>pose[i]={t,z,r:SQ.rH}))}
  await Promise.all(job);
  const a=[];LG.forEach(p=>a.push(p[0],p[1],rnd(),rnd(),p[2]));logoN=LG.length;logoV=instVAO(Q2,a,5,1);
}
/* ---- targets ---- */
let RT={},vw=0,vh=0,scale=1;
function target(w,h,deep){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);half?gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null):gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const[a,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,v);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=0;if(deep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{t,f,w,h,d}}
function size(){const d=Math.min(devicePixelRatio||1,2)*scale;let w=Math.round(cvs.clientWidth*d),h=Math.round(cvs.clientHeight*d);const k=Math.min(1,2400/Math.max(w,h));w=Math.max(2,Math.round(w*k));h=Math.max(2,Math.round(h*k));if(w===vw&&h===vh)return;
  for(const r of Object.values(RT)){gl.deleteTexture(r.t);gl.deleteFramebuffer(r.f);if(r.d)gl.deleteRenderbuffer(r.d)}vw=cvs.width=w;vh=cvs.height=h;const s=(q)=>[Math.max(2,w/q|0),Math.max(2,h/q|0)];
  RT={m:target(w,h,true),a:target(...s(4)),b:target(...s(4)),c:target(...s(12)),d:target(...s(12))}}
const pass=(q,to,ts,vals)=>{gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);gl.viewport(0,0,to?to.w:vw,to?to.h:vh);gl.disable(gl.BLEND);bind(ts);use(q,vals);gl.bindVertexArray(full);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};


/* ---- the ten seconds ---- */
const GOLD=[1,.50,.045],CORAL=[1,.17,.07],PINK=[.95,.06,.34],PLUM=[.55,.14,.75],PALE=[1,.84,.62];
const SHELL=[[8.6,-21,46,13,0,2.8,PINK],[9.2,25,45,13,2,3.6,GOLD],[10.0,4,53,12,1,3,CORAL],[10.9,-15,50,12,2,3.6,GOLD],[11.6,27,50,13,0,2.8,PLUM],[12.5,-23,47,13,1,3.2,CORAL],[13.3,12,54,14,2,4.2,GOLD],[13.8,-8,48,13,0,3,PINK]];
const real=()=>-NY.left();   // seconds past midnight Eastern, negative until then
const env=t=>t<0?0:Math.min(1,t*14)*Math.exp(-t*1.25);
const S={dol:0,scr:0,glow:0,sign:0,cta:0,hov:0,demo:0,nd:1.1,T:0,mode:'real',age:0,t:0,play:!calm,mx:0,my:0,cx:0,cy:0,intro:1,gm:0,gv:0,gust:0,from:0,to:0,pm:1,blink:0,nb:2,px:.1,py:.1,ps:0,hand:0,extra:[],nx:18.5,done:0,seen:1};
const hourOf=T=>((24+T/3600)%12+12)%12, HUBX=.5615,wuv=(u,v,z)=>[(u-.5+SHX)/F*z,z,((.5-v)/ASP+SHY)/F*z],SIGN=[.5617,.414,.1022],SKYAT=[.5615,.235],DOOR=[.5615,.63];
const proj=(w,c)=>{const z=Math.max(w[1]-c.uCam[1],.05),q=i=>(w[i?2:0]-c.uCam[i?2:0])*F/z+c.uCam[i?2:0]*F/c.uPin;return[(q(0)-SHX-c.uPan[0])*c.uZoom*2*c.uFit[0],(q(1)-SHY-c.uPan[1])*c.uZoom*2*ASP*c.uFit[1]]};
let paint={},MS=wuv(...SKYAT,170);
const SNOW=[.775,.765];   // the bank's crest: how far down the painting, and how far down the canvas
function draw(){
  size();const R=S.T,T=S.view=R<-8?Math.min(-8,-10+S.age):R,as=vw/vh,tall=ss(1.5,.95,as),slow=S.t,lit=ss(0,1,T);
  // framing: the building stands behind the snowbank at every size, its doors just clear of the snow,
  // and the bank runs down into the dark where the words sit
  const zoom=mixf(1.10,1.07,tall),fit=as>ASP?[1,as/ASP]:[ASP/as,1],want=mixf(.5,.47,tall),half=.5/(zoom*fit[0]),c0=clamp(HUBX-(want-.5)*2*half,half-.045,mixf(.93,1.02,tall)-half);
  const vh2=.5/(zoom*fit[1]),cy0=SNOW[0]-(SNOW[1]-.5)*2*vh2,pan=[c0-.5,(.5-cy0)/ASP];
  MS=wuv(SKYAT[0],Math.max(SKYAT[1],cy0-vh2+.17*vh2*2),170);
  const sx=S.cx+(calm?0:(S.hand>0?.10:.42)*Math.sin(slow*.17)),sy=S.cy,dol=S.dol,scr=S.scr;
  const shells=calm?[]:SHELL.concat(S.extra).map(s=>({s:[s[0],s[1]*.85+6,...s.slice(2)],t:T-s[0]})).filter(o=>o.t>-1.1&&o.t<o.s[5]*1.35);if(!calm&&T>-.2&&T<4)shells.push({s:[0,MS[0],(MS[2]+EYE)/mixf(1,.86,tall),13,1,2.6,GOLD],t:T});
  const zs=mixf(1,.86,tall),fc=[],fp=[],fl=[0,0,0];shells.map(o=>({o,e:env(o.t)})).sort((a,b)=>b.e-a.e).slice(0,5).forEach(({o,e})=>{const s=o.s;fc.push(...s[6].map(v=>v*e*.9));fp.push(.5-SHX+F*s[1]/170,.5-(F*(s[2]*zs-EYE)/170-SHY)*ASP,.13+.004*s[3]);s[6].forEach((v,i)=>fl[i]+=v*e*s[3]/15)});while(fc.length<15){fc.push(0,0,0);fp.push(0,0,1)}
  const am=[.135,.115,.31].map((v,i)=>v*mixf(.74,1,lit)+fl[i]*.20),hz=[.125,.055,.18].map((v,i)=>v+fl[i]*.05);
  const cam={uFit:fit,uZoom:zoom,uPan:pan,uE:0,uPeel:1,uRise:0,uGap:0,uSlot:0,uT:slow,uAsp:as,uAmb:am,uHaze:hz,uFog:.55,uShop:.92,uUp:.9,uLamp:lit>0?1:.0,uStr:1,uSoft:1,uWin:1,uIn:1,uWv:[999,999],uFc:fc,uFp:fp,uLd:[-.62+.5*S.cx,-.85+.4*S.cy],uRes:[vw,vh],uPtr:[S.px,S.py,S.ps*mixf(1.5,.55,lit)],uMir:1,uWind:S.gm};
  const on=S.glow;cam.uLamp=.10+.9*on;
  const street={...cam,uCam:[sx*.95,dol,sy*.24+scr*1.5],uPin:20-dol},front={...cam,uCam:[sx*.052,dol*.050,sy*.018+scr*.05],uPin:9};
  gl.bindFramebuffer(gl.FRAMEBUFFER,RT.m.f);gl.viewport(0,0,vw,vh);gl.clearColor(.018,.007,.02,1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  bind([skyT]);use(P.sky,{...street,S:0,uTop:[.016,.007,.050],uMid:[.060,.018,.105],uHor:[.34,.070,.165],uStars:.75*(1-.4*lit)});gl.bindVertexArray(skyV);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);
  gl.blendFunc(gl.ONE,gl.ONE);for(const{s,t}of shells){use(P.fir,{...street,uS:[s[1],170,s[2]*zs-EYE,s[3]*mixf(1,.85,tall)],uK:[s[4],s[5]],uAge:t,uC:s[6]});gl.bindVertexArray(fireV.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,s[4]===2?700:fireV.n)}gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const layer=(l,c,x)=>{bind([...l.t,...(x&&x.B?x.B.t:l.t)]);use(P.lay,{...c,A0:0,B0:1,C0:2,A1:3,B1:4,C1:5,uR:l.r,uPx:[1/l.t[2].w,1/l.t[2].h],uMix:2,uSq:0,uClk:0,uWall:0,uProp:0,uBld:0,uEdge:0,uRel:1.75,uFr:[0,0,0,0],uBase:0,uHour:0,uSec:0,uBlink:0,uLid:0,uEye:[0,0,.01],...x});gl.depthMask(true);gl.bindVertexArray(l.z);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);gl.depthMask(false)};
  const Lp=[];for(let i=0;i<12;i++)Lp.push(...wuv(.28+.05*i,.62,12+(i%4)*2.2));
  const fall=1.0,snow=(s,box,sz,soft,c)=>{use(P.sno,{...c,uL:Lp,uBox:box,uFall:fall,uGust:S.gust,uSize:sz,uSoft:soft});gl.bindVertexArray(s.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,s.n)};
  const hub=(n,x)=>{const l=L[n];bind(l.t);use(P.hub,{...street,A0:0,B0:1,C0:2,uR:l.r,uPx:[1/l.t[2].w,1/l.t[2].h],uOn:on,uSign:0,uGlass:0,uLo:0,uT:slow,...x});gl.depthMask(true);gl.bindVertexArray(l.z);gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_SHORT,0);gl.depthMask(false)};
  hub('ridge1');hub('ridge2');hub('back');snow(SN[0],[23,60,1,.8],.035,.9,street);
  hub('lot');hub('room',{uGlass:1});inside(street,on);
  gl.depthFunc(gl.LEQUAL);use(P.smo,{...street,uA:.2+.8*on});gl.bindVertexArray(smoke.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,smoke.n);gl.depthFunc(gl.ALWAYS);
  hub('wall',{uSign:S.sign});hub('shrub');walk(street,on);hub('lampR',{uLo:.12});snow(SN[1],[11,19,1,.9],.024,.8,street);
  gl.depthFunc(gl.LEQUAL);hub('lampL',{uLo:.12});hub('firs');gl.depthFunc(gl.ALWAYS);
  use(P.wir,street);gl.bindVertexArray(wire.v);wire.b.reduce((a,b)=>(gl.drawArrays(gl.TRIANGLE_STRIP,a,b-a),b),0);
  gl.blendFunc(gl.ONE,gl.ONE);use(P.glo,{...street,uStr:.05+.95*on});gl.bindVertexArray(bulbs.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,bulbs.n);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  hub('tree');snow(SN[2],[2.6,11,1,.95],.017,.6,street);
  // the wall, and him: turned to face the street from the right-hand side
  const sc=mixf(.52,.56,tall),sW=mixf(.84,.80,tall),tx=c0+(sW-.5)*2*half,base=SNOW[0]+.075*sc;paint={sc,tx,base};
  layer(L.ledge,{...front,uLamp:.75*on+.1},{uRel:1.1,uFr:[.5,c0,1.36,sc],uBase:base});
  const spk=ss(-9.8,-9.2,T)*(1-ss(6,8,T));front.uLamp=.34*on+1.0*spk*(1+.10*Math.sin(slow*29)*Math.sin(slow*17))+.12;
  const hi=Math.min(3,Math.floor(K.hp)),hf=K.hp-hi,hb=SQ.heads[hf>.5?hi+1:hi],ey=[0,1].flatMap(i=>hb.e[i]||[0,0,0]),part=(l,x)=>layer(l,{...front,uMir:-1,uWv:[999,999]},{uRel:1.05,uFr:[.245,tx,-sc,sc],uBase:base,uHop:[K.hop,K.sq],uTl:[0,0,0],uEar:[0,0,0,0,0,0,0,0],uEarA:[0,0],uEye:[0,0,0,0,0,0],...x});
  part(L.sqtail,{uSq:2,uRig:[...SQ.tail,0,0],uTl:K.tail});part(L.sqbody,{uSq:1,uRig:[0,0,0,K.br]});
  part(pose[hi],{uSq:3,B:pose[hi+1],uMix:hf*1.02,uRig:[...SQ.neck,K.ti,K.br],uEar:hb.r.flat(),uEarA:K.ear,uEye:ey,uBlink:hf<.06||hf>.94?S.blink:0,uLid:2.35/SQ.rH[3]});
  {const h=SQ.head;let u=tx-(h[0]-.245)*sc,v=base+(h[1]-.935)*sc;K.at=proj(wuv(u,v,1.07),front)}
  sparks(T,front,street,as,tall,spk);
  snow(SN[3],[.42,1.0,0,.34],.0075,1,front);
  pass(P.bl,RT.a,[RT.m.t],{S:0,uD:[2/vw*2,0],uCut:.75});pass(P.bl,RT.b,[RT.a.t],{S:0,uD:[0,1.4/RT.a.h],uCut:0});pass(P.bl,RT.c,[RT.b.t],{S:0,uD:[1.4/RT.c.w,0],uCut:0});pass(P.bl,RT.d,[RT.c.t],{S:0,uD:[0,1.4/RT.c.h],uCut:0});
  pass(P.fin,null,[RT.m.t,RT.b.t,RT.d.t],{S:0,B1:1,B2:2,uRes:[vw,vh],uExp:mixf(1.36,1.18,lit),uT:slow,uE:0});
}
/* where a point on him lands on the page */
const paw=(w,c)=>{const z=w[1];let u=.5-SHX+F*w[0]/z,v=.5-(F*w[2]/z-SHY)*ASP;u=paint.tx-(u-.245)*paint.sc;v=paint.base+(v-K.hop-.935)*paint.sc;return proj([(u-.5+SHX)/F*z,z,((.5-v)/ASP+SHY)/F*z],c)};
/* the spark: on his sparkler, then in your hand, then over the courthouse */
function sparks(T,front,street,as,tall,spk){
  const A0=paw([-.150,1.18,-.085],front),A1=paw([-.085,1.18,.045],front),k=mixf(1,.8,tall),zs=mixf(1,.86,tall),top=proj(MS,street),sg=proj(wuv(SIGN[0],SIGN[1],20),street),door=proj(wuv(...DOOR,20),street),sx1=proj(wuv(SIGN[0]+SIGN[2],SIGN[1],20),street);
  if(spk>.01){use(P.stk,{uL:[...A0,...A1],uAsp:as,uA:Math.min(1,spk*2)});gl.bindVertexArray(folkV);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  gl.blendFunc(gl.ONE,gl.ONE);const burst=(at,vel,sz,a,tail,tint)=>{if(a<=.01)return;use(P.spk,{uAt:at,uVel:vel,uSz:sz,uAsp:as,uT:S.t,uTail:tail,uA:a,uTint:tint||[1,.62,.22]});gl.bindVertexArray(sparkV.v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,sparkV.n)};
  // until midnight the spark goes where you go; left alone, it wanders the street by itself
  const wander=[sg[0]+.26*Math.sin(S.t*.62+1.2),-.05+.22*Math.sin(S.t*.97)],lead=S.hand>0?[S.mx,S.my]:wander,out=ss(-9.1,-8.1,T),up=ss(-1.15,0,T);
  let goal=[mixf(A1[0],lead[0],out),mixf(A1[1],lead[1],out)];const gb=btnAt();if(S.cta>0&&gb&&T<-1.15){const k=ss(.30,1.0,S.cta),i=1-k;goal=S.cta<.30?gb:[i*i*gb[0]+2*i*k*mixf(gb[0],door[0],.45)+k*k*door[0],i*i*gb[1]+2*i*k*(Math.max(gb[1],door[1])+.55)+k*k*door[1]]}if(T>-1.15&&T<0)goal=[mixf(S.lx??goal[0],top[0],up),mixf(S.ly??goal[1],top[1],up)];else if(T<=-1.15){S.lx=S.px;S.ly=S.py}
  if(T<0){const f=T>-1.15?1:1-Math.exp(-S.dt*(S.cta>.3?26:T<-8.1?30:9)),ox=S.px,oy=S.py;S.px+=(goal[0]-S.px)*f;S.py+=(goal[1]-S.py)*f;const v=Math.max(S.dt,.004);S.vx=mixf(S.vx||0,(S.px-ox)/v*as,.2);S.vy=mixf(S.vy||0,(S.py-oy)/v,.2);S.ps=ss(-9.8,-9,T)}
  else{const after=S.hand>0?.55:0;S.ps+=(after-S.ps)*Math.min(1,S.dt*2);S.px+=(S.mx-S.px)*Math.min(1,S.dt*7);S.py+=(S.my-S.py)*Math.min(1,S.dt*7)}
  burst(A1,[0,0],.17*k,spk*.7,0);
  if(T<0&&T>-9.3)burst([S.px,S.py],[(S.vx||0)*.35,(S.vy||0)*.35],.27*k*(1+.5*up),1.05,.6);
  // the star over the tower becomes the logo
  const lp=T<1.1?0:clamp((T-1.1)/1.9,0,1),la=T>1.1?1-ss(2.8,3.5,T):0,R=mixf(.088,.070,tall);
  // it gathers in the sky, then comes down and hangs itself on the building
  const land=calm&&T>0?1:ss(4.5,5.7,T),Rs=(sx1[0]-sg[0])/2*as*2*92/838,arc=Math.sin(land*Math.PI)*.05;S.logo=[mixf(top[0],sg[0],land),mixf(top[1],sg[1],land)+arc,mixf(R,Rs,land),T>2.75?1:0];
  if(la>0&&!calm){use(P.log,{uAt:[top[0],top[1],R],uAsp:as,uP:lp,uT:S.t,uA:la});gl.bindVertexArray(logoV);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,logoN)}
  if(T>0&&T<8.4)burst([S.logo[0],S.logo[1]],[0,0],S.logo[2]*mixf(3.2,2.6,ss(0,2.5,T)),(.95-.45*ss(2.6,3.4,T)+.7*ss(5.3,5.7,T)*(1-ss(5.7,6.6,T)))*(1-ss(7.2,8.4,T)),0);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}
/* where the gift button sits, in the painting's own coordinates */
const btnAt=()=>{const b=$('gift').getBoundingClientRect(),c=cvs.getBoundingClientRect();return b.width?[(b.left+b.width*.9-c.left)/c.width*2-1,1-(b.top+b.height*.5-c.top)/c.height*2]:null};
/* neighbors cross the lot to the door while the lights are on: figure, lane, speed, head start */
const FOLK=[[1,-2.7,.078,.05],[3,.75,.066,.38],[2,-1.3,.074,.60],[0,.25,.071,.86]],DX=wuv(.5615,.7,20)[0];
// row: first row of this figure in the sheet, n: frames in its cycle, f: where in the cycle
const person=(c,row,n,at,f,a,lit,sh)=>{const b=((Math.floor(f)%n)+n)%n,e=(b+1)%n;for(const kind of sh?[2,0]:[0]){use(P.fol,{...c,A0:0,B0:1,uAt:[...at,0],uCell:[b%8,row+(b>>3),e%8,row+(e>>3)],uKind:kind,uSub:ss(.25,.75,f-Math.floor(f)),uA:a,uLit:lit});gl.bindVertexArray(folkV);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}};
function walk(c,on){if(on<.03)return;gl.depthFunc(gl.LEQUAL);bind(folkT);
  FOLK.map(([k,x,v,o])=>{const s=(S.t*v+o)%1,y=mixf(10.5,19.3,s);return{k,y,x:DX+x*(1-ss(.0,.95,s)),f:s*8.8/1.3*16+k*5,a:ss(0,.08,s)*ss(1,.95,s)*ss(.35,.9,on)}}).sort((a,b)=>b.y-a.y).forEach(p=>person(c,p.k*2,16,[p.x,p.y,-EYE+.05],p.f,p.a,.60*on,1));gl.depthFunc(gl.ALWAYS)}
/* and some are already in: seen through the glass, a step behind it */
const IN=[[10,.268,22.9,3.9],[8,.352,22.5,3.3],[9,.460,22.2,2.6]];
function inside(c,on){if(on<.05)return;bind(folkT);IN.forEach(([row,u,z,sec],i)=>{const w=wuv(u,.70,z);person(c,row,8,[w[0],z,-EYE+.05],S.t/sec*8+i*3,ss(.3,.9,on),.62*on)})}
/* ---- clockwork ---- */
/* ---- him ----
   heads run 0 up at the sky, 1 rising, 2 watching the door, 3 turning, 4 looking at you */
const K={hp:2,to:2,hold:0,idle:2,think:1.5,ti:0,tv:0,tt:0,tail:[0,0,0],fl:9,flA:1,nf:4,ear:[0,0],ep:[9,9],ne:[2,3.1],hop:0,sq:0,hx:9,hops:0,br:0,at:[.5,0],lit:0,was:0,call:0};
const hopTo=n=>{K.hops=Math.max(K.hops,n)},flick=a=>{if(K.fl>.5){K.fl=0;K.flA=a}},perk=()=>{K.ep[0]=Math.min(K.ep[0],0)||0;K.ep[1]=-.07};
function squirrel(dt,lights){
  const T=S.T,hand=S.hand>0,dx=S.mx-K.at[0],dy=S.my-K.at[1],near=hand&&Math.hypot(dx,dy*.6)<.30;let want=K.idle,tt=K.tt;
  K.think-=dt;if(K.think<0){const r=Math.random();[K.idle,K.think]=r<.42?[2,2.4+Math.random()*2.4]:r<.72?[4,1.3+Math.random()*1.3]:r<.86?[1,1.1]:[3,1.2];K.tt=Math.random()<.5?(Math.random()-.5)*.30:0;if(Math.random()<.5)perk()}
  K.call=Math.max(0,K.call-dt);
  if(K.call>0){want=4;tt=.13}else if(T>-1.1&&T<19){want=T>8.5&&T%6<1.7?4:0;tt=.03*Math.sin(S.t*1.3)}      // midnight: up at the sky, with a look back at you to share it
  else if(S.hov||!hand&&S.demo>1.4&&S.cta>.3)want=S.cta<.35&&S.hov?4:2;                                          // the light goes to the door, and so do his eyes
  else if(near){want=4;tt=clamp(-dx*.5,-.16,.16)}
  else if(hand)want=dx>.12?4:dy>.62?0:dy>.26?1:2;                                                         // otherwise he follows your spark
  K.hold-=dt;if(want!==K.to&&K.hold<0){K.to=want;K.hold=.38;if(Math.abs(want-K.hp)>1.2)perk()}
  const d=K.to-K.hp;K.hp=Math.abs(d)<.02?K.to:K.hp+Math.sign(d)*Math.min(Math.abs(d),dt*(Math.abs(d)>1?15:9));
  K.tv+=((tt-K.ti)*110-K.tv*15)*dt;K.ti+=K.tv*dt;
  for(const i of[0,1]){K.ne[i]-=dt;if(K.ne[i]<0){K.ne[i]=1.8+Math.random()*4.5;K.ep[i]=0}K.ep[i]+=dt;const p=K.ep[i]/.30;K.ear[i]=(i?-1:1)*(p>0&&p<1?.42*Math.sin(p*Math.PI)*(1-p*.4):0)+(i?1:-1)*.05*Math.sin(S.t*.7+i)}
  if(lights&&!K.lit){hopTo(T>=0?3:2);flick(1.2);perk()}K.lit=lights;
  // hops: gather, spring, land
  if(K.hx>.46){if(K.hops>0){K.hops--;K.hx=0;flick(.8)}else{K.hop+=(0-K.hop)*Math.min(1,dt*20);K.sq+=(0-K.sq)*Math.min(1,dt*14)}}
  if(K.hx<=.46){K.hx+=dt;const x=clamp((K.hx-.09)/.28,0,1);K.hop=.055*4*x*(1-x);K.sq=K.hx<.09?.055*ss(0,.08,K.hx):x<1?-.035*Math.sin(x*Math.PI):.05*Math.sin(clamp((K.hx-.37)/.09,0,1)*Math.PI)}
  K.nf-=dt;if(K.nf<0){K.nf=5+Math.random()*6;flick(.7+Math.random()*.5)}K.fl+=dt;const f=(o)=>{const x=K.fl-o;return x>0?K.flA*Math.exp(-x*3.4)*Math.sin(x*15):0};
  K.tail=[.035*Math.sin(S.t*.85)+.10*f(0),.055*Math.sin(S.t*.85-1.1)+.20*f(.07),.030*Math.sin(S.t*.85-2.)+.13*f(.12)];
  K.br=.5-.5*Math.cos(S.t*(lights?2.9:2.1))}
let last=0,slowF=0,lastN=99;
function step(dt){S.dt=dt;if(!S.play)dt=0;
  S.t+=dt;S.age+=dt;if(S.mode==='real')S.T=real();else{S.T+=dt;if(S.T>17&&real()<0&&!S.leaving)leave()}S.cx+=(S.mx-S.cx)*Math.min(1,dt*2);S.cy+=(S.my-S.cy)*Math.min(1,dt*2);S.hand=Math.max(0,S.hand-dt);
  // reach for the button and the light goes from your hand to the building; left alone, the page shows it now and then
  if(S.T<-12&&S.mode==='real'){S.nd-=dt;if(S.nd<0){S.nd=21;if(!S.hov)S.demo=6.2}}S.demo=S.hov?0:Math.max(0,S.demo-dt);
  const go=S.hov||S.demo>1.4;S.cta=go&&S.T<-1.2?Math.min(1.2,S.cta+dt/1.15):S.demo>0?S.cta:0;const lights=S.T>=0||go&&S.cta>.86,sg=S.T>=0?ss(5.4,5.8,S.T)*mixf(1,.55,ss(6.2,7.5,S.T)):lights?.42:0;
  S.glow+=clamp((lights?1:0)-S.glow,-dt*.9,dt*(S.T>=0?.55:1.1));S.sign+=(sg-S.sign)*Math.min(1,dt*6);
  // the camera eases in when the lights come on, and lifts as the page scrolls away
  const near=lights?S.T>=0?mixf(1.9,.7,ss(1.5,6,S.T))+(S.hov&&S.T>8?1.7:0):2.6:.45-.45*Math.cos(S.t*.16);S.dol+=(near-S.dol)*Math.min(1,dt*(lights?.75:.9));S.scr+=(clamp(scrollY/Math.max(cvs.clientHeight,1),0,1.2)-S.scr)*Math.min(1,dt*7);
  squirrel(dt,!!lights);
  S.gust+=(.05+S.gv)*dt;S.gv*=Math.exp(-dt*1.1);S.gm+=(clamp(S.gv,-1.6,1.6)-S.gm)*Math.min(1,dt*3);
  S.nb-=dt;S.blink=S.nb<.22&&S.nb>0?Math.sin(S.nb/.22*Math.PI):0;if(S.nb<0)S.nb=2.2+Math.random()*4;
  // afterwards: one quiet firework every so often, and none after two minutes
  if(S.T>S.nx&&S.T<120){const c=[GOLD,PINK,CORAL,PLUM][Math.random()*4|0];S.extra=S.extra.filter(s=>S.T-s[0]<6);S.extra.push([S.T+1,(Math.random()<.5?-1:1)*(12+Math.random()*14),43+Math.random()*8,11+Math.random()*3,Math.random()<.55?1:Math.random()<.5?0:2,3.2,c]);S.nx=S.T+5+Math.random()*4}
  hud()}
function hud(){const T=S.T,n=Math.ceil(-T);
  if(n!==lastN){lastN=n;if(n>0){S.done=0;if(n<=10){NY.num(n);tick()}}else if(!S.done){S.done=1;if(T<2){boom(1.3);bells()}}}
  if(NY.scene)embers(S.dt);NY.phase(T<-10?'give':T<0?'count':'year');
  const l=S.logo;if(l){const el=$('sky'),h=cvs.clientHeight,R=l[2]*h/2,w=R*838/92;el.style.width=w+'px';el.style.transform=`translate(${(l[0]*.5+.5)*cvs.clientWidth-w*402/838}px,${(.5-l[1]*.5)*h-w*195/838}px)`;el.classList.toggle('on',!!l[3]&&T>0)}}
const clean=()=>({glow:0,sign:0,cta:0,demo:0,nd:1.1,done:0,extra:[],nx:18.5,lf:-9,ps:0,from:0,to:0,pm:1,vx:0,vy:0,lx:undefined,leaving:0});
/* embers off the button, and the spark's tail where the painting is too dark to show it */
const fx=$('fx'),g2=fx.getContext('2d');let EM=[],em=0;
function embers(dt){if(!S.play&&!S.force)return;const h=fx.clientWidth,v=fx.clientHeight,d=Math.min(2,devicePixelRatio||1),b=$('gift').getBoundingClientRect(),z=fx.getBoundingClientRect(),c=cvs.getBoundingClientRect();if(fx.width!==h*d|0||fx.height!==v*d|0){fx.width=h*d|0;fx.height=v*d|0}
  g2.setTransform(d,0,0,d,0,0);g2.clearRect(0,0,h,v);if(!b.width)return;const x=b.left-z.left,y=b.top-z.top;
  em+=dt*(S.hov||S.demo>0?70:16);while(em>1){em--;const side=Math.random(),top=Math.random()<.8;EM.push({x:x+side*b.width,y:y+(top?2:b.height-2),vx:(Math.random()-.5)*26,vy:-18-Math.random()*46,l:0,m:.7+Math.random()*1.1,s:1+Math.random()*1.6})}
  if(S.cta>.02&&S.cta<1&&S.T<0){const px=(S.px*.5+.5)*c.width+c.left-z.left,py=(.5-S.py*.5)*c.height+c.top-z.top;for(let i=0;i<4;i++)EM.push({x:px,y:py,vx:(Math.random()-.5)*70,vy:(Math.random()-.5)*70,l:0,m:.35+Math.random()*.6,s:1.2+Math.random()*2.2});const r=g2.createRadialGradient(px,py,0,px,py,54);r.addColorStop(0,'#fff4d8');r.addColorStop(.12,'#ffb43ccc');r.addColorStop(1,'#ff6a2800');g2.globalCompositeOperation='lighter';g2.fillStyle=r;g2.fillRect(px-54,py-54,108,108)}
  g2.globalCompositeOperation='lighter';g2.lineCap='round';EM=EM.filter(e=>(e.l+=dt)<e.m);if(EM.length>260)EM.splice(0,EM.length-260);
  for(const e of EM){e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=16*dt;const k=1-e.l/e.m;g2.strokeStyle=`rgba(255,${120+110*k|0},${50+90*k|0},${k*.9})`;g2.lineWidth=e.s*(.5+.5*k);g2.beginPath();g2.moveTo(e.x,e.y);g2.lineTo(e.x-e.vx*.09,e.y-e.vy*.09);g2.stroke()}}
for(const[n,v]of[['pointerenter',1],['pointerleave',0],['focus',1],['blur',0]])$('gift').addEventListener(n,()=>{S.hov=v;if(v&&S.T>9&&!calm&&S.T-(S.lf||-9)>1.6){S.lf=S.T;S.extra=S.extra.filter(s=>S.T-s[0]<6);S.extra.push([S.T+.5,Math.random()*30-15,48,13,1,3.2,Math.random()<.5?GOLD:PINK])}},{signal});   // in the new year, reaching for the button sends one up
/* plays midnight again; started before the real one, it would fade back to the countdown */
function leave(){S.leaving=1;cvs.style.opacity=0;later(()=>{sync();cvs.style.opacity=''},600)}
function replay(from=-6){Object.assign(S,clean(),{mode:'play',T:from,age:3});lastN=99;if(!S.play)toggle()}
/* match the real clock; anyone arriving after midnight walks in as the lights come on */
function sync(){const n=real();Object.assign(S,clean(),{mode:n<0?'real':'play',T:n<0?n:calm||!S.play?30:0,age:calm||!S.play?9:n<0?0:9});if((calm||!S.play)&&n>=0){S.glow=1;S.sign=.55}lastN=99;S.force=1}
const toggle=()=>{S.play=!S.play;NY.scene=S.play||S.mode==='play';tell()};
function frame(n){if(dead)return;const dt=Math.min(.05,(n-last)/1000||.016);
  if(!document.hidden&&S.seen){if(n-last>40&&last)slowF++;else slowF=Math.max(0,slowF-.5);if(slowF>20&&scale>.45){scale*=.8;slowF=0}if(S.play||S.force){S.force=0;step(dt);draw()}}last=n;raf=requestAnimationFrame(frame)}
/* ---- hands ---- */
const zone=root;zone.addEventListener('pointermove',e=>{S.touch=performance.now();const b=cvs.getBoundingClientRect();S.mx=clamp((e.clientX-b.left)/b.width*2-1,-1,1);S.my=clamp(1-(e.clientY-b.top)/b.height*2,-1,1);S.hand=2.5},{signal});
cvs.addEventListener('pointerdown',e=>{S.hand=2.5;const px=e.offsetX/cvs.clientWidth*2-1,py=1-e.offsetY/cvs.clientHeight*2;if(Math.hypot(px-K.at[0]-.04,(py-K.at[1]+.25)*.55)<.28){K.call=2.2;hopTo(2);flick(1.3);perk()}   // say hello
  S.gv+=e.offsetX<cvs.clientWidth/2?1.3:-1.3;if(S.T>4)S.extra.push([S.T+.05,((e.offsetX/cvs.clientWidth)-.6)*70,46,12,1,3,GOLD])},{signal});
/* ---- tilt ---- on a phone the light rolls the way you tip it. It works from gravity, so it holds
   steady with the phone upright, and "level" drifts to however you're holding it. */
let rest=null;
const onTilt=e=>{if(e.beta==null||e.gamma==null)return;if(tiltIs!=='on'){tiltIs='on';tell()}if(!S.play||performance.now()-(S.touch||-9e9)<1500)return;
  const r=Math.PI/180,b=e.beta*r,g=e.gamma*r,x=Math.cos(b)*Math.sin(g),y=-Math.sin(b),z=Math.cos(b)*Math.cos(g),a=(screen.orientation?.angle??window.orientation??0)*r;
  const X=x*Math.cos(a)-y*Math.sin(a),Y=x*Math.sin(a)+y*Math.cos(a),roll=Math.asin(clamp(X,-1,1))/r,pitch=Math.atan2(-Y,Math.hypot(z,X)*(Math.sign(z)||1))/r;
  if(!rest)rest=[roll,pitch];let dx=roll-rest[0],dy=(pitch-rest[1]+540)%360-180;rest[0]+=dx*.002;rest[1]+=dy*.002;
  S.mx=clamp(dx/20,-1,1)*.92;S.my=clamp(.12-dy/20,-.45,.9);if(Math.hypot(dx,dy)>2.5){S.hand=2.5;S.demo=0;S.nd=Math.max(S.nd,6)}};
const listen=()=>addEventListener('deviceorientation',onTilt,{signal});
const DO=window.DeviceOrientationEvent,touch=matchMedia('(pointer:coarse)').matches;
if(!calm&&touch&&DO){if(DO.requestPermission)tiltIs='ask';listen()}   // an iPhone sends nothing until its owner says yes
async function tilt(){let ok='denied';try{ok=await DO.requestPermission()}catch(e){}if(dead)return;if(tiltIs!=='on')tiltIs=ok==='granted'?'on':'none';tell()}
seen=new IntersectionObserver(e=>S.seen=e[e.length-1].isIntersecting,{threshold:.05});seen.observe(zone);
/* ---- sound, off until asked ---- */
let on=0;const tone=(f,a,d,t=0,type='sine')=>{const s=AC.createOscillator(),g=AC.createGain(),n=AC.currentTime+t;s.type=type;s.frequency.value=f;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(a,n+.008);g.gain.exponentialRampToValueAtTime(.0004,n+d);s.connect(g).connect(AC.destination);s.start(n);s.stop(n+d)};
const tick=()=>on&&(tone(1900,.03,.05),tone(950,.02,.07)),bells=()=>{if(on)for(let i=0;i<12;i++)[[.5,.05,6],[1,.08,4.5],[1.19,.045,3.5],[1.5,.03,3],[2,.04,2.2]].forEach(([r,a,d])=>tone(294*r,a,d,i*1.15))};
function boom(v){if(!on)return;const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.frequency.setValueAtTime(92,t);o.frequency.exponentialRampToValueAtTime(34,t+.35);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.2*v,t+.012);g.gain.exponentialRampToValueAtTime(.0004,t+.9);o.connect(g).connect(AC.destination);o.start(t);o.stop(t+1)}
const toggleSound=()=>{AC=AC||new(window.AudioContext||window.webkitAudioContext)();on=!on;on?AC.resume():AC.suspend();tell()};
// the words, the clock and the buttons never wait for the painting
load().then(()=>{if(dead)return;sync();S.dt=.016;step(0);draw();NY.scene=S.play;opts.onReady();tell();raf=requestAnimationFrame(frame)})
  .catch(e=>{if(dead)return;console.error(e);destroy();opts.onFail()});
// the browser took the graphics away (a sleeping phone, a driver reset): fall back to the still painting
cvs.addEventListener('webglcontextlost',()=>{if(dead)return;destroy();opts.onFail()},{signal});
function destroy(){if(dead)return;dead=true;ac.abort();cancelAnimationFrame(raf);timers.forEach(clearTimeout);seen&&seen.disconnect();if(AC)AC.close().catch(()=>{});gl.getExtension('WEBGL_lose_context')?.loseContext()}
return{sync,replay,toggle,toggleSound,tilt,destroy};
}
