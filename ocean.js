import * as T from 'three';
import {atmosphere} from './atmosphere.js';
import {waveKernel,capacity} from './waves.js';
import dawn from './dawn.png';
import noon from './noon.png';
import dusk from './dusk.png';

export const places=[
 {name:'白礁湾',time:'06:18',light:'日出',weather:'晴间多云',wind:3.2,temp:21,dir:65,tex:dawn,base:.151,sun:[.394,.235],sea:[.012,.234,.284],sky:[.29,.56,.83],glow:[1.,.62,.27],swell:.91},
 {name:'青屿浅滩',time:'12:36',light:'正午',weather:'晴朗',wind:2.5,temp:27,dir:140,tex:noon,base:.161,sun:[.28,1.33],sea:[.004,.39,.385],sky:[.195,.61,.95],glow:[1.,.91,.7],swell:.74},
 {name:'暮色礁门',time:'17:42',light:'日落',weather:'多云',wind:4.7,temp:23,dir:260,tex:dusk,base:.142,sun:[.601,.164],sea:[.017,.059,.131],sky:[.19,.24,.47],glow:[1.,.3,.07],swell:1.15}
];
const waves=[[.28,.53,.127,2.42],[-.49,.76,.073,2.95],[.17,1.69,.045,4.08],[1.26,1.38,.046,4.28],[-1.32,2.4,.023,5.15],[-2.07,1.51,.028,5.02],[.73,4.13,.013,6.4],[-3.5,4.1,.009,7.16]];
export function seaLevel(x,z,t,site){
 let h=0;
 for (const [a,b,c,d] of waves)h+=Math.sin(x*a+z*b-t*d)*c;
 return h*places[site].swell;
}
// Stationary periodic slope field. Directional spectra travel across it at their
// own phase velocity. The mip chain filters waves smaller than a pixel.
function spectrum(){
 const N=512,data=new Uint8Array(N*N*4),h=new Float32Array(N*N);
 let state=2934;
 function random(){return (state=(state*1664525+1013904223)>>>0)/4294967296}
 for(let n=2;n<=128;n*=2){
  const w=n, height=n*2, grid=Float32Array.from({length:w*height},()=>random()-.5);
  const weight=Math.pow(n,-.979);
  for(let y=0,p=0;y<N;y++){
   let Y=y*height/N,fy=Y%1,i=(Y|0)*w,j=(i+w)%(w*height);
   fy=fy*fy*(3-2*fy);
   for(let x=0;x<N;x++,p++){
    const X=x*w/N,a=X|0,b=(a+1)%w;
    let fx=X%1;fx=fx*fx*(3-2*fx);
    h[p]+=((grid[i+a]*(1-fx)+grid[i+b]*fx)*(1-fy)+(grid[j+a]*(1-fx)+grid[j+b]*fx)*fy)*weight;
   }
  }
 }
 for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++,k++){
  const dx=(h[y*N+((x+1)%N)]-h[y*N+((x+N-1)%N)])*N/2;
  const dz=(h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x])*N/2;
  data[k*4]=Math.min(255,Math.max(0,127.5+dx*46));
  data[k*4+1]=Math.min(255,Math.max(0,127.5+dz*27));
  data[k*4+2]=random()*256;
  data[k*4+3]=Math.max(0,Math.min(255,127.5+h[k]*330));
 }
 const t=new T.DataTexture(data,N,N);
 t.wrapS=t.wrapT=T.RepeatWrapping; t.magFilter=T.LinearFilter;
 t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

