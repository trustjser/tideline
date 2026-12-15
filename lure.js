import * as THREE from 'three';

const PI=Math.PI, TAU=2*PI, {sin,cos,pow,sqrt,max,min}=Math;
const V=(...p)=>new THREE.Vector3(...p);
const C=hex=>new THREE.Color(hex);
const at=(v,a,b)=>Math.min(1,Math.max(0,(v-a)/(b-a)));
function bands(stops){
  const values=stops.map(([h,c])=>[h,C(c)]);
  return h=>{
    for(let i=1;i<values.length;i++) if(h<=values[i][0]){
      const [a,l]=values[i-1],[b,r]=values[i];
      return l.clone().lerp(r,at(h,a,b));
    }
    return values.at(-1)[1].clone();
  };
}

// Bake the stationary components into a few indexed meshes per animated part.
function piece(parent){
  const node=new THREE.Group();
  parent.add(node);
  const sets=new Map();
  function add(mat,geom,color){
    if(!sets.has(mat))sets.set(mat,{p:[],n:[],c:[],idx:[]});
    const {p,n,c,idx}=sets.get(mat), base=p.length/3;
    const {position,normal}=geom.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      p.push(x,y,z);
      n.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      const tint=typeof color==='function'?color(i,x,y,z):color;
      c.push(tint.r,tint.g,tint.b);
    }
    if(geom.index){for(const i of geom.index.array)idx.push(i+base)}
    else for(let i=0;i<position.count;i++)idx.push(i+base);
    geom.dispose();
  }
  function finish(){
    for(const [mat,{p,n,c,idx}] of sets){
      const g=new THREE.BufferGeometry();
      for(const [name,data] of [['position',p],['normal',n],['color',c]])g.setAttribute(name,new THREE.Float32BufferAttribute(data,3));
      g.setIndex(idx);
      node.add(new THREE.Mesh(g,mat));
    }
    sets.clear();
    return node;
  }
  function bead(mat,tint,pos,r,angle=0){
    const n=max(...r)<.016?8:20;
    add(mat,new THREE.SphereGeometry(1,n,.75*n).scale(...r).rotateZ(angle).translate(...pos),C(tint));
  }
  function wire(mat,tint,path,r0,r1=r0,steps=16,side=7){
    const curve=new THREE.CatmullRomCurve3(path.map(p=>V(...p)));
    const g=new THREE.TubeGeometry(curve,steps,r0,side);
    if(r1!==r0){
      const pos=g.attributes.position;
      for(let i=0;i<=steps;i++){
        const t=i/steps,c=curve.getPointAt(t),scale=1+(r1/r0-1)*t;
        for(let j=0;j<=side;j++){
          const k=i*(side+1)+j;
          pos.setXYZ(k,c.x+(pos.getX(k)-c.x)*scale,c.y+(pos.getY(k)-c.y)*scale,c.z+(pos.getZ(k)-c.z)*scale);
        }
      }
    }
    add(mat,g,C(tint));
  }
  function ring(mat,tint,p,r,th=.007,ang=0,tilt=0){
    add(mat,new THREE.TorusGeometry(r,th,9,32).rotateX(tilt).rotateY(ang).translate(...p),C(tint));
  }
  function membrane(mat,tint,points){
    const geom=new THREE.BufferGeometry(),a=[],indices=[];
    const centroid=points.reduce((acc,p)=>acc.add(V(...p)),V()).multiplyScalar(1/points.length);
    a.push(...centroid.toArray());
    for(const p of points)a.push(...p);
    for(let i=1;i<=points.length;i++)indices.push(0,i,i%points.length+1);
    geom.setAttribute('position',new THREE.Float32BufferAttribute(a,3));geom.setIndex(indices);geom.computeVertexNormals();
    add(mat,geom,C(tint));
  }
  return {node,add,finish,bead,wire,ring,membrane};
}

