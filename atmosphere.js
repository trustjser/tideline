import * as T from 'three';

// Periodic three-dimensional turbulence. The fine detail stays coherent
// while the wind shears the different altitudes past each other.
function turbulence(){
 const N=64, field=new Float32Array(N*N*N);
 let state=902177;
 const rnd=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);
 for(let n=4,amp=1;n<=N;n*=2,amp*=.53){
  const grid=Float32Array.from({length:n**3},()=>rnd()-.5);
  const indices=Array.from({length:N},(_,i)=>{
   let x=i*n/N,a=x|0,f=x-a;
   return [a,(a+1)%n,f*f*(3-2*f)]
  });
  for(let z=0,k=0;z<N;z++){
   const [k0,k1,w]=indices[z];
   for(let y=0;y<N;y++){
    const [j0,j1,v]=indices[y];
    const a=(k0*n+j0)*n,b=(k0*n+j1)*n,c=(k1*n+j0)*n,d=(k1*n+j1)*n;
    for(let x=0;x<N;x++,k++){
     const [i,j,u]=indices[x];
     field[k]+=amp*((1-w)*((1-v)*(grid[a+i]*(1-u)+grid[a+j]*u)+v*(grid[b+i]*(1-u)+grid[b+j]*u))+w*((1-v)*(grid[c+i]*(1-u)+grid[c+j]*u)+v*(grid[d+i]*(1-u)+grid[d+j]*u)))
    }
   }
  }
 }
 const tex=new T.Data3DTexture(Uint8Array.from(field,f=>Math.min(255,Math.max(0,128+194*f))),N,N,N);
 tex.format=T.RedFormat;tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex
}

const fragment=`
precision highp sampler3D;
uniform sampler3D weather;
uniform float wind,clockTime,site,horizon;
uniform vec2 sunUV;
varying vec2 coord;
float volume(vec3 q){return texture(weather,q).r;}
float column(vec3 p) {
 float n=volume(p);
 return n*.72+.21*volume(p*2.32+vec3(.3,.01,clockTime*.002))+.07*volume(p*5.1);
}
float gauss(float x){return exp(-x*x);}
void main(){
 vec2 uv=coord;
 float h=uv.y-horizon;
 float time=wind*clockTime;
 bool late=site>1.5;
 bool noon=site>.5&&!late;
 float warm=exp(-length((uv-sunUV)*vec2(5.,1.8)));
 vec3 silver=late?vec3(.83,.38,.28):mix(vec3(.98,.99,1.),vec3(1.,.85,.67),warm);
 vec3 shadow=late?vec3(.16,.20,.33):mix(vec3(.31,.5,.72),vec3(.62,.63,.7),warm);
 vec3 air=vec3(0.);
 float opacity=0.;
 // Intersect the ray with a shallow, wind-sheared cloud deck.
 // Integrate extinction and the optical depth towards the sun.
 if (h>.025){
  vec3 rd=normalize(vec3(2.5*(uv.x-.5),h,1.));
  vec3 light=normalize(vec3((sunUV.x-.5)*2.5,.19+.51*float(noon),1.));
  float mu=max(.064,rd.y);
  vec3 start=rd*(.118/mu);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int j=0;j<9;j++){
   float u=(float(j)+jitter)/9.;
   vec3 p=start+rd*(.049*u/mu);
   p.x+=time*(.00123+.00029*u);
   p.z+=time*.00026;
   vec3 q=p*vec3(2.0,4.8,2.0)+vec3(.067,.62,.43);
   float d=column(q)-.506-.72*(u-.43)*(u-.43);
   if(d>0.){
    float density=d*2.1;
    float optical=volume(q+light*.099)*.78+volume(q+light*.21)*.22;
    float lightLevel=clamp(.84+(d-optical)*.97+u*.37,.05,1.);
    vec3 glow=mix(shadow,silver,lightLevel);
    glow+=warm*vec3(.42,.29,.13)*pow(max(0.,dot(rd,light)),13.)*(1.-d);
    float f=(1.-opacity)*(1.-exp(-density));
    air+=glow*f;opacity+=f;
   }
  }
  float protect=late?smoothstep(.67,.93,uv.x):1.-smoothstep(.16,.34,uv.x);
  float high=smoothstep(.076,.22,h)*(.84-.30*warm)*(1.-protect*(1.-smoothstep(.23,.43,h)));
  air*=high;opacity*=high;
  // Higher, elongated ice clouds travel faster.
  vec3 cir=vec3(uv.x*1.5+time*.0021,h*3.8-uv.x*1.15,.62+clockTime*.003);
  float veil=smoothstep(.48,.75,column(cir))*.201*smoothstep(.18,.47,h);
  air+=silver*(1.-opacity)*veil;opacity+=(1.-opacity)*veil;
 }
 // The lower bank sits at sea level and has its own cross-wind. Terrain
 // breaks the near bank around the headland and lighthouse.
 if(h<.26){
  float near=late?1.-smoothstep(.65,.8,uv.x):smoothstep(.18,.4,uv.x);
  vec3 q=vec3(uv.x*1.96+time*.00265,h*6.3+time*.00076,.35+clockTime*.003);
  float altitude=.029+.014*sin(uv.x*23.+clockTime*.13);
  float wisp=smoothstep(.31,.64,column(q)+.12*(volume(q*4.8)-.5))*gauss((h-altitude)/.034);
  float billow=smoothstep(.39,.71,column(q*.63+vec3(time*.0008,.2,.14)))*gauss((h-.068)/.069);
  float f=(.43*wisp+.22*billow)*(.21+.79*near)*smoothstep(-.035,.009,h)*(noon?.55:1.);
  vec3 mist=mix(late?vec3(.52,.47,.58):vec3(.80,.885,.937),late?vec3(1.,.58,.29):vec3(1.,.905,.765),warm);
  air=air*(1.-f)+mist*f;opacity=opacity*(1.-f)+f;
 }
 gl_FragColor=vec4(air,opacity);
}`;
export function atmosphere(){
 const mobile=innerWidth<850;
 const target=new T.WebGLRenderTarget(mobile?448:736,mobile?180:296,{depthBuffer:false,stencilBuffer:false});
 const scene=new T.Scene(),camera=new T.Camera();
 const params={weather:{value:turbulence()},wind:{value:0},clockTime:{value:0},site:{value:0},horizon:{value:0},sunUV:{value:new T.Vector2()}};
 const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:params,vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:fragment,depthTest:false,depthWrite:false
 }));
 pass.frustumCulled=false;scene.add(pass);
 let last=-100,prev=-1;
 return {texture:target.texture,render(renderer,site,place,t){
  if(site===prev&&Math.abs(t-last)<1/(mobile?10:15))return;
  params.clockTime.value=t;params.site.value=site;params.horizon.value=place.base;
  params.sunUV.value.fromArray(place.sun);params.wind.value=place.wind;
  const old=renderer.getRenderTarget();renderer.setRenderTarget(target);
  renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(old);
  prev=site;last=t
 }}
}
