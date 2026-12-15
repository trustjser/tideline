import {species} from './fish.js';

export const baits=[
 ['南极虾','适合近岸浅水，鲐鱼和真鲷尤其喜欢。'],
 ['沙丁鱼','中距离抛投，容易引来花鲈和鰤鱼。'],
 ['金色铁板','远投搜索外海，吸引鲯鳅和黄鳍金枪鱼。']
];
export const clues=[
 '白礁湾 · 南极虾 · 近投','白礁湾 · 南极虾 · 近投','白礁湾 · 沙丁鱼 · 中投',
 '暮色礁门 · 沙丁鱼 · 中投','青屿浅滩 · 金色铁板 · 远投','暮色礁门 · 金色铁板 · 远投'
];
const {min,max,sin,cos,abs,PI,pow}=Math;
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export const weight=k=>k.toFixed(k>=10?1:2);
const saveKey='tideline:log:2';
export function readLog(){
 try{
  const r=JSON.parse(localStorage.getItem(saveKey));
  if(r&&Array.isArray(r.fish)&&r.fish.length===6&&r.fish.every(x=>x&&Number.isInteger(x.count)&&Number.isFinite(x.kg)&&Number.isFinite(x.cm)))return r;
 }catch{}
 return {fish:species.map(()=>({count:0,kg:0,cm:0})),site:0,bait:0,quiet:false,steady:false};
}
export function save(log){try{localStorage.setItem(saveKey,JSON.stringify(log));return true}catch{return false}}
export function total(log){return log.fish.reduce((a,r)=>a+r.count,0)}
export function schools(site,t){
 return [[-.54+.14*sin(t*.25+site),14+2.3*sin(t*.22),3],[.36+.25*cos(t*.17+site),27+2.1*sin(t*.24),4],[-.09+.43*sin(t*.137),41.5+2.6*cos(t*.17),5]];
}
export function matchSchool(site,t,aim,d){
 return schools(site,t).some(([x,y])=>Math.hypot((aim-x)/.38,(d-y)/5.1)<1);
}
export function catchData(state){
 const {site,bait,range,hit}=state;
 const area=[[3,2.8,3,1,.38,.08],[1.4,1.2,.45,1.8,4,.6],[.75,1.55,1.14,3,1.18,2.9]][site];
 const scent=[[3.1,2.8,1.2,.7,.46,.23],[.88,.85,2.8,2.47,1.2,.78],[.55,.62,1.12,1.45,2.26,2.85]][bait];
 const mid=[12,15,22,28,36,44], far=[1,1.18,1.2,1,1.08,.62];
 const w=species.map((_,i)=>{
  const d=(range-mid[i])/13.2;
  return area[i]*scent[i]*(.085+Math.exp(-d*d))*far[i]*(i>=4?.015+.985*clamp((range-12)/19)**2:1)*(hit&&i>=3?1.7:1);
 });
 let u=Math.random()*w.reduce((a,b)=>a+b);
 const i=Math.max(0,w.findIndex(x=>(u-=x)<0));
 const s=species[i],q=clamp(Math.random()*.88+.052*hit+.068*range/46);
 const cm=Math.round(s.minCm+(s.maxCm-s.minCm)*q);
 const kg=+(s.minKg+(s.maxKg-s.minKg)*q**1.68).toFixed(2);
 return {i,kg,cm,difficulty:(s.rarity-1)*.21+.25*q};
}

