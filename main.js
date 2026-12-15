import * as T from 'three';
import {createDive} from './dive.js';
import {ocean,places,seaLevel} from './ocean.js';
import {createRod} from './rod.js';
import {createFish} from './fish.js';
import {Fishing,clamp,readLog,save} from './fishing.js';
import {display,$} from './display.js';
import {wildlife,tackle} from './life.js';
import {makeSpray} from './spray.js';
import {RodMotion} from './motion.js';
import {SeaAudio} from './audio.js';

const {PI,sin,cos,exp,abs,sqrt,min,max,tan}=Math;
const V=(...p)=>new T.Vector3(...p);
const lerp=(a,b,x)=>a+(b-a)*x;
const ease=x=>(x=clamp(x))*x*(3-2*x);
const motion=matchMedia('(prefers-reduced-motion: reduce)').matches;

function start(){
 const canvas=$('view'),log=readLog(),audio=new SeaAudio();
 audio.mute(log.quiet);
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.autoClear=false;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.018,1450);
 cam.position.y=2.03;cam.rotation.order='YXZ';scene.add(cam);
 const sea=ocean(scene),rod=createRod(),rig=tackle(scene),spray=makeSpray(scene,sea),life=wildlife(scene);
 cam.add(rod.group);
 const showroom=new T.Scene(),lens=new T.PerspectiveCamera(40,1,.02,12);
 showroom.environment=scene.environment;showroom.environmentIntensity=1.02;
 const key=new T.DirectionalLight(0xffead3,2.13),rim=new T.DirectionalLight(0x99dbff,2.4),amb=new T.HemisphereLight(0xe7f2ff,0x91bbd1,1.35);
 key.position.set(4,4,5);rim.position.set(-4,2,-3);showroom.add(key,rim,amb);
 const backdrop=new T.WebGLRenderTarget(384,220,{depthBuffer:true});
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:{sceneMap:{value:backdrop.texture}},
  depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 coords;void main(){coords=uv;gl_Position=vec4(position.xy,1.,1.);}',
  fragmentShader:`varying vec2 coords;uniform sampler2D sceneMap;
  void main(){
   vec3 c=vec3(0.);
   for(int i=0;i<40;i++){
    float a=float(i)*2.39996;
    c+=texture2D(sceneMap,coords+sqrt(float(i))*.0045*vec2(.63*cos(a),sin(a))).xyz;
   }
   float s=length((coords-.5)*vec2(.81,1.22));
   vec3 coast=pow(c/40.,vec3(.68));
   gl_FragColor=vec4(vec3(.013,.07,.103)+vec3(.28,.41,.45)*coast*max(.28,1.-s)+vec3(.0,.085,.095)*exp(-s*s*17.),1.);
  }`}));
 screen.frustumCulled=false;screen.renderOrder=-3;showroom.add(screen);

 let dive=null;
 const game=new Fishing(log,()=>{}),ui=display(game);game.emit=event;
 let width=0,height=0,aspect=1,baseFov=55,scale=1,heading=0,zoom=0,tilt=0,camShake=0;
 let panel=null,archived=-1,paused=false,changing=false,initialized=false;
 let fish=null,storedFish=null,trophy=null,spin=0,spinAim=0,spinning=null,realTime=0;
 let shotAim=0,waterPos=V(),tip=V(),end=V(),ndc=V();
 let CAST=V(),wasCast=false,heldBy=null,origin=null,guideBack=null;
 const keys=new Set(),buf=V(),viewer=$('game');
 let gesturePull=0,lastPull=-12,gestureClear=0,releaseHit=false;
 const sensors=new RodMotion(onGesture,onMotionStatus);
 game.motionState='off';game.canSense=RodMotion.supported();
 $('gesture').hidden=!(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0);
 $('gesture').onclick=()=>showMode('motion');
 function onMotionStatus(status){
  game.motionState=status;
  ui.sensorBadge();
  if(panel==='motion')ui.panel('motion');
  if(status==='active'){audio.play('readyGesture');if(!panel)ui.notify('体感已开启，向前轻推抛竿')}
  if(status!=='active')stopPull()
 }
 function stopPull(){
  if(gesturePull>0 && heldBy===null)game.release();
  gesturePull=0;
 }
 function onGesture(type,strength){
  if(!sensors.enabled||type==='stop'||document.hidden||!initialized||changing||trophy)return;
  if(panel==='motion'){ui.practice(type,strength);return}
  if(panel||paused||heldBy!==null||game.t<gestureClear)return;
  const f=game.phase;
  if(type==='cast'){
   if(f==='ready'){
    game.press();game.power=clamp(strength);game.release();
    ui.notify('体感抛竿　'+game.range.toFixed(1)+' m',.92);
   }else if(f==='fight')stopPull();
   return;
  }
  if(type==='pull'){
   if(f==='wait'||f==='nibble'){game.press();game.release();return}
   if(f!=='bite'&&f!=='fight')return;
   if(f==='fight'&&game.tension>.76){stopPull();return}
   game.press();lastPull=game.t;gesturePull=.59+.34*strength;
   if(navigator.vibrate)navigator.vibrate(f==='bite'?36:13)
  }
 }
 sea.changeSite(game.site);
 function resize(){
  width=innerWidth;height=innerHeight;aspect=width/height;
  baseFov=aspect>1.82?Math.atan(1.00/aspect)*360/PI:aspect<1?59:56;
  scale=Math.min(devicePixelRatio||1,2,sqrt(3250000/(width*height)));
  renderer.setPixelRatio(scale);renderer.setSize(width,height,false);
  cam.aspect=lens.aspect=aspect;lens.updateProjectionMatrix();
  backdrop.setSize(Math.max(96,Math.round(254*aspect)),254);
 }
 resize();window.addEventListener('resize',resize);
 function free(obj){if(obj){obj.removeFromParent();obj.userData.dispose()}}
 function removeCatch(){free(fish);fish=null}
 function event(name,payload){
  if(name==='phase'){
   if(payload!=='fight')gesturePull=0;
   if(payload==='ready'&&fish)removeCatch();
   return;
  }
  const g=game,site=g.site;
  if(name==='cast'){
   removeCatch();shotAim=g.castAim;wasCast=false;
   fish=createFish(g.catch.i);fish.visible=false;scene.add(fish);
   camShake=.13;
  }
  if(name==='splash'){
   atWater(waterPos);spray.splash(waterPos.x,waterPos.z,g.t,site,1.03);
   if(g.hit)ui.notify('落在鱼群附近',1.25);
  }
  if(name==='bite'||name==='hook'||name==='twitch'){
   spray.splash(waterPos.x,waterPos.z,g.t,site,name==='twitch'?.19:.83);
   camShake=name==='hook'?.48:.06;
  }
  if(['rise','entry','wake','thrash','land'].includes(name)){
   atWater(waterPos);
   const energy=.74+.48*g.catch.difficulty;
   const kind=name==='land'?'rise':name==='thrash'?'wake':name;
   const force=energy*(name==='land'?1.14:name==='entry'?1.28:name==='wake'?.39:name==='thrash'?.69:1.02);
   const vx=clamp(2.75*cos(g.elapsed*1.93)+1.38*cos(g.elapsed*3.15),-3.4,3.4)*min(1,aspect);
   const vz=g.held?3.4:-.75;
   const offset=name==='wake'?.16:0;
   spray.splash(waterPos.x-vx*offset,waterPos.z-vz*offset,g.t,site,force,kind,vx,vz);
   if(name!=='wake')audio.contact(kind,g.distance,force,clamp(waterPos.x/g.distance*2,-1,1));
   return;
  }
  if(name==='escape'||name==='snap'){
   camShake=.29;removeCatch();
  }
  if(name==='catch')showFish(g.catch.i,false);
  if(name==='release'){
   closeFish();releaseHit=false;
   if(fish){scene.add(fish);fish.visible=true}
   return;
  }
  audio.play(name);
 }
 function viewMode(name){viewer.dataset.mode=name}
 function showFish(i,archive){
  if(archive){archived=i;storedFish=createFish(i);trophy=storedFish;$('overlay').hidden=true}
  else{trophy=fish;archived=-1}
  spin=spinAim=0;showroom.add(trophy);trophy.visible=true;
  viewMode('prize');ui.prize(i,archive)
 }
 function closeFish(){
  if(archived>=0){free(storedFish);storedFish=null}
  else if(trophy)trophy.removeFromParent();
  frame.force=true;trophy=null;spinning=null;archived=-1;$('prize').hidden=true;
  viewMode(panel?'dialog':'game')
 }
 function returnToSea(){
  if(archived>=0){closeFish();openPanel('book');return}
  if(game.phase==='catch'){game.releaseFish();$('returnFish').blur()}
 }
 function showMode(name){
  if(game.phase==='catch'||changing)return;
  if(name==='place'||name==='bait'){
   if(game.phase!=='ready'){ui.notify('收回钓组后可切换');return}
  }
  if(name==='guide'||name==='sonar'||name==='motion')guideBack=panel==='pause'?'pause':null;
  else guideBack=null;
  openPanel(name)
 }
 function openPanel(name){
  stopPull();game.release(true);heldBy=null;keys.clear();panel=name;paused=true;audio.pause(true);
  viewMode('dialog');ui.panel(name)
 }
 function closePanel(){
  if(archived>=0)closeFish();
  if(sensors.status==='pending')sensors.disable();
  gestureClear=game.t+.3;panel=null;guideBack=null;paused=false;$('overlay').hidden=true;audio.pause(false);viewMode('game');
  if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
 }
 function toggleSound(){
  log.quiet=!log.quiet;audio.mute(log.quiet);ui.sound();save(log);
  if(panel==='pause')ui.panel('pause');
 }
 function changeCamera(){
  log.underwater=!log.underwater;save(log);ui.viewerPower(game.phase);
  if(panel==='pause')ui.panel('pause')
 }
 $('cam').onclick=changeCamera;
 function panelAction(action){
  if(action==='sensorOn'){sensors.enable();return}
  if(action==='sensorOff'){sensors.disable();return}
  if(action==='dive')return changeCamera();
  if(action==='sound')return toggleSound();
  if(action==='steady'){log.steady=!log.steady;save(log);ui.panel('pause');return}
  if(action==='close'||action==='cancel'){
   if(action==='cancel'){removeCatch();game.reset();ui.update(heading)}
   closePanel();return
  }
  if(action==='full'){
   try{(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}catch{}
   return
  }
  showMode(action);
 }
 document.addEventListener('fullscreenchange',()=>{if(panel==='pause')ui.panel('pause')});
 function back(){
  if(archived>=0){returnToSea();return}
  if(panel==='motion'&&sensors.status==='pending')sensors.disable();
  if(panel&&guideBack){showMode(guideBack);return}
  if(panel)closePanel();else if(!trophy)showMode('pause');
 }
 $('location').onclick=()=>showMode('place');$('bait').onclick=()=>showMode('bait');
 $('sound').onclick=toggleSound;$('book').onclick=()=>showMode('book');
 $('pause').onclick=back;$('exit').onclick=back;$('sonar').onclick=()=>showMode('sonar');
 $('overlay').addEventListener('click',e=>{if(e.target===$('overlay'))back()});
 $('returnFish').onclick=returnToSea;
 $('content').addEventListener('click',e=>{
  const data=e.target.closest('button')?.dataset;if(!data)return;
  if('place' in data){
   const i=Number(data.place);closePanel();
   if(i===game.site)return;
   $('transition').style.opacity=1;changing=true;
   setTimeout(()=>{
    game.configure(i,game.bait);sea.changeSite(i);ui.setup();
    $('transition').style.opacity=0;changing=false
   },290)
  }else if('bait' in data){game.configure(game.site,Number(data.bait));ui.setup();closePanel()}
  else if('fish' in data)showFish(Number(data.fish),true);
  else if('do'in data)panelAction(data.do)
 });
 $('spin').onpointerdown=e=>{spinning=[e.clientX,spinAim];$('spin').setPointerCapture(e.pointerId)};
 $('spin').onpointermove=e=>{if(spinning)spinAim=spinning[1]+(e.clientX-spinning[0])/width*6};
 $('spin').onlostpointercapture=()=>spinning=null;
 function activate(){if(!audio.ctx||audio.ctx.state!=='running')audio.unlock()}
 document.addEventListener('pointerdown',e=>{
  activate();if(e.target.closest('button:not(#action):not(#returnFish)'))audio.play('click')
 },{capture:true});
 const press=(event)=>{
  if(!initialized||panel||trophy||heldBy!==null||changing||event.button!==0)return;
  stopPull();event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);heldBy=event.pointerId;
  origin={x:event.clientX,aim:game.intent};game.press();
 }
 for(const el of [canvas,$('action')]){
  el.addEventListener('pointerdown',press);
  el.oncontextmenu=e=>e.preventDefault();
 }
 $('action').onclick=e=>{if(e.detail===0&&!panel&&!trophy){game.press();game.release()}};
 window.addEventListener('pointermove',e=>{
  if(panel||trophy||changing)return;
  if(e.pointerId===heldBy&&game.phase==='power')game.intent=clamp(origin.aim+(e.clientX-origin.x)*3.5/width,-1,1);
 });
 const up=(e,cancel)=>{
  if(heldBy===e.pointerId){game.release(cancel);heldBy=null}
 };
 window.addEventListener('pointerup',e=>up(e,false));window.addEventListener('pointercancel',e=>up(e,true));
 window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  activate();const k=e.code;
  if(k==='Space'||k==='ArrowLeft'||k==='ArrowRight')e.preventDefault();
  if(e.repeat)return;
  if(k==='Escape'){back();return}
  if(k==='KeyM'){toggleSound();return}
  if(trophy){if(k==='Space'||k==='Enter'){e.preventDefault();returnToSea()}return}
  if(panel||changing||!initialized)return;
  if(k==='KeyV'){
   changeCamera();
   if($('cam').hidden)ui.notify(log.underwater?'下饵后切换至水下视角':'下饵后保持水面视角')
  }
  if(k==='KeyB')showMode('bait');
  if(k==='KeyJ')showMode('book');
  if(k==='KeyH')showMode('guide');
  if(k==='KeyP')showMode('pause');
  if(k==='ArrowLeft'||k==='ArrowRight'||k==='KeyA'||k==='KeyD')keys.add(k);
  if(k==='Space'&&heldBy===null){stopPull();heldBy='space';game.press()}
 });
 window.addEventListener('keyup',e=>{
  keys.delete(e.code);if(e.code==='Space'&&heldBy==='space'){game.release();heldBy=null}
 });
 window.addEventListener('blur',()=>{
  keys.clear();heldBy=null;
  if(!panel&&!trophy){game.release(true);if(['fight','wait','bite','nibble','cast'].includes(game.phase))showMode('pause')}
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){game.release(true);heldBy=null;keys.clear();audio.pause(true);if(!panel&&!trophy&&game.phase!=='ready')showMode('pause')}
  else audio.pause(paused)
 });
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!panel&&!trophy)showMode('pause')});
 canvas.addEventListener('webglcontextrestored',()=>{resize()});

 function directions(){
  const w=max(1.62,2*tan(baseFov*PI/360)*aspect*1.284);
  const offset=aspect<1?-(1-aspect)*.181:0;
  const orbit=lerp(.119,.064,clamp((aspect-.65)/1.24));
  return {w,offset,orbit};
 }
 function atWater(v){
  const g=game,d=g.distance,t=g.t,active=g.phase==='fight',a=g.elapsed;
  const {offset,orbit}=directions();
  const heading=offset+shotAim*(orbit+min(.102,.23*aspect));
  let lateral=active?(sin(a*1.93)*.63+sin(a*3.15)*.17)*min(d*.28,2.2)*min(1,a*1.4):sin(t*1.3)*.084;
  lateral*=min(1,aspect);
  const x=d*sin(heading)+lateral,z=-d*cos(heading)+.055*cos(t);
  return v.set(x,seaLevel(x,z,t,g.site),z)
 }

 let lift=0,bend=0;
 function renderSea(dt){
  const g=game,f=g.phase,t=g.t,a=g.elapsed,p=g.power;
  const cast=f==='cast',fight=f==='fight',land=f==='land',bite=f==='bite';
  const float=['wait','nibble','bite'].includes(f);
  const gentle=motion||log.steady?0:1;
  const {offset,orbit,w}=directions();

  sea.uniforms.widthAtUnit.value=w;
  const aim=g.aim;
  const approaching=fight?ease((a-g.leapAt+.62)/.56)*(1-ease((a-g.leapAt-.86)/.42)):0;
  const desiredZoom=float?.17:fight?.13+.15*approaching*gentle:0;
  zoom=lerp(zoom,desiredZoom,1-exp(-3.2*dt));
  const dip=fight?max(0,.33*(1-clamp((g.distance-3.2)/6.6))):land?.19:0;
  const targetTilt=f==='release'?-.275*(1-ease((a-.66)/.34)):float?.042:fight?.016-dip-.032*approaching:land?-.18:0;
  tilt=lerp(tilt,targetTilt,1-exp(-dt*4.5));
  camShake*=exp(-dt*4.5);
  cam.fov=baseFov*(1-zoom);cam.updateProjectionMatrix();
  const yaw=offset+aim*orbit;
  cam.rotation.set(-.099+tilt+gentle*(.0039*sin(t*.91)+.0021*sin(t*1.7)+.06*camShake*sin(t*27)),-yaw+gentle*.003*cos(t*.43),gentle*(.0049*cos(t*.91)+.023*camShake*cos(17*t)),'YXZ');
  cam.position.y=2.06+gentle*(.039*sin(t*1.4)+.024*cos(t*1.68));
  cam.updateMatrixWorld();heading=(yaw-offset)*180/PI+aim*4.4;
  let l=0,b=0;
  if(f==='power'){l=.04+.37*ease(a/.95);b=.033}
  if(cast){
   l=a<.156?lerp(.04+.37*ease((p*1.46)/.95),.88,ease(a/.156)):a<.42?lerp(.88,-.48,ease((a-.156)/.264)):lerp(-.48,-.12,ease((a-.42)/.35));
   b=.37*exp(-((a-.287)**2)/.006);
  }
  if(float){l=-.095+.2*g.wiggle;b=bite?.18+.12*sin(a*14):f==='nibble'?.098+.042*cos(a*15):.035}
  if(fight){l=.059+.31*exp(-a*5.4)+.025*sin(a*4);b=.2+.65*g.tension+.073*sin(a*12)*g.run}
  if(fight)l+=.139*exp(-6.5*max(0,t-lastPull));
  if(land){l=.09+.61*ease(a/.76);b=.58*(1-a)}
  if(f==='release'){l=.53*(1-ease(a/.89));b=.04}
  if(f==='fail'){l=.18*exp(-a*3.45)*sin(13*a)}
  lift=lerp(lift,l,1-exp(-dt*(cast?36:15)));bend=lerp(bend,b,1-exp(-dt*20));
  rod.update({time:t,bend,lift,sway:aim*.61+(fight?.28*sin(a*1.93):0),reel:g.reel,aspect,fov:cam.fov});
  tip.copy(rod.tip).applyMatrix4(cam.matrixWorld);
  const dangling=!float&&!fight&&!land&&(!cast||a<.223);
  const noHook=f==='release'&&a<.84;
  let slack=.009,scale=.91,show=!noHook;
  rig.thread.visible=show;
  if(fish&&fish.parent===scene)fish.visible=false;
  const seaTarget=sea.uniforms.target.value;seaTarget.w=0;
  if(dangling){
   end.copy(tip);end.y-=.68+.049*sin(t*1.16);end.x+=.08*sin(t*1.42)-.025;end.z+=.108*cos(t*1.46);
   if(cast){CAST.copy(end);wasCast=true}
  }else{
   atWater(waterPos);end.copy(waterPos);
   const size=clamp(g.distance*.184,1.18,7.6);
   if(cast){
    if(!wasCast){CAST.set(0,3.61,-1.35);wasCast=true}
    const u=clamp((a-.223)/(g.flight-.223));
    end.lerpVectors(CAST,waterPos,u);
    end.y+=sin(u*PI)*(1.83+2*p);
    slack=u*(1-u)*2.6;scale=lerp(1,size,u)
   }else if(float){
    const nib=f==='nibble'?.174*abs(sin(a*8.3)):0;
    scale=size;end.y+=.009*size+g.wiggle*.21-nib*size-(bite?.221*size*ease(a/.32):0);
    slack=bite?.015:.133+abs(sin(t*1.51))*.091;
    seaTarget.set(end.x,end.z,0,bite?2.34:f==='nibble'?1.95:1.1)
   }else{
    show=false;slack=fight?(1-g.tension)*.11:0;
    const u=land?ease(a/.77):0,leap=land?1:game.jump;
    if(land){end.y+=u*2.12;end.z+=u*.93}
    if(fish){
     const len=max(.67,g.catch.cm*.01)*min(3,.96+g.distance*.057);
     const low=land?0:clamp(1-(g.distance-3.3)/2.7);
     fish.scale.setScalar(len);
     fish.position.copy(end);
     fish.position.y+=land?.09:.83*leap*max(1,len*.6)-.26*len+.31*low*len;
     fish.rotation.order='YXZ';
     fish.rotation.set(.43*cos(8*a),.37+.5*sin(2.23*a),land?.97+.18*sin(a*13):leap>.03?1.02*cos((a-g.leapAt)*PI):.16*sin(a*9));
     fish.userData.swim(t,.93);
     fish.visible=land||leap>.02||low>.12;
     if(fish.visible){
      end.copy(buf.set(len*.47,0,0).applyQuaternion(fish.quaternion)).add(fish.position);
     }
    }
    seaTarget.set(waterPos.x,waterPos.z,0,2.5)
   }
  }
  if(f==='release'&&fish){
   // Release follows a ballistic arc. The centre passes through the local
   // displaced surface at 0.57 s. The entry keeps evolving after the HUD resets.
   const length=clamp(g.catch.cm*.0104,.49,1.59);
   const x=sin(yaw)*3.15+(a-.69)*.95*min(1,aspect),z=-2.38-a*2.09;
   fish.position.set(x,seaLevel(x,z,t,g.site)+1.43+.286*a-4.905*a*a,z);
   fish.rotation.set(.19*sin(7*a),.47+.36*a,-.21-.84*ease(a/.62),'YXZ');
   fish.scale.setScalar(length);fish.visible=a<.84;fish.userData.swim(t,.85);
   if(!releaseHit&&a>=.538){
    releaseHit=true;const power=.77+length*.34;
    spray.splash(x+.15,z,t,g.site,power,'release',.95,-2.09);
    audio.contact('release',3.4,power,.04)
   }
  }
  rig.line(tip,end,slack,t,scale,show,dangling,g.bait);
  sea.uniforms.t.value=t;life(t,g.site);spray.update(t);
  const tag=$('floatTag');
  const diving=!!log.underwater && !trophy && (float||fight) && g.catch!==null;
  audio.underwater(diving);
  if(diving){
   tag.style.display='none';
   if(!dive)dive=createDive(renderer,sea.uniforms.noiseField.value,scene.environment);
   dive(g,dt,aspect);
   return;
  }
  if(float&&!bite){
   ndc.copy(waterPos);ndc.y+=.175*scale;ndc.project(cam);
   tag.style.display='block';
   tag.style.transform='translate(-50%,-100%) translate('+Math.round((ndc.x*.5+.5)*width)+'px,'+Math.round((.5-.5*ndc.y)*height-15)+'px)';
   tag.textContent=g.range.toFixed(1)+' m';
  }else tag.style.display='none';
  sea.prepare(renderer,g.site,t);
  if(trophy)renderer.setRenderTarget(backdrop);
  renderer.clear();renderer.render(scene,cam);
  if(trophy)renderer.setRenderTarget(null);
 }
 function renderTrophy(dt){
  spin=lerp(spin,spinAim,1-exp(-dt*13));
  const t=realTime,h=2.12*Math.tan(lens.fov*PI/360)*2;
  const size=min((height<590?.77:1.03),aspect*.79)*h;
  trophy.position.set(0,h*(.026+.012*sin(t*1.77)),-2.12);
  trophy.rotation.set(.035*sin(t*.92),spin+.19*sin(t*.67),.032*cos(t*1.38),'YXZ');
  trophy.scale.setScalar(size);trophy.userData.swim(t,.13);
  renderer.clear();renderer.render(showroom,lens)
 }
 let previous=0,frames=0,frameTime=0;
 function frame(now){
  const raw=previous?(now-previous)*.001:.016,dt=clamp(raw,0,.155);previous=now;
  realTime+=dt;
  if(!paused&&!changing&&game.phase!=='catch'){
   const direction=(keys.has('ArrowRight')||keys.has('KeyD')?1:0)-(keys.has('ArrowLeft')||keys.has('KeyA')?1:0);
   if(direction)game.intent=clamp(game.intent+direction*dt*1.21,-1,1);
   if(gesturePull>0){
    gesturePull=max(.0001,gesturePull-dt);
    if(gesturePull<.002||game.tension>.775||game.phase!=='fight')stopPull();
   }
   const steps=Math.ceil(dt/.028);
   for(let step=0;step<steps;step++)game.update(dt/steps);
  }
  if(!paused||trophy||!initialized||frame.force){
   renderSea(dt);frame.force=false;
   if(trophy)renderTrophy(dt);
   if(!panel)ui.update(heading);
  }
  if(!initialized&&sea.uniforms.farSky.value.image?.width){
   initialized=true;$('boot').style.opacity=0;setTimeout(()=>$('boot').hidden=true,410);
  }
  if(initialized&&raw<.4&&!paused&&!trophy){
   frames++;frameTime+=raw;
   if(frames>=80){
    if(frameTime/frames>.037&&scale>.85){scale=max(.84,scale*.84);renderer.setPixelRatio(scale);renderer.setSize(width,height,false)}
    frames=0;frameTime=0;
   }
  }
  audio.update({time:game.t,wind:places[game.site].wind,reeling:game.phase==='fight'&&game.held,tension:game.phase==='fight'?game.tension:0});
  requestAnimationFrame(frame);
 }
 window.addEventListener('resize',()=>{frame.force=true});
 if(TESTING)Object.assign(window,{game,ui,frame,rig,scene,cam,audio,sensors,sea,spray,renderer,showFish,openPanel,closePanel,returnToSea});
 requestAnimationFrame(frame)
}

try{start()}catch(e){console.error(e);$('loading').textContent='无法启动 3D 画面。请在支持 WebGL 2 的浏览器中启用硬件加速后重新打开。'}
