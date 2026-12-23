import{C as e,D as t,F as n,H as r,K as i,L as a,M as o,O as s,P as c,R as l,S as u,T as d,W as ee,_ as te,b as ne,f,i as re,k as ie,m as ae,o as oe,q as se,r as ce,t as le,u as ue,w as de,x as p,z as fe}from"./GLTFLoader-BoxQsuJp.js";import{a as m,i as pe,n as h,o as me,r as g,s as he}from"./index-DnVkt_xr.js";var ge=`
varying vec3 P,N;
void main(){
 vec4 local=vec4(position,1.);
 vec3 normalLocal=normal;
 #ifdef USE_INSTANCING
   local=instanceMatrix*local;
   normalLocal=normalize(mat3(instanceMatrix)*normalLocal);
 #endif
 vec4 world=modelMatrix*local;
 P=world.xyz;
 N=normalize((vec4(normalMatrix*normalLocal,0.)*viewMatrix).xyz);
 gl_Position=projectionMatrix * viewMatrix * world;
}`,_=`
varying vec3 P,N;
uniform float time,travel;
uniform sampler2D photo;
// One survey pixel of lateral parallax is 4 cm at the clock house.
// Release the opening still before the buildings can separate from it.
float depart(){return smoothstep(0.,.004,travel);}
vec2 surveyPlane(vec3 dir){
 return vec2(900.,552.)+1250.*vec2(dir.x,-dir.y)/max(.0001,-dir.z);
}
vec2 raster(vec2 xy){return vec2(xy.x/1860.,1.-xy.y/846.);}
float visibility(vec2 st){
 vec2 dist=min(st,1.-st);
 return smoothstep(0.,.026,min(dist.x,dist.y));
}
uniform sampler2D grain;
float noiseAt(vec2 p){ return texture2D(grain,p/256.).r; }
float swell(float x) {
 return .5+.31*sin(time*.49-x*.105)+.19*sin(time*.89+x*.17);
}
float band(float x, float w) {return exp(-x*x/(w*w));}
`,_e=_+`
uniform sampler2D alps;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 p3+=dot(p3,p3.yzx+19.19);
 return fract((p3.x+p3.y)*p3.z);
}
float stars(vec2 uv){
 vec2 p=floor(uv);
 float id=hash(p);
 vec2 f=fract(uv)-.1-.8*vec2(hash(p+29.),hash(p+13.));
 return smoothstep(.92,1.,id)*exp(-dot(f,f)*150.)*(.67+.3*sin(time*1.7+id*722.));
}
vec3 curtain(float a, float h, float phase){
 float x=a*3.+phase, t=time*.176;
 float u=x+.27*sin(3.*x+t)+.19*sin(1.8*x-t*1.6)+.057*sin(9.*x+t*1.88);
 float edge=.38+.103*sin(u*1.97-t*.7)+.032*sin(u*5.3+t)+.016*sin(10.*u-t)+.048*phase;
 float alt=h-edge;
 float wave=swell(12.*a+6.*phase);
 float f=u+.14*alt-.19*t;
 float rays=.32+.42*noiseAt(vec2(f*31.,3.+t))+.29*noiseAt(vec2(f*123.,t));
 float body=band(min(0.,alt),.021)*exp(-max(0.,alt)*12.);
 float foot=band(alt,.012)*.25;
 float haze=band(alt,.145)*.105;
 vec3 tint=mix(vec3(.045,.98,.57),vec3(.045,.67,.88),.4+.37*sin(u+t));
 tint=mix(tint,vec3(.58,.21,.81),smoothstep(.048,.24,alt));
 return (tint*(body+foot)*rays+haze*vec3(.19,.66,.74))*(.23+wave);
}
void main(){
 vec3 D=normalize(P-cameraPosition);
 float a=atan(D.x,-D.z);
 float h=asin(D.y);
 vec2 uv=vec2(a,h);
 vec3 color=mix(vec3(.002,.009,.04),vec3(.045,.18,.305),exp(-max(0.,h-.09)*5.4));
 color+=.036*noiseAt(uv*25.);
 color+=vec3(.82,.92,1.)*(stars(uv*109.)+.58*stars(uv*184.));
 color+=curtain(a,h,0.)+.41*curtain(a,h,2.2);
 vec3 disk=D-normalize(vec3(-.39,.342,-1.));
 float moon=length(disk);
 float crater=.56+.39*noiseAt(disk.xy*183.)+.11*noiseAt(disk.xy*786.);
 color+=vec3(.78,.87,1.)*(crater*(1.-smoothstep(.014,.015,moon))+.23*exp(-moon*23.));
 // A clean background plate fills sight lines uncovered around the clock house.
 vec2 st=raster(surveyPlane(D));
 vec3 opening=texture2D(photo,st).rgb;
 // Continue the range behind the lateral views with an angular wrap.
 float ax=abs(a);
 float extended=tan(min(.59,ax))+max(0.,ax-.59)*1.11;
 vec2 vista=raster(vec2(900.+1250.*sign(a)*extended,
     552.-1250.*tan(clamp(h,-.6,.92))/cos(min(ax,.59))));
 vista.x=1.-abs(mod(vista.x,2.)-1.);
 vec3 mountains=texture2D(alps,vista).rgb;

 float ridge=smoothstep(.51,.85,vista.y);

 vec3 night=mountains*(.88+.14*swell(D.x*52.));
 night+=ridge*(.85*curtain(a,h,0.)+.44*curtain(a,h,2.2));
 color=mix(color,night,1.-smoothstep(.92,1.03,vista.y));
 color=mix(opening,color,depart());
 gl_FragColor=vec4(color,1.);
}`,ve=_+`
uniform sampler2D entrance,interiors;
uniform float house;
// Architectural anchors on the clock, sill, portico and door. The high
// resolution plate supplies only the front elevations, never the sky.
vec2 doorway(vec2 q) {
 float y=q.y;
 float b=smoothstep(480.,543.,y);
 float x0=mix(895.,899.,b);
 float dx=q.x-x0;
 float breadth=mix(4.18,4.46,b);
 float y0=y<418. ? 422.+(y-418.)*4.08 :
          y<507.? 422.+(y-418.)*4.025 :
          y<531.? 780.+(y-507.)*4.17 :
          880.+(y-531.)*5.5;
 return vec2(627.+dx*breadth,1254.-y0)/1254.;
}
vec3 survey(vec2 xy){
 return texture2D(photo, vec2(xy.x/1860.,1.-xy.y/846.)).rgb;
}
uniform sampler2D wood_planks_diff,wood_planks_nor_gl,snow_02_diff,snow_02_nor_gl,snow_floor_diff,occluders;
uniform float wood,powder,painted;
uniform sampler2D cranberry,cranberry_nrg,lane,lane_nrg,straw,straw_nrg;
uniform mat4 shadow;
float shade(vec3 n){
 vec3 shadowPos=(shadow*vec4(P+n*.048,1.)).xyz*.5+.5;
 if(any(greaterThan(abs(shadowPos.xy-.5),vec2(.498))))return 1.;
 float value=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    value+=step(shadowPos.z-.00036,texture2D(occluders,shadowPos.xy+vec2(float(i),float(j))*.00061).r);
 }
 return .48+.52*value/9.;
}
uniform vec3 base,fire;
uniform float terrain,glass,peak,metal;
float pool(vec2 v){return 1./(1.+dot(v,v));}
void main(){
 if(travel<.00001){
   gl_FragColor=vec4(texture2D(photo,raster(surveyPlane(P-vec3(0.,1.6,50.)))).rgb,1.);
   return;
 }
 vec3 n=normalize(N);
 vec3 V=normalize(cameraPosition-P);
 vec2 p=P.xz;
 vec2 uv=p*abs(n.y)+P.xy*abs(n.z)+P.zy*abs(n.x);
 float d=distance(cameraPosition,P);
 vec2 grainUV=vec2(P.y,P.x+P.z)*vec2(.32,.443);
 if(abs(n.y)>.78)grainUV=p*.38;
 vec2 iceUV=p*vec2(.237,.24)+.032*noiseAt(p*.44);
 vec2 reliefMap=vec2(0.);
 float cover=1.;
 vec2 boardUV=vec2(P.x+P.z,P.y)*vec2(.371,.285);
 vec2 trackUV=vec2(.5+P.x*.097,-P.z*.137);
 vec2 stallUV=p*.37;
 float mixYard=(1.-smoothstep(.53,1.04,length((p-vec2(8.,36.))*vec2(.219,.193))+.21*(noiseAt(p*2.)-.5)));
 vec3 woodField=vec3(.5);
 vec3 wet=vec3(.5);
 vec3 yardField=vec3(.5);
 if(painted>.5){
    woodField=texture2D(cranberry_nrg,boardUV).rgb;
    n=normalize(n+vec3(woodField.r-.5,woodField.g-.5,woodField.r-.5)*.85);
 }else if(wood>.5){
    reliefMap=texture2D(wood_planks_nor_gl,grainUV).rg-.5;
    n=normalize(n+vec3(reliefMap.y,reliefMap.x,reliefMap.y)*1.75);
 }else if(powder+terrain>.5){
    reliefMap=texture2D(snow_02_nor_gl,iceUV).rg-.5;
    cover=texture2D(snow_02_diff,iceUV).r;
    if(terrain>.5){
      wet=texture2D(lane_nrg,trackUV).rgb;
      yardField=texture2D(straw_nrg,stallUV).rgb;
      reliefMap=mix(reliefMap,wet.rg-.5,1.-smoothstep(3.9,5.1,abs(P.x)));
      reliefMap=mix(reliefMap,yardField.rg-.5,mixYard);
    }
    n=normalize(n+vec3(reliefMap.x,0.,reliefMap.y)*1.42);
 }
 float wave=swell(P.x-.17*P.z);
 vec3 polar=mix(vec3(.14,.24,.52),vec3(.035,.82,.59),wave);
 float g=noiseAt(uv*10.);
 float broad=noiseAt(uv*1.62);
 float fine=noiseAt(uv*49.);
 float ao=smoothstep(-.1,1.55,P.y);
 vec3 key=vec3(.32,.48,.77)*(.2+.44*max(0.,dot(n,normalize(vec3(-.58,.71,.52)))));
 vec3 light=key+(.12+.46*wave)*polar*max(0.,.54+.46*n.y);
 vec2 rel=vec2(abs(p.x)-mix(4.65,2.81,smoothstep(12.,42.,p.y)),p.y-clamp(floor((p.y-4.)/4.)*4.+6.,6.,42.));
 float lamps=pool(rel*1.73);
 float porch=pool(vec2(p.x*.5,(p.y-3.)*.68));
 float apron=pool(vec2((p.x-24.)*.215,p.y*.23));
 float stable=pool(vec2((p.x-8.)*.39,(p.y-36.)*.39));
 float windows=band(P.z-1.7,2.5)*(1.-smoothstep(11.,13.,abs(P.x)))*(.5+.5*pow(abs(sin(P.x*1.53)),2.));
 float yard=pool((p-vec2(8.,36.))*.48);
 float glow=porch+apron+stable+.54*windows+.38*yard;
 vec3 amber=vec3(1.,.52,.18);
 light+=amber*(.105+.8*glow+.49*yard+.22*lamps);
 light+=amber*.25*exp(-abs(P.z-1.)*.37)*step(abs(P.x),12.4);
 vec3 color=base*light*(.7+.3*ao)*(.6+.3*g+.25*broad+.14*fine);
 if(terrain>.5){
    float track=1.-smoothstep(4.56,5.34,abs(p.x)+.45*broad);
    float streak=noiseAt(p*vec2(24.,.72));
    // Staggered impressions leading from the stable crossing to the steps.
    float stepId=floor(P.z/.57);
    float stepX=1.18+.18*sin(.39*stepId)+.16*cos(stepId*3.14159);
    vec2 boot=vec2(P.x-stepX,mod(P.z,.57)-.285);
    float sole=band(boot.x,.094)*band(boot.y,.176)*step(P.z,24.2)*step(4.,P.z);
    float treadMark=sole*(.7+.3*cos(boot.y*114.));
    float compression=band(abs(p.x)-1.47,.15)+band(abs(p.x)-2.8,.16);
    float packed=1.-track*(.09+.19*streak+.12*compression);
    
    vec3 tread=texture2D(lane,trackUV).rgb;
    packed*=mix(1.,clamp(.99+(tread.r-.671)*1.92,.35,1.44),track);
    float compressed=texture2D(snow_floor_diff,p*vec2(.63,.22)).r;
    float grime=smoothstep(.44,.79,broad+g*.3)*band(abs(P.x)-5.47,.78);
    packed*=mix(.61+.55*cover,.44+1.38*compressed,.87*grime+.34*track);
    packed*=1.-.37*grime-.68*treadMark;
    float relief=(.69+.28*noiseAt(uv*.63)+.13*g+.11*fine);
    float shadows=1.-.52*exp(-abs(p.y-1.)*.72)*step(abs(p.x),12.)-.46*pool((p-vec2(-24.,9.))*.22)-.5*pool((p-vec2(8.,36.))*.24);
    vec3 normal=normalize(n+vec3(.11*(g-.5),0.,.15*(fine-.5)));
    vec3 R=reflect(-V,normal);
    vec3 reflection=polar*(.08+.29*wave)*track*band(R.y-.35,.18)*(.22+.78*streak);
    shadows*=1.-.77*pool((p-vec2(13.,20.36))*vec2(1.54,2.36))-.67*pool((p-vec2(13.48,22.18))*vec2(1.68,2.42));
    shadows*=1.-.55*pool((p-vec2(-14.,25.))*.19);
    color=base*key*1.08+polar*(.038+.215*wave);
    color+=amber*(1.04*lamps+.73*glow+.29*pool(vec2(rel.x*2.4,rel.y*.68))*(.35+streak));
    color=color*shadows*packed*relief+reflection*(1.62-wet.b);
    float glossy=track*(1.-wet.b)*band(R.y-.13,.16);
    color+=glossy*vec3(.98,.55,.26)*(.13+.29*streak)*band(R.x,.23);
    vec3 yardColor=texture2D(straw,stallUV).rgb;
    color=mix(color,yardColor*(light+amber*.35)*shadows*(1.23-.38*yardField.b),mixYard);
    color+=vec3(.6,.9,1.)*smoothstep(.97,1.,fine)*smoothstep(.82,.94,g);
 }else if(peak>.5){
    float rock=smoothstep(.52,.89,n.y+.48*(broad-.5)+.2*(g-.5));
    vec3 cliff=survey(vec2(1170.+157.*sin(uv.x*.101),281.+61.*sin(uv.y*.144)));
    color=light*mix(.09,.52,rock)*(.57+.48*g)+cliff*.47;
 }else{
    color+=metal*(vec3(.84,.56,.23)*pow(max(0.,reflect(-V,n).y),4.)+.07);
    if(P.z<.61 && P.z>-15. && abs(P.x-24.)<8.24 && P.y<.058){
       float shade=band(P.x-22.56,3.2)*band(P.z+6.3,1.37);
       color+=amber*(.1+.27*band(abs(P.x-24.)-2.27,.44)*noiseAt(p*vec2(.52,23.)));
       color*=1.-.96*shade;
    }
    vec3 lit=fire*(.91+.09*sin(2.4*time+P.x))*vec3(.99,.87,.72);
    if (glass>.5){
      float stripes=noiseAt(vec2(P.x*5.,P.y*.95));
      float silhouette=smoothstep(.52,.96,stripes)*(.3+.7*g);
      vec2 interior=vec2(1020.+18.*sin(P.x*1.87+P.z*1.44+V.x*.23),546.+17.*sin(1.47*P.y+V.y*.14));
      vec3 warmth=survey(interior);
      lit=mix(lit*(.69+.28*broad-.52*silhouette),warmth,.52);
      // Look through the panes at a recessed workroom. The offset follows
      // the eye position so the mullions slide across the near objects.
      if (abs(P.x)<12.5 && P.z>-.7 && P.z<1.7 && P.y<6.5){
         float side=sign(P.x);
         float horiz=abs(P.x)-.67*side*V.x;
         float shelf=clamp((horiz-1.3)/11.,0.,1.);
         vec2 dim=vec2(mix(692.,1210.,side<0.?1.-shelf:shelf),
          clamp(1050.-P.y*77.+19.*V.y,638.,1050.));
         vec3 room=texture2D(interiors,vec2(dim.x/1254.,1.-dim.y/1254.)).rgb;
         color*=.06;lit=lit*.15+room*vec3(1.27,.96,.69)+vec3(.055,.015,.008);
      }
      if(P.z<-13. && abs(P.x-24.)<6.){
         vec2 rear=vec2(.126+(P.x-24.-V.x*.9)*.009,.857+P.y*.013);
         lit=lit*.046+texture2D(interiors,rear).rgb*.91;
      }
      float lowerRim=band(P.y-.91,.185)+band(P.y-3.66,.116);
      float frost=smoothstep(.52,.93,fine*.43+g*.29+lowerRim*.51);
      lit=mix(lit,vec3(.68,.81,.85),frost*.61);
      lit+=vec3(.13,.072,.026)*pow(1.-abs(dot(V,n)),2.);
    }
    if(P.x>19. && P.x<26. && P.z<-4. && P.z>-9. && P.y>.069){
       vec3 reflected=reflect(-V,n);
       vec2 bay=vec2(.5+atan(reflected.x,reflected.z)*.153,.934+.063*reflected.y);
       vec3 env=texture2D(interiors,bay).rgb;
       float scratch=texture2D(snow_floor_diff,uv*1.6).r;
       color*=.54+.65*scratch;
       color+=env*(.57*metal+.31*smoothstep(.19,.81,reflected.y));
       color+=pow(max(0.,dot(reflected,normalize(vec3(-.29,.75,.44)))),32.)*amber;
    }
    if(max(fire.r,fire.g)<.001 && P.y<4. && P.y>.52 && abs(n.y)<.5){
       color*=.76+.42*noiseAt(uv*vec2(57.,1.5));
    }
    if(painted>.5){
       vec3 cladding=texture2D(cranberry,boardUV).rgb;
       float cavity=1.-smoothstep(.13,.34,cladding.r);
       color=mix(color,cladding*light*(1.24-.31*cavity),.89);
       vec3 glint=reflect(-V,n);
       color+=pow(max(0.,dot(glint,normalize(vec3(.26,.71,.64)))),21.)*(1.-woodField.b)*polar*.36;
       color+=polar*.16*(1.-smoothstep(.24,.61,P.y+fine*.24));
    }else if(wood>.5){
       vec3 plank=texture2D(wood_planks_diff,grainUV).rgb;
       float split=1.-smoothstep(.08,.27,plank.g);
       float salt=(1.-smoothstep(.02,.3,P.y+.13*(broad-.5)));
       float abrasion=smoothstep(.52,.83,.64*plank.r+.5*fine+.12*(1.-ao));
       color*=clamp(.12+plank.g*2.9,.26,1.8);
       color=mix(color,plank*light*(1.-.51*split),abrasion*.58);
       color+=salt*polar*vec3(.12,.19,.24);
    }
    if(powder>.5)color*=.28+.99*cover;
    color+=lit;
 }
 if(peak<.5 && fire.r<.01)color*=shade(n);
 color=mix(color,vec3(.046,.113,.208),.77*smoothstep(31.,182.,d));
 // Camera mapping lives on world-space triangles. When their angle changes,
 // reveal lit materials on faces hidden from the original projector.
 vec3 ray=P-vec3(0.,1.6,50.);
 vec2 q=surveyPlane(ray);
 vec2 st=raster(q);
 vec3 plate=texture2D(photo,st).rgb;
 float front=smoothstep(.04,.46,dot(normalize(N),-normalize(ray)));
 float facing=clamp(dot(V,-normalize(ray)),0.,1.);
 float weight=.78*front*smoothstep(.64,.98,facing);
 if(terrain>.5){
   float path=1.-smoothstep(2.1,3.2,abs(P.x));
   weight=(.15+.56*path)*smoothstep(.54,.96,facing);
   color*=vec3(.84,.75,.89);
 }
 if(P.z>26.)weight*=.43;
 // Hidden snow, trees and distant cabins must never inherit foreground buildings.
 if(P.z<-10. || (terrain>.5 && q.y<596.))weight=0.;
 if(house>.5){
   float facade=step(.0,P.z+.63)*smoothstep(.08,.76,N.z);
   float gable=1.-smoothstep(139.,151.,abs(q.x-895.));
   float triangle=smoothstep(326.,348.,q.y-.96*abs(q.x-898.));
   float detail=facade*gable*triangle*(1.-smoothstep(583.,596.,q.y))*smoothstep(.18,.84,travel);
   vec2 mapped=doorway(q);
   vec3 hd=texture2D(entrance,mapped).rgb;
   if(P.z>1.5 && q.y>535. && q.y<570.) detail=0.;
   if(abs(q.x-895.)<25. && length(q-vec2(895.,418.))<23.5){
     hd=texture2D(entrance,vec2(627.,832.)/1254.+(q-vec2(895.,418.))*vec2(4.58,-4.58)/1254.).rgb;
   }
   plate=mix(plate,hd,detail);
   float surround=smoothstep(138.,180.,abs(q.x-895.));
   weight=max(weight,facade*.94)*(1.-.52*surround);
   if(q.y>507. && q.y<587. && abs(q.x-900.)<49. && P.z<1.5)weight=max(weight,facade*.98);
   // Keep the little wreaths and brass ornaments dimensional at oblique angles.
   if(P.z>.55 && P.z<.8 && abs(q.x-898.)<21. && q.y>545. && q.y<566.){
     weight=0.;
     color+=metal*vec3(.72,.37,.06)+vec3(.03,.12,.04)*g;
   }
   // Keep the porch in relief. The source photos also contain a roof,
   // truss and two lamps. End the projection at their architectural seams.
   float span=abs(q.x-899.);
   float roofline=484.+span*.52;
   if(span<74. && q.y>roofline-3. && q.y<531.){
      float under=smoothstep(roofline-3.,roofline,q.y)*(1.-smoothstep(524.,531.,q.y));
      // Continue the upper window panes behind the ridge down to the lintel.
      vec3 pane=texture2D(entrance,doorway(vec2(q.x,481.-abs(q.y-481.)*.42))).rgb;
      plate=mix(plate,pane,under);
      weight*=1.-under*smoothstep(500.,508.,q.y);
   }
   if(P.z>1.46 && q.y>480.){
      weight=0.;
      color+=vec3(.21,.094,.029)*band(abs(P.x)-1.45,.51)*band(P.y-1.65,.85);
      if(fire.r>.5)color*=vec3(.59,.49,.42)*(.77+.28*g);
   }
   if(P.z>.76 && span<74. && powder>.5 && q.y>480.){
      float rim=band(q.y-495.-.51*abs(q.x-905.)+1.7*broad,3.2);
      color=vec3(.38,.47,.62)*(.55+.39*cover+.38*broad+.24*fine);
      color+=vec3(.33,.225,.124)*(rim+band(P.y-1.,1.3));
      color+=.12*polar*wave;
      weight=0.;
   }
   if(P.z>1. && abs(N.z)<.28)weight=0.;
 }
 if(P.z < -4. && P.x>18. && P.y<4.1)weight*=.04;
 float valid=visibility(st)*step(.1,-ray.z);
 weight=valid*weight;
 vec3 result=mix(color,plate,weight);
 result+=vec3(.01,.06,.044)*wave*max(n.y,0.)*(1.-glass);
 gl_FragColor=vec4(mix(plate,result,depart()),1.);
}`,{clamp:v,lerp:y,degToRad:b}=u,x=(...e)=>new i(...e);async function ye(e,t){let n=h(e),r;if(n.startsWith(`data:`)){let e=atob(n.slice(n.indexOf(`,`)+1)),t=new Uint8Array(e.length);for(let n=0;n<e.length;n++)t[n]=e.charCodeAt(n);r=t.buffer}else{let i=await fetch(n,{signal:t});if(!i.ok)throw Error(e);r=await i.arrayBuffer()}return(await new le().parseAsync(r,``)).scene}function be(e){e.traverse(e=>{e.geometry?.dispose(),e.material?.dispose()})}function xe(){let e=17,t=new Uint8Array(65536);for(let n=0;n<t.length;n++)e=Math.imul(e,1664525)+0x3c6ef35f>>>0,t[n]=e>>>24;let r=new ue(t,256,256,c);return r.magFilter=ne,r.minFilter=p,r.generateMipmaps=!0,r.wrapS=r.wrapT=n,r.needsUpdate=!0,r}function S(i,c,u,ne,le){let ue=new AbortController,p=ue.signal,_=!!document.querySelector(`.app.reduce-motion`),S;try{if(!window.WebGL2RenderingContext)throw Error(`3D unavailable`);S=new ce({canvas:i,antialias:!0,alpha:!1,powerPreference:`high-performance`})}catch{u(`error`);return}let C=new a,w=new ie(53,1,.1,630),T={value:0},Se={value:xe()},E={value:0},Ce=new r,we=[];function Te(e){let t={value:null};return we.push(Ce.loadAsync(h(e)).then(e=>{p.aborted?e.dispose():t.value=e})),t}let Ee=Te(`pole.webp`),De=Te(`entrance.webp`),Oe=Te(`alps.webp`),D=new de(new fe(447,40,24),new l({vertexShader:ge,fragmentShader:_e,uniforms:{time:T,grain:Se,travel:E,photo:Ee,alps:Oe},side:1,depthWrite:!1}));D.renderOrder=2,C.add(D);let ke={value:new r().load(h(`workshop.webp`),()=>{z=!0})},O={};for(let e of[`cranberry`,`cranberry_nrg`,`lane`,`lane_nrg`,`straw`,`straw_nrg`,`wood_planks_diff`,`wood_planks_nor_gl`,`snow_02_diff`,`snow_02_nor_gl`,`snow_floor_diff`]){let t=new r().load(h(e+`.jpg`),()=>{z=!0});t.wrapS=t.wrapT=n,t.anisotropy=4,O[e]={value:t}}let k=new se(2048,2048,{depthTexture:new f(2048,2048,ee)}),A=new s(-42,42,42,-42,1,185);A.position.set(-47,69,48),A.lookAt(0,0,10),A.updateMatrixWorld();let Ae={value:new e().multiplyMatrices(A.projectionMatrix,A.matrixWorldInverse)};function je(e){let t=e.attributes.position,n=e.index.array,r=[],i=e=>t.getZ(e)>2.03&&Math.abs(t.getX(e))<1.61&&t.getY(e)>1.35&&t.getY(e)<2.02;for(let e=0;e<n.length;e+=3){let t=n[e],a=n[e+1],o=n[e+2];i(t)&&i(a)&&i(o)||r.push(t,a,o)}r.length!==n.length&&e.setIndex(r)}let j=new Map;function Me(e){e.traverse(e=>{if(!e.isMesh)return;let t=e.material,n=e.name.startsWith(`Peaks`);e.name.startsWith(`01`)&&/lamp|brass|larch/i.test(t.name)&&je(e.geometry);let r=t.uuid+n+e.name.startsWith(`01`);if(!j.has(r)){let i=t.color.clone().convertLinearToSRGB(),a=t.emissive.clone().convertLinearToSRGB().multiplyScalar(Math.min(1.72,Math.sqrt(t.emissiveIntensity)));j.set(r,new l({vertexShader:ge,fragmentShader:ve,uniforms:{time:T,grain:Se,photo:Ee,entrance:De,travel:E,house:{value:+e.name.startsWith(`01`)},...O,interiors:ke,shadow:Ae,occluders:{value:k.depthTexture},wood:{value:+/larch|cedar|oxide|frame|paint|timber|bark/i.test(t.name)},painted:{value:+/oxide|cedar/i.test(t.name)},powder:{value:+/snow/i.test(t.name)},base:{value:i},fire:{value:a},peak:{value:+n},terrain:{value:+(t.name===`Runway`)},glass:{value:+/window/i.test(t.name)},metal:{value:t.metalness}}})),t.dispose()}e.material=j.get(r)}),C.add(e)}let M=[],Ne=[];for(let[e,t,n]of[[613,739,694],[687,692,667],[708,669,642],[744,643,626],[760,633,619],[771,621,610],[779,614,603],[783,608,600],[1399,802,744],[1180,725,688],[1080,674,648],[1016,644,625],[986,629,616],[970,620,612],[962,614,606],[956,607,601]])M.push(...m(e,n,50-2e3/(t-552)),1.14,.96);for(let e of[863,935])M.push(...m(e,545,.68),2.1,.8);M.push(...m(200,96,7),3,-1,...m(895,418,.34),4,.34);for(let e of[-1,1]){for(let t=0;t<24;t++)M.push(...m(898+e*t*7,346+t*6.54,.61),1.14,.36);for(let t=0;t<9;t++)M.push(...m(905+e*t*6.57,501+t*3.35,2.43),.76,.38);for(let t of[-6,-8.7,-11.4])M.push(22.55+e*1.85,4.68,t,3.68,.87)}for(let e=0;e<9;e++)M.push(-24.08+Math.cos(e*.698)*2.72,10.3,7+Math.sin(e*.698)*2.72,3,.43);for(let e=0;e<28;e++)M.push(...m(705,369,-3.25),e/28,3);for(let e=0;e<4200;e++)Ne.push(Math.random()*96-48,Math.random()*37,Math.random()*80-20,Math.random()*.062+.034,2);let N=new oe,P=[...M,...Ne],Pe=[],Fe=[];for(let e=0;e<P.length;e+=5)Pe.push(...P.slice(e,e+3)),Fe.push(...P.slice(e+3,e+5));N.setAttribute(`position`,new ae(Pe,3)),N.setAttribute(`detail`,new ae(Fe,2));let Ie={value:900},F={value:0},I=new o(N,new l({uniforms:{time:T,wind:F,pixelScale:Ie,travel:E},transparent:!0,depthWrite:!1,blending:2,vertexShader:`attribute vec2 detail;uniform float time,pixelScale,wind,travel;
   varying vec3 tint;
   void main(){
     vec3 p=position;
     float size=detail.x;
     if(detail.y>2.5){
       float life=fract(time*.083+size);
       float puff=life*life;
       p.y+=life*6.2;
       p.x-=puff*3.3+sin(10.*life-time*.6)*.34*life;
       tint=vec3(.44,.55,.68)*sin(life*3.14)*.16;
       size=1.4+life*4.;
     }else if(detail.y>1.5){
        p.y=mod(p.y-time*(.6+detail.x*12.),37.);
        p.x=mod(p.x+48.+.54*sin(time+position.z)+time*(.34+wind*2.),96.)-48.;
        tint=vec3(.61,.83,.99)*(.31+wind*.34);
     }else if(detail.y<0.) tint=vec3(1.,.105,.026)*(.3+pow(max(0.,cos(time*3.7)),8.));
     else tint=vec3(1.,.49,.13)*detail.y*(.84+.14*sin(time*2.1+p.z));
     tint*=smoothstep(0.,.18,travel);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     if(detail.y<1.5)eye.xyz*=max(.72,1.-.31/max(.1,-eye.z));
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(size*pixelScale/-eye.z,1.,detail.y==2.?9.:325.);
   }`,fragmentShader:`varying vec3 tint;void main(){
     float r=2.*length(gl_PointCoord-.5);
     gl_FragColor=vec4(tint,max(0.,1.-r)*(.51*exp(-3.4*r)+.85*exp(-14.*r)));
   }`}));I.frustumCulled=!1,C.add(I);let L,Le=0,R=!0,Re=!1,z=!0,B=!1,V,H,U=0,W=0,G=0,K=1,q=null,J=x(),Y=x(),X=x(),Z=53,Q=0,$=0,ze=x(...he),Be=new ResizeObserver(()=>R=!0);Be.observe(i);function Ve(e,t=!1){let n=g[e];q=t||_||!B?null:{start:performance.now(),from:w.position.clone(),at:X.clone(),fov:Z,sx:Q,sy:$,duration:e+U===2&&e!==U?5550:2350,arch:e===U||[0,2,6].includes(e)&&[0,2,6].includes(U)?0:Math.min(12,w.position.distanceTo(x(...n.from))*.36)},U=e,W=G=0,K=1,z=!0}c.current={go:Ve,move(e,t){W=v(W-e/Math.max(360,V)*2,-b(g[U].arc),b(g[U].arc)),G=v(G+t/Math.max(300,H)*1.3,-.58,.83),z=!0},zoom(e){K=v(K*e,.68,3.3),z=!0},pause(e){Re=e,z=!0},setWeather(e){F.value=+e,z=!0}};function He(e){if(L=requestAnimationFrame(He),Re&&B||!R&&!z&&!q&&(_||e-Le<33))return;if(R){if(V=i.clientWidth,H=i.clientHeight,!V||!H)return;S.setPixelRatio(Math.min(devicePixelRatio,1.6,1720/V,1330/H)),S.setSize(V,H,!1),w.aspect=V/H,R=!1}Le=e,z=!1;let t=g[U];J.set(...t.focus);let n=x(...t.from).sub(J),r=n.length(),a=v(r/K,t.near,r*1.26),o=Math.atan2(n.x,n.z)+W,s=v(Math.asin(n.y/r)+G,-1.18,1.25);Y.set(Math.sin(o)*Math.cos(s),Math.sin(s),Math.cos(o)*Math.cos(s)).multiplyScalar(a).add(J),Y.y=Math.max(1.14,Y.y);let c=pe(V,H,ne),l=v(Y.distanceTo(ze)/17,0,1),d=U===0?1-l*l*(3-2*l):0,ee=c.sx*d,te=c.sy*d;Q=ee,$=te;let f=y(2*Math.atan(Math.tan(b(t.fov*.5))*Math.min(1.47,Math.max(1,1.97/w.aspect))*r/(a*K))*180/Math.PI,c.fov,d);if(X.copy(J),w.position.copy(Y),Z=f,q){let t=v((e-q.start)/q.duration,0,1),n=t*t*(3-2*t);w.position.lerpVectors(q.from,Y,n),w.position.y+=Math.sin(n*Math.PI)*q.arch,X.lerpVectors(q.at,J,n),Z=y(q.fov,f,n),Q=y(q.sx,ee,n),$=y(q.sy,te,n),t===1&&(q=null)}me(w,Z,Q,$),E.value=v(w.position.distanceTo(ze)/38,0,1),le.style.opacity=String(1-v(E.value*7,0,1)),w.lookAt(X),D.position.copy(w.position),Ie.value=i.height*w.projectionMatrix.elements[5]*.5,T.value=_?4:e*.001,N.setDrawRange(0,M.length/5+(F.value?4200:1480)),S.render(C,w),B||(B=!0,u(`ready`))}function Ue(){cancelAnimationFrame(L),u(`error`)}return i.addEventListener(`webglcontextlost`,Ue),Promise.all([ye(`approach.glb`,p),ye(`sleigh.glb`,p),...we]).then(([e,n])=>{if(p.aborted){be(e),be(n);return}let r;e.traverse(e=>{e.name.startsWith(`Forest_line`)&&(r||=e,e.position.x>14&&e.position.x<35&&(e.position.z=Math.min(e.position.z,-22)))}),r&&r.traverse(n=>{if(!n.isMesh)return;let r=new te(n.geometry,n.material,56),i=new t;for(let e=0;e<56;e++){let t=e*2.4,n=e%2?1:-1,a=1.6+.84*Math.sin(e*19.2),o=-22+2.92*Math.floor(e/2),s=n>0&&o<3?44:n<0&&Math.abs(o-7)<8?39:33;i.position.set(n*(s+8*Math.sin(t)),-.08,o),i.scale.set(a,a*1.19,a),i.rotation.y=t,i.updateMatrix(),r.setMatrixAt(e,i.matrix)}e.add(r)}),Me(e);let i=new re().setFromObject(n),a=5.42/i.getSize(x()).x,o=i.getCenter(x());n.scale.multiplyScalar(a),n.position.set(22.56-o.x*a,.074-i.min.y*a,-6.3-o.z*a),Me(n),D.visible=I.visible=!1;let s=new d;C.overrideMaterial=s,S.setRenderTarget(k),S.render(C,A),S.setRenderTarget(null),C.overrideMaterial=null,s.dispose(),D.visible=I.visible=!0,L=requestAnimationFrame(He)}).catch(e=>{p.aborted||(console.warn(e),u(`error`))}),()=>{ue.abort(),Be.disconnect(),cancelAnimationFrame(L),i.removeEventListener(`webglcontextlost`,Ue),be(C),Se.value.dispose(),Ee.value?.dispose(),De.value?.dispose(),Oe.value?.dispose(),ke.value.dispose(),k.dispose();for(let e of Object.values(O))e.value.dispose();S.dispose(),S.forceContextLoss(),c.current=null}}export{S as explore};