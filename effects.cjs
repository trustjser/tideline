const assert=require('node:assert/strict')
module.exports=async(p,shot)=>{
 await p.evaluate(()=>{window.requestAnimationFrame=function(){}});
 await p.waitForTimeout(360);
 await p.evaluate(()=>{window.now=performance.now();window.tick=(d=.05)=>{frame(now+=d*1000)};game.log.steady=true;tick()});
 await shot('sky1');
 await p.evaluate(()=>{game.t+=16;tick()});await shot('sky2');
 await p.evaluate(()=>{game.press();game.update(.42);game.release();window.step=(s)=>{while(s>0){const d=Math.min(s,.02);game.update(d);s-=d}tick(.01)};step(1.37);while(game.phase!=='bite')game.update(.02);game.press();step(.8);game.release();step(.48);tick(.06)});
 await shot('leap-a');
 await p.evaluate(()=>step(.28));await shot('leap-b');
 await p.evaluate(()=>step(.7));await shot('entry');
 await p.evaluate(()=>step(.61));await shot('rings');
 console.log(await p.evaluate(()=>[game.phase,game.tension,game.distance,renderer.info.render]));
 await p.evaluate(()=>{while(game.phase==='fight'){if(game.tension<.38)game.press();if(game.tension>.68)game.release();game.update(.02)}step(1.05)});
 await shot('landed');
 await p.evaluate(()=>{game.releaseFish();tick(.1);tick(.11);tick(.11)});await shot('drop');
 await p.evaluate(()=>{step(.2);tick(.125);tick(.08)});await shot('released');
 await p.evaluate(()=>{step(.65)});await shot('foam');
 console.log(await p.evaluate(()=>[game.phase,game.tension,game.distance,renderer.info.render]));
}
