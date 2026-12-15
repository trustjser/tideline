import * as T from 'three';
import {seaLevel} from './ocean.js';

const {PI,sqrt,sin,cos,min,max,exp,abs,hypot}=Math, TAU=2*PI;
const clamp=(x,a=0,b=1)=>max(a,min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const capacity=3100, sectors=112, rows=8, maxSheets=7;

// Film, airborne droplets and foam are drawn in the same display colour space
// as the ocean. They share its illumination, sun direction and noise field.
const light=`
uniform vec3 waterColor,zenith,solar;
uniform vec2 sunUV;
uniform float horizon,widthAtUnit;
uniform sampler2D noiseField;
vec3 sunDirection(){
 return normalize(vec3((sunUV.x-.5)*widthAtUnit,(sunUV.y-horizon)*.4*widthAtUnit,-1.));
}
vec3 daylight(){
 return min(vec3(1.),vec3(.57,.65,.68)+zenith*.36+solar*vec3(.17,.13,.08));
}`;

const filmV=`
attribute vec4 film;
varying vec4 vFilm;
varying vec3 world;
void main(){
 world=position;vFilm=film;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const filmF=light+`
varying vec4 vFilm;
varying vec3 world;
void main(){
 vec3 V=normalize(cameraPosition-world);
 vec3 tangent=cross(dFdx(world),dFdy(world));
 vec3 N=tangent*inversesqrt(max(1e-20,dot(tangent,tangent)));
 // Noise follows the stretching film so the holes open in material space.
 float h=vFilm.y, age=vFilm.w;
 vec2 uv=vec2(vFilm.x,h*.19-.062*age);
 vec4 rough=texture2D(noiseField,uv*.63);
 vec4 grain=texture2D(noiseField,uv*1.75+rough.rg*.042);
 float veins=.52*rough.b+.29*grain.a+.19*grain.b;
 float breakup=.12+.19*h+age*(.37+.28*h);
 float coverage=smoothstep(breakup-.095,breakup+.042,veins);
 float foam=smoothstep(.43,.67,veins+.10*h);
 float lace=(1.-smoothstep(.02,.11,abs(breakup-veins)))+.74*smoothstep(.89,.995,h);
 N=normalize(N+vec3(rough.rg-.5,grain.g-.5)*.87+vec3(.0001));
 float edge=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
 vec3 R=reflect(-V,N);
 vec3 sun=sunDirection();
 vec3 ice=daylight();
 vec3 tint=mix(waterColor*.94+vec3(.09,.12,.15),zenith*.58+ice*.42,smoothstep(-.7,.55,R.y));
 vec3 reflected=mix(tint,ice,clamp(.19+.4*foam+lace*.29+edge*.43,.0,1.));
 reflected+=solar*(.13*pow(max(0.,dot(-sun,V)),7.)+.86*pow(max(0.,dot(R,sun)),21.));
 float a=(.23+.31*foam+.19*edge+.24*lace)*coverage*vFilm.z;
 gl_FragColor=vec4(reflected,min(.91,a));
}`;

// A projected spherical lens is used for each droplet. The position and
// velocity are 3D; the visible streak is the integrated camera-plane motion.
const beadV=`
attribute vec4 centerRadius;
attribute vec4 velocityMode;
attribute vec3 opacitySeed;
varying vec2 disc;
varying vec4 data;
varying vec2 axis;
void main(){
 vec4 p=viewMatrix*vec4(centerRadius.xyz,1.);
 vec2 motion=(viewMatrix*vec4(velocityMode.xyz,0.)).xy;
 float speed=length(motion);
 axis=speed>.01 ? motion/speed : vec2(0.,1.);
 float radius=centerRadius.w;
 float resolution=max(.00001,-p.z/projectionMatrix[1][1]);
 float footprint=radius/resolution;
 float halfWidth=max(radius,.00172*resolution);
 float streak=min(halfWidth*1.8,speed*.0028)*opacitySeed.z;
 vec2 q=position.xy;
 vec2 across=vec2(axis.y,-axis.x);
 p.xy+=across*(q.x*halfWidth)+axis*(q.y*(halfWidth+streak));
 disc=q;
 float area=clamp(footprint/.00172,.24,1.);
 data=vec4(opacitySeed.x*area,velocityMode.w,opacitySeed.y,smoothstep(.0026,.008,footprint));
 gl_Position=projectionMatrix*p;
}`;
const beadF=light+`
varying vec2 disc;
varying vec4 data;
varying vec2 axis;
void main(){
 float d=dot(disc,disc);
 if(d>=1.) discard;
 vec3 ice=daylight();
 float seed=data.z;
 if(data.y>1.5){
   vec2 uv=disc*.086+vec2(seed,seed*.81);
   vec4 n=texture2D(noiseField,uv);
   float mist=(1.-d)*(1.-d)*(.48+.94*n.a+.37*n.b);
   gl_FragColor=vec4(ice+solar*.08,mist*data.x);
 }else{
   vec2 q=vec2(axis.y,-axis.x)*disc.x+axis*disc.y;
   vec3 N=vec3(q,sqrt(1.-d));
   vec3 L=(viewMatrix*vec4(sunDirection(),0.)).xyz;
   vec3 H=normalize(vec3(L.xy,max(.16,L.z+1.)));
   float rim=smoothstep(.55,.91,d);
   float glint=pow(max(dot(N,H),0.),22.);
   float caustic=pow(max(dot(N,vec3(-H.xy,H.z)),0.),8.);
   float soft=1.-smoothstep(mix(.12,.78,data.w),1.,d);
   vec3 reflection=mix(waterColor*.5+vec3(.04,.19,.21),ice,smoothstep(-.61,.08,-q.y+.16));
   vec3 lens=mix(reflection,ice,.32*rim)+solar*(glint+.56*caustic);
   float op=.73+.27*max(rim,glint);
   if(data.y>.5){
     lens=mix(waterColor,ice,.38+.51*rim)+solar*glint;
     op=.15+.68*rim+.45*glint;
   }
   vec3 c=mix(ice*(.86+.23*fract(seed*97.))+solar*.08,lens,data.w);
   gl_FragColor=vec4(c,min(1.,soft*data.x*op));
 }
}`;

function dynamic(g,name,count,width,instanced=false){
 const Attr=instanced?T.InstancedBufferAttribute:T.BufferAttribute;
 const attr=new Attr(new Float32Array(count*width),width).setUsage(T.DynamicDrawUsage);
 g.setAttribute(name,attr);
 return attr;
}
function upload(attr,n){
 attr.clearUpdateRanges();
 attr.addUpdateRange(0,n*attr.itemSize);
 attr.needsUpdate=true;
}
function mesh(scene,geometry,uniforms,vertexShader,fragmentShader,order){
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
  transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true});
 const obj=new T.Mesh(geometry,material);
 obj.visible=false;obj.frustumCulled=false;obj.renderOrder=order;
 scene.add(obj);
 return obj;
}

export function makeSpray(scene,sea){
 const uniforms=sea.uniforms;
 const filmGeo=new T.BufferGeometry(),points=maxSheets*(sectors+1)*(rows+1);
 const vertex=dynamic(filmGeo,'position',points,3),film=dynamic(filmGeo,'film',points,4);
 const index=[];
 for(let s=0;s<maxSheets;s++)for(let i=0;i<sectors;i++)for(let j=0;j<rows;j++){
  const k=(s*(sectors+1)+i)*(rows+1)+j,l=k+rows+1;
  index.push(k,k+1,l,l,l+1,k+1);
 }
 filmGeo.setIndex(index);
 const films=mesh(scene,filmGeo,uniforms,filmV,filmF,2);
 films.name='Breaking water';
 const g=new T.InstancedBufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
 g.setIndex([0,1,2,0,2,3]);
 const pos=dynamic(g,'centerRadius',capacity,4,true);
 const vel=dynamic(g,'velocityMode',capacity,4,true);
 const alpha=dynamic(g,'opacitySeed',capacity,3,true);
 const beads=mesh(scene,g,uniforms,beadV,beadF,3);
 beads.name='Spindrift';
 const drops=Array.from({length:capacity},()=>({active:false})),sheets=[];
 let next=0,live=0,seed=98542;
 const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 const between=(lo,hi)=>mix(lo,hi,random());
 function eject(site,start,x,y,z,dx,dy,dz,r,drag,mode,opacity,life){
  const p=drops[next++%capacity];
  if(!p.active)live++;
  p.active=true;p.site=site;p.start=start;p.x=x;p.y=y;p.z=z;p.dx=dx;p.dy=dy;p.dz=dz;
  p.r=r;p.drag=drag;p.mode=mode;p.opacity=opacity;p.life=life;p.seed=random();
 }
 function splash(x,z,time,site,strength=1,type='generic',vx=0,vz=0){
  sea.impact(x,z,time,strength,type,vx,vz);
  if(strength<=0)return;
  const wake=type==='wake',entry=type==='entry',rise=type==='rise',release=type==='release';
  const heavy=entry||rise||release;
  const dist=hypot(x,z);
  const remote=clamp((dist-5)/35);
  const force=clamp(strength,.08,1.9);
  const size=(.2+.8*force)*(1+remote*(heavy?.95:1.63))*(wake?.24:heavy?1:.52);
  const speed=sqrt(size),h=seaLevel(x,z,time,site);
  const waveSpeed=clamp((seaLevel(x,z,time+.025,site)-h)*40,-.57,.57);
  const travel=hypot(vx,vz),dirX=vx/(travel||1),dirZ=vz/(travel||1);
  const drift=min(travel,5.2)*speed*(rise?.28:wake?.24:.138);
  const sendX=dirX*drift,sendZ=dirZ*drift;
  const lift=(entry?3.23:rise?2.98:release?2.73:2.4)*speed;
  const spread=(entry?2.47:rise?1.54:release?2.02:2.09)*speed;
  const width=(heavy?.117:.062)*size;
  const count= Math.ceil((heavy?420:102)*clamp(force,.15,1.45));
  const initialTheta=random()*TAU;
  // A moving fish displaces more water to either side of the travel axis.
  // Each fan has its own lag, speed and width. Its droplets inherit the
  // velocity of the same piece of film instead of forming a separate burst.
  function crown(jet){
   const start=time+(jet?.135*speed:0),base=seaLevel(x,z,start,site);
   const originX=x+(jet?.082*sendX:0),originZ=z+(jet?.082*sendZ:0);
   const ribs=[],fans=[],offset=random()*5;
   const n=jet?4:heavy?11:7;
   for(let i=0;i<n;i++){
    const a=initialTheta+(i+between(-.35,.35))*TAU/n;
    const transverse=abs(sin(a)*dirX-cos(a)*dirZ);
    const pressure=travel<.3||jet?1:.67+.54*transverse;
    fans.push({x:cos(a),z:sin(a),focus:between(.69,1.8)*n*n,energy:between(.44,1.13)*pressure,vel:between(.63,1.1)});
   }
   for(let i=0;i<sectors;i++){
    const a=TAU*i/sectors,dx=cos(a),dz=sin(a);
    let power=0,outward=.76;
    for(const f of fans){
     const amount=f.energy*exp((dx*f.x+dz*f.z-1)*f.focus);
     if(amount>power){power=amount;outward=f.vel}
    }
    const k=.27+.21*(.5+.5*sin(5*a+offset))+.61*power;
    const radius=width*(jet?.43:1)*(.93+.18*sin(a*3-offset)+.09*sin(a*11));
    const radial=spread*(jet?.14:.85)*(.53+power*.56)*outward*between(.91,1.08);
    const dy=lift*(jet?.81:1)*k*between(.91,1.065)+waveSpeed*.7;
    const dx0=radial*dx+sendX*(jet?.33:1),dz0=radial*dz+sendZ*(jet?.33:1);
    const lag=(.011+.008*sin(a*5+initialTheta)+.019*(1-min(1,power)))*speed;
    ribs.push({x:originX+radius*dx,z:originZ+radius*dz,dx:dx0,dz:dz0,dy,lag,
     density:clamp(.06+.94*power+.21*sin(a*4+offset),.12,1),drift:radius*sin(a*9+offset)*.26});
   }
   const life=lift*(jet?.143:.173);
   if(sheets.length>=maxSheets)sheets.shift();
   sheets.push({start,site,ribs,base,life,offset,size,jet,cavity:!jet&&(entry||release)});
   const total=Math.round(count*(jet?.36:1));
   for(let j=0;j<total;j++){
    const r=ribs[Math.floor(random()*sectors)];
    const mass=random()**2.1;
    const radius=(.0027+mass*.0135)*sqrt(size)*(1+remote*.55);
    const fine=mass<.24,scatter=fine?.35:.19;
    const fan=between(.75,1.37);
    const dt=r.lag+speed*random()**2*.069;
    eject(site,start+dt,r.x,base,r.z,
     r.dx*fan+between(-scatter,scatter)*speed,
     max(.28,r.dy*between(.78,1.3)+between(-.05,.58)*speed),
     r.dz*fan+between(-scatter,scatter)*speed,radius,
     fine?between(1.3,3.4):between(.37,1.12),0,between(.52,.99),min(1.76,(.77+.49*random())*speed));
   }
  }
  if(!wake){
   crown(false);
   // Delayed rebound as a submerged cavity closes after touchdown.
   if((entry||release)&&strength>.56)crown(true);
  }
  const satellites=wake?Math.round(6+11*force):Math.round(count*.42);
  for(let i=0;i<satellites;i++){
   const a=random()*TAU;
   const radius=(.0017+random()**3*.008)*speed*(1+.73*remote);
   const out=spread*between(.46,1.65),up=lift*between(.19,.84);
   eject(site,time+random()*.075,x+width*cos(a),h,z+width*sin(a),
    out*cos(a)+sendX,up+waveSpeed*.74,out*sin(a)+sendZ,radius,between(.7,2.9),0,between(.49,.99),.84*speed);
  }
  // Large, low-opacity puffs represent the smallest suspended spray.
  const mist=wake?0:Math.ceil((heavy?22:6)*force);
  for(let j=0;j<mist;j++){
   const a=random()*TAU,out=spread*between(.51,1.44);
   eject(site,time+random()*.11*speed,x,h,z,
    cos(a)*out+sendX,lift*between(.36,1.23),sin(a)*out+sendZ,
    size*between(.064,.175),between(3.7,6.5),2,between(.056,.14),speed*between(.34,.81));
  }
  // Entrained air stays on the moving surface and pops at different times.
  const bubbles=wake?6:Math.ceil((heavy?65:19)*force);
  for(let j=0;j<bubbles;j++){
   const a=random()*TAU,out=spread*between(.28,1.31);
   eject(site,time+random()*.29*speed,x+width*cos(a),h,z+width*sin(a),
    cos(a)*out+sendX*.62,0,sin(a)*out+sendZ*.62,
    speed*between(.004,.014)*(1+remote),between(2.5,5.8),1,between(.55,1),speed*between(.24,1.15));
  }
 }

 function update(t){
  let point=0;
  for(let s=sheets.length-1;s>=0;s--){
   const sheet=sheets[s],age=t-sheet.start;
   if(age>sheet.life+.08||age<-.8){sheets.splice(s,1);continue}
   if(age<=0)continue;
   const {ribs,base,life,offset,size,site,jet}=sheet;
   // Extend the roots below the undisturbed swells while the initial
   // cavity is open. The displaced ocean depth masks the submerged side.
   const skirt=size*(.062+(sheet.cavity?.31*clamp(1-age/(.23*sqrt(size))):0));
   for(let i=0;i<=sectors;i++){
    const q=ribs[i%sectors];
    const dt=max(0,age-q.lag),progress=dt/life;
    const dx=(1-exp(-dt*1.22))/1.22;
    const x=q.x+q.dx*dx*.48,z=q.z+q.dz*dx*.48;
    const surface=seaLevel(x,z,t,site);
    const top=base+dt*(q.dy-4.905*dt);
    const amplitude=max(.001,top-surface);
    const fade=clamp(1.5-1.51*progress)*clamp(dt*64)*clamp(amplitude*28/size);
    for(let j=0;j<=rows;j++){
     const u=j/rows,sag=4*u*(1-u);
     const flow=dx*(.48+.52*u-.15*sag);
     const roll=q.drift*sag*clamp(dt*8);
     vertex.setXYZ(point,q.x+q.dx*flow+roll,surface+u*amplitude-skirt*(1-u)**5,q.z+q.dz*flow-roll);
     film.setXYZW(point,offset+i/sectors*(jet?.47:1.4),u,fade*mix(.93,q.density,u),progress);
     point++;
    }
   }
  }
  films.visible=point!==0;
  if(point){
   upload(vertex,point);upload(film,point);
   filmGeo.setDrawRange(0,point/((sectors+1)*(rows+1))*sectors*rows*6);
  }
  let n=0;
  if(live)for(const p of drops){
   if(!p.active)continue;
   const age=t-p.start;
   if(age>p.life||age<-.8){p.active=false;live--;continue}
   if(age<=0)continue;
   const f=age/p.life,damping=exp(-p.drag*age),drift=(1-damping)/p.drag;
   const x=p.x+p.dx*drift,z=p.z+p.dz*drift;
   let y,r=p.r,vy=0;
   let opacity=p.opacity*clamp((1-f)*4);
   if(p.mode===1){
    y=seaLevel(x,z,t,p.site)+r*.34;
    opacity*=clamp(f*7);
    r*=.68+.44*f;
   }else{
    // Closed-form ballistic motion under gravity and linear drag.
    const terminal=(p.mode===2?2.1:9.81)/p.drag;
    vy=(p.dy+terminal)*damping-terminal;
    y=p.y+(p.dy+terminal)*drift-terminal*age;
    if(p.mode===2){
     opacity*=clamp(f*5)*(1-f);
     r*=.63+f*1.32;
    }else{
     if(vy<0&&y<.53){
      const gap=y-seaLevel(x,z,t,p.site);
      if(gap < -r){p.active=false;live--;continue}
      opacity*=clamp(gap/(2*r)+.44);
     }
     r*=1-.29*f;
    }
   }
   pos.setXYZW(n,x,y,z,r);
   vel.setXYZW(n,p.dx*damping,vy,p.dz*damping,p.mode);
   alpha.setXYZ(n,opacity,p.seed,p.mode===0?.8:0);
   n++;
  }
  beads.visible=n>0;
  if(n){
   g.instanceCount=n;
   upload(pos,n);upload(vel,n);upload(alpha,n);
  }
 }
 return {splash,update};
}
