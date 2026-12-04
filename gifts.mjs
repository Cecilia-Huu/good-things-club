import * as T from './vendor/three/build/three.module.min.js';
import { buildKey } from './key.mjs';

const plastic = (color, roughness = .29, coat = .28) =>
  new T.MeshPhysicalMaterial({ color, roughness, clearcoat: coat, clearcoatRoughness: .28 });
const metal = (color, roughness = .28) =>
  new T.MeshPhysicalMaterial({ color, roughness, metalness: .79, envMapIntensity: 1.25 });
const sphere = new T.SphereGeometry(1, 44, 30);

function attach(group, mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x,y,z);
  group.add(mesh);
  return mesh;
}

function oval(group, mat, x, y, z, a, b, c) {
  const mesh = attach(group, new T.Mesh(sphere,mat),x,y,z);
  mesh.scale.set(a,b,c);
  return mesh;
}

function rounded(w,h,r) {
  const s = new T.Shape(), x = -w/2, y = -h/2;
  s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);
  s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);
  s.lineTo(x+r,-y);s.quadraticCurveTo(x,-y,x,-y-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  return s;
}
function mold(group, shape, mat, depth, bevel, x=0,y=0,z=0) {
  const geometry = new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,
    bevelSize:bevel,bevelSegments:5,curveSegments:24,steps:1});
  geometry.translate(0,0,-depth/2);
  return attach(group,new T.Mesh(geometry,mat),x,y,z);
}
function block(group,mat,w,h,d,r,x=0,y=0,z=0,b=.018) {
  return mold(group,rounded(w,h,r),mat,d,b,x,y,z);
}
function lathe(group,mat,profile,x=0,y=0,z=0) {
  return attach(group,new T.Mesh(new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64),mat),x,y,z);
}
function tube(group,mat,xyz,r) {
  const curve = new T.CatmullRomCurve3(xyz.map(p=>new T.Vector3(...p)));
  return attach(group,new T.Mesh(new T.TubeGeometry(curve,42,r,10),mat));
}
function ring(group,mat,r,t,x,y,z) {
  return attach(group,new T.Mesh(new T.TorusGeometry(r,t,12,60),mat),x,y,z);
}
function letters(group,text,x,y,z,width,height,{color='#e8ce90',size=86,font='Georgia'}={}) {
  const image=document.createElement('canvas'); image.width=640; image.height=180;
  const ctx=image.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;
  ctx.font=`bold ${size}px ${font}`;
  ctx.fillText(text,320,94,608);
  const map=new T.CanvasTexture(image); map.colorSpace=T.SRGBColorSpace;
  return attach(group,new T.Mesh(new T.PlaneGeometry(width,height),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})),x,y,z);
}

function cap() {
  const g = new T.Group();
  const blue=plastic('#2d3d84',.42,.17), edge=plastic('#191f55',.44,.13);
  const gold=metal('#ebad40'), silk=plastic('#e9a941',.43);
  lathe(g,blue,[[0,-.26],[.31,-.26],[.37,-.24],[.385,-.18],[.382,-.08],[.37,.07],[.34,.2],[.26,.28],[0,.3]]);
  lathe(g,edge,[[.369,-.242],[.379,-.224],[.388,-.202],[.388,-.165],[.385,-.132]]);
  const board=block(g,blue,.91,.91,.035,.055,0,.29,0,.021);
  board.rotation.set(-Math.PI/2,0,.31);
  const piping=block(g,edge,.923,.923,.013,.058,0,.264,0,.009);
  piping.rotation.copy(board.rotation);
  oval(g,blue,0,.328,0,.063,.026,.063);
  tube(g,silk,[[.03,.345,.015],[.29,.35,.12],[.48,.338,.31],[.55,.241,.34],[.56,.02,.36]],.012);
  lathe(g,gold,[[0,-.001],[.034,-.001],[.033,.016],[.028,.044],[.02,.06],[0,.064]],.56,-.027,.36);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8, c=Math.cos(a), s=Math.sin(a);
    tube(g,silk,[[.56+c*.016,-.018,.36+s*.014],[.56+c*.026,-.078,.36+s*.027],[.543+c*.047,-.181,.36+s*.041]],.006);
  }
  return g;
}

