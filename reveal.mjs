import * as THREE from './vendor/three/build/three.module.min.js';
import { buildGift } from './gifts.mjs';

const focusDuration = .92;
const revealDuration = 1.04;
const returnDuration = 1.13;
const clamp = t => Math.max(0,Math.min(1,t));
const ease = t => { const c = clamp(t); return c*c*(3-2*c); };

export class CapsuleReveal {
  stage = 'idle';
  #entry;
  #started;
  #seam = 0;
  #goal = 0;
  #revealFrom = 0;
  #soundGift = false;
  #savedCamera = new THREE.Vector3();
  #savedTarget = new THREE.Vector3();
  #revealCamera = new THREE.Vector3();
  #revealTarget = new THREE.Vector3();
  #cameraTarget = new THREE.Vector3();
  #lifted = new THREE.Vector3();
  #upright = new THREE.Quaternion();
  #axisX = new THREE.Vector3(1,0,0);
  #shellTurn = new THREE.Quaternion();
  #shellEuler = new THREE.Euler();
  #gift;
  #leaveFrom = 0;

  constructor(camera, onStage, onSound) {
    this.camera = camera;
    this.onStage = onStage;
    this.onSound = onSound;
    this.#upright.setFromAxisAngle(new THREE.Vector3(0,1,0),-.16);
  }

  get active() { return this.stage !== 'idle'; }
  get moving() { return ['focusing','opening','closing','dismiss'].includes(this.stage) ||
      (this.stage === 'ready' && this.#seam !== this.#goal); }

  focus(entry, stockTarget, now, giftId) {
    if (this.active) return false;
    const { part, top, bottom } = entry;
    this.#entry = {
      part,top,bottom,
      pos:part.position.clone(), angle:part.quaternion.clone(),
      topPos:top.position.clone(), bottomPos:bottom.position.clone(),
      topAngle:top.quaternion.clone(), bottomAngle:bottom.quaternion.clone(),
    };
    this.#savedTarget.copy(stockTarget);
    this.#lifted.set(part.position.x,.83,part.position.z+.29);
    this.frame(this.camera.position);
    this.#gift = buildGift(giftId);
    part.add(this.#gift);
    this.#gift.visible = false;
    this.#seam = this.#goal = 0;
    this.#soundGift = false;
    this.#started = now;
    this.stage = 'focusing';
    this.onStage(this.stage);
    return true;
  }

  frame(overviewPosition) {
    this.#savedCamera.copy(overviewPosition);
    const narrow = this.camera.aspect < 1.12;
    const halfFov = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(narrow ? 3.08 : 2.55, 1.52 / (2 * halfFov * this.camera.aspect));
    this.#revealTarget.copy(this.#lifted).add(new THREE.Vector3(-.068,narrow ? .12 : .24,0));
    this.#revealCamera.copy(this.#revealTarget).add(new THREE.Vector3(.38,.35,distance));
  }

  setGrip(progress) {
    if (this.stage === 'ready') this.#goal = clamp(progress) * .79;
  }

  open(now) {
    if (this.stage !== 'ready') return false;
    this.#started = now;
    this.#revealFrom = this.#seam;
    this.stage = 'opening';
    this.onSound('open', this.#entry.pos.x);
    this.onStage(this.stage);
    return true;
  }

  close(now) {
    if (this.stage !== 'shown') return false;
    this.#started = now;
    this.stage = 'closing';
    this.onStage(this.stage);
    return true;
  }

  dismiss(now) {
    if (this.stage !== 'ready') return false;
    this.#leaveFrom = this.#seam;
    this.#started = now;
    this.stage = 'dismiss';
    this.onStage(this.stage);
    return true;
  }

  #pose(focus, seam, key) {
    const entry = this.#entry;
    entry.part.position.lerpVectors(entry.pos,this.#lifted,focus);
    entry.part.quaternion.slerpQuaternions(entry.angle,this.#upright,focus);
    this.camera.position.lerpVectors(this.#savedCamera,this.#revealCamera,focus);
    this.#cameraTarget.lerpVectors(this.#savedTarget,this.#revealTarget,focus);
    this.camera.lookAt(this.#cameraTarget);
    entry.top.position.copy(entry.topPos);
    entry.top.position.x -= .395 * seam;
    entry.top.position.y += .29 * seam;
    entry.top.position.z -= .21 * seam;
    entry.top.quaternion.copy(entry.topAngle).multiply(this.#shellTurn.setFromEuler(
      this.#shellEuler.set(-.28*seam,.24*seam,.72*seam),
    ));
    entry.bottom.position.copy(entry.bottomPos);
    entry.bottom.position.y -= .048*seam;
    entry.bottom.quaternion.copy(entry.bottomAngle).multiply(this.#shellTurn.setFromAxisAngle(this.#axisX,.075*seam));
    this.#gift.visible = key > 0;
    this.#gift.position.set(.025,.033+.405*key,.014+.075*key);
    this.#gift.scale.setScalar(.12+.59*key);
    this.#gift.rotation.set(.09,.64-.95*key,-.36+.24*key);
  }

  update(now) {
    if (!this.active) return;
    const elapsed = Math.max(0,(now-this.#started)/1000);
    if (this.stage === 'focusing') {
      this.#pose(ease(elapsed / focusDuration), 0, 0);
      if (elapsed >= focusDuration) {
        this.stage = 'ready';
        this.onStage(this.stage);
      }
    } else if (this.stage === 'ready') {
      // A small render filter bridges camera frames and eases a tracking loss back to closed.
      this.#seam += (this.#goal - this.#seam) * .43;
      if (Math.abs(this.#goal - this.#seam) < .001) this.#seam = this.#goal;
      this.#pose(1, this.#seam, 0);
    } else if (this.stage === 'opening') {
      const seam = this.#revealFrom + (1 - this.#revealFrom) * ease(elapsed / .28);
      this.#pose(1, seam, ease((elapsed - .12) / .78));
      if (!this.#soundGift && elapsed >= .30) {
        this.#soundGift = true;
        this.onSound('reveal',this.#entry.pos.x);
      }
      if (elapsed >= revealDuration) {
        this.stage = 'shown';
        this.onStage(this.stage);
      }
    } else if (this.stage === 'closing' || this.stage === 'dismiss') {
      const left = 1 - clamp(elapsed / returnDuration);
      if (this.stage === 'dismiss') this.#pose(ease(left), this.#leaveFrom * ease(left), 0);
      else this.#pose(ease(left / .79), ease((left - .12) / .64), ease((left - .33) / .60));
      if (left === 0) {
        this.#gift.removeFromParent();
        this.#entry = this.#gift = undefined;
        this.stage = 'idle';
        this.onStage(this.stage);
      }
    }
  }
}
