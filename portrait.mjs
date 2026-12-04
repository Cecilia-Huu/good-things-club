import * as T from './vendor/three/build/three.module.min.js';
import { buildGift } from './gifts.mjs';

const portraitAngles = {
  cap:[.31,.15,-.09], key:[.08,-.25,-.18], pig:[.06,-.48,.03], heart:[.05,-.25,-.1],
  bouquet:[.07,-.18,-.13], bear:[.05,-.22,.035], passport:[.09,-.23,-.12],
  camera:[.12,-.26,-.07], butterfly:[.08,-.13,.09], star:[.08,-.19,-.08],
};

function box(room, width, height, position, color, intensity) {
  const geometry=new T.PlaneGeometry(width,height);
  const material=new T.MeshBasicMaterial({ color:new T.Color(color).multiplyScalar(intensity), side:T.DoubleSide });
  const light=new T.Mesh(geometry,material);
  light.position.set(...position);
  light.lookAt(0,0,0);
  room.add(light);
}

export class GiftPortrait {
  constructor() {
    this.renderer=new T.WebGLRenderer({ antialias:true, alpha:false, preserveDrawingBuffer:true });
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.toneMapping=T.NeutralToneMapping;
    this.renderer.toneMappingExposure=1.12;
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(30,1,.05,30);
    this.camera.position.set(0,.19,3.35);
    this.camera.lookAt(0,-.05,0);
    const room=new T.Scene();
    room.background=new T.Color('#bfb3a5');
    box(room,4.8,5.1,[-3,4,4],'#fff5e7',3.7);
    box(room,1.5,3.6,[3,2,1],'#eef4ff',2.3);
    box(room,3.4,1.7,[.6,4,-2.4],'#fff8ed',2.8);
    const generator=new T.PMREMGenerator(this.renderer);
    this.scene.environment=generator.fromScene(room,.03,.05,25).texture;
    this.scene.environmentIntensity=1.02;
    generator.dispose();
    room.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
    const lamp=new T.DirectionalLight('#fff2dd',1.68);
    lamp.position.set(-3,5,4);
    this.scene.add(lamp,new T.HemisphereLight('#ffffff','#9780a0',.31));

    const image=document.createElement('canvas'); image.width=image.height=128;
    const ctx=image.getContext('2d');
    const gradient=ctx.createRadialGradient(64,64,0,64,64,62);
    gradient.addColorStop(0,'rgba(58,35,42,.24)');
    gradient.addColorStop(.54,'rgba(58,35,42,.085)');
    gradient.addColorStop(1,'rgba(58,35,42,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
    const shadow=new T.Mesh(new T.PlaneGeometry(1.57,.92),new T.MeshBasicMaterial({
      map:new T.CanvasTexture(image),transparent:true,depthWrite:false,toneMapped:false,
    }));
    shadow.rotation.x=-Math.PI/2;shadow.position.set(0,-.76,.04);
    this.scene.add(shadow);
  }

  show(id,paper,width,height) {
    if (id!==this.id) {
      this.gift?.removeFromParent();
      this.gift=buildGift(id);
      this.gift.rotation.set(...portraitAngles[id]);
      this.scene.add(this.gift);
      this.id=id;
    }
    this.scene.background=new T.Color(paper);
    this.renderer.setSize(width,height,false);
    this.camera.aspect=width/height;
    this.camera.position.z=Math.max(3.32,3.17/this.camera.aspect);
    this.camera.lookAt(0,-.046,0);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene,this.camera);
    return this.renderer.domElement;
  }
}
