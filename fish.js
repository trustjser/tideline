import * as THREE from 'three';

// Game encounter bands, lengths in cm and masses in kg.
export const species = [
  {id:'mackerel',name:'鲐鱼',latin:'Scomber japonicus',minKg:0.28,maxKg:1.6,minCm:27,maxCm:51,rarity:1,
    desc:'背上有深绿的波纹。成群追赶小鱼时，常把水面搅得闪闪发亮。'},
  {id:'bream',name:'真鲷',latin:'Pagrus major',minKg:0.55,maxKg:6.8,minCm:30,maxCm:76,rarity:1,
    desc:'玫瑰色的鳞片间散着蓝斑，常在礁石和沙地交界处觅食。'},
  {id:'seabass',name:'花鲈',latin:'Lateolabrax maculatus',minKg:1.2,maxKg:10.6,minCm:45,maxCm:99,rarity:2,
    desc:'银灰色的背部布满黑斑。它爱在潮流交汇处伏击成群的小鱼。'},
  {id:'amberjack',name:'鰤鱼',latin:'Seriola quinqueradiata',minKg:3.1,maxKg:14.8,minCm:59,maxCm:113,rarity:2,
    desc:'金色侧带一路延伸到鲜黄的尾鳍，咬钩后常突然向深水猛冲。'},
  {id:'mahi',name:'鲯鳅',latin:'Coryphaena hippurus',minKg:4.5,maxKg:23.8,minCm:82,maxCm:158,rarity:3,
    desc:'阳光下泛出金绿和孔雀蓝的光泽。它常追随漂浮物，也擅长跃出水面。'},
  {id:'yellowfin',name:'黄鳍金枪鱼',latin:'Thunnus albacares',minKg:18,maxKg:103,minCm:98,maxCm:188,rarity:4,
    desc:'弯刀般的金黄长鳍后排着一列小鳍。强韧的月牙尾让它能在大洋中长途巡游。'}
];
const { PI, sin, cos, sqrt, abs, pow, max, min } = Math;
const tau = PI * 2;
const mix = (a,b,f) => a + (b-a)*f;
const clamp = x => max(0,min(1,x));
function noise(seed) {
  let state = seed;
  return () => (state = Math.imul(1664525,state) + 1013904223 >>> 0)/4294967296;
}
// Stations, measured from the snout in thousandths of total length.
// Each station specifies the dorsal and ventral envelopes and transverse radius.
const forms = [
  {
    shape:[[0,-5,-5,0],[10,6,-14,12],[43,26,-32,27],[108,53,-58,43],[185,75,-81,57],
    [321,93,-96,68],[452,86,-87,63],[610,58,-58,43],[730,32,-33,25],[826,14,-15,12],[865,13,-13,9],[891,0,0,0]],
    colors:['#082338','#0d6068','#1da29a','#407e8e','#7baabf','#e4f0ee','#b7cad4'],
    iris:0xbec981,eye:[87,9,22],mouth:[99,-22],gill:197,scale:9, fin:[0x405a61,0x91ac9e,0x213c47],
    tail:[126,917],pectoral:[207,2,343,-37,32],pelvic:[258,356]
  },
  {
    shape:[[0,-16,-16,0],[8,3,-33,17],[48,46,-53,39],[99,96,-93,56],[170,143,-136,72],
    [267,179,-161,85],[390,186,-168,93],[532,158,-148,81],[645,109,-105,59],[742,60,-61,36],[824,38,-36,22],[865,23,-19,14],[883,1,1,0]],
    colors:['#923a30','#c8543f','#ea8369','#f0ac88','#f6c3a0','#ffecda','#cfa79a'],
    iris:0xeab65c,eye:[129,36,27],mouth:[73,-42],gill:219,scale:16,fin:[0xba4935,0xf78767,0x782b25],
    tail:[161,934],pectoral:[236,-7,518,52,63],pelvic:[274,440]
  },
  {
    shape:[[0,-8,-8,0],[11,4,-22,19],[48,33,-42,35],[133,71,-64,54],[248,110,-102,75],[385,131,-106,78],
    [501,116,-93,67],[642,85,-66,49],[741,54,-42,35],[828,38,-35,24],[867,31,-28,16],[898,1,1,0]],
    colors:['#243537','#465347','#727e65','#8e9d8c','#b3c5b9','#edf3e4','#aab5ad'],
    iris:0xc3b36e,eye:[121,25,20],mouth:[149,-31],gill:237,scale:12,fin:[0x4a5253,0x9f9f89,0x263337],
    tail:[116,976],pectoral:[252,-6,415,-36,42],pelvic:[295,420]
  },
  {
    shape:[[0,-7,-7,0],[8,3,-12,11],[50,38,-35,32],[132,81,-69,53],[235,109,-101,71],[366,126,-116,85],
    [493,114,-102,76],[647,68,-62,53],[749,29,-30,27],[813,15,-14,15],[865,10,-10,9],[885,0,0,0]],
    colors:['#032637','#0d4854','#147778','#59969b','#a5bfc1','#eef2db','#adbdba'],
    iris:0xe1c563,eye:[99,9,18],mouth:[116,-24],gill:199,scale:9,fin:[0x996b1d,0xf7c938,0x8a5c15],
    tail:[171,897],pectoral:[214,0,391,23,39],pelvic:[256,394]
  },
  {
    shape:[[0,-22,-22,0],[5,45,-39,19],[22,104,-48,26],[52,130,-67,42],[122,139,-92,55],[212,127,-112,67],
    [331,101,-106,67],[476,74,-84,53],[614,50,-59,40],[726,27,-33,24],[801,16,-18,13],[844,10,-10,8],[861,0,0,0]],
    colors:['#052958','#00688b','#04ad96','#99cf39','#edcd26','#ffe871','#c6bf68'],
    iris:0x72cdba,eye:[84,1,17],mouth:[128,-39],gill:164,scale:8,fin:[0x967e10,0xfadc25,0x8b721b],
    tail:[181,887],pectoral:[175,-28,336,-36,42],pelvic:[209,367]
  },
  {
    shape:[[0,-11,-11,0],[10,3,-27,15],[48,42,-46,32],[135,86,-86,60],[229,123,-126,84],[351,144,-143,103],
    [444,141,-133,101],[542,114,-109,85],[656,65,-63,58],[749,26,-28,29],[809,11,-12,15],[854,7,-8,9],[872,0,0,0]],
    colors:['#031025','#0d3156','#154778','#245b84','#7398ae','#e4e9e3','#9ba9b7'],
    iris:0xeac46f,eye:[102,4,19],mouth:[114,-33],gill:208,scale:7,fin:[0xb67916,0xffcc2d,0x574522],
    tail:[206,885],pectoral:[229,-6,532,43,41],pelvic:[264,397]
  }
];

