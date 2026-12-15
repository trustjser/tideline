import * as T from 'three';
import {createLure} from './lure.js';
import {createFish} from './fish.js';
import {clamp} from './fishing.js';

const {sin,cos,min,max,PI}=Math;
const smooth=x=>(x=clamp(x))*x*(3-2*x);
const lightShafts=`
precision highp float;
varying vec2 v;
uniform float time,aspect,site;
uniform sampler2D seaNoise;
float seed(vec2 p){return texture2D(seaNoise,p).w;}
vec2 slopes(vec2 p){return texture2D(seaNoise,p).xy-.5;}
float sq(float x){return x*x;}
void main(){
 vec2 q=(v-.5)*vec2(aspect,1.);
 float t=time*.059;
 float h=v.y;
 vec2 sun=vec2(-.31,.66);
 vec3 water=mix(vec3(.007,.075,.135),vec3(.056,.46,.599),pow(h,1.36));
 if(site>.5&&site<1.5)water*=vec3(.93,1.23,1.13);
 if(site>1.5)water*=vec3(1.3,.64,.79);
 float incidence=atan(q.x-sun.x,sun.y-q.y);
 float god=seed(vec2(incidence*.57+t*.13,t*.04))-.39;
 god+=seed(vec2(-incidence*1.9-t*.31,t*.28))*.54;
 god+=seed(vec2(incidence*4.11-t*.22,.25+t*.36))*.254;
 float light=exp(-1.7*length(q-sun));
 water+=light*(vec3(.14,.43,.51)*god+vec3(.021,.124,.135));
 // Refraction at the underside of the free surface.
 float y=max(.022,q.y+.046);
 vec2 f=vec2(q.x,.96)/y;
 vec2 a=slopes(.156*f+vec2(.0,-.7)*t);
 vec2 b=slopes(.347*f+vec2(.3,.6)*t);
 float n=a.x+a.y*1.1+.52*(b.x-b.y)+.25*seed(f*.63+.4*t);
 float beam=exp(-2.*sq(q.x+.33)-1.45*sq(q.y-.39));
 float reflection=smoothstep(.17,.43,h-.48)*beam;
 water+=reflection*(.42+1.15*n)*vec3(.43,.74,.77);
 water+=reflection*smoothstep(.31,.81,n)*vec3(.54,.91,.84);
 water+=pow(light,2.)*vec3(.16,.21,.2);
 float floorBand=smoothstep(.0,.25,-q.y-.25);
 vec2 sand=vec2(q.x,.79)/min(-.05,q.y+.16);
 vec2 nc=slopes(sand*.14+vec2(t*.35,t*.13))+slopes(sand*.26-t*.25);
 water+=floorBand*vec3(.017,.109,.129)*(.23+.7*seed(sand*.18)+.5*exp(-16.*dot(nc,nc)));
 float vig=1.-.23*smoothstep(.2,1.,length(q));
 gl_FragColor=vec4(water*vig,1.);
}`;

function marineSnow(){
 const count=500,geo=new T.BufferGeometry(),pts=new Float32Array(count*3),radius=new Float32Array(count);
 for(let i=0;i<count;i++){
  pts[i*3]=Math.random()*2-1;pts[i*3+1]=Math.random()*2-1;pts[i*3+2]=Math.random();
  radius[i]=Math.random()**3
 }
 geo.setAttribute('position',new T.BufferAttribute(pts,3));geo.setAttribute('k',new T.BufferAttribute(radius,1));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0},scale:{value:1}},
  vertexShader:`attribute float k;uniform float t,scale;varying float b;void main(){
    vec2 q=position.xy;float d=position.z;float speed=.25+.8*d;
    q=mod(q+vec2(t*.027*speed+.02*sin(t*.81+q.y*6.),t*.06*speed)+1.,2.)-1.;
    gl_Position=vec4(q,d<.86?.998:.92,1.);gl_PointSize=(1.1+k*d*d*8.)*scale;
    b=.083+.47*k;
   }`,
  fragmentShader:`varying float b;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.8,.99,1.,b*(1.-smoothstep(.01,.5,r)));}`
 });
 const snow=new T.Points(geo,mat);snow.frustumCulled=false;return snow
}
function shoal(){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute([.42,.01,0,.31,.086,0,.08,.128,0,-.31,.034,0,-.53,.125,0,-.49,0,0,-.53,-.125,0,-.31,-.02,0,.09,-.11,0,.28,-.08,0,.08,.16,0,-.1,.06,0],3));
 g.setIndex([0,1,2,2,3,8,3,7,8,3,4,5,3,5,7,7,5,6,8,9,0,0,2,8,2,10,11]);
 const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0x002f47,transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false}),42);
 m.frustumCulled=false;const dummy=new T.Object3D();
 return {m,update(t){
  for(let i=0;i<m.count;i++){
   const d=10+(i%3)*2.3;
   const x=((t*.097+4.2+.58*sin(i*1.68)+4.8*(i%3))%7-3.5)*d*.42;
   dummy.position.set(x,d*.42*(.32*sin(6.05*i)+.24+.027*cos(2*t+i)),-d);
   dummy.rotation.set(0,.4*sin(t*5.6+i),.048*sin(t*3+i));
   dummy.scale.setScalar(.28+.26*(.5+.5*cos(i*34.1)));
   dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)
  }m.instanceMatrix.needsUpdate=true;
 }}
}

