import * as THREE from './vendor/three/build/three.module.min.js';

function molding(outline, depth, material, bevel = .018) {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{
    depth, bevelEnabled:true, bevelThickness:bevel, bevelSize:bevel,
    bevelSegments:4, curveSegments:28, steps:1,
  }),material);
  mesh.geometry.translate(0,0,-depth/2);
  return mesh;
}

export function buildKey() {
  const warmGold = new THREE.MeshPhysicalMaterial({
    color:'#efb75b', metalness:.77, roughness:.27, clearcoat:.17, clearcoatRoughness:.24,
    envMapIntensity:1.23,
  });
  const beadGold = new THREE.MeshPhysicalMaterial({
    color:'#f6cf7d', metalness:.76, roughness:.19, clearcoat:.23,
  });
  const inset = new THREE.MeshStandardMaterial({ color:'#956127', metalness:.73, roughness:.35 });
  const key = new THREE.Group();
  key.name = 'The Little Key of Opportunity';
  const bow = new THREE.Shape();
  bow.moveTo(0,.151);
  bow.bezierCurveTo(-.074,.185,-.069,.227,-.116,.245);
  bow.bezierCurveTo(-.293,.247,-.345,.393,-.259,.493);
  bow.bezierCurveTo(-.227,.534,-.168,.55,-.13,.533);
  bow.bezierCurveTo(-.109,.618,-.039,.668,0,.681);
  bow.bezierCurveTo(.039,.668,.109,.618,.13,.533);
  bow.bezierCurveTo(.168,.55,.227,.534,.259,.493);
  bow.bezierCurveTo(.345,.393,.293,.247,.116,.245);
  bow.bezierCurveTo(.069,.227,.074,.185,0,.151);
  const hole = new THREE.Path();
  hole.moveTo(0,.286);
  hole.bezierCurveTo(.035,.329,.072,.327,.116,.322);
  hole.bezierCurveTo(.22,.315,.224,.419,.164,.446);
  hole.bezierCurveTo(.12,.473,.081,.445,.064,.428);
  hole.bezierCurveTo(.056,.488,.034,.531,0,.553);
  hole.bezierCurveTo(-.034,.531,-.056,.488,-.064,.428);
  hole.bezierCurveTo(-.081,.445,-.12,.473,-.164,.446);
  hole.bezierCurveTo(-.224,.419,-.22,.315,-.116,.322);
  hole.bezierCurveTo(-.072,.327,-.035,.329,0,.286);
  bow.holes.push(hole);
  key.add(molding(bow,.075,warmGold));

  const shaft = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0,-.647),new THREE.Vector2(.028,-.647),new THREE.Vector2(.043,-.623),
    new THREE.Vector2(.052,-.585),new THREE.Vector2(.052,-.501),new THREE.Vector2(.043,-.488),
    new THREE.Vector2(.042,.052),new THREE.Vector2(.057,.071),new THREE.Vector2(.057,.091),
    new THREE.Vector2(.073,.126),new THREE.Vector2(.073,.183),new THREE.Vector2(.051,.218),
    new THREE.Vector2(0,.236),
  ],64),warmGold);
  key.add(shaft);
  for (const [height,radius,tube] of [[.10,.067,.012],[.176,.071,.009],[-.50,.050,.009],[-.597,.047,.008]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius,tube,12,56),beadGold);
    band.rotation.x = Math.PI/2;
    band.position.y = height;
    key.add(band);
  }

  const bit = new THREE.Shape();
  bit.moveTo(.018,-.385);
  bit.lineTo(.213,-.385);
  bit.quadraticCurveTo(.24,-.385,.24,-.414);
  bit.lineTo(.24,-.444);
  bit.lineTo(.173,-.444);
  bit.lineTo(.173,-.478);
  bit.lineTo(.234,-.478);
  bit.lineTo(.234,-.52);
  bit.lineTo(.126,-.52);
  bit.lineTo(.126,-.49);
  bit.lineTo(.084,-.49);
  bit.lineTo(.084,-.552);
  bit.lineTo(.018,-.552);
  bit.closePath();
  key.add(molding(bit,.068,warmGold,.011));

  for (const face of [-1,1]) {
    const border = hole.getPoints(46).map(p => new THREE.Vector3(p.x*1.12,.415+(p.y-.415)*1.13,face*.045));
    key.add(new THREE.Mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(border.slice(0,-1),true),104,.005,6,true,
    ),beadGold));
    const seal = new THREE.Mesh(new THREE.TorusGeometry(.027,.0035,8,28),inset);
    seal.position.set(0,.213,face*.049);
    key.add(seal);
    const detail = new THREE.Mesh(new THREE.CircleGeometry(.010,20),beadGold);
    detail.position.set(0,.213,face*.050);
    if (face < 0) detail.rotation.y = Math.PI;
    key.add(detail);
  }
  return key;
}
