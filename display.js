import {places} from './ocean.js';
import {species} from './fish.js';
import {baitIcon} from './baits.js';
import {schools,baits,clues,total,weight,matchSchool,clamp} from './fishing.js';
export const $=id=>document.getElementById(id);
const shapes={
 phone:'<rect x="6.5" y="3" width="11" height="18" rx="2.6" transform="rotate(-18 12 12)"/><path d="M13 18.5l1.6-.5M2 8q-1 4 1 8M20 5q2 2.5 2 6"/>',
 camera:'<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m16 10 6-3v10l-6-3"/>',
 pause:'<rect x="5.7" y="4" width="4.3" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4.3" height="16" rx="1" fill="currentColor" stroke="none"/>',
 sound:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM15 8q4 4 0 8M18 4q7 8 0 16"/>',
 mute:'<path d="M11 4 5.5 9H2v6h3.5l5.5 5zM16 9l6 6m0-6-6 6"/>',
 chevron:'<path d="m5 9 7 7 7-7"/>',arrow:'<path d="m9 5 7 7-7 7"/>',
 check:'<path d="m4 12 5 5L20 6"/>',x:'<path d="m5 5 14 14m0-14L5 19"/>',
 wind:'<path d="M2 8h10a3 3 0 1 0-3-3M2 12h17a2.7 2.7 0 1 0-2.7-2.7M4 16h10a2.8 2.8 0 1 1-2.8 2.8"/>',
 sun:'<circle cx="12" cy="12" r="4.6"/><path d="M12 1v2.2M1 12h2.2M12 23v-2.2M23 12h-2.2M4.2 4.2l1.6 1.6m12.4 12.4 1.6 1.6m0-15.6-1.6 1.6M5.8 18.2l-1.6 1.6"/>',
 temp:'<path d="M10 14V5a2.5 2.5 0 1 1 5 0v9a4.5 4.5 0 1 1-5 0ZM12.5 9v8M4 5h2m-2 4h2m-2 4h2"/><circle fill="currentColor" cx="12.5" cy="17.5" r="1"/>',
 book:'<path d="M12 6c-3-2-6-2-10-1v14q5-1.5 10 1 5-2.5 10-1V5q-6-1.5-10 1Zm0 0v14M5 9l4 .5M5 12.5l4 .5M15 9.5l4-.5M15 13l4-.5"/>',
 swap:'<path d="M3 8h17l-4.5-4.5M21 16H4l4.5 4.5"/>',
 mouse:'<rect x="4.7" y="1.6" width="14.6" height="20.8" rx="7.3"/><path d="M12 2v8m-7 0h14"/><path fill="currentColor" d="M10 4Q7 5 7 8h3z"/>',
 touch:'<path d="M9.5 14V5a1.6 1.6 0 0 1 3.2 0v6-2a1.6 1.6 0 0 1 3.2 0v2a1.6 1.6 0 0 1 3.2 0v2a1.5 1.5 0 0 1 3 0v3q0 4-3.5 6h-8l-7-8q-.7-2 1.8-2l4.1 3M6 8a5.5 5.5 0 1 1 10-2"/>',
 cast:'<path d="M2.5 21 10 10Q15 3 21 4M6 19 10 13M20.8 4v10a2 2 0 0 1-4 0v-2l1.5 1"/><circle cx="9.7" cy="16.8" r="2.6"/>',
 hook:'<circle cx="17" cy="4" r="2.3"/><path d="M17 6.3V15a6.5 6.5 0 0 1-13 0v-4l3.5 4"/>',
 fish:'<path d="M21.8 11.9Q15 2 5.9 11L2 8v8l3.9-3q9 9 15.9-1.1ZM15.5 7.7q-3.5 4.4 0 8.5M9 8l1-3 4 2.5"/><circle cx="17.8" cy="11.3" r=".7" fill="currentColor"/>',
 play:'<path d="M6 4v16l13-8Z"/>',full:'<path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"/>',
 wave:'<path d="M2 8q2.5 3 5 0t5 0 5 0 5 0M2 13q2.5 3 5 0t5 0 5 0 5 0M2 18q2.5 3 5 0t5 0 5 0 5 0"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.25 9a2.8 2.8 0 1 1 4.25 2.3Q12 12 12 14M12 17h.01"/>',
 radar:'<circle cx="12" cy="12" r="9.6"/><circle cx="12" cy="12" r="5.5"/><path d="m12 12 6-6"/><circle cx="9" cy="14" r=".8" fill="currentColor"/>',
};
export const icon=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+shapes[name]+'</svg>';
const logo='<svg viewBox="0 0 58 46" aria-hidden="true"><circle cx="43" cy="11" r="7.7" fill="#ffcc70"/><g fill="#fff"><path d="M1 30C12 29 13 13 29 9Q20 14 21 21C32 16 39 20 51 25C42 23 30 26 23 31C16 36 6 34 1 30Z"/><path d="M2 35C27 45 28 19 57 29C39 27 35 40 21 41C13 42 6 39 2 35Z"/><path d="M27 43C41 40 43 28 57 33C45 34 44 44 27 43Z"/></g></svg>';
$('mark').innerHTML=$('bootIcon').innerHTML=logo;
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const touch=matchMedia('(pointer:coarse)').matches;
const pressKey=touch?icon('touch')+' 按住屏幕':icon('mouse')+' 鼠标左键　或　<kbd>SPACE</kbd>';
const controls=[
 ['蓄力抛竿','按住屏幕或空格蓄力，松开抛出。蓄力时横向拖动或按 ← → 调整方向。'],
 ['看漂提竿','等浮漂下沉，出现「咬钩了」时立即按下。轻轻试探时先别提竿。'],
 ['收线与卸力','按住收线，张力接近红区时松手。回落到 40% 左右再收线，别让线松太久。'],
 ['寻找大鱼','探鱼器上的金点是鱼群。换钓场和鱼饵，试试把落点送到远处的鱼群中。']
];
const radarTips=[
 ['读鱼群','下方白色箭头代表你，金点是鱼群。越靠上，鱼群离你越远。'],
 ['瞄准落点','按住蓄力，白色光圈代表预计落点。左右拖动或按方向键，光圈变金时松开。'],
 ['耐心等候','在鱼群附近下饵，等待时间更短，也更有机会遇到大鱼。']
];