export function createDive(renderer,field,environment){
 const world=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.05,55);
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{time:{value:0},aspect:{value:1},site:{value:0},seaNoise:{value:field}},
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:lightShafts,depthWrite:false,depthTest:false}));
 screen.frustumCulled=false;screen.renderOrder=-8;
 world.add(screen);world.environment=environment;world.environmentIntensity=.54;
 const top=new T.DirectionalLight(0xc5feff,2.56),back=new T.DirectionalLight(0x78efff,2.38),amb=new T.HemisphereLight(0xd4ffff,0x207299,1.14);
 top.position.set(-2,6,4);back.position.set(-3,4,-4);
 const snow=marineSnow(),school=shoal();world.add(top,back,amb,snow,school.m);
 const cableGeo=new T.BufferGeometry(),buf=new T.BufferAttribute(new Float32Array(19*3),3);
 cableGeo.setAttribute('position',buf);
 const cable=new T.Line(cableGeo,new T.LineBasicMaterial({color:0xcbf9ea,transparent:true,opacity:.69}));
 cable.frustumCulled=false;world.add(cable);
 const lures=[],fish=[],mouth=new T.Vector3(),ring=new T.Vector3();
 const light={value:0};
 function dapple(m){
  m.traverse(part=>{
   if(!part.isMesh||part.material.userData.underwater)return;
   const mat=part.material,original=mat.onBeforeCompile;
   if(!mat.isMeshStandardMaterial)return;
   mat.userData.underwater=true;
   mat.onBeforeCompile=(shader,renderer)=>{
    original.call(mat,shader,renderer);
    shader.uniforms.current=light;
    shader.uniforms.dapple={value:field};
    shader.fragmentShader='uniform float current;uniform sampler2D dapple;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vViewPosition.xy*vec2(.21,.32)+.12*vViewPosition.z;
      vec2 a=texture2D(dapple,p*.55+vec2(.26,.12)*current).xy;
      vec2 b=texture2D(dapple,p*.85+vec2(-.16,.11)*current).xy;
      vec2 grad=a+b-1.;
      float shimmer=exp(-13.*dot(grad,grad));
      float topLight=max(0.,normal.y+.18);
      outgoingLight*=.87+shimmer*topLight*.57;
      outgoingLight+=vec3(.04,.13,.162)*shimmer*shimmer*topLight;
      float fogginess=clamp((vViewPosition.z-2.)*.053,.045,.27);
      outgoingLight=mix(outgoingLight,vec3(.004,.146,.19),fogginess);
      #include <opaque_fragment>
    `);
   }
   mat.customProgramCacheKey=()=>m.userData.swim?'divingFish':'divingBait';
  });
 }
 let approach=.22;
 return function dive(game,dt,aspect){
  const {site,bait,t,elapsed:a,phase:f}=game;
  const i=game.catch.i;
  const hunt=f==='wait',taste=f==='nibble',tug=f==='bite',fight=f==='fight';
  camera.aspect=aspect;camera.updateProjectionMatrix();
  const uni=screen.material.uniforms;
  uni.time.value=t;uni.aspect.value=aspect;uni.site.value=site;
  snow.material.uniforms.t.value=t;snow.material.uniforms.scale.value=renderer.getPixelRatio();
  light.value=t*.135;school.update(t);
  if(!lures[bait]){lures[bait]=createLure(bait);dapple(lures[bait]);world.add(lures[bait])}
  if(!fish[i]){fish[i]=createFish(i);dapple(fish[i]);world.add(fish[i])}
  lures.forEach((l,j)=>l.visible=j===bait);fish.forEach((l,j)=>l.visible=j===i);
  const species=fish[i],lure=lures[bait];
  const h=3.24,w=h*aspect;
  const len=min(w*.69,h*(.66+.077*i))*(fight?.83+.17*(1-smooth(a/.38)):1),ls=len*(.156-.012*i);
  const goal=hunt?smooth(a/(game.biteAt+.19)):1;
  approach+=(goal-approach)*(1-Math.exp(-dt*8));
  const gap=hunt?.105+.74*(1-approach):taste?.071+.09*cos(12.8*a):0;
  const effort=fight?game.run:0;
  const pull=tug?smooth(a/.24):fight?1-smooth(a/.38):0;
  const nudge=(fight?.084:0)+effort*.17;
  const sway=fight?.65*sin(a*2.2)+.32*sin(a*.83):.09*sin(t*1.15);
  const angle=(fight?.64*sin(a*2.5):.28*sin(t*.86))+.16;
  const pitch=fight?.21*sin(a*2.8):.12*sin(t*1.11)-pull*.24;
  const ox=len*(.39+sway*.16),oy=h*.015+min(h,len)*(.067*sin(t*2.15)+game.wiggle*.24-.214*pull+nudge*sin(a*3.1));
  const oz=-4-1.5*(1-approach)-.41*effort-(fight?.35*smooth(a/.5):0);
  species.rotation.set(.07*cos(t*2.4),angle,pitch,'YXZ');species.scale.setScalar(len);
  mouth.set(len*.491,-.011*len,0).applyQuaternion(species.quaternion);
  species.position.set(ox-len*gap,oy,oz).sub(mouth);
  species.userData.swim(t,fight?.76+.24*effort:tug?.8:.25+.18*(1-approach));
  lure.scale.setScalar(ls);
  lure.position.set(ox+ls*(fight||tug?.08:.37),oy,hunt?-4:oz);
  lure.rotation.set(.1*sin(t*1.88),.19*sin(t*1.34),.55+.083*sin(t*3.2)+.45*pull);
  lure.userData.animate?.(t);
  ring.copy(lure.userData.eye).multiplyScalar(ls).applyQuaternion(lure.quaternion).add(lure.position);
  for(let j=0;j<19;j++){
   const k=j/18;
   buf.setXYZ(j,ring.x+k*.31+sin(k*PI)*.065*(1-game.tension),ring.y+k*3.45,ring.z+.39*k)
  }
  buf.needsUpdate=true;top.intensity=2.3+.43*sin(2.9*t)+.18*sin(1.33*t);
  renderer.clear();renderer.render(world,camera);
 }
}