export function createLure(baitIndex) {
  const group=new THREE.Group();
  const body=piece(group), moving=[];
  const material=(m,r,light,extras={})=>{
    const result=new THREE.MeshStandardMaterial({
      vertexColors:true,metalness:m,roughness:r,envMapIntensity:1.7,...extras
    });
    // Keep local colours visible in deep shade.
    result.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'outgoingLight += diffuseColor.rgb * '+light.toFixed(3)+';\n#include <opaque_fragment>');
    };
    result.customProgramCacheKey=()=>String(light);
    return result;
  };
  const chrome=material(.81,.21,.10), enamel=material(.18,.21,.16),
    shell=material(.12,.33,.18),foil=material(baitIndex===2?.64:.43,.205,.22),
    wing=material(.16,.35,.17,{side:THREE.DoubleSide,transparent:true,opacity:.73,depthWrite:false});
  const nickel=0xd4e0e5, hook=0x97a7ae;
  function eye(x,y,z,r,iris){
    for(const i of [-1,1]){
      for(const [size,d,tint,finish] of [[1.09,0,0x142630,enamel],[1,.11,iris,foil],[.72,.27,0x05111c,enamel]]){
        body.bead(finish,tint,[x,y,i*(z+d*r)],[r*size,r*size,r*.38]);
      }
      body.bead(enamel,0xffffff,[x+r*.24,y+r*.25,i*(z+.626*r)],[r*.17,r*.17,r*.07]);
      body.bead(enamel,0x92d2f8,[x-r*.33,y-r*.29,i*(z+.585*r)],[r*.075,r*.075,r*.055]);
    }
  }
  function point(p,origin,tip,barb){
    p.wire(chrome,hook,[origin,tip],.008,.0002,5,8);
    p.wire(chrome,hook,[origin,barb],.006,.0002,4,8);
  }
  function headHook(x,y,depth){
    group.userData.eye=V(x,y,0);
    body.ring(chrome,nickel,[x,y,0],.021,.007);
    body.wire(chrome,hook,[[x-.005,y-.018,0],[x-.032,y-.092,-depth*.52],[x-.025,y-.221,-depth*.94],
      [x+.007,y-.314,-depth*.76],[x+.073,y-.342,0],[x+.117,y-.292,depth*.65],[x+.096,y-.207,depth*.93]],.009,.008,32,10);
    point(body,[x+.096,y-.207,depth*.93],[x+.068,y-.164,depth*.96],[x+.081,y-.219,depth*1.04]);
    for(let i=0;i<4;i++){
      const t=i*.0075;
      body.ring(enamel,0xd76733,[x-.008-t*.43,y-.028-t,-t*.78-depth*.10],.012,.004,0,PI/2);
    }
  }

  if(baitIndex===0){
    const peach=0xffb87a, orange=0xf36333, red=0xb93418;
    headHook(.18,.292,.145);
    // Six overlapping plates follow the curl of the abdomen.
    const joints=[
      [.092,.077,.116,.134,.114,.02],[-.015,.091,.118,.135,.11,-.045],
      [-.123,.087,.118,.128,.102,.22],[-.218,.056,.111,.118,.096,.52],
      [-.292,-.001,.100,.104,.085,.90],[-.328,-.078,.091,.084,.070,1.40],
      [-.324,-.148,.087,.070,.059,2.11],[-.27,-.194,.081,.055,.046,2.61]
    ];
    const shellColor=bands([[-1,0xffca99],[-.61,0xeb5628],[-.1,0xf77946],[.35,0xffbe8c],[.64,0xffe0ae],[1,0xff814c]]);
    function plate(x,y,w,h,d,a,head=false){
      const geom=new THREE.SphereGeometry(1,34,23).scale(w,h,d).rotateZ(a).translate(x,y,0);
      body.add(shell,geom,(_,u,v,z)=>{
        const localX=((u-x)*cos(a)+(v-y)*sin(a))/w;
        const localY=((v-y)*cos(a)-(u-x)*sin(a))/h;
        const color=shellColor(localY);
        if(!head)color.lerp(C(red),.45*at(localX,.13,.48));
        if(head)color.lerp(C(orange),.5*at(localX,.1,.77));
        const speck=sin(u*1937+z*2394+v*76);
        return color.multiplyScalar(.96+.06*speck);
      });
      const edge=[],rim=[];
      for(let i=0;i<=20;i++){
        const t=TAU*i/20;
        for(const [path,q] of [[edge,-.18],[rim,-.23]]){
          const radius=sqrt(1-q*q)*1.012;
          path.push([x+w*q*cos(a)-h*radius*sin(t)*sin(a),y+w*q*sin(a)+h*radius*sin(t)*cos(a),d*radius*cos(t)]);
        }
      }
      body.wire(shell,red,edge,.0045,.004,24,5);
      body.wire(enamel,0xffd8ab,rim,.004,.004,24,5);
    }
    for(const p of joints)plate(...p);
    plate(.220,.056,.196,.141,.129,-.18,true);
    body.wire(shell,orange,[[.19,.16,0],[.32,.154,0],[.427,.133,0],[.528,.157,0]],.039,.001,17,10);
    body.wire(enamel,0xffc388,[[.19,.19,0],[.31,.181,0],[.425,.148,0],[.52,.157,0]],.009,.001,14);
    body.wire(shell,peach,[[.327,.034,0],[.407,-.006,0],[.479,.002,0]],.043,.001,11);
    eye(.364,.063,.086,.044,0xffaf6c);
    for(const side of [-1,1]){
      body.wire(shell,red,[[.342,.022,.098*side],[.279,-.004,.117*side],[.203,.029,.133*side],[.14,.117,.110*side]],.008,.002,13);
      body.wire(shell,peach,[[.339,.012,.094*side],[.27,-.02,.115*side],[.177,-.004,.122*side]],.006,.001,9);
      for(let j=0;j<7;j++){
        const [x,y,w,h,d,a]=joints[j];
        for(let i=0;i<4;i++){
          const t=i*.55+.4;
          body.bead(enamel,i===0?0xffe5ae:0xdc5734,[x-.4*w*cos(a)-h*sin(a)*cos(t)*.85,
            y-.4*w*sin(a)+h*cos(a)*cos(t)*.85,d*side*.94*sin(t)],[.005,.005,.004]);
        }
      }
    }
    const feet=piece(group);
    for(const side of [-1,1])for(let i=0;i<6;i++){
      const x=.309-.041*i,y=-.024-.008*sin(i*2),z=side*(.064+.007*i);
      const pts=[[x,y,z],[x+.009,y-.074,z*1.5],[x+.079,y-.115,z*1.56],[x+.127,y-.188+.011*i,z*1.47]];
      feet.wire(shell,orange,pts,.012,.002,11);
      feet.wire(shell,peach,pts.map(([a,b,c])=>[a+.004,b+.001,c*1.02]),.005,.001,10);
      feet.bead(shell,peach,pts[1],[.009,.012,.008]);
    }
    for(let j=0;j<4;j++){
      const x=.045-j*.068, y=-.023-j*j*.007;
      for(const side of [-1,1]){
        feet.wire(shell,orange,[[x,y,.044*side],[x+.022,y-.064,.07*side],[x+.073,y-.106,.073*side]],.015,.001,11);
        feet.membrane(wing,peach,[[x,y,.044*side],[x+.054,y-.057,.066*side],[x+.087,y-.105,.07*side],[x+.015,y-.074,.069*side]]);
      }
    }
    const legs=feet.finish();
    moving.push(t=>{legs.rotation.x=.095*sin(3.6*t);legs.rotation.z=.041*sin(4.2*t)});
    const tail=piece(group);
    for(let i=-2;i<=2;i++){
      const y=.032*i,z=.03*sin(2*i),x=.28-.014*i*i;
      tail.bead(shell,i%2?orange:0xfa7950,[x*.52,y*.65,z],[x*.53,.029,.015],.19*i);
      tail.wire(shell,peach,[[0,0,0],[x*.49,y*.52,z+.012],[x*.93,y*1.35,z]],.006,.001,9);
    }
    const fan=tail.finish();
    fan.position.set(-.262,-.204,0);
    moving.push(t=>{fan.rotation.y=.16*sin(t*3.3);fan.rotation.z=-.18+.05*sin(t*2.8)});
    const feeler=piece(group);
    for(const side of [-1,1]){
      feeler.wire(shell,peach,[[0,0,0],[.14,.045,.10*side],[.13,.139,.154*side],[-.113,.22,.16*side],
        [-.502,.214,.131*side],[-.74,.141-.058*side,.1*side]],.007,.0012,40);
      feeler.wire(shell,orange,[[0,0,0],[.188,-.008,.116*side],[.253,.082,.173*side],[.202,.211,.113*side]],.006,.001,24);
      feeler.wire(shell,orange,[[0,0,0],[.18,-.063,.105*side],[.161,-.208,.172*side],[.025,-.286,.21*side]],.006,.001,24);
    }
    const antennules=feeler.finish();
    antennules.position.set(.377,.041,0);
    moving.push(t=>{antennules.rotation.x=.10*cos(t*1.91);antennules.rotation.z=.042*sin(t*2.87)});
  }else{
    const jig=baitIndex===2;
    // Cross-sectional radii and centreline of the two baitfish silhouettes.
    const outline=jig?
      [[-.485,0,.015,.015],[-.406,0,.040,.026],[-.219,0,.084,.048],[.052,0,.128,.063],[.25,0,.144,.076],
       [.375,.004,.124,.069],[.437,.012,.084,.050],[.482,.016,.018,.016]]:
      [[-.349,-.011,.018,.014],[-.295,-.01,.033,.023],[-.161,.006,.063,.039],[.037,.014,.107,.066],
       [.210,.011,.127,.075],[.325,.003,.111,.069],[.424,.002,.064,.046],[.486,0,.015,.012]];
    function profile(x){
      let i=0;
      while(i<outline.length-2 && x>outline[i+1][0])i++;
      const a=outline[i],b=outline[i+1],t=at(x,a[0],b[0]);
      const c=outline[max(i-1,0)],d=outline[min(i+2,outline.length-1)];
      return [1,2,3].map(k=>a[k]+.5*t*((b[k]-c[k])+t*((2*c[k]-5*a[k]+4*b[k]-d[k])+t*(3*(a[k]-b[k])+d[k]-c[k]))));
    }
    function on(x,h,side=1,pad=.001){
      const [y,r,z]=profile(x);
      return [x,y+h*r,side*(sqrt(max(0,1-h*h))*z+pad)];
    }
    const colors=bands(jig?
      [[-1,0xa63a0b],[-.76,0xffb92c],[-.63,0xffed85],[-.38,0xf78308],[-.11,0xffb216],
        [.16,0xffd52d],[.37,0xfff3ad],[.62,0xff9812],[.81,0xff451b],[1,0xed2810]]:
      [[-1,0x6d8ca0],[-.68,0xbcd4da],[-.41,0xfff8dc],[-.11,0xeafff7],[.16,0x91c4d5],
        [.25,0x3591af],[.58,0x49b9c6],[.85,0x144768],[1,0x0b2640]]);
    const p=[],c=[],idx=[],n=jig?46:98,m=jig?20:44;
    for(let i=0;i<=n;i++){
      const x=outline[0][0]+(outline.at(-1)[0]-outline[0][0])*i/n;
      const [y,h,d]=profile(x);
      for(let j=0;j<m;j++){
        const a=TAU*j/m,hue=sin(a),z=cos(a);
        const fleck=sin(i*73+j*57)*.5+.5;
        const cut=jig&&x<.25?((i+j)%2?1.022:.981):1;
        p.push(x,y+h*hue,d*cut*z);
        let shade=colors(hue);
        if(jig){
          if(x>.197-.057*hue*hue)shade.lerp(C(0xff3315),.78*at(x,.166,.315));
          else shade.multiplyScalar(.80+.32*fleck);
        }else shade.multiplyScalar(.85+.19*fleck);
        c.push(shade);
        if(i<n){
          const u=i*m+j,v=i*m+(j+1)%m;
          idx.push(u,u+m,v,v,u+m,v+m);
        }
      }
    }
    const geom=new THREE.BufferGeometry();
    geom.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geom.setIndex(idx);geom.computeVertexNormals();
    body.add(foil,geom,i=>c[i]);
    for(const end of [outline[0],outline.at(-1)])body.bead(foil,jig?0xe77707:0x9ab7c2,[end[0],end[1],0],[.009,end[2],end[3]]);
    for(const s of [-1,1]){
      const line=(coords,color,w,m=foil)=>body.wire(m,color,coords.map(([x,h])=>on(x,h,s,.002)),w,w*.58,16);
      if(jig){
        for(let i=0;i<10;i++){
          const x=-.405+i*.054;
          body.membrane(wing,i%2?0xffd12c:0xffee91,[on(x,0,s,.002),on(x+.052,.61,s,.003),on(x+.052,.01,s,.003),on(x,-.58,s,.002)]);
        }
        line([[-.411,.18],[-.11,.24],[.18,.26]],0xfffaca,.004);
        line([[.127,.81],[.212,.37],[.221,-.29],[.164,-.82]],0xfed269,.006);
        line([[.16,.74],[.221,.31],[.233,-.19],[.19,-.66]],0xb93211,.003);
        line([[-.341,.72],[-.05,.82],[.262,.84]],0xffb317,.005);
      }else{
        line([[-.303,-.04],[-.021,.033],[.262,0]],0xfaffff,.0026);
        line([[.231,.77],[.268,.34],[.266,-.26],[.207,-.84]],0x38596a,.005);
        line([[.246,.75],[.278,.29],[.279,-.3],[.216,-.83]],0xfffce5,.004);
        line([[.475,-.13],[.408,-.25],[.363,-.05]],0x102e41,.005,enamel);
        for(let j=0;j<4;j++)for(let i=0;i<13-j;i++){
          const x=.214-.033*i-.017*(j%2), h=.245-j*.169;
          const coords=[[x,h],[x-.012,h-.067],[x,h-.14]].map(([u,v])=>on(u,v,s,.0012));
          body.wire(foil,0xdaebea,coords,.0018,.001,4,4);
        }
        for(let i=0;i<11;i++){
          const x=.21-i*.038;
          const r=.0096-.00041*i;
          body.bead(enamel,0x123847,on(x,.42,s),[r,r,.003]);
        }
        const origin=on(.246,-.04,s,.005);
        body.membrane(wing,0x6b8893,[origin,on(.10,-.29,s,.043),on(.063,-.57,s,.057),on(.194,-.35,s,.028)]);
        body.wire(foil,0xc6dbcf,[origin,on(.14,-.23,s,.033),on(.065,-.56,s,.057)],.003,.0009,7);
      }
    }
    if(jig){
      eye(.339,.038,.075,.061,0xffed92);
      group.userData.eye=V(.507,.018,0);
      body.ring(chrome,nickel,[.507,.018,0],.031,.008);
      function treble(x,y,phase,roll){
        body.ring(chrome,nickel,[x,y,0],.027,.008);
        const casting=piece(group);
        casting.ring(chrome,nickel,[0,-.024,0],.022,.007,.90);
        casting.wire(chrome,nickel,[[0,-.043,0],[0,-.16,0]],.011,.008,4);
        for(let j=0;j<4;j++)casting.ring(enamel,0xf73b14,[0,-.065-j*.011,0],.015,.005,0,PI/2);
        for(let i=0;i<3;i++){
          const a=TAU*i/3+.25, pt=(r,b)=>[r*cos(a),b,r*sin(a)];
          casting.wire(chrome,hook,[pt(.004,-.119),pt(.008,-.169),pt(.042,-.199),pt(.077,-.184),pt(.087,-.123)],.008,.008,18);
          point(casting,pt(.087,-.123),pt(.077,-.074),pt(.071,-.136));
        }
        const part=casting.finish();
        part.position.set(x,y-.02,0);
        moving.push(t=>{part.rotation.y=.26*sin(t*1.97+phase);part.rotation.z=roll+.11*sin(t*2.69+phase)});
      }
      treble(-.503,-.015,0,-.36);
      treble(.104,-.15,.8,-.11);
    }else{
      eye(.36,.034,.067,.039,0xe0ce8c);
      headHook(.287,.248,.071);
      function fin(set,points,col){
        set.membrane(wing,col,points);
        const start=points[0],last=points.at(-1);
        for(let j=1;j<points.length-1;j++){
          set.wire(foil,0xa9c2cc,[start,points[j]],.0027,.0008,3,4);
        }
        set.wire(foil,0x4d7484,[start,points[1],points[2]],.003,.001,7,5);
        set.wire(foil,0x93a8b5,[last,points.at(-2)],.002,.0009,3,4);
      }
      fin(body,[[.15,.118,0],[.046,.194,.005],[.049,.156,0],[.022,.139,0],[-.017,.099,0]],0x356581);
      fin(body,[[.075,-.073,0],[-.056,-.139,0],[-.043,-.1,0],[-.009,-.066,0]],0x47718b);
      fin(body,[[-.114,-.042,0],[-.226,-.085,0],[-.206,-.057,0],[-.189,-.032,0]],0x47718b);
      const tail=piece(group);
      for(const s of [-1,1])fin(tail,[[0,0,0],[-.178,.127*s,.012],[-.157,.077*s,.012],[-.097,.008*s,.003],[-.079,-.012*s,0]],0x446e82);
      const caudal=tail.finish();
      caudal.position.set(-.313,-.012,0);
      moving.push(t=>{caudal.rotation.y=.24*sin(t*4.1)+.062*cos(t*12)});
    }
  }
  body.finish();
  group.userData.animate=t=>{for(const action of moving)action(t)};
  group.userData.animate(0);
  return group;
}