const waveTerms=waves.map(([a,b,c,d])=>' wave(vec2('+a+','+b+'),'+c+','+d+');').join('\n');
const common=`
uniform sampler2D farSky;
uniform sampler2D aerial;
vec3 airMix(vec3 radiance,vec2 coord){
 vec4 fog=texture2D(aerial,clamp(coord,.002,.998));
 return radiance*(1.-fog.a)+fog.rgb;
}
uniform float widthAtUnit, horizon, t, swell;
uniform vec2 sunUV;
uniform vec3 waterColor, zenith, solar;
vec2 projectSky(vec3 rd) {
 return vec2(.5,horizon)+vec2(rd.x,rd.y*2.5)/(widthAtUnit*max(.08,-rd.z));
}`;
const skyV=`varying vec3 rd;
void main(){
 vec4 d = projectionMatrixInverse_PLACEHOLDER * vec4(position.xy,1.,1.);
 rd=(vec4(d.xyz,0.)*viewMatrix).xyz;
 gl_Position=vec4(position.xy,1.,1.);
}`.replace('projectionMatrixInverse_PLACEHOLDER','inverse(projectionMatrix)');
const skyF=common+`
varying vec3 rd;
void main(){
 vec2 coord=projectSky(rd);
 vec3 c=texture2D(farSky,clamp(coord,.001,.999)).rgb;
 gl_FragColor=vec4(airMix(c,coord),1.);
}`;
const seaV=common+waveKernel+`
varying vec3 wp;
varying vec2 deriv;
float h;
void wave(vec2 f,float a,float omega){
 float theta=dot(f,position.xz)-t*omega;
 float atten=1.-smoothstep(75.,260.,-position.z*length(f));
 h+=sin(theta)*a*atten; deriv+=f*cos(theta)*(a*atten);
}
void main(){
 h=0.;deriv=vec2(0.);
 ${waveTerms}
 wp=position;wp.y=h*swell;deriv*=swell;
 if(contactCount>0&&wp.z>-24.){
  float dist=length(wp-cameraPosition);
  wp.y+=fishWaves(wp.xz,t,dist).x*(1.-smoothstep(6.,22.,dist));
 }
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;
const seaF=common+waveKernel+`
uniform sampler2D noiseField;
uniform vec4 target;

