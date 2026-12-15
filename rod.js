import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const pi = Math.PI, tau = 2*pi, sin = Math.sin, cos = Math.cos;
const clamp = THREE.MathUtils.clamp;
const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const black = 0x111b20, graphite = 0x263540, steel = 0xb1bec2, gold = 0xeab363,
      bronze = 0x936039, turquoise = 0x1dc7c4, dark = 0x090f16;

// Fine diagonal twill on the blank and speckled EVA on the grips.
function surface(foam) {
  const n = 128, data = new Uint8Array(n*n*4);
  let seed = 419;
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = (y*n+x)*4, s = x+y, t = y-x;
    const rnd = ((seed = (1664525*seed+1013904223)>>>0)/4294967296);
    const d = ((Math.floor(s/16)-Math.floor(t/16))&3) < 2 ? s : t;
    const fill = .5-.5*cos(d*tau/16);
    const a = foam ? 192+rnd*63-65*(rnd<.12) : 98+fill*103+23*cos(d*pi/2)+rnd*24;
    data[i]=data[i+1]=data[i+2]=a; data[i+3]=255;
  }
  const tex = new THREE.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

// Geometry in metres. Separate the moving pieces, batch the rest by finish.
function batch() {
  const batches = new Map();
  function part(mat,color,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if (rx||ry||rz) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    if (x||y||z) geo.translate(x,y,z);
    const c=new THREE.Color(color), n=geo.attributes.position.count, arr=new Float32Array(n*3);
    for(let i=0;i<n;i++) c.toArray(arr,i*3);
    geo.setAttribute('color',new THREE.BufferAttribute(arr,3));
    if(!geo.index) geo.setIndex(Array.from({length:n},(_,i)=>i));
    if(!batches.has(mat)) batches.set(mat,[]);
    batches.get(mat).push(geo);
    return geo;
  }
  function drum(mat,col,r,y0,y1,x=0,z=0,n=36,r1=r) {
    return part(mat,col,new THREE.CylinderGeometry(r1,r,y1-y0,n),x,(y0+y1)*.5,z);
  }
  function turned(mat,col,profile,z=0,repeat=0) {
    const geo = new THREE.LatheGeometry(profile.map(([y,r])=>new THREE.Vector2(r,y)),48);
    if(repeat) {
      const uv=geo.attributes.uv,p=geo.attributes.position;
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*repeat,p.getY(i)*38);
    }
    return part(mat,col,geo,0,0,z);
  }
  function wire(mat,col,points,r,steps=12,k=6) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>vec(...p)));
    return part(mat,col,new THREE.TubeGeometry(curve,steps,r,k,false));
  }
  function ellipsoid(mat,col,x,y,z,rx,ry,rz,angle=0) {
    part(mat,col,new THREE.SphereGeometry(1,22,14).scale(rx,ry,rz),x,y,z,angle);
  }
  function axle(mat,col,x0,x1,y,z,r,n=36,r1=r) {
    part(mat,col,new THREE.CylinderGeometry(r1,r,x1-x0,n),(x0+x1)/2,y,z,0,0,-pi/2);
  }
  // Bevel the casting in the YZ plane, then extrude along its axle.
  function casting(mat,col,x,depth,points,r) {
    const shape=new THREE.Shape(points.map(([y,z])=>new THREE.Vector2(-z,y)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelSize:r,bevelThickness:r,bevelSegments:3});
    part(mat,col,geo,x-depth/2,0,0,0,pi/2);
  }
  function build(parent) {
    const meshes=[];
    for(const [mat,list] of batches){
      const mesh=new THREE.Mesh(mergeGeometries(list),mat);
      meshes.push(mesh); parent.add(mesh);
      for(const geo of list)geo.dispose();
    }
    batches.clear();
    return meshes;
  }
  return {part,drum,turned,wire,ellipsoid,axle,casting,build};
}

const length = 2.19;
const radius = y => .0023+.0092*Math.pow(Math.max(0,(length-y)/(length-.38)),1.09);

