import * as THREE from './vendor/three/build/three.module.min.js';
import { GLTFLoader } from './vendor/three/addons/loaders/GLTFLoader.js';
import { AirPodsInput } from './airpods-input.mjs?v=20261208';
import { HandCamera } from './hand-camera.mjs';
import { PinchToOpen } from './hand-gesture.mjs';
import { KnobTurn } from './knob-turn.mjs';
import { Dispense } from './drop.mjs';
import { ToySound } from './sound.mjs';
import { CapsuleReveal } from './reveal.mjs?v=20261208';
import { CapsuleDraws } from './draws.mjs';
import { ResultCard } from './result-card.mjs?v=20261208';
import { applyLanguage, capsuleLabel, isEnglish, t, themeQuestion, toggleLanguage } from './i18n.mjs';

const experience = document.querySelector('#experience');
const studio = document.querySelector('#product');
const status = document.querySelector('#status');
const reset = document.querySelector('#reset');
const buttons = [...document.querySelectorAll('[data-palette]')];
const aim = new THREE.Vector3(0, 1.79, 0.04);
const initial = { azimuth: .145, elevation: .057, zoom: 1 };
const orbit = { ...initial };
let renderer, model, globe, palettes, raf, drag, stageWidth, stageHeight;
let knobPivot, hatch, dispenser, lastRenderAt;
let fallingName, pendingFocus, focusedEntry, revealedDraw;
let catalog, draws, card, airpods;
let modelMessage = 'loading';
let currentTheme = 'C1';
let totalSettled = 0;
const stageParts = new Map();
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const sound = new ToySound();
const knob = new KnobTurn();
const knobPoint = new THREE.Vector3();
const projectedKnob = new THREE.Vector3();
const directionVector = new THREE.Vector3();
const rollingAxis = new THREE.Vector3();
const roll = new THREE.Quaternion();
const ui = {
  knob: document.querySelector('#knob'),
  guide: document.querySelector('#guide'),
  refill: document.querySelector('#refill'),
  sound: document.querySelector('#sound'),
  open: document.querySelector('#open-last'),
  opening: document.querySelector('#opening-actions'),
  putAside: document.querySelector('#put-aside'),
  focusedSeries: document.querySelector('#capsule-series'),
  waiting: document.querySelector('#waiting-capsules'),
  question: document.querySelector('#theme-question'),
  hint: document.querySelector('#gesture-hint'),
  camera: document.querySelector('#camera'),
  cameraHelp: document.querySelector('#camera-help'),
  handPreview: document.querySelector('#hand-preview'),
  handOverlayToggle: document.querySelector('#hand-overlay-toggle'),
  recalibrateHand: document.querySelector('#recalibrate-hand'),
  caption: document.querySelector('#gift-caption'),
  back: document.querySelector('#back'),
  previewPrompt: document.querySelector('#preview-prompt'),
  portraitToggle: document.querySelector('#portrait-toggle'),
  portraitExit: document.querySelector('#portrait-exit'),
  recordTools: document.querySelector('#record-tools'),
  recordClean: document.querySelector('#record-clean'),
};
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, .05, 50);
const grip = new PinchToOpen();
const reveal = new CapsuleReveal(camera, stage => {
  studio.dataset.view = stage;
  if (stage === 'focusing') resetKnob();
  if (stage !== 'shown') ui.caption.hidden = true;
  ui.opening.hidden = stage !== 'ready';
  grip.reset();
  if (stage === 'ready') updateGestureHint();
  if (stage === 'shown') {
    card.present(revealedDraw);
    ui.caption.focus({ preventScroll: true });
  }
  if (stage === 'idle') {
    if (focusedEntry.shadow) focusedEntry.shadow.visible = true;
    focusedEntry = revealedDraw = undefined;
  }
  updateControls();
  if (stage === 'idle') studio.focus({ preventScroll: true });
  schedule();
}, (event, x) => {
  if (event === 'reveal') sound.reveal(x);
  else sound.contact(event, .78, x);
});
function updateCameraControls(status) {
  const active = ['loading', 'calibrating', 'ready'].includes(status);
  ui.camera.textContent = t(active ? 'cameraOff' : 'cameraOn');
  ui.camera.setAttribute('aria-pressed', String(active));
  ui.handPreview.hidden = !active;
  ui.previewPrompt.hidden = active;
  ui.handOverlayToggle.hidden = !['calibrating', 'ready'].includes(status);
  const message = t('camera.' + status);
  ui.cameraHelp.hidden = !message;
  ui.cameraHelp.textContent = message;
  ui.recalibrateHand.hidden = status !== 'ready';
}