export class Fishing {
 constructor(log,emit){
  this.emit=emit;this.log=log;this.site=clamp(log.site|0,0,2);this.bait=clamp(log.bait|0,0,2);
  this.t=0;this.reel=0;this.aim=this.intent=0;this.reset();
 }
 set(phase){this.phase=phase;this.elapsed=0;this.emit('phase',phase)}
 reset(){
  this.held=false;this.range=0;this.distance=0;this.power=0;this.tension=0;this.slack=0;
  this.strike=0;this.hit=false;this.run=0;this.jump=0;this.catch=null;this.wiggle=0;this.set('ready')
 }
 configure(site,bait){
  if(this.phase!=='ready')return;
  this.site=this.log.site=site;this.bait=this.log.bait=bait;save(this.log);
  this.aim=this.intent=0;
 }
 press(){
  if(this.held)return;
  if(this.phase==='fail'&&this.elapsed>.42)this.reset();
  if(this.phase==='ready'){this.held=true;this.set('power')}
  else if(this.phase==='wait'||this.phase==='nibble'){
   if(this.wiggle<=0){this.wiggle=.44;this.biteAt-=.38;this.emit('twitch')}
  }else if(this.phase==='bite'){
   this.held=true;this.tension=.38;this.slack=0;this.fatigue=1;this.nextSplash=.8;this.leapAt=1.2;this.airborne=false;this.nextWake=.32;
   this.set('fight');this.emit('hook');
  }else if(this.phase==='fight'){this.held=true}
  else if(this.phase==='catch'&&this.elapsed>.26)this.releaseFish();
 }
 release(cancel=false){
  this.held=false;
  if(this.phase==='power'){
   if(cancel){this.reset();return}
   this.distance=this.range=9+37*this.power;
   this.flight=.86+.45*this.power;
   this.hit=matchSchool(this.site,this.t,this.aim,this.range);
   this.castAim=this.aim;
   this.catch=catchData(this);this.set('cast');this.emit('cast')
  }
 }
 releaseFish(){if(this.phase==='catch'){this.set('release');this.emit('release')}}
 fail(reason){this.reason=reason;this.held=false;this.set('fail');this.emit(reason==='断线了'?'snap':'escape')}
 score(){
  const r=this.log.fish[this.catch.i];this.first=!r.count;this.record=this.catch.kg>r.kg;
  r.count++;r.kg=max(r.kg,this.catch.kg);r.cm=max(r.cm,this.catch.cm);
  this.saved=save(this.log);this.set('catch');this.emit('catch')
 }
 update(dt){
  this.t+=dt;this.elapsed+=dt;this.wiggle=max(0,this.wiggle-dt);
  const a=this.elapsed;
  if(this.phase==='ready'||this.phase==='power')this.aim+=(this.intent-this.aim)*(1-Math.exp(-8*dt));
  switch(this.phase){
   case 'power':
    this.power=1-abs(a/1.46%2-1);break;
   case 'cast':
    if(a>this.flight){
     this.biteAt=(this.hit?1.1:1.85)+Math.random()*(this.hit?1.06:2.26);
     this.set('wait');this.emit('splash')
    }
    break;
   case 'wait':
    if(a>=this.biteAt){this.set('nibble');this.emit('nibble')}
    break;
   case 'nibble':
    if(a>.94){this.set('bite');this.emit('bite')}
    break;
   case 'bite':
    if(a>2.45)this.fail('错过咬钩');break;
   case 'fight':{
    const d=this.catch.difficulty;
    const wave=sin(a*(1.9+.39*d)-1.7)+.34*sin(a*4.1);
    this.run=clamp((wave+.04)*1.5)*this.fatigue;
    this.fatigue=clamp(this.fatigue-dt*(this.held?.055:.009)*(1-d*.43),.23,1);
    const tug=(this.held?.233+.063*d:-.37)+this.run*(.18+.145*d);
    this.tension=clamp(this.tension+dt*tug);
    this.slack=this.tension<.075?this.slack+dt:0;
    if(this.tension>=1){this.fail('断线了');break}
    if(this.slack>2.1){this.fail('鱼脱钩了');break}
    const gain=(this.tension<.215?.52:this.tension>.83?.82:1);
    const speed=(4.74+this.range*.076)*(1.13-.47*d);
    if(this.held){
     this.reel+=dt*(10.3-this.tension*3.6);
     this.distance-=dt*speed*gain*(1-this.run*.68);
    }else this.distance=Math.min(this.range+5,this.distance+dt*(.13+1.47*this.run+.52*d));
    const jt=(a-this.leapAt)/.98;
    this.jump=jt>0&&jt<1?4*jt*(1-jt):0;
    if(jt>=.012 && !this.airborne){this.airborne=true;this.emit('rise')}
    if(jt>=.955){this.airborne=false;this.leapAt=a+2.1+Math.random()*1.3;this.emit('entry')}
    if(!this.airborne && a>this.nextWake){
     this.nextWake=a+.25+Math.random()*.085;
     if(this.held||this.run>.32)this.emit('wake')
    }
    if(!this.airborne&&a>this.nextSplash){this.nextSplash=a+.47+Math.random()*.76;this.emit('thrash')}
    if(this.distance<3.25){this.distance=3.25;this.held=false;this.set('land');this.emit('land')}
    break;
   }
   case 'land':
    if(a>.79)this.score();break;
   case 'release':
    if(a>.96)this.reset();break;
   case 'fail':
    if(a>2.38)this.reset();break;
  }
 }
}