// Piecewise cubic with bounded endpoint tangents. Lookup at each longitudinal mm.
function hull(form) {
  if (form.frames) return form.frames;
  const rows = form.shape, end = rows.length-1;
  let j = 0;
  return form.frames = Array.from({length:1001},(_,x)=>{
    if (x>=rows[end][0]) return [0,0,0];
    while (j < end-1 && rows[j+1][0] < x) j++;
    const a = rows[max(j-1,0)], b = rows[j], c=rows[j+1], d=rows[min(j+2,end)];
    const delta = c[0]-b[0], t = (x-b[0])/delta;
    return [1,2,3].map(k=>{
      const m=(c[k]-a[k])/(c[0]-a[0]), n=(d[k]-b[k])/(d[0]-b[0]);
      return mix(b[k],c[k],t*t*(3-2*t)) + delta*t*(1-t)*((1-t)*m - t*n);
    });
  });
}
function zAt(frames,x,y) {
  const [top,bot,w] = frames[Math.round(x)];
  const r = (2*y-top-bot)/max(0.001,top-bot);
  return w*sqrt(max(0,1-r*r)) * (1 - .07*r -.055*r*r);
}

const skinCache = new Map();
function skin(index) {
  if (skinCache.has(index)) {
    const entry = skinCache.get(index);
    entry.refs++;
    return entry;
  }
  const f = forms[index], frames=hull(f), rand=noise((index+5)*997);
  const [ex,ey,er]=f.eye, [mx,my]=f.mouth;
  const g=f.gill, [gt,gb]=frames[g], end=f.shape.at(-1)[0];
  const makeCanvas=()=>{
    const canvas=document.createElement('canvas');
    canvas.width=1536;
    canvas.height=768;
    // +x tailward, +y dorsal, as in the body plans.
    const ctx=canvas.getContext('2d');
    ctx.setTransform(1.536,0,0,-1.536,0,384);
    ctx.lineCap='round';
    ctx.lineJoin='round';
    return ctx;
  };
  const ctx=makeCanvas(), relief=makeCanvas();
  const shade=(x,y,X,Y,stops)=>{
    const grad=ctx.createLinearGradient(x,y,X,Y);
    for(const [k,v] of stops) grad.addColorStop(k,v);
    return grad;
  };
  const dot=(x,y,r,c,aspect=1)=>{
    ctx.beginPath(); ctx.ellipse(x,y,r,r*aspect,0,0,tau); ctx.fillStyle=c; ctx.fill();
  };
  const stroke=(c,w)=>{
    ctx.strokeStyle=c; ctx.lineWidth=w; ctx.stroke();
  };
  // A series of broad metallic colour transitions that follow the actual contours.
  const keys=[0,.14,.29,.416,.54,.79,1];
  const stops=keys.map((k,j)=>[k,f.colors[j]]);
  for(let x=0;x<1000;x+=3){
    const [a,b]=frames[min(x+1,end-1)];
    ctx.fillStyle=shade(0,a,0,b,stops); ctx.fillRect(x,-250,3.5,500);
  }
  const band=(a,b,fn,col,width)=>{
    ctx.beginPath();
    for(let x=a;x<=b;x+=2) ctx.lineTo(x,fn(x));
    stroke(col,width);
  };
  const at=(x,r)=>mix(frames[x][0],frames[x][1],r);
  if(index===0) {
    for(let j=0;j<33;j++){
      let root=138+j*22+rand()*10;
      let length=0.22+rand()*.21, phase=rand()*tau;
      const curve=(off,frac)=>{
        ctx.beginPath();
        for(let i=0;i<=32;i++){
          const q=i/32,x= Math.round(root+sin(q*9+phase)*7+sin(q*15)*3+off*q+q*13);
          ctx.lineTo(x,at(x,length*q*frac-.025));
        }
        stroke('rgba(2,24,45,.89)',3+rand()*5);
      };
      curve(0,1);
      if(rand()<.47)curve(-11,.85);
    }
    band(80,842,x=>at(x,.423),'rgba(203,221,119,.76)',2.2);
  }
  if(index===1){
    for(let i=0;i<6;i++) {
      const u=270+i*76;
      ctx.save();ctx.transform(1,0,-.14,1,u,0);
      ctx.fillStyle=shade(-43,0,43,0,[[0,'#77251100'],[.5,'#8e231235'],[1,'#77251100']]);
      ctx.fillRect(-45,-18,90,240); ctx.restore();
    }
  }
  if(index===3||index===5){
    const gold=x=>index===3 ? 12*sin(PI*x/820)+8*cos(PI*x/400)-6* Math.exp(-pow((x-270)/120,2))
      : at(x,.42)+6*sin(x*.019);
    band(19,863,gold,'#e0c54331',index===3?30:14);
    band(19,863,gold,index===3?'#ebc327b9':'#c1903670',index===3?14:6);
    band(19,863,x=>gold(x)-2,'#ffe482b8',index===3?5:1.8);
    if(index===5){
      for(let i=0;i<18;i++){
        const x=294+21*i;
        for(let y=at(x,.56);y>at(x,.94);y-=7) dot(x+sin(y/50)*15,y,1.8,'#ffffff79',1.55);
      }
    }
  }
  if(index===2||index===4) {
    for(let i=0;i<(index===2?102:238);i++){
      const x=Math.round(32+rand()*768);
      const r=rand()*(index===2?.53:.87);
      let y=at(x,r), size=(.75+rand()**2*3.3) * min(1,(960-x)/375);
      if(index===2) size*=1.3;
      dot(x,y,size+1,index===2?'#c2c8ac50':'#5adfb665');
      dot(x,y,size,index===2?'#19211bc9':'#005286c9');
    }
  }
  // Alternating rows of overlapping cycloid scales, with their own height field.
  relief.fillStyle='#747474'; relief.fillRect(0,-250,1000,500);
  const rad=f.scale*.67;
  for(let row=-24;row<25;row++){
    let base=g+rad*.86*(row&1);
    for(let x=base;x<842;x+=rad*1.53*min(1,(1020-x)/398)){
      const [a,b]=frames[Math.round(x)];
      const y = (a+b)/2+(a-b)/2*sin(row*rad*.86/((frames[380][0]-frames[380][1])*.5)) + 1.7*sin(x*.032+row);
      if(y>a||y<b||abs(row)*rad*.86>(frames[380][0]-frames[380][1])*.7) continue;
      let r=rad*min(1,(1020-x)/398);
      const h = r * min(1,(a-b)/145);
      const wave=rand();
      ctx.beginPath();ctx.ellipse(x,y,r,h,.02,-1.1,1.13);
      stroke('rgba(9,16,23,'+(.082+.13*wave)+')',.9);
      ctx.beginPath();ctx.ellipse(x-.8,y-.45,r,h,.02,-.91,.35);
      stroke('rgba(241,255,248,'+(.15+.31*wave)+')',.97);
      if(wave>.82)dot(x+r*.49,y-.3,.84+rand()*.8,'#fffbde71',.68);
      relief.beginPath();relief.ellipse(x,y,r,h,.02,-1.25,1.28);
      relief.strokeStyle='#494949';relief.lineWidth=1.2;relief.stroke();
      relief.beginPath();relief.ellipse(x-1.45,y,r,h,.02,-1.25,.71);
      relief.strokeStyle='#aaaaaa';relief.lineWidth=1;relief.stroke();
    }
  }
  if(index===1) {
    for(let j=0;j<72;j++){
      const x=Math.round(159+rand()*538), y=at(x,rand()*.44+.025);
      dot(x,y,4.6,'#95202368',.84); dot(x,y+.45,3.6,'#116284',.8);
      dot(x+.67,y-.55,2.46,'#7cf2fd',.72);
    }
  }
  const lateral=x=>at(x,.48-.109*Math.exp(-pow((x-367)/174,2)));
  band(g,842,lateral,'#1117195f',1.78);
  band(g,842,x=>lateral(x)-1.4,'#fff6dc80',1.14);

  // Gill cover and preopercle; shadows under the jaw and eye ridge.
  ctx.beginPath();ctx.moveTo(g*.85,gt*.67);
  ctx.bezierCurveTo(g*1.08,gt*.17,g*1.02,gb*.76,g*.72,gb*.86);
  ctx.lineTo(g*1.08,gb*1.15);
  ctx.lineTo(g*1.19,gt*.6);
  ctx.closePath();
  ctx.fillStyle=shade(g*.84,gb,g*1.08,gb*.55,[[0,'#261316db'],[.54,'#13182896'],[1,'#050b1600']]);
  ctx.fill();
  ctx.beginPath();ctx.moveTo(6,-14);
  ctx.lineTo(g*.83,gt*.65);
  ctx.bezierCurveTo(g*1.1,gt*.17,g*1.01,gb*.75,g*.71,gb*.86);
  ctx.lineTo(8,-28);ctx.closePath();
  ctx.fillStyle=shade(g*.75,gt*.64,g*.51,gb*.86,[[0,'#060a0e35'],[.36,'#95a7de14'],[.74,'#fffedf71'],[.88,'#818aa825'],[1,'#24273864']]);
  ctx.fill();
  for(const [dx,col,w] of [[0,'#0a1118ca',4],[-3,'#ffffe7a7',2.6],[-7,'#16354082',1.33]]){
    ctx.beginPath();ctx.moveTo(g*.85+dx,gt*.65);
    ctx.bezierCurveTo(g*1.10+dx,gt*.14,g+dx,gb*.75,g*.72+dx,gb*.86);stroke(col,w);
  }
  ctx.beginPath();ctx.moveTo(ex+er*1.22,ey);
  ctx.quadraticCurveTo(g*.85,gb*.43,mx*.92,gb*.64);stroke('#1e20265e',2.4);
  ctx.beginPath();ctx.moveTo(ex+er*1.32,ey);
  ctx.quadraticCurveTo(g*.88,gb*.45,mx*.92,gb*.66);stroke('#fffcef7f',2);
  const sy=frames[0][0];
  for(const [dy,col,w] of [[-4,'#f0dcc8bf',6],[0,'#1b1014',4],[3,'#edddc890',1.9]]){
    ctx.beginPath();ctx.moveTo(0,sy+dy);
    ctx.quadraticCurveTo(mx*.8,my+dy-6,mx,my+dy+1);stroke(col,w);
  }
  dot(mx,my,3.2,'#1a1516',.78);
  dot(ex-er*1.93,ey,2.9,'#322323',.69);
  dot(ex-er*2.31,ey-.9,1.75,'#322323',.61);
  dot(ex,ey,er*1.26,'#10141963',.96);
  ctx.beginPath();ctx.ellipse(ex,ey+er*.07,er*1.13,er*.96,0,.31,2.92);stroke('#eff4c4ac',2.6);
  // Scattered chromatophores break up smooth colour ramps on the head.
  for(let i=0;i<5500;i++){
    const x=rand()*840,y=at(Math.round(x),rand());
    dot(x,y,rand()*.85+.19,rand()>.5?'#ffffff30':'#06081334');
  }
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const bumpMap=new THREE.CanvasTexture(relief.canvas);
  map.anisotropy=4;bumpMap.anisotropy=2;
  const entry={map,bumpMap,refs:1};skinCache.set(index,entry);
  return entry;
}