const handCamera = new HandCamera(status => {
  updateCameraControls(status);
  grip.reset();
  reveal.setGrip(0);
  updateGestureHint();
  schedule();
}, () => reveal.stage === 'ready', (hands, label, now) => {
  if (reveal.stage !== 'ready') return;
  const result = grip.update(hands, label, now);
  if (!result) return;
  if (result.completed) commitOpen(now);
  else reveal.setGrip(result.progress);
  updateGestureHint();
  if (reveal.moving) schedule();
}, {
  video: document.querySelector('#hand-video'),
  overlay: document.querySelector('#hand-overlay'),
});

function updateGestureHint() {
  const message = t(handCamera.status === 'ready' ?
    grip.state === 'held' ? 'held' : grip.state === 'armed' ? 'armed' : 'showHand' :
    handCamera.status === 'calibrating' ? 'calibrateFirst' : 'gestureTip');
  if (ui.hint.textContent !== message) ui.hint.textContent = message;
}

function updateFocusedSeries() {
  const result = focusedEntry && draws.get(focusedEntry.part.name);
  if (!result) return;
  const theme = catalog.themes[result.theme];
  ui.focusedSeries.textContent = isEnglish() ? theme.en : `${theme.zh} · ${theme.en}`;
}

function setClean(clean) {
  experience.dataset.clean = String(clean);
  ui.recordClean.setAttribute('aria-pressed', String(clean));
  ui.recordClean.textContent = t(clean ? 'cleanOff' : 'cleanOn');
}

function setPortrait(enabled) {
  experience.dataset.mode = enabled ? 'portrait' : 'standard';
  ui.recordTools.hidden = !enabled;
  ui.portraitToggle.hidden = enabled;
  setClean(false);
  size();
  (enabled ? ui.portraitExit : ui.portraitToggle).focus({ preventScroll: true });
}

function refreshLanguage() {
  applyLanguage();
  status.textContent = t(modelMessage);
  updateCameraControls(handCamera.status);
  updateGestureHint();
  ui.sound.setAttribute('aria-label', t(ui.sound.getAttribute('aria-pressed') === 'true' ? 'soundOff' : 'soundOn'));
  ui.recordClean.textContent = t(experience.dataset.clean === 'true' ? 'cleanOff' : 'cleanOn');
  airpods?.refreshLanguage();
  if (dispenser) {
    ui.question.textContent = themeQuestion(currentTheme, catalog.themes[currentTheme]);
    updateControls();
    updateFocusedSeries();
    card.render();
  }
}

document.querySelector('#language').addEventListener('click', () => {
  toggleLanguage();
  refreshLanguage();
});
refreshLanguage();

const materials = new Map();
const previewImage = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
});
const studioPass = {
  studioMap: { value: previewImage.texture },
  studioSize: { value: new THREE.Vector2(1, 1) },
};

function reflectionBox(room, width, height, position, at, color, power) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide,
  }));
  mesh.position.set(...position);
  mesh.lookAt(...at);
  room.add(mesh);
}