export function display(game){
 const model=game.log;
 let messageUntil=0,cacheKey='',prevCount=0;
 function notify(text,duration=1.85){
  $('message').textContent=text;$('message').classList.add('show');messageUntil=game.t+duration;
 }
 function sound(){
  $('sound').innerHTML=icon(model.quiet?'mute':'sound');
  $('sound').title=(model.quiet?'开启':'关闭')+'声音 (M)';
  $('sound').setAttribute('aria-label',$('sound').title);
 }
 function setup(){
  const b=game.bait,p=places[game.site];
  $('spotName').textContent=p.name;
  $('weather').innerHTML='<span>'+icon('sun')+p.time+'</span><span>'+icon('wind')+p.wind+' <em>m/s</em></span><span>'+icon('temp')+p.temp+' °C</span>';
  $('lure').innerHTML=baitIcon(b);$('baitName').textContent=baits[b][0];
  sound();let s='';
  const dirs=['N','NE','E','SE','S','SW','W','NW'];
  for(let i=-15;i<=15;i++){
   const angle=(p.dir+i*5+360)%360;
   const label=angle%45===0?dirs[angle/45]:angle%15===0?angle:'';
   s+='<i class="'+(label?'long ':'')+(angle%45===0?'hdg':'')+'" style="left:'+i*17+'px">'+label+'</i>'
  }
  $('strip').innerHTML=s;cacheKey='';
 }
 function sensorBadge(){
  const active=game.motionState==='active';
  $('gesture').innerHTML=icon('phone')+(active?'体感已开启':'体感抛竿');
  $('gesture').classList.toggle('on',active);
 }
 function practice(type,strength){
  if(!$('trial'))return;
  $('trial').textContent=(type==='cast'?'前推 · 抛竿':'回拉 · 提竿')+'　'+Math.round(strength*100)+'%';
  $('trialBar').style.width=Math.round(strength*100)+'%';
 }
 sensorBadge();
 function viewerPower(f){
  $('game').classList.toggle('power',f==='power');
  const underwater=!!game.log.underwater;
  $('cam').innerHTML=icon(underwater?'wave':'camera')+(underwater?'水面视角':'水下视角')+(touch?'':'<kbd>V</kbd>');
  $('cam').setAttribute('aria-label',underwater?'切换至水面':'切换至水下');
 }
 function update(heading){
  const g=game,a=g.elapsed,f=g.phase,isPower=f==='power',fight=f==='fight';
  $('strip').style.transform='translateX('+(-heading*3.4)+'px)';
  if(messageUntil&&game.t>messageUntil){$('message').classList.remove('show');messageUntil=0}
  const projected=9+g.power*37,hit=isPower&&matchSchool(g.site,g.t,g.aim,projected);
  const active=g.motionState==='active';
  const risk=fight&&(g.tension>.77?'high':g.tension<.15?'low':g.run>.67?'run':'ok');
  if(active!==cacheKey.active||f!==cacheKey.phase||risk!==cacheKey.risk||hit!==cacheKey.hit||g.held!==cacheKey.held||g.log.underwater!==cacheKey.dive){
   cacheKey={active,phase:f,risk,hit,held:g.held,dive:g.log.underwater};
   $('game').classList.toggle('busy',fight||isPower||f==='bite');
   const switchable=['wait','bite','nibble','fight'].includes(f);
   $('bait').hidden=switchable;
   $('cam').hidden=!switchable;
   viewerPower(f);
   let action='',hint='',alarm='',kind='',sign='';
   $('gauge').style.display=isPower||fight||f==='bite'?'block':'none';
   $('zones').style.background=fight?'linear-gradient(90deg,transparent 0 21%,#48f6af66 21% 77%,#ff4b4577 77%)':'';
   switch(f){
    case'ready': action='长按蓄力抛竿';hint=pressKey;sign='cast';break;
    case'power':action=hit?'瞄准鱼群，松开抛竿':'松开抛竿';hint='左右拖动调整方向';sign=hit?'fish':'cast';break;
    case'cast':action='抛竿中';hint=g.range.toFixed(1)+' m';break;
    case'wait':action='等待咬钩';hint=game.log.underwater?'轻点逗鱼，观察鱼饵':'轻点逗鱼，留意浮漂';sign='wave';break;
    case'nibble':action='鱼儿试探中';hint=game.log.underwater?'等鱼咬住饵':'等浮漂沉下去';sign='fish';break;
    case'bite':alarm='咬钩了';action='立刻按下提竿';hint=pressKey;sign='hook';break;
    case'fight':
     action=risk==='high'?'松手卸力':risk==='low'?'快收线':g.held?'正在收线':'按住收线';
     kind=risk==='high'?'#ff967c':risk==='low'?'#ffe196':'';
     hint=risk==='high'?'张力过高，小心断线':risk==='low'?'鱼线太松，小心脱钩':risk==='run'?'鱼在发力，留意张力':'张力过高时松手，回到 40% 再收';
     sign='hook';break;
    case'land':action='成功起鱼';break;
    case'fail':alarm=g.reason;
     action=g.reason==='断线了'?'张力过高时要松手':g.reason==='错过咬钩'?'浮漂下沉时按下提竿':'松线太久，及时收线';hint='轻点再试一次';break;
    case'release':action='已放流';break;
   }
   if(active){
    if(f==='ready'){action='前推抛竿';hint='握紧手机轻推，或长按屏幕蓄力';sign='phone'}
    if(f==='bite'){action='向后拉，提竿';hint='也可按住屏幕提竿';sign='phone'}
    if(fight&&!['high','low'].includes(risk)){
      action=g.held?'正在收线':'回拉或按住收线';
      hint='回拉一次收一段，张力过高时停止';
    }
    if(fight&&risk==='high')action='停下卸力'
   }
   $('action').innerHTML=(sign?icon(sign):'')+action;$('action').style.color=kind;
   $('hint').innerHTML=hint;$('alert').textContent=alarm;
   $('alert').style.display=alarm?'block':'none';
   $('alert').style.color=f==='bite'?'#ffda87':'white';
   $('lower').style.display=f==='catch'?'none':'flex';
  }
  if(fight||isPower||f==='bite'){
   const v=isPower?g.power:fight?g.tension:1-a/2.45;
   $('bar').style.width=$('pin').style.left=clamp(v)*100+'%';
   $('bar').style.background=fight?(v>.77?'#ff6854':v<.215?'#a3d7fa':'#57eabb'):'';
   const left=isPower?'抛投距离':fight?'鱼线张力　'+Math.round(v*100)+'%':'提竿时机';
   const right=isPower?projected.toFixed(1)+' m':fight?g.distance.toFixed(1)+' m':Math.max(0,2.45-a).toFixed(1)+' s';
   const txt='<span>'+left+'</span><span>'+right+'</span>';
   if($('gaugeLabels').innerHTML!==txt)$('gaugeLabels').innerHTML=txt;
  }
  if(g.t-prevCount>.04||!prevCount){sonar(g);prevCount=g.t}
 }
 function panel(mode){
  let title,sub='',html='',tag='';
  const selected=()=>icon('check');
  function row(kind,index,name,desc,pic='',active=false){
   return '<button class="choice '+(active?'active':'')+'" data-'+kind+'="'+index+'"><span class="choiceIcon">'+pic+'</span><span class="choiceDesc"><b>'+name+'</b><small>'+desc+'</small></span>'+ (active?selected():icon('arrow'))+'</button>'
  }
  function setting(id,code,name,note){
   return '<button class="setting" data-do="'+id+'">'+icon(code)+name+'<small>'+note+'</small></button>'
  }
  if(mode==='place'){
   title='切换钓场';tag='FISHING SPOTS';
   sub='三片海域各有不同的鱼群。';
   html=places.map((p,i)=>row('place',i,p.name,p.light+' · '+p.time+'　'+p.wind+' m/s<br>'+['真鲷、花鲈','鰤鱼、鲯鳅','鰤鱼、黄鳍金枪鱼'][i],'<img src="'+p.tex+'" alt="">',i===game.site)).join('');
  }else if(mode==='bait'){
   title='选择鱼饵';tag='TACKLE BOX';sub='不同的鱼饵会吸引不同的鱼。';
   html=baits.map(([name,desc],i)=>row('bait',i,name,desc,baitIcon(i),i===game.bait)).join('');
  }else if(mode==='book'){
   title='鱼获图鉴';tag='CATCH LOG';sub='已发现 '+model.fish.filter(x=>x.count).length+' / 6 种　 ·　 累计钓获 '+total(model)+' 尾';
   html=species.map((s,i)=>{
    const r=model.fish[i],known=r.count>0;
    const inner=icon('fish')+'<span class="choiceDesc"><b>'+s.name+'</b><small>'+(known?'最佳 '+weight(r.kg)+' kg　·　'+r.cm+' cm':clues[i])+'</small></span>'+(known?'<small>'+r.count+' 尾</small>'+icon('arrow'):'<small>未发现</small>');
    return known?'<button class="choice fishRow known" data-fish="'+i+'">'+inner+'</button>':'<div class="choice fishRow">'+inner+'</div>';
   }).join('')
  }else if(mode==='motion'){
   title='体感抛竿';tag='MOTION CONTROL';
   const status=game.motionState;
   const available=game.canSense&&status!=='unavailable';
   sub='屏幕朝向自己，手机上沿朝前。握紧手机，小幅动作即可，全程不要松手。';
   html='<div class="guide">'+[
    ['轻推抛竿','向前轻推，动作越快，鱼饵抛得越远。'],
    ['回拉提竿','咬钩后向自己拉一下。遛鱼时，每拉一次收一段，张力过高时停下。']
   ].map(([k,d],i)=>'<div class="step"><span>'+(i+1)+'</span><span class="choiceDesc"><b>'+k+'</b><small>'+d+'</small></span></div>').join('')+'</div>';
   if(status==='active'){
    html+='<div class="trialBox"><b id="trial">试试前推或回拉</b><div><span id="trialBar"></span></div><small>在这里练习不会抛竿</small></div><button class="setting" data-do="sensorOff">'+icon('phone')+'关闭体感</button><button class="gold" data-do="close">开始体感海钓</button>';
   }else if(status==='pending'){
    html+='<p role="status">请允许动作访问，握稳手机，正在检测传感器…</p><button class="gold" data-do="sensorOff">取消检测</button>';
   }else{
    const feedback=status==='denied'?'未获得动作权限。可在浏览器设置中允许访问，或继续使用触屏。':!game.canSense?'当前浏览器无法读取动作。请在支持运动传感器的手机上用 HTTPS 打开，或继续使用触屏。':!available?'未收到有效传感器数据。请检查浏览器动作权限，或继续使用触屏。':'启用后会读取运动传感器。数据只在本机处理，触屏操作始终可用。';
    html+='<p role="status">'+feedback+'</p>';
    if(game.canSense)html+='<button class="gold" data-do="sensorOn">'+icon('phone')+(available&&status!=='denied'?'开启体感':'重新检测')+'</button>';
    else html+='<button class="gold" data-do="close">返回游戏</button>'
   }
  }else if(mode==='pause'){
   title='潮境';tag='T I D E L I N E';sub='已暂停　·　'+places[game.site].name+'　·　'+total(model)+' 尾鱼获';
   html=setting('guide','help','海钓指南','操作说明')+setting('motion','phone','体感抛竿',game.motionState==='active'?'已开启':'手势设置')+setting('sonar','radar','探鱼器','寻找鱼群')+setting('dive','camera','抛竿后视角',model.underwater?'水下':'水面')+setting('steady','wave','镜头摇晃',model.steady?'关闭':'开启')+setting('sound',model.quiet?'mute':'sound','环境与音效',model.quiet?'关闭':'开启')+
   (document.fullscreenEnabled?setting('full','full','全屏模式',document.fullscreenElement?'退出':'进入'):'')+
   (!['ready','fail'].includes(game.phase)?setting('cancel','hook','收回钓组','结束本次抛投'):'')+'<button class="gold" data-do="close">'+icon('play')+'继续海钓</button>';
  }else{
   const help=mode==='guide';title=help?'海钓指南':'探鱼器';tag=help?'FIELD GUIDE':'FISH FINDER';
   html='<div class="guide">'+(help?controls:radarTips).map(([label,desc],i)=>'<div class="step"><span>'+(i+1)+'</span><span class="choiceDesc"><b>'+label+'</b><small>'+desc+'</small></span></div>').join('')+'</div><button class="gold" data-do="close">回到海上</button>';
  }
  $('content').innerHTML='<div class="eyebrow">'+tag+'</div><h2 id="panelTitle">'+title+'</h2>'+(sub?'<p>'+sub+'</p>':'')+html;
  $('overlay').hidden=false;document.querySelector('.card').scrollTop=0;document.querySelector('.card').focus({preventScroll:true});
 }
 function prize(i,archive=false){
  const s=species[i],r=archive?model.fish[i]:game.catch;
  $('fishName').textContent=s.name;$('latin').textContent=s.latin;
  $('quality').textContent=archive?'鱼获图鉴':game.first?'发现新鱼种':game.record?'刷新个人纪录':'成功钓获';
  $('measurements').innerHTML='<span>'+weight(r.kg)+' <small>kg</small></span><span>'+r.cm+' <small>cm</small></span>';
  $('record').textContent=archive?s.desc:(game.saved?places[game.site].name+'　·　'+baits[game.bait][0]+'　·　'+game.range.toFixed(1)+' m':'当前浏览器仅保留本次游戏记录');
  $('returnFish').innerHTML=archive?'返回图鉴':icon('wave')+'放流，继续海钓';
  $('prize').hidden=false;
 }
 setup();return {notify,update,setup,panel,prize,sound,viewerPower,sensorBadge,practice}
}