varying vec3 wp;
varying vec2 deriv;
vec2 ripple(vec2 p){return texture2D(noiseField,p).xy-vec2(.5);}
float sq(float x){return x*x;}
void main(){
 vec3 v=cameraPosition-wp;
 float dist=length(v);v/=dist;
 vec2 p=wp.xz;
 float time=t*.78;
 vec4 w0=texture2D(noiseField,p*.051+vec2(.016,-.068)*time);
 mat2 rot=mat2(.815,.58,-.58,.815);
 vec2 medium=ripple(rot*p*.121+vec2(.084,-.099)*time)*rot;
 vec2 fine=ripple((p*rot)*.353+vec2(.057,-.19)*time)*rot;
 vec4 smallWave=texture2D(noiseField,p*.75+vec2(-.045,-.28)*time);
 vec2 slopes=deriv+swell*((w0.xy-.5)*vec2(.267,.38)+medium*vec2(.204,.278)+fine*.151+(smallWave.xy-.5)*.088);
 float bubbles=0.;
 if(target.w>0.){
  vec2 off=p-target.xy;
  float r=length(off);
  float pulse=cos(r*29.-t*9.);
  slopes+=off/(r+.003)*pulse*.125*exp(-r*2.)*target.w;
  bubbles+=.2*smoothstep(.86,1.,pulse)*exp(-r*2.)*target.w;
 }
 if(contactCount>0){
  vec2 drift=vec2(.083,-.039)*t;
  vec2 curl=(textureLod(noiseField,p*.228+drift,1.6).rg-.5)*.12;
  vec4 pulse=fishWaves(p+curl,t,dist);
  slopes+=pulse.yz;
  if(pulse.w>.016){
   vec4 cell=textureLod(noiseField,(p+curl*.38)*.91+drift,1.5);
   vec4 air=textureLod(noiseField,(p+curl)*.45-drift*.39,1.);
   float lace=1.-smoothstep(.012,.109,abs(air.a-.61+.14*cell.r));
   float holes=smoothstep(.2,.68,air.g+cell.g*.49-.14);
   float trail=smoothstep(.045,.67,pulse.w*(.4+air.r+cell.a*.7));
   float intensity=.27*cell.r+.36*air.r+.32*lace;
   bubbles+=trail*holes*intensity+.12*min(.8,pulse.w);
   slopes+=(cell.rg-.5)*min(1.,pulse.w)*1.04;
  }
 }
 vec3 n=normalize(vec3(-slopes.x,1.,-slopes.y));
 float ndv=clamp(dot(n,v),.0,1.);
 vec3 r=reflect(-v,n);
 r.y=max(.005,r.y);
 vec2 uv=projectSky(r);
 float rough=clamp(dist*.006,0.,1.);
 vec3 sky=texture2DLodEXT(farSky,clamp(uv,vec2(.002,horizon+.004),vec2(.998)),2.2+rough*1.6).rgb;
 sky=airMix(sky,uv);
 sky=mix(sky,zenith,smoothstep(.85,1.24,uv.y)+.0);
 float fres=.034+.93*pow(1.-ndv,4.65);
 float facing=.51+.38*slopes.y+.2*slopes.x+wp.y*.85+.15*(w0.w-.5);
 vec3 clear=waterColor*(.31+1.18*facing);
 clear.g+=max(.0,wp.y)*.092;
 clear.b+=max(.0,wp.y)*.066;
 float offset=abs(uv.x-sunUV.x);
 vec3 col=sqrt(max(vec3(.0),mix(clear*clear,sky*sky,fres*.79)));
 // Sparkles from the solar disc and unresolved facets.
 vec3 sun=normalize(vec3((sunUV.x-.5)*widthAtUnit,(sunUV.y-horizon)*widthAtUnit*.4,-1.));
 float sunAngle=distance(r,sun);
 float glint=exp(-sq(sunAngle/(.018+rough*.032)))*2.7+exp(-sq(sunAngle/.084))*.37;
 float lane=exp(-sq(offset/.064))*exp(-abs(uv.y-sunUV.y)*3.4);
 col+=solar*(glint+lane*.16);
 col+=vec3(.32,.54,.68)*.12*pow(max(.0,facing),2.);
 // A soft line of haze joins the open sea to the distant terrain.
 vec2 horizonUV=projectSky(-v);
 vec3 haze=texture2DLodEXT(farSky,horizonUV,.1).rgb;
 col=mix(col,airMix(haze,horizonUV),smoothstep(23.,128.,dist));
 float boatDx = horizonUV.x-(.5+(93.-62.*sin(.007*t+.3))/(204.*widthAtUnit));
 if (horizon>.145 && dist>34. && dist<211.) {
  float mirror=1.-smoothstep(.001,.007,abs(boatDx+.03*slopes.x+.001*sin(463.*wp.x)));
  col+=vec3(.33,.32,.27)*mirror*smoothstep(57.,143.,dist)*(.6+.32*sin(wp.z*6.7+t*3.));
 }
 float white=smoothstep(.8,1.,smallWave.b)*smoothstep(.70,.91,w0.w)*.6;
 col=mix(col,vec3(.8,.908,.93),min(.91,bubbles+white));
 gl_FragColor=vec4(col,1.);
}`.replaceAll('texture2DLodEXT','textureLod');

export function ocean(scene){
 const loader=new T.TextureLoader(),textures=places.map(p=>loader.load(p.tex));
 const skyLayers=atmosphere();
 const records=[];
 const uniforms={
  aerial:{value:skyLayers.texture},contactCount:{value:0},origins:{value:Array.from({length:capacity},()=>new T.Vector4())},motions:{value:Array.from({length:capacity},()=>new T.Vector4())},
  farSky:{value:textures[0]},t:{value:0},widthAtUnit:{value:2.3},horizon:{value:0},sunUV:{value:new T.Vector2()},
  waterColor:{value:new T.Vector3()},zenith:{value:new T.Vector3()},solar:{value:new T.Vector3()},swell:{value:1},
  noiseField:{value:spectrum()},target:{value:new T.Vector4(0,0,0,0)}
 };
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:skyV,fragmentShader:skyF,depthWrite:false,depthTest:false}));
 sky.renderOrder=-3;sky.frustumCulled=false;scene.add(sky);
 const nx=240,nz=220,geo=new T.PlaneGeometry(1,1,nx,nz);
 const positions=geo.attributes.position;
 for(let i=0;i<positions.count;i++){
  const dist=1.05*Math.pow(1060,(i/(nx+1)|0)/nz);
  positions.setXYZ(i,positions.getX(i)*dist*4.8,0,-dist);
 }
 const water=new T.Mesh(geo,new T.ShaderMaterial({uniforms,vertexShader:seaV,fragmentShader:seaF,side:T.DoubleSide}));
 water.frustumCulled=false;water.renderOrder=-2;scene.add(water);
 const hemi=new T.HemisphereLight(0xfffaff,0x437397,1.58);
 const sun=new T.DirectionalLight(0xffe1b4,2.74);
 const rim=new T.DirectionalLight(0xaff5ff,1.18); rim.position.set(4,4,-3);
 scene.add(hemi,sun,rim);
 const env=document.createElement('canvas');env.width=512;env.height=256;
 const ctx=env.getContext('2d'), skyLight=ctx.createLinearGradient(0,0,0,256);
 for(const [t,c]of [[0,'#76a5dc'],[.38,'#c0dcff'],[.48,'#fff5dd'],[.5,'#96bed0'],[.51,'#154361'],[.7,'#226076'],[1,'#092739']])skyLight.addColorStop(t,c);
 ctx.fillStyle=skyLight;ctx.fillRect(0,0,512,256);ctx.fillStyle='#fff';
 for(let i=0;i<6;i++)ctx.fillRect(i*83,70+(i%3)*10,i%2?14:40,45);
 ctx.fillStyle='#1b3445';ctx.fillRect(250,52,67,71);
 scene.environment=new T.CanvasTexture(env);scene.environment.mapping=T.EquirectangularReflectionMapping;
 scene.environment.colorSpace=T.SRGBColorSpace;
 function changeSite(site){
  const p=places[site];uniforms.farSky.value=textures[site];uniforms.horizon.value=p.base;
  uniforms.waterColor.value.fromArray(p.sea);uniforms.zenith.value.fromArray(p.sky);
  uniforms.sunUV.value.fromArray(p.sun);uniforms.solar.value.fromArray(p.glow);uniforms.swell.value=p.swell;
  sun.position.set(site===2?4:-4,site===1?7:3,1);
  sun.color.set([0xffdfbe,0xfff6ec,0xffb77e][site]);hemi.intensity=[1.43,1.72,1.03][site];
  scene.environmentIntensity=[.97,1.1,.78][site];
  records.length=0;uniforms.contactCount.value=0;
 }
 changeSite(0);
 function impact(x,z,time,strength=1,type='generic',vx=0,vz=0){
  const mode={generic:0,rise:1,entry:2,release:3,wake:4}[type]||0;
  const k=strength*[.72,1.04,1.25,1.1,.61][mode];
  const scale=(.6+.24*strength)*Math.min(2.01,1+.026*Math.max(0,-z-4))*(mode===4?.73:1);
  records.unshift({x,z,time,k,vx,vz,scale,mode});
  if(records.length>capacity)records.length=capacity;
 }
 function prepare(renderer,site,time){
  skyLayers.render(renderer,site,places[site],time);
  while(records.length&&time-records.at(-1).time>4.6)records.pop();
  uniforms.contactCount.value=records.length;
  records.forEach(({x,z,time,k,vx,vz,scale,mode},i)=>{
   uniforms.origins.value[i].set(x,z,time,k);uniforms.motions.value[i].set(vx,vz,scale,mode)
  })
 }
 return {uniforms,changeSite,impact,prepare};
}