function setupLights() {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#9f9c9f');
  reflectionBox(room, 3.4, 4.7, [-3.8, 5, 4.0], [0, 1.8, 0], '#fff3e7', 4.1);
  reflectionBox(room, 1.2, 4.6, [3.6, 4.7, -2.1], [0, 2.0, 0], '#edf3ff', 3.25);
  reflectionBox(room, 4.5, 1.9, [1.25, 6.0, 1.1], [0, 1.8, 0], '#fffaf6', 2.2);
  reflectionBox(room, 2.7, 3.4, [2.5, 2.0, 5.1], [0, 1.7, 0], '#fff7ed', .8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, .033, .1, 30).texture;
  scene.environmentIntensity = .96;
  pmrem.dispose();
  room.traverse(obj => { obj.geometry?.dispose(); obj.material?.dispose(); });

  const key = new THREE.DirectionalLight('#fff7f0', 1.48);
  key.position.set(-3.2, 6.1, 4.0);
  key.target.position.set(0, 1.1, 0);
  scene.add(key, key.target, new THREE.HemisphereLight('#ffffff', '#c2a091', .28));
  contactShadow(.46, -.32, 4.85, 2.95, .23);
  contactShadow(0, 0, 3.2, 2.18, .46);
}

function contactShadow(x, z, wide, deep, strength) {
  const image = document.createElement('canvas');
  image.width = image.height = 128;
  const ctx = image.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  grad.addColorStop(0, `rgba(52, 36, 32, ${strength})`);
  grad.addColorStop(.46, `rgba(55, 37, 34, ${strength * .65})`);
  grad.addColorStop(1, 'rgba(62,43,39,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(wide, deep), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(image), transparent: true, depthWrite: false, polygonOffset: true,
    polygonOffsetFactor: -1, toneMapped: false,
  }));
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, .008, z);
  scene.add(plane);
  return plane;
}

function useGlobePass(material) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, studioPass);
    // The pre-pass includes the small transmissive capsules, so they remain
    // visible and keep their material when seen through the large acrylic wall.
    shader.fragmentShader = shader.fragmentShader.replace('#include <transmission_pars_fragment>',
      THREE.ShaderChunk.transmission_pars_fragment
        .replaceAll('transmissionSamplerMap', 'studioMap')
        .replaceAll('transmissionSamplerSize', 'studioSize'));
  };
  material.customProgramCacheKey = () => 'gttc-clear-globe-studio-pre-pass';
}

function collectModel(gltf) {
  model = gltf.scene;
  model.traverse(part => {
    if (!part.isMesh) return;
    materials.set(part.material.name, part.material);
    if (part.material.name === 'clear acrylic') {
      globe = part;
      useGlobePass(part.material);
    }
    if (part.material.name.startsWith('capsule-top-')) {
      part.material.thickness = .10;
      part.material.transmission = .36;
    }
  });
  if (!globe) throw new Error('模型缺少透明球舱');
  scene.add(model);
  knobPivot = model.getObjectByName('KnobTurn');
  hatch = model.getObjectByName('ExitFlapPivot');
  const layout = [];
  model.traverse(part => {
    if (part.userData.animationRole !== 'capsule root') return;
    const { x,y,z } = part.position;
    const radius = part.userData.radius;
    layout.push({ name:part.name,x,y,z,radius });
    const top = part.children.find(child => child.name.endsWith('_TopPivot'));
    const bottom = part.children.find(child => child.name.endsWith('_BottomPivot'));
    if (!top || !bottom) throw new Error('扭蛋模型缺少独立半壳');
    stageParts.set(part.name, { part, top, bottom, rest:part.quaternion.clone(), shadow:null, shellMaterials:new Map() });
  });
  if (!knobPivot || !hatch || !layout.length) throw new Error('未找到扭蛋机运动部件');
  dispenser = new Dispense(layout, undefined, (type, amount, x) => sound.contact(type, amount, x));
  dispenser.onChange = change => {
    if (change === 'release') {
      fallingName = dispenser.active.ball.name;
      draws.issue(fallingName, currentTheme);
      preserveShellColors(stageParts.get(fallingName));
    }
    if (change === 'settled') {
      totalSettled++;
      draws.settle(fallingName);
      pendingFocus = fallingName;
      fallingName = undefined;
    }
    if (change === 'refill') {
      hatch.rotation.x = 0;
      for (const entry of stageParts.values()) {
        entry.part.quaternion.copy(entry.rest);
        for (const [mesh, original] of entry.shellMaterials) {
          mesh.material.dispose();
          mesh.material = original;
        }
        entry.shellMaterials.clear();
        if (entry.shadow) entry.shadow.visible = false;
      }
      for (const ball of dispenser.balls) stageParts.get(ball.name).part.position.set(ball.x,ball.y,ball.z);
    }
    updateControls();
    schedule();
  };
}