// Batch the full fish into one body, one membrane and one eye/jaw mesh.
function surface() {
  const positions=[],colors=[],uv=[],indices=[];
  return {
    grid(nx,ny,point,wrap=false) {
      const start=positions.length/3;
      for(let j=0;j<=ny-(wrap?1:0);j++){
        for(let i=0;i<=nx;i++){
          const [x,y,z,c,alpha]=point(i/nx,j/ny,i,j);
          positions.push(.5-x*.001,y*.001,z*.001);
          if(c)colors.push(c.r,c.g,c.b,alpha??1);
          else uv.push(x/1000,.5+y/500);
          if(i<nx&&j<ny){
            const a=start+j*(nx+1)+i,b=(wrap&&j===ny-1)?start+i:a+nx+1;
            indices.push(a,b,a+1,b,b+1,a+1);
          }
        }
      }
    },
    finish() {
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      if(uv.length)g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      if(colors.length)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
      g.setIndex(indices);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      g.boundingSphere.radius+=.065;
      return g;
    }
  };
}

function face(batch,f,frame){
  const [ex,ey,r]=f.eye;
  const [mx,my]=f.mouth;
  const iris = new THREE.Color(f.iris), dark = new THREE.Color(0x030912);
  const silver = new THREE.Color(0xf7f4dd), black = new THREE.Color(0x0b1720);
  const rings = [
    [0,.425,dark],[.41,.38,dark],[.515,.334,black],[.543,.33,silver],
    [.566,.32,iris],[.80,.21,iris],[.86,.166,silver],[.89,.139,black],
    [.975,.077,black],[1.04,.051,silver],[1.11,-.043,black]
  ];
  for(const sign of [-1,1]){
    batch.grid(60,rings.length-1,(u,v,i,j)=>{
      const a=u*tau, [rr,h,k]=rings[j];
      const x=ex+cos(a)*rr*r,y=ey+sin(a)*rr*r*.92;
      const c=k.clone();
      if(j>=3&&j<=6){
        c.multiplyScalar((.76-.47*sin(a))*(1+.18*cos(31*a)+.06*sin(13*a)));
        if(sin(a)>.34)c.lerp(black,.41);
      }else if(j<3)c.lerp(new THREE.Color(0x446386),max(0,sin(a))*.45);
      return [x,y,sign*(zAt(frame,x,y)+r*h),c];
    });
    for(const [cx,cy,size] of [[-.26,.29,.139],[.21,-.32,.052]]){
      batch.grid(16,2,(u,v)=>{
        const xx=cx+cos(u*tau)*size*v,yy=cy+sin(u*tau)*size*v;
        const x=ex+r*xx,y=ey+r*yy;
        return [x,y,sign*(zAt(frame,x,y)+r*(.46-.27*(xx*xx+yy*yy))),new THREE.Color(1.6,1.72,1.85)];
      });
    }
    // Two smoothly tapering lip ridges follow the lower face.
    for(const l of [-1,1]){
      batch.grid(36,5,(u,v)=>{
        const t=u*.986+.013, x=mx*(1.6*t-.6*t*t);
        const y0=frame[0][0]*(1-t)**2+2*(my-6)*t*(1-t)+(my+1)*t*t;
        const y = y0+l*(1.6+(1-u)*v*4);
        const c = new THREE.Color(l>0?0x997969:0xe2c8b2);
        c.multiplyScalar(.51+.57*sin(PI*v));
        return [x,y,sign*(zAt(frame,x,y)+sin(PI*v)*2.1*(1-u)),c];
      });
    }
  }
}
function fins(batch,index,f,frame) {
  const rand=noise(73+index*11);
  const steel=[0x1e3748,0x577b84,0x071c2b], sail=[0x0b7282,0x1077a8,0x031d4a];
  // Corrugations coincide with the lighter bony rays of each fin.
  function sheet(rays,root,tip,palette=f.fin,serration=0,bow=0){
    const [base,fan,edge]=palette.map(n=>new THREE.Color(n));
    const spacing=5;
    const variation=Array.from({length:rays+1},()=>.83+.28*rand());
    batch.grid(rays*spacing,9,(u,v,i,j)=>{
      const phase=(i%spacing)/spacing;
      const membrane=sin(PI*phase);
      const ray = Math.exp(-membrane*membrane*7);
      const [x0,y0,z0]=root(u), [x1,y1,z1]=tip(u);
      const along = v*(1-serration*membrane);
      const x=mix(x0,x1,along)-sin(v*PI)*bow;
      const y=mix(y0,y1,along);
      const z=mix(z0,z1,along)+membrane*(1-u*.3)*1.37*v;
      const c = base.clone().lerp(fan,v**.62);
      c.multiplyScalar((.85+ray*.42)*variation[Math.floor(i/spacing)]);
      if(j===9)c.lerp(edge,.69);
      if(i===0)c.lerp(edge,.81);
      else if(i<3)c.multiplyScalar(1.28);
      if(j===0)c.multiplyScalar(.68);
      return [x,y,z,c,min(1,.83+ray*.17+.13*(1-v))];
    });
  }
  function line(points,u){
    let i=1;
    while (i<points.length-1 && u>points[i][0]) i++;
    const a=points[i-1],b=points[i],t=(u-a[0])/(b[0]-a[0]);
    return [mix(a[1],b[1],t),mix(a[2],b[2],t),0];
  }
  function dorsal(start,end,points,rays,palette,serration=.05,sign=1,bow=6){
    sheet(rays,u=>{
      const x=mix(start,end,u);
      return [x,frame[Math.round(x)][sign>0?0:1]-4*sign,0];
    },u=>line(points,u),palette,serration,bow);
  }
  function finlets(start,end,n){
    for(let j=0;j<n;j++){
      const x=Math.round(mix(start,end,j/(n-1))),s=mix(1,.48,j/(n-1));
      for(const sign of [-1,1]){
        const atX=x+(sign===1?0:11);
        const y=frame[atX][sign===1?0:1];
        dorsal(atX,atX+19*s,[[0,atX+15*s,y+sign*18*s],[.25,atX+21*s,y+sign*12*s],[1,atX+24*s,y-sign*2]],3,f.fin,.04,sign,1);
      }
    }
  }
  switch(index){
    case 0:
      dorsal(226,407,[[0,248,147],[.12,278,153],[.29,299,136],[.71,377,101],[1,423,86]],11,f.fin,.14);
      dorsal(546,641,[[0,590,104],[.14,606,107],[.5,634,80],[1,664,46]],10);
      dorsal(572,661,[[0,603,-93],[.2,620,-88],[1,679,-41]],9,f.fin,.07,-1);
      finlets(662,808,5); break;
    case 1:
      dorsal(209,687,[[0,249,232],[.18,321,256],[.46,457,214],[.58,506,189],[.76,632,183],[.9,689,157],[1,722,96]],23,f.fin,.125,1,6);
      dorsal(499,682,[[0,552,-198],[.23,579,-189],[.83,686,-154],[1,714,-108]],13,f.fin,.05,-1,4); break;
    case 2:
      dorsal(246,479,[[0,254,152],[.23,331,213],[.48,385,200],[1,489,117]],12,f.fin,.14);
      dorsal(483,707,[[0,517,163],[.27,594,174],[.63,677,140],[.93,731,108],[1,743,64]],15);
      dorsal(535,704,[[0,591,-142],[.36,643,-141],[.83,716,-110],[1,731,-57]],12,f.fin,.07,-1); break;
    case 3:
      dorsal(271,422,[[0,307,160],[.25,343,163],[1,451,116]],6,steel,.1);
      dorsal(418,765,[[0,496,198],[.075,503,183],[.19,510,143],[.41,584,113],[.8,716,57],[1,783,27]],32,steel,.062);
      dorsal(537,741,[[0,592,-145],[.09,595,-123],[.22,606,-99],[1,759,-33]],21,f.fin,.06,-1); break;
    case 4:
      dorsal(46,798,[[0,89,186],[.085,150,215],[.22,248,202],[.57,502,138],[.82,700,89],[1,823,28]],59,sail,.033);
      dorsal(354,781,[[0,388,-143],[.16,451,-132],[.69,678,-79],[1,805,-24]],28,f.fin,.042,-1);
      break;
    case 5:
      dorsal(246,449,[[0,318,221],[.14,342,209],[.56,384,167],[1,461,138]],13,steel,.084);
      dorsal(449,570,[[0,687,195],[.12,615,180],[.3,563,159],[.53,552,137],[1,578,96]],17,f.fin,.017,1,39);
      dorsal(505,598,[[0,716,-194],[.1,665,-174],[.34,600,-143],[.63,594,-121],[1,607,-82]],16,f.fin,.017,-1,32);
      finlets(590,806,9); break;
  }
  const [height,notch]=f.tail;
  const rootX=f.shape.at(-1)[0]-44;
  // Fork geometry ranges from the shallow notch of a bass to a tuna's crescent.
  sheet(31,u=>[rootX+14*sin(PI*u),mix(1,-1,u)*(index===1||index===2?33:13),0],u=>{
    const t=abs(2*u-1);
    const x=mix(notch,1000,pow(t,index===5?1.89:index===1?1.88:1.47));
    const y=height*(1.01-2*u);
    return [x,y,0];
  },index===5?steel:f.fin,index>=3?.013:.037,index===5?29:index>=3?16:8);
  // Pelvic and pectoral pairs grow out from the body instead of lying flat against it.
  for(const side of [-1,1]){
    const [a,b]=f.pelvic, [x,y,endX,endY,w]=f.pectoral;
    const y0=frame[a][1]*.83;
    sheet(8,u=>[a+u*35,y0-7*u,side*zAt(frame,a+u*35,y0-7*u)],u=>[
      mix(b,b-59,u),mix(y0-30,y0-53,u)-10*sin(PI*u),side*(46+u*13)
    ],f.fin,.055,6);
    const c=side*(zAt(frame,x,y)+4);
    sheet(15,u=>[x-8*sin(PI*u)+12*u,y+w*(.38-u*.7),c],u=>[
      mix(endX,x+(endX-x)*.43,pow(u,.78)),endY-w*u-7*sin(PI*u),c+side*(42-10*u)
    ],index===5||index===3?steel:f.fin,.024,16);
  }
}