function pig() {
  const g=new T.Group(), pink=plastic('#ec93a5'), blush=plastic('#f6adb2'), berry=plastic('#ad4964');
  const dark=plastic('#3a2440'), gold=metal('#f7bf56');
  oval(g,pink,0,0,-.04,.46,.38,.39);
  oval(g,pink,.055,.105,.235,.343,.305,.255);
  oval(g,blush,.057,.025,.457,.174,.115,.075);
  for(const side of [-1,1]){
    const x=.057+side*.077;
    oval(g,berry,x,.029,.525,.017,.025,.008);
    oval(g,dark,.055+side*.167,.153,.445,.024,.034,.013);
    oval(g,blush,.055+side*.214,.055,.423,.044,.027,.008);
    const ear=oval(g,pink,.055+side*.199,.348,.235,.085,.154,.057);
    ear.rotation.z=-side*.41;
    const insert=oval(g,berry,.055+side*.204,.363,.283,.045,.078,.012);
    insert.rotation.z=-side*.41;
    for(const z of [-.26,.2]){
      oval(g,pink,side*.256,-.266,z,.10,.151,.105);
      oval(g,berry,side*.256,-.359,z,.086,.031,.089);
    }
  }
  tube(g,pink,[[.02,.08,-.403],[.03,.16,-.475],[.12,.21,-.51],[.19,.173,-.52],[.15,.112,-.52],[.096,.144,-.515]],.024);
  const slot=block(g,berry,.245,.046,.012,.019,0,.369,-.08,.006);
  slot.rotation.x=-Math.PI/2;
  const coin = lathe(g,gold,[[0,-.016],[.09,-.016],[.105,-.013],[.105,.013],[.09,.016],[0,.016]],.006,.411,-.054);
  coin.rotation.z=.1;coin.rotation.x=1.26;
  ring(g,metal('#cc8e3d'),.073,.006,.005,.41,-.041);
  return g;
}

function heartShape() {
  const s=new T.Shape();
  s.moveTo(0,-.48);
  s.bezierCurveTo(-.17,-.35,-.52,-.12,-.48,.14);
  s.bezierCurveTo(-.449,.435,-.167,.48,0,.265);
  s.bezierCurveTo(.167,.48,.449,.435,.48,.14);
  s.bezierCurveTo(.52,-.12,.17,-.35,0,-.48);
  return s;
}

