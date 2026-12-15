import {Fishing,readLog,save,total,catchData,schools,matchSchool} from './fishing.js'
import {species} from './fish.js'
import assert from 'node:assert/strict'
let seed=12152026
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
let data=new Map()
globalThis.localStorage={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null}
let dt=1/60
const fresh=(site=0,bait=0,log=readLog())=>{
 const events=[]
 const g=new Fishing(log,(...e)=>events.push(e))
 g.events=events
 g.configure(site,bait)
 return g
}
function tick(g,delay){
 while(delay>1e-8){const d=Math.min(dt,delay);g.update(d);delay-=d}
}
function to(g,phase,max=60){
 let t=g.t
 while(g.phase!==phase&&g.t-t<max)g.update(dt)
 assert.equal(g.phase,phase)
 return g.t-t
}
function start(g,range,aim=0){
 g.intent=aim
 g.press()
 assert.equal(g.phase,'power')
 tick(g,(range-9)/37*1.46)
 g.release()
 assert.equal(g.phase,'cast')
 assert(Math.abs(g.range-range)<.000001)
}
function strike(g){
 const tt=g.t
 const a=to(g,'wait')
 assert(a>=g.flight-1e-8&&a<=g.flight+dt+1e-8)
 const b=to(g,'nibble')
 assert(b>=(g.hit?1.1:1.85)&&b<(g.hit?2.16:4.11)+dt)
 const c=to(g,'bite')
 assert(c>=.94&&c<=.94+dt+1e-8)
 tick(g,.31)
 g.press()
 assert.equal(g.phase,'fight')
 return [g.t-tt-.31,a,b,c]
}
function fight(g,lo=.35,hi=.75,reaction=.15){
 let start=g.t,changes=0,next=0
 while(g.phase==='fight'&&g.t-start<100){
  if(g.t>=next){
   if(g.held&&g.tension>hi){g.release();changes++}
   else if(!g.held&&g.tension<lo){g.press();changes++}
   next=g.t+reaction-1e-8
  }
  g.update(dt)
 }
 assert(['land','fail'].includes(g.phase))
 return [g.t-start,changes,g.phase==='land'?1:0]
}
function finish(g){
 const prev=total(g.log)
 const prevKg=g.log.fish[g.catch.i].kg,prevCm=g.log.fish[g.catch.i].cm
 const d=to(g,'catch')
 assert(d>=.79&&d<.79+dt)
 assert.equal(g.log.fish[g.catch.i].kg,Math.max(prevKg,g.catch.kg))
 assert.equal(g.log.fish[g.catch.i].cm,Math.max(prevCm,g.catch.cm))
 assert.equal(total(g.log),prev+1)
 const before=JSON.stringify(g.log)
 tick(g,2);assert.equal(JSON.stringify(g.log),before)
 assert.equal(JSON.stringify(readLog()),before)
 g.releaseFish()
 const e=to(g,'ready')
 assert(e>=.96-1e-8&&e<=.96+dt+1e-8)
 assert.equal(g.held,false);assert.equal(g.range,0);assert.equal(g.catch,null)
}
let g=fresh()
for(const [time,m] of [[0,9],[.73,27.5],[1.46,46],[2.19,27.5],[2.92,9],[4.38,46]]){
 g.press();tick(g,time);g.release();assert(Math.abs(g.range-m)<1e-8);g.reset()
}
g.press();tick(g,1.1);g.release(true);assert.equal(g.phase,'ready')
g.intent=-1;tick(g,1.1);start(g,24,-1);assert(g.castAim<-.99)
to(g,'wait');const init=g.biteAt;g.press();g.release();g.press();g.release();assert.equal(g.biteAt,init-.38)
to(g,'bite');tick(g,2.44);assert.equal(g.phase,'bite');tick(g,.02);assert.equal(g.reason,'错过咬钩')
tick(g,.2);g.press();assert.equal(g.phase,'fail');tick(g,.3);g.press();assert.equal(g.phase,'power');g.release(true)
start(g,46);strike(g);let broken=fight(g,0,1);assert.equal(g.reason,'断线了');to(g,'ready')
start(g,46);strike(g);g.release();const slack=to(g,'fail');assert.equal(g.reason,'鱼脱钩了');to(g,'ready');assert.equal(total(g.log),0)
console.log('Cast/recovery tests passed. Long cast failure, sustained hold',broken[0].toFixed(2),'s, slack escape',slack.toFixed(2),'s')
for(let i=0;i<6;i++) {
 const [site,bait,r]=[[0,0,12],[0,0,15],[0,1,22],[2,1,28],[1,2,38],[2,2,44]][i]
 const hist=Array(6).fill(0)
 for(let j=0;j<10000;j++)hist[catchData({site,bait,range:r,hit:true}).i]++
 console.log('Hit probabilities',site,bait,r,'m',hist.map(v=>(v/100).toFixed(1)+'%').join(' '))
}
for(let fps of [36,60,120]){
 dt=1/fps
 const all=fresh()
 const lengths=[[],[],[],[],[],[]]
 const hitDelays=[],missDelays=[]
 for(let [site,bait,range,aim] of [[0,0,12,-.56],[0,0,15,0],[0,1,22,.26],[2,1,28,.39],[1,2,38,-.09],[2,2,44,.15]]){
  all.configure(site,bait)
  for(let j=0;j<50;j++){
   start(all,range,aim)
   const tm=strike(all);
   (all.hit?hitDelays:missDelays).push(tm[0])
   const [a,b,c]=fight(all,.37,.76,.25);assert.equal(c,1)
   lengths[all.catch.i].push([a,b])
   finish(all)
  }
 }
 assert(lengths.every(a=>a.length))
 console.log(fps+' FPS, all 300 success, cast to bite times: school',Math.min(...hitDelays).toFixed(2),Math.max(...hitDelays).toFixed(2),'other',Math.min(...missDelays).toFixed(2),Math.max(...missDelays).toFixed(2))
 for(let [i,a] of lengths.entries())console.log(species[i].name,'n='+a.length,'fight seconds',Math.min(...a.map(b=>b[0])).toFixed(2),Math.max(...a.map(b=>b[0])).toFixed(2),'max toggles',Math.max(...a.map(b=>b[1])))
 assert.equal(total(readLog()),300)
 data.clear()
}
const old=localStorage
globalThis.localStorage={setItem:()=>{throw Error()},getItem:()=>{throw Error()}}
g=fresh();start(g,9);strike(g);fight(g);to(g,'catch')
assert.equal(g.saved,false);assert.equal(total(g.log),1);assert(!save(g.log))
console.log('Blocked storage recovery passed')
globalThis.localStorage=old
for(let r of [9,13,16,22,28,40,46]){
 const rates=[0,0,0,0,0]
 for(let j=0;j<500;j++)for(let [idx,params] of [[.1,1,.2],[.36,.76,.3],[.36,.76,.5],[.70,.77,.3],[.70,.77,.5]].entries()){
  let site=r<22?0:r<40?1:2,bait=site
  g=fresh(site,bait);start(g,r);strike(g);rates[idx]+=fight(g,...params)[2]
 }
 console.log('range',r,'hold, 300ms/500ms sampling @36-76%, @70-77%',rates.map(v=>(v/5).toFixed(1)+'%').join(' '))
}