// Integrate the changing tangent along the elastic blank. Bake a small set
// of loaded poses into morph targets so that every guide follows the bend.
function curveAt(load) {
  const n=512, ds=length/n, coords=[vec()], angles=[0];
  for(let i=1;i<=n;i++){
    const u=Math.max(0,(ds*i-.38)/(length-.38));
    const a=-load*(.25*u+.71*u*u);
    const mid=(angles[i-1]+a)*.5;
    coords.push(coords[i-1].clone().add(vec(0,cos(mid)*ds,sin(mid)*ds)));
    angles.push(a);
  }
  return (v,normal=false)=>{
    const k=clamp(Math.round(v.y/ds),0,n), a=angles[k], dy=v.y-k*ds;
    if(normal)return a;
    v.set(v.x,coords[k].y+dy*cos(a)-v.z*sin(a),coords[k].z+dy*sin(a)+v.z*cos(a));
    return v;
  };
}

export function createRod() {
  const group = new THREE.Group(), tip = vec(), lineStart = vec();
  group.name='Offshore · 219';
  const plain=(metalness,roughness,extra={})=>new THREE.MeshStandardMaterial({
    vertexColors:true,metalness,roughness,envMapIntensity:1.28,...extra
  });
  const metal=plain(.84,.23), lacquer=plain(.44,.24), anodized=plain(.71,.36);
  const carbon=plain(.39,.28,{map:surface(false)}), rubber=plain(.07,.73,{map:surface(true)});
  const s=batch(), b=batch(), rotorParts=batch(), spoolParts=batch(), crankParts=batch();
  const rotor=new THREE.Group(),spool=new THREE.Group(),crank=new THREE.Group();
  const hub=.234, offset=-.116;
  rotor.position.z=spool.position.z=offset;
  crank.position.set(0,hub,offset);
  group.add(rotor,spool,crank);
  // Handle, split seat and lock rings.
  s.turned(rubber,0x2d3638,[[-.32,.021],[-.03,.022],[.035,.025],[.075,.024],[.085,.021],[.087,.019]],0,5);
  s.drum(lacquer,black,.0158,-.05,.39);
  s.drum(lacquer,black,.011,.386,.410);
  s.turned(anodized,graphite,[[.084,.019],[.087,.023],[.099,.023],[.105,.020],[.124,.020],[.134,.023],[.141,.023],[.145,.020]]);
  s.turned(carbon,0x354650,[[.142,.022],[.15,.022],[.164,.019],[.188,.017],[.240,.0175],[.27,.019],[.276,.022],[.291,.022]],0,4);
  s.turned(lacquer,black,[[.287,.021],[.291,.023],[.302,.023],[.312,.021],[.324,.021],[.334,.019]]);
  s.turned(rubber,0x313f43,[[.327,.018],[.333,.021],[.34,.022],[.362,.022],[.375,.021],[.386,.018],[.39,.016]],0,5);
  for(const [y,rad,w,col] of [
      [.085,.023,.0035,gold],[.091,.0233,.001,steel],[.099,.022,.002,bronze],
      [.104,.021,.002,gold],[.130,.022,.002,gold],[.139,.0233,.002,gold],
      [.144,.0225,.0016,turquoise],[.150,.0221,.0009,gold],
      [.273,.0217,.002,bronze],[.279,.0223,.0013,gold],[.287,.0225,.003,gold],
      [.299,.0231,.001,steel],[.328,.021,.002,gold],[.33,.021,.001,turquoise],
      [.387,.018,.004,gold],[.392,.0165,.004,black],[.396,.015,.002,steel],
      [.399,.014,.003,turquoise],[.402,.013,.006,gold]
  ])s.drum(metal,col,rad,y,y+w);
  for(let i=0;i<48;i++){
    const a=i*tau/48;
    s.drum(anodized,graphite,.00112,.106,.129,sin(a)*.020,cos(a)*.020,5);
  }
  for(let i=0;i<7;i++)s.drum(anodized,graphite,.0218,.307+i*.0028,.30855+i*.0028);
  // Curved foot inset into the skeleton grip.
  s.ellipsoid(anodized,graphite,0,.22,-.017,.011,.076,.007);
  s.casting(anodized,graphite,0,.012,[[.167,-.020],[.258,-.019],[.245,-.026],[.224,-.033],
    [.219,-.045],[.223,-.065],[.243,-.086],[.248,-.098],[.207,-.093],[.205,-.066],
    [.203,-.045],[.192,-.031]],.0036);
  s.wire(metal,gold,[[-.009,.25,-.022],[-.009,.216,-.036],[-.009,.217,-.067],[-.009,.238,-.09]],.0013);
  s.wire(metal,steel,[[.008,.24,-.023],[.008,.218,-.041],[.008,.222,-.067],[.008,.24,-.09]],.0011);
  // Gearbox, chrome end cover, axle plates and fasteners.
  s.ellipsoid(anodized,graphite,0,.225,offset,.027,.057,.037,-.15);
  s.ellipsoid(lacquer,black,0,.208,offset-.008,.024,.046,.028,-.18);
  s.turned(anodized,graphite,[[.169,.002],[.173,.014],[.191,.021],[.219,.025],[.25,.029],[.266,.024],[.274,.020]],offset);
  s.turned(metal,steel,[[.164,0],[.165,.009],[.170,.014],[.178,.018],[.186,.019],[.19,.016]],offset);
  s.drum(metal,gold,.0193,.181,.184,0,offset);
  s.drum(metal,gold,.023,.266,.269,0,offset);
  s.drum(metal,steel,.020,.268,.284,0,offset);
  for (const side of [-1,1]){
    for(const [a,d,r,col,n] of [[.014,.021,.0315,black,40],[.019,.021,.030,gold,40],
      [.021,.023,.028,graphite,40],[.023,.024,.024,steel,40],[.024,.026,.0225,black,40],
      [.026,.0265,.018,gold,40],[.0265,.029,.0165,graphite,40],[.029,.032,.012,gold,10],
      [.032,.035,.009,black,30],[.035,.037,.007,steel,24]]){
      s.axle(n===40&&col===graphite?anodized:metal,col,side<0?-d:a,side<0?-a:d,hub,offset,r,n);
    }
    for(let i=0;i<6;i++){
      const a=i*tau/6;
      s.axle(metal,steel,side<0?-.027:.025,side<0?-.025:.027,hub+cos(a)*.020,offset+sin(a)*.020,.00135,6);
    }
  }
  // Crank with offset arm and textured power knob.
  crankParts.axle(metal,gold,-.049,-.032,0,0,.011,12,.008);
  crankParts.axle(anodized,graphite,-.051,-.047,0,0,.011);
  crankParts.wire(anodized,graphite,[[-.048,0,0],[-.056,.009,-.002],[-.062,.031,-.008],[-.068,.063,-.006],[-.068,.078,0]],.0065,18,10);
  crankParts.wire(metal,gold,[[-.054,0,0],[-.06,.009,-.002],[-.069,.031,-.008],[-.074,.062,-.006],[-.074,.076,0]],.0013);
  crankParts.axle(metal,steel,-.088,-.060,.078,0,.007);
  crankParts.axle(metal,gold,-.083,-.077,.078,0,.009);
  crankParts.ellipsoid(lacquer,black,-.102,.078,0,.0205,.021,.021);
  crankParts.axle(anodized,graphite,-.110,-.094,.078,0,.0206,36);
  for(let i=0;i<4;i++)crankParts.axle(metal,i===0||i===3?gold:graphite,-.110+i*.005,-.1088+i*.005,.078,0,.0209);
  crankParts.axle(metal,gold,-.123,-.12,.078,0,.009);
  crankParts.axle(anodized,graphite,-.124,-.123,.078,0,.006,8);
  // Rotor and arcing stainless bail wire.
  rotorParts.turned(anodized,graphite,[[.271,.014],[.275,.025],[.282,.032],[.294,.034],[.299,.030],[.303,.018]]);
  rotorParts.drum(metal,gold,.0328,.282,.285);
  rotorParts.drum(metal,steel,.0338,.292,.295);
  rotorParts.drum(lacquer,black,.021,.299,.324);
  for(let side of [-1,1]){
    rotorParts.wire(anodized,graphite,[[side*.020,.284,0],[side*.038,.292,0],[side*.046,.31,0],[side*.05,.34,0]],.0066,16,10);
    rotorParts.wire(metal,gold,[[side*.024,.283,.005],[side*.039,.294,.0064],[side*.046,.31,.0065],[side*.05,.34,.0064]],.0014);
    rotorParts.axle(metal,steel,side<0?-.055:.044,side<0?-.044:.055,.34,0,.009);
    rotorParts.axle(metal,gold,side<0?-.057:.054,side<0?-.054:.057,.34,0,.0068);
    rotorParts.axle(lacquer,black,side<0?-.058:.057,side<0?-.057:.058,.34,0,.004,8);
  }
  const bail=[];
  for(let j=0;j<=16;j++){
    const a=j*pi/16;
    bail.push([-.05*cos(a),.34+.037*sin(a),-.05*sin(a)]);
  }
  rotorParts.wire(metal,steel,bail,.00165,40,8);
  rotorParts.wire(metal,gold,[[-.050,.339,0],[-.049,.348,-.008],[-.046,.354,-.018]],.0037);
  // Vented skirt and the visible wound braid.
  spoolParts.turned(metal,gold,[[.301,.020],[.302,.035],[.305,.041],[.308,.042],[.31,.041],[.317,.041],[.322,.043],[.325,.043],[.327,.036]]);
  spoolParts.drum(anodized,graphite,.0415,.308,.321);
  spoolParts.drum(metal,gold,.042,.310,.312);
  for(let i=0;i<20;i++){
    const a=i*tau/20;
    const geo=new THREE.SphereGeometry(1,8,5).scale(.0042,.0024,.0015).rotateZ(.26).rotateY(a);
    spoolParts.part(lacquer,dark,geo,.041*sin(a),.316,.041*cos(a));
  }
  spoolParts.drum(lacquer,0x3eafaf,.0369,.325,.355);
  for(let i=0;i<28;i++){
    const a=.326+i*.001;
    spoolParts.drum(anodized,[0x7cd7c9,0x3ebbc1,0x71dcd3,0x54c5c0][i%4],.0374,a,a+.00057);
  }
  spoolParts.turned(metal,gold,[[.353,.036],[.355,.042],[.357,.043],[.360,.042],[.363,.037],[.365,.028],[.365,0]]);
  spoolParts.drum(metal,steel,.0426,.359,.3605);
  spoolParts.drum(anodized,graphite,.022,.365,.375,0,0,14,.016);
  spoolParts.drum(metal,gold,.015,.374,.377);
  s.build(group); rotorParts.build(rotor); spoolParts.build(spool); crankParts.build(crank);

  const profile=[];
  for(let i=0;i<=74;i++){
    const y=.405+(length-.405)*i/74;
    profile.push([y,radius(y)]);
  }
  b.turned(carbon,0x2d414a,profile,0,2.2);
  const sleeve=(y,h,col,extra=.00055,mat=metal)=>{
    b.drum(mat,col,radius(y)+extra,y,y+h,0,0,24,radius(y+h)+extra);
  };
  sleeve(.41,.066,0x153e49,.0004,lacquer);
  sleeve(.412,.0028,gold); sleeve(.423,.0014,gold); sleeve(.462,.004,turquoise);
  sleeve(.471,.0025,gold); sleeve(.477,.001,gold);
  // The ceramic inserts and frames step down in diameter toward the tip.
  const guides=[
    [.715,.057,.0235],[1.085,.038,.0165],[1.393,.026,.0125],[1.643,.019,.0098],
    [1.84,.015,.008],[1.997,.012,.0068],[2.112,.010,.0058],[length,.0088,.0050]
  ];
  const restEyes=[];
  for(let i=0;i<guides.length;i++){
    const [y,drop,r]=guides[i], k=r/.0235;
    const thick=.00063+.0009*k;
    const ring=(col,rad,gauge,mat,dy=0)=>{
      b.part(mat,col,new THREE.TorusGeometry(rad,gauge,8,36),0,y+dy,-drop,pi/2);
    };
    ring(steel,r,thick,metal);
    ring(black,r-thick*1.2,thick*.88,lacquer);
    ring(gold,r*.99,thick*.58,metal,-thick*.86);
    const start=y-.066*k, end=y+.037*k;
    for(const side of [-1,1]){
      b.wire(metal,steel,[[side*radius(start)*.4,start,-radius(start)*.91],
        [side*r*.4,y-.035*k,-drop*.54],[side*r*.83,y-.014*k,-drop+r*.38],[side*r,y,-drop]],thick,10);
    }
    if(i<guides.length-1) b.wire(metal,steel,[[0,end,-radius(end)],[0,y+.015*k,-drop*.50],[0,y,-drop+r]],thick,8);
    function whipping(center,w){
      sleeve(center-w*.5,w,0x123843,.00069,lacquer);
      sleeve(center-w*.5,.0035*k+.0008,gold,.0008);
      sleeve(center+w*.43,.002*k+.0007,gold,.0008);
      sleeve(center-w*.27,.0025*k+.00055,turquoise,.00079);
    }
    whipping(start-.008*k,.035*k+.007);
    if(i<guides.length-1) whipping(end+.006*k,.022*k+.005);
    else sleeve(length-.015,.016,gold,.00066);
    restEyes.push(vec(0,y,-drop));
  }
  const bendMeshes=b.build(group);
  const poses=[restEyes];
  const stages=5;
  for (let i=1;i<=stages;i++){
    const transform=curveAt(i/stages);
    poses.push(restEyes.map(v=>transform(v.clone())));
    const p=vec(),n=vec(),axis=vec(1,0,0);
    for(const mesh of bendMeshes){
      const geo=mesh.geometry;
      const pos=geo.attributes.position.clone(),norm=geo.attributes.normal.clone();
      for(let j=0;j<pos.count;j++){
        p.fromBufferAttribute(pos,j);
        n.fromBufferAttribute(norm,j).applyAxisAngle(axis,transform(p,true));
        transform(p);
        pos.setXYZ(j,p.x,p.y,p.z); norm.setXYZ(j,n.x,n.y,n.z);
      }
      (geo.morphAttributes.position??=[]).push(pos);
      (geo.morphAttributes.normal??=[]).push(norm);
    }
  }
  for(const mesh of bendMeshes)mesh.updateMorphTargets();
  const lineGeo = new THREE.BufferGeometry();
  const linePos = new THREE.BufferAttribute(new Float32Array(3*(guides.length+2)),3);
  lineGeo.setAttribute('position',linePos);
  const strand=new THREE.Line(lineGeo,new THREE.LineBasicMaterial({color:0xe0ffec,transparent:true,opacity:.74,depthWrite:false}));
  strand.frustumCulled=false;
  group.add(strand);

  const shaft=vec(), side=vec(), top=vec(), axis=vec(1,0,0), frame=new THREE.Matrix4();
  const eye=vec(), base=group.position;
  const reference=Math.tan(29*pi/180);
  function update({time=0,bend=0,lift=0,sway=0,reel=0,aspect=1.6,fov=58}={}) {
    const tan=Math.tan(fov*pi/360), wide=clamp((aspect-.45)/.90,0,1);
    const roll=.045+wide*.246+.016*sin(time*.94)+sway*.035;
    const distance=.57*reference/tan;
    const dx=.36+.096*(1-wide)+.003*cos(time*.52)+.008*sway;
    const dy=-.503+.0032*sin(time*.89)+lift*.018;
    base.set(dx*aspect*2*reference*.57,dy*2*reference*.57,-distance);
    const aimX=.05+sway*.064+.003*sin(time*.81);
    const aimY=.165+.0052*sin(time*.95+.36)+.002*cos(time*1.7);
    shaft.set(2*tan*aspect*aimX,2*tan*aimY,-1);
    const dot=shaft.dot(base), len2=shaft.lengthSq();
    const t=(dot+Math.sqrt(Math.max(0,dot*dot+len2*(length*length-base.lengthSq()))))/len2;
    shaft.multiplyScalar(t).sub(base).normalize();
    shaft.applyAxisAngle(axis,lift*(lift>0?1.03:.41));
    top.crossVectors(axis,shaft).normalize().applyAxisAngle(shaft,roll);
    side.crossVectors(shaft,top);
    frame.makeBasis(side,shaft,top);
    group.quaternion.setFromRotationMatrix(frame);
    crank.rotation.x=.02+reel;
    spool.position.y=.006*sin(reel*2.2);
    rotor.rotation.y=-.42-4.9*reel;
    const k=clamp(bend,0,1)*stages, a=Math.min(Math.floor(k),stages-1), mix=k-a;
    for(const mesh of bendMeshes){
      const weights=mesh.morphTargetInfluences;
      weights.fill(0);
      if(a>0)weights[a-1]=1-mix;
      weights[a]=mix;
    }
    group.updateMatrix();
    eye.set(-.037,.344,0).applyQuaternion(rotor.quaternion).add(rotor.position);
    linePos.setXYZ(0,eye.x,eye.y,eye.z);
    eye.set(-.049,.349,-.009).applyQuaternion(rotor.quaternion).add(rotor.position);
    linePos.setXYZ(1,eye.x,eye.y,eye.z);
    lineStart.copy(eye).applyMatrix4(group.matrix);
    for(let i=0;i<guides.length;i++){
      eye.lerpVectors(poses[a][i],poses[a+1][i],mix);
      linePos.setXYZ(i+2,eye.x,eye.y,eye.z);
    }
    linePos.needsUpdate=true;
    tip.copy(eye).applyMatrix4(group.matrix);
  }
  update();
  return {group,update,tip,lineStart};
}