// A puffed, smooth vinyl shell. Each profile narrows toward the front and back.
function puff(group,shape,material,depth) {
  const outline=shape.getSpacedPoints(126).slice(0,-1);
  const layers=[[-1,.016],[-.98,.35],[-.89,.68],[-.68,.87],[-.37,.968],[0,1],
    [.37,.968],[.68,.87],[.89,.68],[.98,.35],[1,.016]];
  const points=[], faces=[], n=outline.length;
  for(const [z,s] of layers) for(const p of outline) points.push(p.x*s,p.y*s,z*depth);
  for(let i=1;i<layers.length;i++) for(let j=0;j<n;j++){
    const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n,c=a+n,d=b+n;
    faces.push(a,b,c,b,d,c);
  }
  for(let i=1;i<n-1;i++){
    const last=(layers.length-1)*n;
    faces.push(0,i+1,i,last,last+i,last+i+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  material.side=T.DoubleSide;
  return attach(group,new T.Mesh(geo,material));
}

function heart() {
  const g=new T.Group(), red=plastic('#d83861',.25,.48), pink=plastic('#fba8b8'), cream=plastic('#ffe2be');
  puff(g,heartShape(),red,.223);
  const badge = new T.Group();g.add(badge);
  const shape=heartShape();
  const tiny=puff(badge,shape,pink,.11);tiny.scale.setScalar(.21);
  badge.position.set(.195,-.045,.204);badge.rotation.z=.18;
  oval(g,cream,-.15,.212,.201,.047,.012,.008).rotation.z=.37;
  oval(g,cream,-.215,.174,.204,.018,.01,.008).rotation.z=.44;
  return g;
}

function leaf(group,mat,x,y,z,angle,scale) {
  const s=new T.Shape();
  s.moveTo(0,-.17);s.bezierCurveTo(-.13,-.12,-.145,.104,0,.24);
  s.bezierCurveTo(.14,.1,.135,-.1,0,-.17);
  const part=mold(group,s,mat,.013,.013,x,y,z);
  part.rotation.set(-.27,.22,angle);part.scale.setScalar(scale);
  return part;
}
function bouquet() {
  const g=new T.Group(), wrap=plastic('#f7d2a4',.53,.09), edge=plastic('#e4a781',.51,.09),
    ribbon=plastic('#b33a55',.31), green=plastic('#5e9473',.47), gold=plastic('#ffcc62',.43);
  const conic=lathe(g,wrap,[[.057,-.53],[.06,-.515],[.087,-.42],[.12,-.24],[.21,-.04],[.268,.115],[.268,.13],
    [.25,.136],[.237,.094],[.119,-.28],[.052,-.495],[.048,-.53]]);
  conic.rotation.z=.12;
  tube(g,edge,[[-.06,-.506,.035],[-.091,-.37,.096],[.015,-.22,.169],[.138,-.025,.19],[.185,.112,.174]],.009);
  const flowers=[
    [-.28,.25,.11,.13,'#e77187',7],[-.19,.488,.015,.13,'#f3b1ab',8],
    [.022,.364,.2,.174,'#dd5777',8],[.204,.502,.015,.145,'#f7d46e',8],
    [.239,.24,.087,.126,'#fff0d0',7]
  ];
  for(const [x,y,z,r,c,n] of flowers){
    const bloom=plastic(c,.36);
    tube(g,green,[[.045,-.43,0],[.016,-.15,0],[x*.7,.11,z*.7],[x,y,z]],.014);
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n;
      const p=oval(g,bloom,x+Math.sin(a)*r*.67,y+Math.cos(a)*r*.67,z-.03,r*.39,r*.68,r*.28);
      p.rotation.set(.11*Math.sin(a),.18*Math.cos(a),-a);
    }
    oval(g,gold,x,y,z+.013,r*.41,r*.4,r*.24);
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7;
      oval(g,edge,x+Math.sin(a)*r*.24,y+Math.cos(a)*r*.24,z+r*.23,.009,.009,.006);
    }
  }
  leaf(g,green,-.267,.105,-.016,1.03,.85);
  leaf(g,green,.26,.121,-.042,-.9,.9);
  leaf(g,green,.015,.498,-.09,-.43,.68);
  oval(g,ribbon,.005,-.235,.153,.051,.044,.039);
  for(const s of [-1,1]){
    tube(g,ribbon,[[.005,-.23,.16],[s*.11,-.16,.173],[s*.157,-.19,.156],[s*.10,-.254,.144],[.004,-.24,.16]],.019);
    tube(g,ribbon,[[.004,-.244,.15],[s*.056,-.29,.156],[s*.104,-.355,.165],[s*.112,-.412,.13]],.013);
  }
  return g;
}