/**
 * A unit-length ocean fish. All geometry shares the same rest space, which lets
 * the line of motion propagate from the head to every scale, eye and fin ray.
 */
export function createFish(index=0) {
  if (!Number.isInteger(index)||!forms[index]) index=0;
  const group=new THREE.Group();
  group.name=species[index].name;
  const f=forms[index], frame=hull(f), last=f.shape.at(-1)[0];
  const body=surface(), eyes=surface(), fin=surface();
  body.grid(148,44,(u,v)=>{
    const x=Math.round(u*last), [a,b,w]=frame[x];
    const h=sin(v*tau), y=mix(b,a,(h+1)/2);
    const z=w*cos(v*tau)*(1-.07*h-.055*h*h);
    return [x,y,z];
  },true);
  face(eyes,f,frame);
  fins(fin,index,f,frame);
  const coat=skin(index);
  const motion={value:new THREE.Vector2(0,.012)};
  function deform(shader) {
    shader.uniforms.fishMotion=motion;
    shader.vertexShader='uniform vec2 fishMotion;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float s = 0.5 - position.x;
      float wave = fishMotion.x - 5.8 * s;
      float bend = fishMotion.y * (0.095 + s*s);
      float dz = -fishMotion.y * 2.0*s*sin(wave) + 5.8*bend*cos(wave);
      float angle = atan(dz);
      mat2 twist = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
      objectNormal.xz = twist * objectNormal.xz;
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.xz += vec2(-sin(angle)*position.z, bend*sin(wave)+(cos(angle)-1.0)*position.z);
      transformed.x += 2.65*fishMotion.y*fishMotion.y*s*s*s;
    `);
  }
  function add(name,batch,options) {
    const mat=new THREE.MeshStandardMaterial(options);
    mat.onBeforeCompile=deform;
    const mesh=new THREE.Mesh(batch.finish(),mat);
    mesh.name=name;
    group.add(mesh);
  }
  add('皮肤',body,{map:coat.map,bumpMap:coat.bumpMap,bumpScale:.00068,metalness:.31,roughness:.32,envMapIntensity:1.05});
  add('眼与颌',eyes,{vertexColors:true,metalness:.24,roughness:.18,side:THREE.DoubleSide});
  add('鳍',fin,{vertexColors:true,roughness:.4,metalness:.13,side:THREE.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  let phase=0,prev,disposed=false;
  group.userData.swim=(t,speed=.25)=>{
    speed=clamp(speed);
    if(prev!==undefined)phase=(phase+(t-prev)*(2.4+speed*9.3))%tau;
    prev=t;
    motion.value.set(phase,.011+.079*speed);
  };
  group.userData.dispose=()=>{
    if(disposed)return;
    disposed=true;
    for(const m of group.children){
      m.geometry.dispose();m.material.dispose();
    }
    if(--coat.refs===0){
      coat.map.dispose();coat.bumpMap.dispose();skinCache.delete(index);
    }
  };
  return group;
}
