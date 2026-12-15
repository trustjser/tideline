import * as T from 'three';
import {seaLevel} from './ocean.js';
import {createLure} from './lure.js';
const {PI,sin,cos,abs,exp,max,min}=Math;
const V=(...a)=>new T.Vector3(...a);
function facet(points,face,color,unlit=false){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(face);g.computeVertexNormals();
 return new T.Mesh(g,unlit?new T.MeshBasicMaterial({color,side:T.DoubleSide}):new T.MeshStandardMaterial({color,side:T.DoubleSide}));
}
function sailboat(){
 const group=new T.Group();
 // Two curved sails, hull, boom and mast.
 for(let side of [-1,1]){
  const top=side>0?9:7.6,points=[],faces=[];
  for(let y=0;y<=12;y++){
   const f=y/12;
   for(let x=0;x<=6;x++){
    const u=x/6,j=points.length/3,span=(1-f)*u;
    points.push((side===1?2.85*span+.08:-3.8*span-.17),1.12+top*f+(side===-1?(.12-.42*u):.32*u)*(1-f),sin(u*PI)*(1-f)*.84);
    if(x*y)faces.push(j-8,j-7,j,j-8,j,j-1);
   }
  }
  const sail=facet(points,faces,side===1?0xe2d8c6:0xc7c4ba,false);
  sail.material.roughness=1;
  sail.material.emissive.setHex(0x62615f);
  group.add(sail);
 }
 const mast=new T.Mesh(new T.CylinderGeometry(.033,.054,10.4),new T.MeshBasicMaterial({color:0x797575}));mast.position.y=5.2;
 const hull=facet([-4.85,.92,0,-3.39,-.22,0,2.9,-.22,0,3.54,.8,0,0,.66,.8],[0,1,4,4,1,2,2,3,4,0,4,3],0x34465e,true);
 const cabin=facet([-.7,.76,.2,1.72,.76,.2,1.51,1.18,.1,-.3,1.18,.1],[0,1,2,0,2,3],0xbac4c1,true);
 const trim=facet([-4.8,.87,.3,3.6,.78,.3,3.41,.53,.42,-4.4,.6,.42],[0,1,2,0,2,3],0xfef2d9,true);
 group.add(hull,mast,cabin,trim);
 return group;
}
function gull(){
 const bird=new T.Group();
 const body=new T.Mesh(new T.SphereGeometry(.085,9,6),new T.MeshStandardMaterial({color:0xeeebd5}));
 body.scale.z=3.7;bird.add(body);
 const wings=[];
 for(let d of [-1,1]){
  let wing=facet([0,0,-.15,.22*d,.115,-.12,.49*d,.15,-.07,.44*d,.105,.115,.16*d,.034,.105,0,0,.133],[0,1,4,0,4,5,4,1,2,4,2,3],0xdadfe3);
  const tip=facet([.49*d,.15,-.07,.44*d,.105,.115,.71*d,.111,.048,.86*d,.048,.229,.67*d,.085,.18],[0,1,2,1,4,2,3,4,2],0x4b5054);
  wing.add(tip);bird.add(wing);wings.push(wing);
 }
 return {bird,wings};
}
export function wildlife(scene){
 const birds=Array.from({length:9},()=>{let g=gull();scene.add(g.bird);return g});
 const yacht=sailboat();scene.add(yacht);
 return (t,site)=>{
  yacht.visible=site!==2;
  yacht.position.set(93-62*sin(.007*t+.3),-.12+.32*sin(.76*t),-204);
  yacht.rotation.z=.083*sin(t*.68)+.05;
  yacht.rotation.y=-.18;
  birds.forEach(({bird,wings},i)=>{
   const a=t*(i<5?.067:.054)+i*.093+(i>=5?2.15:0);
   const other=i>4;
   bird.position.set(sin(a)*71+(other?-46:7)+5*cos(i*23),8+sin(t*.32+i)*1.2+i*.76+2*cos(i*7.1),-48+cos(a*2+i)*11-17*sin(i*7.8)**2);
   bird.rotation.z=.22*sin(t*.58+i*4);bird.rotation.y=cos(a)*.63;
   bird.rotation.x=.18*cos(i*22+t*.4);
   const f=.09+(.22+.28*sin(.67*t+i*13))*sin(t*6.96+i*5);
   wings[0].rotation.z=-f;wings[1].rotation.z=f;
  });
 }
}
export function tackle(scene){
 const bobber=new T.Group(),lineGeo=new T.BufferGeometry();
 const N=44,attr=new T.BufferAttribute(new Float32Array((N+1)*3),3);
 lineGeo.setAttribute('position',attr);
 const thread=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xf3fff7,transparent:true,depthWrite:false,opacity:.75}));
 thread.frustumCulled=false;thread.renderOrder=6;
 scene.add(bobber,thread);
 function part(y,h,rt,rb,c,e=0){
  const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,24),new T.MeshStandardMaterial({color:c,metalness:.14,emissive:c,emissiveIntensity:e,roughness:.25}));
  m.position.y=y;bobber.add(m)
 }
 part(-.091,.07,.006,.002,0x17212a);
 part(-.032,.054,.024,.006,0x13171b);
 part(-.004,.01,.0255,.024,0xffdf91,.22);
 part(.009,.017,.025,.026,0xf34c14,.47);
 part(.031,.029,.006,.025,0xff4011,.52);
 part(.058,.027,.004,.006,0xfff5df,.6);
 part(.085,.027,.004,.004,0x1d2126);
 part(.112,.027,.004,.004,0xfeeac6,.66);
 part(.139,.027,.006,.004,0xff5412,1.2);
 part(.155,.008,.002,.006,0xfc3410,1.55);
 part(-.162,.073,.0009,.00087,0xf3f3e9);
 const lures=[],contact=V(0,-.198,0);
 function line(from,to,slack,t,scale,visible=true,dangling=false,bait=0){
  if(!lures[bait]){lures[bait]=createLure(bait);bobber.add(lures[bait])}
  lures.forEach((l,i)=>l.visible=dangling&&i===bait);
  if(dangling){
   const model=lures[bait];
   const size=[.097,.126,.114][bait];
   model.scale.setScalar(size);
   model.rotation.set(.07*cos(t*2.13),.18*sin(t),[.49,.88,1.19][bait]+.13*cos(t*1.61));
   model.position.copy(model.userData.eye).multiplyScalar(-size).applyQuaternion(model.quaternion).add(contact);
   model.userData.animate(t);
  }
  bobber.visible=visible;
  bobber.position.copy(to);bobber.scale.setScalar(scale);
  bobber.rotation.z=.105*sin(t*2.4)+.064*cos(t*1.7);
  bobber.rotation.x=.105*cos(t*2.8); bobber.rotation.y=.38*sin(t*1.5);
  let ex=to.x,ey=to.y;
  if(dangling){ex-=.16*scale*sin(bobber.rotation.z);ey+=.159*scale;}
  for(let j=0;j<=N;j++){
   const u=j/N,a=4*u*(1-u)*slack;
   attr.setXYZ(j,from.x*(1-u)+ex*u+a*(.29+.09*cos(t)),from.y*(1-u)+ey*u-a,from.z*(1-u)+(to.z+(dangling?.159*scale*sin(bobber.rotation.x):0))*u);
  }
  attr.needsUpdate=true;
 }
 return {thread,bobber,line};
}