function bear() {
  const g=new T.Group(), honey=plastic('#c98d59',.59,.13), inner=plastic('#e3a982',.63,.11),
    cream=plastic('#f0c996',.59,.11), cocoa=plastic('#4b3034',.38,.25), teal=plastic('#578b83',.53,.13);
  oval(g,honey,0,-.147,-.008,.281,.31,.217);
  oval(g,cream,0,-.156,.175,.166,.194,.075);
  oval(g,honey,0,.215,.005,.313,.27,.238);
  for(const s of [-1,1]){
    oval(g,honey,s*.249,.424,-.009,.123,.129,.10);
    oval(g,inner,s*.256,.43,.065,.073,.078,.028);
    oval(g,honey,s*.269,-.122,.026,.106,.176,.098).rotation.z=s*.38;
    oval(g,honey,s*.18,-.344,.137,.113,.105,.147);
    oval(g,cream,s*.192,-.337,.266,.071,.068,.023);
    oval(g,cocoa,s*.104,.256,.231,.026,.036,.011);
    oval(g,inner,s*.166,.157,.213,.044,.025,.014);
  }
  oval(g,cream,0,.143,.211,.147,.101,.068);
  oval(g,cocoa,0,.166,.274,.048,.034,.018);
  for(const s of [-1,1]) tube(g,cocoa,[[0,.149,.282],[0,.116,.28],[s*.04,.104,.274],[s*.06,.123,.265]],.005);
  const scarf=lathe(g,teal,[[.235,-.024],[.266,-.038],[.271,-.024],[.271,.008],[.246,.032],[.224,.025]],0,.011,0);
  scarf.rotation.z=-.08;
  block(g,teal,.142,.187,.021,.026,.145,-.088,.177,.012).rotation.z=.28;
  for(let i=0;i<6;i++) tube(g,teal,[[.085+i*.019,-.166,.192],[.09+i*.019,-.206,.192]],.006);
  return g;
}

function passport() {
  const g=new T.Group(), cover=plastic('#204598',.43,.21), spine=plastic('#173879',.44),
    cream=plastic('#f5dcae',.57), page=plastic('#dcb789',.56), gold=metal('#e6b456',.34);
  block(g,cream,.643,.872,.091,.067,.018,0,0,.022);
  block(g,cover,.683,.916,.033,.07,0,0,.069,.019);
  block(g,cover,.683,.916,.031,.07,0,0,-.065,.019);
  block(g,spine,.068,.901,.144,.027,-.328,0,0,.015);
  for(let i=0;i<5;i++){
    const z=-.034+i*.016;
    tube(g,page,[[.153,.427,z],[.273,.429,z],[.328,.385,z],[.334,.18,z],[.334,-.28,z],[.323,-.389,z]],.0025);
  }
  const coverPath=rounded(.55,.775,.046).getSpacedPoints(90);
  tube(g,gold,coverPath.map(p=>[p.x,p.y,.106]),.005);
  ring(g,gold,.129,.007,0,.012,.109);
  tube(g,gold,[[-.125,.012,.11],[-.06,.012,.11],[0,.012,.11],[.06,.012,.11],[.125,.012,.11]],.005);
  for(const side of [-1,1]){
    tube(g,gold,[[0,-.115,.11],[side*.056,-.055,.11],[side*.065,.013,.11],[side*.051,.082,.11],[0,.14,.11]],.005);
    tube(g,gold,[[-.104,.012+side*.060,.11],[0,.012+side*.042,.11],[.104,.012+side*.060,.11]],.005);
  }
  letters(g,'PASSPORT',0,.255,.11,.46,.12,{size:87});
  letters(g,'2027',0,-.271,.11,.23,.085,{size:111});
  const marker=mold(g,rounded(.092,.205,.016),plastic('#e77c57'),.013,.006,.194,-.436,-.013);
  marker.rotation.z=.06;
  g.rotation.z=-.08;
  return g;
}