function preserveShellColors(entry) {
  entry.part.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.name.startsWith('capsule-')) return;
    entry.shellMaterials.set(mesh, mesh.material);
    mesh.material = mesh.material.clone();
  });
}

function canTurn() {
  return dispenser.canRelease && !reveal.active && !pendingFocus;
}

function updateControls() {
  const busy = Boolean(dispenser.active);
  const locked = busy || reveal.active;
  ui.knob.hidden = reveal.active;
  ui.knob.setAttribute('aria-disabled', String(!canTurn()));
  ui.knob.tabIndex = canTurn() ? 0 : -1;
  const waiting = draws.waiting();
  ui.refill.hidden = dispenser.stock > 0 || waiting.length > 0;
  ui.refill.disabled = locked || ui.refill.hidden;
  updateWaiting(waiting,busy);
  for (const button of buttons) button.disabled = reveal.active;
  reset.disabled = reveal.active;
  ui.guide.textContent = t(busy ? 'falling' :
    dispenser.stock === 0 ? (waiting.length ? 'emptyWaiting' : 'empty') :
    waiting.length ? 'waiting' : 'turn');
  studio.dataset.dispensed = String(dispenser.count);
  studio.dataset.dispensing = String(busy);
  studio.dataset.settledTotal = String(totalSettled);
}

function updateWaiting(waiting,busy) {
  const signature = String(isEnglish()) + waiting.map(({result})=>result.capsuleId).join(',');
  if (ui.waiting.dataset.signature !== signature) {
    ui.waiting.dataset.signature=signature;
    ui.waiting.replaceChildren(...waiting.map(({slot,result})=>{
      const button = document.createElement('button');
      button.type='button';
      button.textContent=capsuleLabel(catalog.themes[result.theme], result.number);
      button.addEventListener('click',()=>queueFocus(slot));
      return button;
    }));
  }
  ui.waiting.hidden=!waiting.length;
  for (const button of ui.waiting.children) button.disabled=busy;
}

function dispense() {
  if (canTurn() && dispenser.release()) lastRenderAt = performance.now();
}

function pointerOwnsKnob() {
  return drag?.kind === 'knob' || knob.angle > 0;
}

function displayedAngle() {
  return pointerOwnsKnob() ? knob.angle : (airpods?.angle ?? 0);
}

function updateKnob() {
  const angle = displayedAngle();
  knobPivot.rotation.z = -THREE.MathUtils.degToRad(angle);
  sound.follow(angle);
  schedule();
}

function resetKnob() {
  if (drag?.kind === 'knob') finishDrag(drag.id);
  knob.reset();
  airpods?.park();
  knobPivot.rotation.z = 0;
  sound.resetTeeth(0);
  schedule();
}

