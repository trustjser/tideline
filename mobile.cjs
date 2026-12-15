const assert=require('node:assert/strict');
module.exports=async(p,shot)=>{
 p.on('pageerror',e=>{throw e});
 const cdp=await p.context().newCDPSession(p);
 const txt=async()=>p.locator('#action').textContent();
 const testText=async line=>p.waitForFunction(t=>document.getElementById('action').textContent.includes(t),line,{timeout:50000,polling:35});
 const tap=async s=>p.locator(s).tap({timeout:14000});
 const down=async()=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:177,y:477}]});
 const up=async()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await tap('#sound');await tap('#sound');
 await tap('#bait');await tap('[data-bait="0"]');
 await tap('#pause');await tap('[data-do="dive"]');await tap('[data-do="close"]');
 await p.touchscreen.tap(169,351);await testText('等待咬钩');await shot('phone-dive');
 await testText('提竿');await down();await testText('收线');
 await p.waitForFunction(()=>!document.querySelector('#prize').hidden,undefined,{timeout:28000,polling:50});await up();
 await shot('phone-prize');console.log(await p.locator('#fishName').textContent(),await p.locator('#measurements').textContent());
 await tap('#returnFish');await testText('长按');
 await p.reload();await p.waitForTimeout(1200);
 await tap('#book');const note=await p.locator('#content p').textContent();console.log(note);
 assert(note.includes('钓获 1 尾'));
 await tap('[data-fish]');await tap('#returnFish');await tap('#exit');
 await shot('phone-main');
 await down();await testText('抛竿');await shot('phone-charge');await up();
 await tap('#pause');await tap('[data-do="cancel"]');
 await testText('长按');console.log(await txt());console.log('OFFLINE touch controls + storage OK')
}