function camera() {
  const g=new T.Group(), caseMat=plastic('#c36948',.36,.33), leather=plastic('#663b45',.62,.12),
    frame=metal('#f1c5a3',.3), dark=plastic('#352644',.33), jade=plastic('#3d7897',.12,.5);
  block(g,caseMat,1.04,.589,.26,.112,0,0,0,.036);
  block(g,leather,1.044,.462,.056,.082,0,-.04,.143,.021);
  block(g,frame,1.0,.095,.272,.043,0,.232,0,.031);
  block(g,frame,.205,.106,.164,.05,.314,.287,-.041,.015);
  block(g,dark,.147,.062,.021,.021,.314,.274,.15,.009);
  block(g,jade,.095,.031,.015,.009,.314,.274,.168,.005);
  block(g,plastic('#fff0d9'),.16,.071,.017,.018,-.321,.19,.158,.011);
  for(let i=0;i<6;i++) tube(g,frame,[[-.38+i*.024,.162,.181],[-.381+i*.024,.214,.181]],.0028);
  const barrel=new T.Group();g.add(barrel);barrel.position.set(-.047,-.006,.186);barrel.rotation.x=Math.PI/2;
  lathe(barrel,frame,[[.17,-.037],[.236,-.035],[.247,-.005],[.247,.039],[.222,.067],[.219,.088]]);
  lathe(barrel,dark,[[.22,.038],[.228,.055],[.228,.123],[.215,.151],[.18,.157],[.165,.144]]);
  lathe(barrel,frame,[[.181,.12],[.2,.119],[.204,.135],[.199,.165],[.181,.176],[.171,.167]]);
  const glass=new T.MeshPhysicalMaterial({color:'#286982',emissive:'#133d64',emissiveIntensity:.44,
    roughness:.145,metalness:.22,clearcoat:.8,clearcoatRoughness:.125});
  oval(g,glass,-.047,-.006,.344,.17,.17,.041);
  for(let i=0;i<40;i++){
    const a=i*2*Math.PI/40,c=Math.cos(a),s=Math.sin(a);
    tube(barrel,leather,[[c*.224,.065,s*.224],[c*.228,.088,s*.228],[c*.225,.116,s*.225]],.004);
  }
  ring(g,metal('#7f9ca1'),.158,.004,-.047,-.006,.363);
  oval(g,plastic('#86c6d6',.26),-.099,.036,.383,.038,.011,.003).rotation.z=.39;
  letters(g,'GOOD 27',.311,-.143,.196,.188,.061,{font:'Arial',size:82,color:'#f5c7a2'});
  lathe(g,frame,[[0,-.015],[.085,-.015],[.095,-.005],[.095,.033],[.087,.045],[0,.045]],-.332,.307,-.018);
  lathe(g,plastic('#e6915e'),[[0,0],[.055,0],[.059,.008],[.055,.021],[0,.023]],-.332,.348,-.018);
  return g;
}

