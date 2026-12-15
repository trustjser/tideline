const assert=require('node:assert/strict');
module.exports=async(p,shot)=>{
 p.on('pageerror',e=>{throw e});
 const wait=async line=>p.waitForFunction(t=>document.getElementById('action').textContent.includes(t),line,{timeout:65000,polling:45});
 const tap=async s=>p.locator(s).click({timeout:12000});
 await p.setViewportSize({width:954,height:600});
 await tap('#location');await tap('[data-place="2"]');await p.waitForTimeout(750);
 await p.keyboard.press('KeyB');await tap('[data-bait="2"]');await shot('desktop-sunset');
 await p.mouse.move(415,324);await p.mouse.down();
 await p.mouse.move(549,323);await p.waitForTimeout(800);
 await p.mouse.up();await wait('等待咬钩');
 await p.keyboard.press('KeyV');await shot('desktop-diving');
 await wait('提竿');
 await p.keyboard.down('Space');
 let held=true;
 const t0=Date.now();
 for(let i=0;i<780&&Date.now()-t0<138000;i++){
  const [done,txt,ten]=await p.evaluate(()=>[!document.getElementById('prize').hidden,document.getElementById('action').textContent,parseFloat(document.getElementById('pin').style.left)]);
  if(done)break;
  if(txt.includes('过高时要')||txt.includes('久，及时')||txt.includes('下沉时按')||txt.includes('长按'))throw Error('Escaped '+txt);
  if(held&&ten>66&&!txt.includes('提竿')){await p.keyboard.up('Space');held=false}
  if(!held&&ten<40){await p.keyboard.down('Space');held=true}
  await p.waitForTimeout(80);
 }
 await p.keyboard.up('Space');assert(await p.locator('#prize').isVisible());
 await shot('desktop-won');console.log('Landed',await p.locator('#fishName').textContent(),await p.locator('#measurements').textContent(),await p.locator('#record').textContent());
 await p.keyboard.press('Space');await wait('长按');await p.keyboard.press('KeyJ');
 assert((await p.locator('#content p').textContent()).includes('钓获 1 尾'));await p.keyboard.press('Escape');
 console.log('Desktop mouse + keyboard loop passed with offline production file.');
}