function positionKnobTarget() {
  // Project the front of the physical knob, so its hit area follows the camera.
  camera.updateMatrixWorld();
  const face = knobPivot.localToWorld(knobPoint.set(0, 0, .245));
  const distance = camera.position.distanceTo(face);
  projectedKnob.copy(face).project(camera);
  const width = Math.max(46, stageHeight * .53 / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance));
  ui.knob.style.left = `${(projectedKnob.x + 1) * 50}%`;
  ui.knob.style.top = `${(1 - projectedKnob.y) * 50}%`;
  ui.knob.style.width = ui.knob.style.height = `${width}px`;
}
function drawMotion() {
  hatch.rotation.x = dispenser.hinge;
  for (const b of dispenser.balls) {
    const entry = stageParts.get(b.name);
    const pos = entry.part.position;
    directionVector.set(b.x-pos.x,0,b.z-pos.z);
    const distance = directionVector.length();
    if (distance > .00001) {
      rollingAxis.set(directionVector.z,0,-directionVector.x).normalize();
      roll.setFromAxisAngle(rollingAxis,distance/b.radius);
      entry.part.quaternion.premultiply(roll);
    }
    pos.set(b.x,b.y,b.z);
    if (b.phase !== 'floor') continue;
    entry.shadow ??= contactShadow(b.x,b.z,.73,.63,.39);
    entry.shadow.visible = true;
    entry.shadow.position.x = b.x;
    entry.shadow.position.z = b.z;
    const height = Math.max(0,b.y-b.radius);
    entry.shadow.material.opacity = 1 - Math.min(.62,height*2.3);
    entry.shadow.scale.setScalar(1 + height);
  }
}

function shade(hex, multiplier) {
  return new THREE.Color(hex).multiplyScalar(multiplier);
}

function choosePalette(key) {
  if (reveal.active) return;
  const changed = currentTheme !== key;
  currentTheme = key;
  const theme = catalog.themes[key];
  ui.question.textContent = themeQuestion(key, theme);
  document.documentElement.style.setProperty('--theme-ink',theme.ink);
  const choice = palettes[key];
  scene.background = new THREE.Color(choice.studio);
  document.documentElement.style.setProperty('--studio', choice.studio);
  materials.get('body').color.set(choice.body);
  materials.get('knob').color.set(choice.knob);
  materials.get('trim').color.set(choice.trim);
  materials.get('gasket').color.copy(shade(choice.trim, .58));
  materials.get('lip').color.copy(shade(choice.body, 1.07));
  materials.get('chute').color.copy(shade(choice.body, .43));
  materials.get('inner').color.copy(shade(choice.body, .12));
  for (const [index, color] of choice.capsules.entries()) {
    materials.get(`capsule-top-${index}`)?.color.set(color);
    materials.get(`capsule-bottom-${index}`)?.color.copy(shade(color, .92));
    materials.get(`capsule-seam-${index}`)?.color.copy(shade(color, .62));
  }
  for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.palette === key));
  studio.dataset.palette = key;
  if (changed) resetKnob();
  schedule();
}

function positionCamera() {
  const narrow = camera.aspect < .83;
  const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const minimumRadius = 3.55 / (2 * halfFov * camera.aspect);
  const radius = Math.max((narrow ? 10.8 : 9.65) / orbit.zoom, minimumRadius);
  const r = radius * Math.cos(orbit.elevation);
  camera.position.set(
    aim.x + r * Math.sin(orbit.azimuth),
    aim.y + radius * Math.sin(orbit.elevation),
    aim.z + r * Math.cos(orbit.azimuth),
  );
  camera.lookAt(aim);
  if (narrow) camera.setViewOffset(stageWidth, stageHeight, 0, -Math.round(stageHeight * .026), stageWidth, stageHeight);
  else camera.clearViewOffset();
}

function capsuleUnder(event) {
  if (dispenser.active || (reveal.active && reveal.stage !== 'ready')) return;
  const slots = reveal.stage === 'ready' ? [focusedEntry.part.name] : draws.waiting().map(draw=>draw.slot);
  if (!slots.length) return;
  const bounds = studio.getBoundingClientRect();
  pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
    1 - (event.clientY - bounds.top) / bounds.height * 2);
  ray.setFromCamera(pointer, camera);
  const roots=slots.map(slot=>stageParts.get(slot).part);
  let object=ray.intersectObjects(roots,true)[0]?.object;
  while(object && !stageParts.has(object.name)) object=object.parent;
  return object?.name;
}

function queueFocus(slot) {
  if (reveal.active || dispenser.active || pendingFocus || !draws.waiting().some(draw=>draw.slot===slot)) return;
  pendingFocus=slot;
  schedule();
}