function butterfly() {
  const g=new T.Group(), rim=plastic('#43366e',.34), upper=plastic('#779ddd',.29,.47),
    lower=plastic('#b291d8',.31,.4), violet=plastic('#614a9a',.31), milk=plastic('#f5dbbb',.36), gold=metal('#ecb866');
  function wing(high){
    const s=new T.Shape();
    s.moveTo(.03,0);
    if(high){
      s.bezierCurveTo(.11,.25,.37,.59,.58,.5);
      s.bezierCurveTo(.745,.43,.663,.169,.546,.077);
      s.bezierCurveTo(.425,-.041,.19,-.052,.03,0);
    }else{
      s.bezierCurveTo(.197,.012,.41,-.039,.535,-.164);
      s.bezierCurveTo(.635,-.355,.385,-.425,.29,-.385);
      s.bezierCurveTo(.168,-.37,.091,-.229,.03,0);
    }
    return s;
  }
  for(const sign of [-1,1]){
    const panel=new T.Group();
    panel.scale.x=sign;
    panel.rotation.y=-sign*.32;
    g.add(panel);
    for(const high of [true,false]){
      const outline=wing(high);
      mold(panel,outline,rim,.052,.021,0,0,0);
      const top=mold(panel,outline,high?upper:lower,.015,.016,.019,high?.011:-.011,.044);
      top.scale.set(.895,.875,1);
    }
    for(const path of [
      [[.069,.009,.077],[.244,.167,.082],[.402,.35,.077],[.54,.422,.072]],
      [[.084,.002,.077],[.241,.07,.081],[.39,.104,.079],[.542,.14,.074]],
      [[.076,-.018,.077],[.193,-.14,.078],[.285,-.269,.075],[.332,-.312,.072]],
    ])tube(panel,violet,path,.009);
    for(const [x,y,r] of [[.509,.317,.055],[.46,.237,.039],[.369,-.247,.053],[.439,-.184,.022]]){
      oval(panel,violet,x,y,.071,r*.94,r,.014);
      oval(panel,milk,x-.008,y+.012,.083,r*.64,r*.69,.009);
      oval(panel,gold,x-.011,y+.018,.091,r*.2,r*.25,.004);
    }
    tube(g,rim,[[0,.156,.061],[sign*.054,.245,.062],[sign*.107,.293,.069],[sign*.148,.28,.073]],.013);
    oval(g,gold,sign*.148,.279,.073,.024,.025,.024);
  }
  oval(g,rim,0,-.041,.067,.059,.233,.046);
  oval(g,upper,0,.168,.063,.05,.06,.046);
  for(let i=0;i<5;i++) ring(g,violet,.05-i*.005,.005,0,-.015-i*.034,.078).scale.y=.21;
  return g;
}

function starShape() {
  const s=new T.Shape();
  const p=Array.from({length:10},(_,i)=>{
    const a=Math.PI/2+i*Math.PI/5,r=i%2?.238:.435;
    return new T.Vector2(Math.cos(a)*r,Math.sin(a)*r);
  });
  for(let i=0;i<p.length;i++){
    const corner=p[i],a=p.at(i-1).clone().lerp(corner,.85),b=corner.clone().lerp(p[(i+1)%10],.15);
    if(i===0)s.moveTo(a.x,a.y);else s.lineTo(a.x,a.y);
    s.quadraticCurveTo(corner.x,corner.y,b.x,b.y);
  }
  s.closePath();
  return s;
}

function star() {
  const g=new T.Group(), bronze=metal('#b77126'), gold=metal('#f3bd50',.25), cream=metal('#fee09b',.29);
  for(const [i,col] of [bronze,gold,cream].entries()){
    const tail=new T.Shape(), d=i*.056;
    tail.moveTo(-.017,-.021-d);
    tail.bezierCurveTo(-.12,-.21-d,-.36,-.413-d,-.662,-.39-d);
    tail.bezierCurveTo(-.485,-.33-d,-.305,-.23-d,-.185,-.012-d);
    tail.bezierCurveTo(-.122,.093-d,-.057,.11-d,-.017,-.021-d);
    mold(g,tail,col,.042,.018,0,0,-.08+i*.016);
  }
  const head=new T.Group();g.add(head);head.position.set(.183,.122,.03);head.rotation.z=-.32;
  puff(head,starShape(),gold,.16);
  const inside=starShape().getSpacedPoints(100);
  tube(head,cream,inside.map(p=>[p.x*.64,p.y*.64,.135]),.006);
  return g;
}

const builders = { cap, key: buildKey, pig, heart, bouquet, bear, passport, camera, butterfly, star };

const templates = new Map();
export function buildGift(id) {
  if (templates.has(id)) return templates.get(id).clone(true);
  const piece=builders[id]();
  piece.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(piece);
  const center=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
  piece.position.sub(center);
  const mount=new T.Group();
  mount.add(piece);
  const fit = 1.24 / Math.max(size.x,size.y,size.z);
  const stand=new T.Group();
  mount.scale.setScalar(fit);
  stand.add(mount);
  templates.set(id,stand);
  return stand.clone(true);
}
