const assert=require('node:assert/strict');
module.exports=async(p,shot)=>{
 const act=(f,arg)=>p.evaluate(f,arg);
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));
 await act(()=>{window.requestAnimationFrame=()=>0});
 await p.waitForTimeout(450);
 await act(()=>{
  window.next=performance.now();window.render=(s=.075)=>frame(next+=s*1000);
  window.sim=(t)=>{while(t>.0001){let dt=Math.min(t,.025);game.update(dt);t-=dt}render(.017)};
  window.time=1551;
  window.signal=(a,n=10)=>{
   for(let i=0;i<n;i++){
    const e=new Event('devicemotion');
    const d={acceleration:{x:0,y:a,z:0},accelerationIncludingGravity:{x:0,y:a,z:9.81},rotationRate:{alpha:0,beta:0,gamma:0},timeStamp:time,interval:16.7};
    for(const [k,v]of Object.entries(d))Object.defineProperty(e,k,{value:v});
    window.dispatchEvent(e);time+=16.7
   }
  };
  window.swing=(a)=>{signal(a,7);signal(-a*.65,6);signal(0,26)};
  render();
 });
 const click=selector=>act(selector=>document.querySelector(selector).click(),selector);
 console.log('capabilities',await act(()=>[!!window.DeviceMotionEvent,game.canSense,navigator.maxTouchPoints,matchMedia('(pointer:coarse)').matches]));
 await click('#gesture');
 await act(()=>{window.DeviceMotionEvent.requestPermission=async()=> 'denied'});
 await click('[data-do=sensorOn]');
 assert.equal(await act(()=>sensors.status),'denied');
 await act(()=>{window.DeviceMotionEvent.requestPermission=async()=> 'granted'});
 await click('[data-do=sensorOn]');await act(()=>{signal(0,30);swing(5)});
 assert.match(await act(()=>document.getElementById('trial').textContent),/前推/);
 assert.equal(await act(()=>game.phase),'ready');await shot('training');
 await click('[data-do=close]');await act(()=>{sim(.42);swing(4.2);render()});
 assert.equal(await act(()=>game.phase),'cast');
 console.log('gesture cast',await act(()=>game.distance));
 await act(()=>sim(1.18));await shot('phone-water');
 await act(()=>{while(['wait','nibble'].includes(game.phase))game.update(.02);render()});
 await shot('phone-bite');
 await act(()=>{swing(-6);render()});
 assert.equal(await act(()=>game.phase),'fight');
 let n=0;
 for(let j=0;j<150;j++){
  let [f,held,t,g]=await act(()=>[game.phase,game.held,game.tension,game.distance]);
  if(f!=='fight')break;
  if(!held&&t<.48){await act(()=>swing(-5.6));n++}
  await act(()=>{render(.123);render(.11)})
 }
 await act(()=>sim(1.21));
 assert.equal(await act(()=>game.phase),'catch');
 console.log('landed with additional gesture pulls',n,await act(()=>game.log.fish));
 await click('#returnFish');await act(()=>sim(1.4));await click('#gesture');await click('[data-do=sensorOff]');await click('#exit');
 await act(()=>{sim(.5);swing(6);render()});assert.equal(await act(()=>game.phase),'ready');
 assert.equal(errors.length,0);
 console.log('Browser denial, permission, practice, cast, hook, reel pulls, land, release and disable OK.')
}
