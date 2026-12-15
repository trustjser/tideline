// Replay a modelled short phone stroke through the actual DOM event handler.
import assert from 'node:assert/strict';
import {RodMotion} from './motion.js';
const {sin,cos,PI}=Math;
const timers=new Map();
let clock=0,id=0;
globalThis.setTimeout=(cb,ms)=>{timers.set(++id,[clock+ms,cb]);return id};
globalThis.clearTimeout=id=>timers.delete(id);
function advance(ms){
  clock+=ms;
  for(const [k,[at,cb]] of timers)if(at<=clock){timers.delete(k);cb()}
}
class FakeTarget{
  callbacks=new Map();
  addEventListener(type,fn){assert(!this.callbacks.has(type));this.callbacks.set(type,fn)}
  removeEventListener(type,fn){if(this.callbacks.get(type)===fn)this.callbacks.delete(type)}
  send(type,props){this.callbacks.get(type)?.({timeStamp:clock,...props})}
}
assert.equal(RodMotion.supported(),false);
globalThis.window=Object.assign(new FakeTarget(),{
  location:{protocol:'http:'},isSecureContext:false,screen:{orientation:{angle:0}},
  DeviceMotionEvent:{}
});
globalThis.document=new FakeTarget();
const statuses=[],gestures=[];
const rod=new RodMotion((gesture,strength)=>gestures.push([gesture,strength]),s=>statuses.push(s));
assert.equal(await rod.enable(),false);assert.equal(rod.status,'unavailable');
window.location.protocol='file:';
assert(RodMotion.supported());
window.isSecureContext=true;
let asked=0;
window.DeviceMotionEvent.requestPermission=async()=>{asked++;return 'denied'};
const denied=rod.enable();
assert.equal(asked,1);
assert.equal(await denied,false);
assert.equal(rod.status,'denied');
window.DeviceMotionEvent.requestPermission=()=>{throw Object.assign(new Error(),{name:'NotAllowedError'})};
assert.equal(await rod.enable(),false);
assert.equal(rod.status,'denied');
let done;
window.DeviceMotionEvent.requestPermission=()=>new Promise(resolve=>done=resolve);
const cancelled=rod.enable();
const duplicate=rod.enable();
rod.disable();
done('granted');
assert.deepEqual(await Promise.all([cancelled,duplicate]),[false,false]);
assert.equal(window.callbacks.size,0);
delete window.DeviceMotionEvent.requestPermission;
const silent=rod.enable();
for(let i=0;i<66;i++){
  advance(50);
  window.send('devicemotion',{acceleration:{x:null,y:undefined,z:NaN},accelerationIncludingGravity:null});
}
assert.equal(await silent,false);
assert.equal(rod.status,'unavailable');
assert.equal(window.callbacks.size,0);
const test=(fps,mode,tilt,angle,polarity=1)=>{
  const interval=1000/fps;
  const phi=angle*PI/180;
  const theta=tilt*PI/180;
  const s=sin(phi),c=cos(phi);
  window.screen.orientation.angle=angle;
  function sample(forward=0,side=0,spin=0,up=0,twist=0){
    advance(interval);
    const vec=(right,top,z)=>({
      x:polarity*(c*right+s*top),
      y:polarity*(-s*right+c*top),
      z:polarity*z
    });
    const top=forward*cos(theta)+up*sin(theta);
    const z=-forward*sin(theta)+up*cos(theta);
    const acceleration=mode==='raw'?null:mode==='legacy'?{x:0,y:0,z:0}:vec(side,top,z);
    const accelerationIncludingGravity=mode==='linear'?null:vec(side,top+9.81*sin(theta),z+9.81*cos(theta));
    const rotationRate=mode==='both'?{alpha:-c*spin,beta:s*spin,gamma:twist}:null;
    window.send('devicemotion',{interval,acceleration,accelerationIncludingGravity,rotationRate});
  }
  function coast(ms){for(let t=0;t<ms;t+=interval)sample()}
  function stroke(power,rate=0){
    for(let t=0;t<=280;t+=interval){
      const ramp=sin(t/280*2*PI);
      sample(power*ramp,0,rate*sin(t/280*PI));
    }
    coast(550);
  }
  function noises(){
    for(let t=0;t<1500;t+=interval){
      sample(.45*sin(t/50),10*sin(t/97),28*cos(t/48),.65*cos(t/59),200*sin(t/50));
    }
    coast(400);sample(18,0);coast(800);
  }
  return {coast,stroke,noises,sample};
};
window.DeviceMotionEvent.requestPermission=()=>Promise.resolve('granted');
let cases=0;
for(const fps of [20,30,60,120]){
  for(const angle of [0,90,180,270,-90]){
    for(const tilt of [0,37,73,90]){
      for(const mode of ['both','linear','raw','legacy']){
        for(const polarity of mode==='linear'?[1]:[-1,1]){
          const {coast,stroke,noises}=test(fps,mode,tilt,angle,polarity);
          gestures.length=0;
          const enabled=rod.enable();await Promise.resolve();
          coast(420);
          assert.equal(await enabled,true);
          assert.equal(rod.enabled,true);
          noises();
          assert.deepEqual(gestures,[]);
          stroke(6);stroke(-7);stroke(13);
          if(mode==='both'){stroke(0,210);stroke(0,-230)}
          const expected=['cast','stop','pull','stop','cast','stop'];
          if(mode==='both')expected.push('cast','stop','pull','stop');
          const detail=JSON.stringify({fps,angle,tilt,mode,polarity,gestures});
          assert.deepEqual(gestures.map(v=>v[0]),expected,detail);
          assert(gestures[0][1]<gestures[4][1],detail);
          assert(gestures.every(([type,s])=>s>=0&&s<=1&&(type==='stop'?s===0:s>0)));
          rod.disable();
          assert.equal(window.callbacks.size+document.callbacks.size+timers.size,0);
          cases++;
        }
      }
    }
  }
}
delete window.DeviceMotionEvent.requestPermission;
const {coast,sample,stroke}=test(60,'both',35,0);
gestures.length=0;
const enabled=rod.enable();coast(300);
assert(await enabled);
document.hidden=true;document.send('visibilitychange');stroke(-7);stroke(6);
document.hidden=false;document.send('visibilitychange');
assert.deepEqual(gestures,[]);
coast(400);
for(let i=0;i<7;i++)sample(7);
assert.equal(gestures.at(-1)[0],'cast');
advance(500);
assert.equal(gestures.at(-1)[0],'stop');
coast(350);
stroke(-8);
assert.deepEqual(gestures.map(v=>v[0]),['cast','stop','pull','stop']);
rod.disable();
assert.equal(window.callbacks.size+document.callbacks.size+timers.size,0);
console.log('PASS',cases,'streams across 4 rates, 5 rotations, 4 inclinations, raw / linear / legacy / fused inputs; permission, timeout, disable race, noise rejection, braking, strength, stop and visibility.');