function sonar(g){
 const c=$('scope').getContext('2d');
 c.setTransform(2,0,0,2,192,192);c.clearRect(-96,-96,192,192);
 const tau=2*Math.PI,colors=['#a8dde951','#b3e5f26c','#daf7fb9e'];
 function circle(x,y,r,color,w=1,fill=false){
  c.beginPath();c.arc(x,y,r,0,tau);c.lineWidth=w;if(fill){c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.stroke()}
 }
 const bg=c.createRadialGradient(0,4,3,0,0,90);
 bg.addColorStop(0,'#154c57ba');bg.addColorStop(1,'#031b2ddd');
 circle(0,0,86,bg,1,true);circle(0,0,86,colors[2],1.3);circle(0,0,76,colors[1]);
 for(let i=0;i<60;i++){
  const a=tau*i/60,r=i%5?80:77;
  c.strokeStyle=i%5?colors[1]:'#e4fcffbf';c.lineWidth=i%5?1:1.6;
  c.beginPath();c.moveTo(r*Math.sin(a),r*Math.cos(a));c.lineTo(83*Math.sin(a),83*Math.cos(a));c.stroke()
 }
 c.save();c.beginPath();c.arc(0,0,75,0,tau);c.clip();
 const sweep=g.t*.92-Math.PI;
 if(c.createConicGradient){
  const glow=c.createConicGradient(sweep,0,0);glow.addColorStop(0,'#42ecee00');glow.addColorStop(.78,'#42ecee00');glow.addColorStop(1,'#3aede954');
  c.fillStyle=glow;c.fillRect(-78,-78,156,156)
 }
 c.strokeStyle='#7ff9f6bd';c.lineWidth=1.35;c.beginPath();c.moveTo(0,0);c.lineTo(78*Math.cos(sweep),78*Math.sin(sweep));c.stroke();
 circle(0,0,24,colors[0]);circle(0,0,50,colors[0]);
 c.strokeStyle=colors[0];c.lineWidth=.86;c.setLineDash([4,4]);c.beginPath();c.moveTo(0,-76);c.lineTo(0,76);c.moveTo(-76,0);c.lineTo(76,0);c.stroke();c.setLineDash([]);
 for(let [x,d,n] of schools(g.site,g.t)){
  for(let j=0;j<n;j++){
   const dx=Math.sin(j*4.4+n*2)*j*3,dy=Math.cos(j*4.4+n*2)*j*2.9;
   const px=x*45+dx,py=51-d*2.5+dy;
   const lum=.7+.22*Math.sin(g.t*2+j);
   c.globalAlpha=lum;circle(px,py,j?4.8:7,'#ffc84944',1,true);circle(px,py,j?2.3:3.1,'#ffcf67',1,true);
  }
 }
 c.globalAlpha=1;
 if(['power','cast','wait','nibble','bite','fight'].includes(g.phase)){
  const x=g.aim*45,y=51-(g.phase==='power'?9+37*g.power:g.distance)*2.5;
  c.strokeStyle='#fff9';c.beginPath();c.moveTo(0,55);c.lineTo(x,y);c.stroke();
  circle(x,y,8,g.hit||g.phase==='power'&&matchSchool(g.site,g.t,g.aim,9+37*g.power)?'#ffcf70':'#fff',2.5);
 }
 c.fillStyle='#fff';c.beginPath();c.moveTo(0,44);c.lineTo(7,61);c.lineTo(0,57);c.lineTo(-7,61);c.closePath();c.fill();
 c.restore()
}