function commitOpen(now) {
  if (reveal.stage !== 'ready') return;
  revealedDraw=draws.open(focusedEntry.part.name);
  if (revealedDraw) reveal.open(now);
}

function render(now) {
  raf = 0;
  if (!renderer || !globe) return;
  const elapsed = Math.max(0, (now - (lastRenderAt ?? now)) / 1000);
  if (knob.spring(Math.min(elapsed, .05))) updateKnob();
  if (dispenser.active) {
    dispenser.step(elapsed);
    drawMotion();
  }
  lastRenderAt = now;
  if (reveal.active) reveal.update(now);
  if (!reveal.active) {
    positionCamera();
    positionKnobTarget();
    if (pendingFocus) {
      const result = draws.get(pendingFocus);
      focusedEntry = stageParts.get(pendingFocus);
      pendingFocus = undefined;
      updateFocusedSeries();
      if (focusedEntry.shadow) focusedEntry.shadow.visible = false;
      reveal.focus(focusedEntry, aim, now, result.gift.id);
    }
  }
  globe.visible = false;
  renderer.setRenderTarget(previewImage);
  renderer.render(scene, camera);
  globe.visible = true;
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  studio.dataset.rendered = 'true';
  if (dispenser.active || reveal.moving) schedule();
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(render);
}

function size() {
  stageWidth = Math.max(1, studio.clientWidth);
  stageHeight = Math.max(1, studio.clientHeight);
  const pixelRatio = Math.min(window.devicePixelRatio, 1.6);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(stageWidth, stageHeight, false);
  camera.aspect = stageWidth / stageHeight;
  camera.updateProjectionMatrix();
  if (reveal.active) {
    positionCamera();
    reveal.frame(camera.position);
  }
  const scale = Math.min(pixelRatio, 1.10, 1700 / Math.max(stageWidth, stageHeight));
  previewImage.setSize(Math.round(stageWidth * scale), Math.round(stageHeight * scale));
  studioPass.studioSize.value.set(previewImage.width, previewImage.height);
  schedule();
}

function finishDrag(id) {
  if (drag?.id !== id) return;
  const turning = drag.kind === 'knob';
  drag = undefined;
  if (studio.hasPointerCapture(id)) studio.releasePointerCapture(id);
  if (turning) {
    knob.finish();
    lastRenderAt = performance.now();
    schedule();
  }
}

