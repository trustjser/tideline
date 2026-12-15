// Short-lived deep-water wave packets. The wave front, shorter ripples and
// foamy vortex separate after a strike. The same solution drives mesh height
// and the high-frequency normal, with a screen-size cutoff in the distance.
export const capacity=9;
export const waveKernel=`
uniform int contactCount;
uniform vec4 origins[${capacity}];
uniform vec4 motions[${capacity}];
vec4 fishWaves(vec2 p,float clock,float dist){
 vec4 total=vec4(0.);
 for(int i=0;i<${capacity};i++){
  if(i>=contactCount)break;
  vec4 eventAt=origins[i];vec4 motion=motions[i];
  float age=clock-eventAt.z;
  if(age<0.||age>4.6)continue;
  float k=eventAt.w;
  float lengthScale=motion.z;
  bool wake=motion.w>3.5;
  bool entering=motion.w>1.5&&motion.w<3.5;
  float u=age/sqrt(lengthScale);
  float front=.09+1.68*u+.23*(1.-exp(-4.*u));
  float bound=(front+1.7)*lengthScale;
  vec2 delta=p-eventAt.xy;
  if(dot(delta,delta)>bound*bound)continue;
  vec2 drift=motion.xy;
  float speed=length(drift);
  vec2 axis=speed<.03?vec2(1.,0.):drift/speed;
  vec2 o=delta/lengthScale-drift*(1.-exp(-u*3.))*.105;
  o+=vec2(-.057,.048)*u;
  float squash=1.-min(.46,speed*(wake?.113:.047))*exp(-u*.48);
  vec2 e=o+axis*dot(o,axis)*(squash-1.);
  float r=max(.006,length(e));
  vec2 n=e/r;
  float wobble=(sin(5.6*o.x+1.37*o.y)+.63*sin(o.y*7.4-1.45*o.x))*.025;
  r+=wobble*smoothstep(.03,.49,r);
  float off=front-r;
  float damp=exp(-.73*u)*(1.-smoothstep(2.55,4.6,age));
  float envelope=exp(-pow(abs(off)/(.19+.49*u),2.));
  float c=off*11.4+off*off*1.8/(.18+u);
  float b=sin(c)*envelope;
  float secondary=exp(-pow(abs(.67*front-r)/(.19+.35*u),2.))*exp(-1.23*u);
  float micro=(.67*front-r)*25.;
  float cl=clamp(1.-dist/(48.*lengthScale),0.,1.);
  float initial=exp(-r*r/(.085+u*.24))*exp(-3.*u);
  float impulse=entering?-cos(10.2*u):.7*cos(8.5*u);
  float wave=b+.2*secondary*sin(micro)*cl;
  float dh=.041*wave*damp+.21*initial*impulse;
  float grad=-.358*cos(c)*envelope*damp-.185*cos(micro)*secondary*cl-1.19*initial*r*impulse;
  float ring=1.-smoothstep(.04,.19+.14*u,abs(r-.63*front));
  float foam=(.42*envelope*smoothstep(.08,.98,b)*exp(-1.85*u)+
    (1.-smoothstep(.05,.56+u*.39,r))*exp(-1.35*u)*.48+
    (.26*secondary+.64*ring)*exp(-1.27*u))*(1.-smoothstep(2.,3.4,age));
  total+=vec4(dh*lengthScale,n*grad,foam)*k;
 }
 return total;
}
`;