try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.transmissionResolutionScale = .65;
  studio.append(renderer.domElement);
  setupLights();
  const [result, colors, content] = await Promise.all([
    new GLTFLoader().loadAsync('./assets/good-things-club.glb'),
    fetch('./assets/palettes.json').then(response => response.json()),
    fetch('./assets/catalog.json').then(response => response.json()),
  ]);
  palettes = colors;
  catalog = content;
  draws = new CapsuleDraws(catalog);
  card = new ResultCard(ui.caption,catalog);
  collectModel(result);
  const airUI = {
    toggle: document.querySelector('#airpods-toggle'),
    status: document.querySelector('#airpods-status'),
    pairing: document.querySelector('#airpods-pairing'),
    code: document.querySelector('#airpods-code'),
    calibrate: document.querySelector('#airpods-calibrate'),
    zero: document.querySelector('#airpods-zero'),
  };
  airpods = new AirPodsInput(airUI, {
    available: () => canTurn() && !pointerOwnsKnob(),
    turn: dispense,
    draw: updateKnob,
  });
  airUI.toggle.disabled = false;
  window.addEventListener('pagehide', () => airpods.close());
  ui.knob.addEventListener('click', event => {
    if (event.detail !== 0 || drag || !canTurn()) return;
    airpods?.park();
    knob.angle = 90;
    updateKnob();
    dispense();
  });
  ui.refill.addEventListener('click', () => { if (draws.refill()) dispenser.refill(); });
  ui.sound.disabled = false;
  ui.sound.addEventListener('click', async () => {
    ui.sound.disabled = true;
    try {
      const enabled = await sound.toggle();
      ui.sound.setAttribute('aria-pressed', String(enabled));
      ui.sound.setAttribute('aria-label', t(enabled ? 'soundOff' : 'soundOn'));
      sound.resetTeeth(displayedAngle());
    } finally {
      ui.sound.disabled = false;
    }
  });
  ui.portraitToggle.disabled = false;
  ui.portraitToggle.addEventListener('click', () => setPortrait(true));
  ui.portraitExit.addEventListener('click', () => setPortrait(false));
  ui.recordClean.addEventListener('click', () => setClean(experience.dataset.clean !== 'true'));
  ui.camera.disabled = false;
  ui.camera.addEventListener('click', () => {
    if (ui.camera.getAttribute('aria-pressed') === 'true') handCamera.stop();
    else void handCamera.start();
  });
  ui.handOverlayToggle.addEventListener('click', () => {
    const enabled = ui.handOverlayToggle.getAttribute('aria-pressed') !== 'true';
    handCamera.setOverlay(enabled);
    ui.handOverlayToggle.setAttribute('aria-pressed', String(enabled));
  });
  ui.recalibrateHand.addEventListener('click', () => handCamera.calibrate());
  window.addEventListener('pagehide', () => handCamera.stop());
  ui.open.addEventListener('click', () => commitOpen(performance.now()));
  ui.putAside.addEventListener('click', () => reveal.dismiss(performance.now()));
  ui.back.addEventListener('click', () => reveal.close(performance.now()));
  updateControls();
  choosePalette('C1');
  new ResizeObserver(size).observe(studio);
  size();
  status.hidden = true;
  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener('click', () => choosePalette(button.dataset.palette));
  }
  reset.disabled = false;
  reset.addEventListener('click', () => { Object.assign(orbit, initial); schedule(); });
  studio.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || drag || (reveal.active && reveal.stage !== 'ready')) return;
    const turning = event.target === ui.knob;
    if (turning && !canTurn()) return;
    studio.setPointerCapture(event.pointerId);
    drag = { kind: turning ? 'knob' : 'orbit', id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    if (turning) {
      airpods?.park();
      knob.begin(event.clientX, stageWidth);
      sound.resetTeeth(0);
      updateKnob();
    }
  });
  studio.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) {
      studio.dataset.overCapsule = String(Boolean(capsuleUnder(event)));
      return;
    }
    if (drag.kind === 'knob') {
      const pastDetent = knob.move(event.clientX);
      updateKnob();
      if (pastDetent) dispense();
      return;
    }
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(x, y) < 6) return;
    if (!reveal.active) {
      orbit.azimuth = THREE.MathUtils.clamp(orbit.azimuth - x * .008, -1.35, 1.35);
      orbit.elevation = THREE.MathUtils.clamp(orbit.elevation + y * .006, -.08, .72);
      schedule();
    }
    Object.assign(drag, { x: event.clientX, y: event.clientY, moved: true });
  });
  studio.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (drag.kind === 'knob') {
      if (knob.move(event.clientX)) dispense();
      updateKnob();
    } else if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) {
      const slot = capsuleUnder(event);
      if (slot && reveal.stage === 'ready') commitOpen(performance.now());
      else if (slot) queueFocus(slot);
    }
    finishDrag(event.pointerId);
  });
  studio.addEventListener('pointercancel', event => finishDrag(event.pointerId));
  studio.addEventListener('lostpointercapture', event => finishDrag(event.pointerId));
  window.addEventListener('blur', () => { if (drag) finishDrag(drag.id); });
  studio.addEventListener('wheel', event => {
    event.preventDefault();
    if (reveal.active) return;
    orbit.zoom = THREE.MathUtils.clamp(orbit.zoom - event.deltaY * .0012, .82, 1.43);
    schedule();
  }, { passive: false });
} catch (error) {
  modelMessage = 'loadError';
  status.textContent = t(modelMessage);
  console.error(error);
}
