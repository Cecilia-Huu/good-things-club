import { isValidPinch, measureHands, RightHandCalibration, selectRightHand } from './hand-gesture.mjs';

const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0';
const modelAssetPath = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const bones = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [17, 0],
];

export class HandCamera {
  #calibration = new RightHandCalibration();
  #session;
  #ink;
  status = 'off';
  label;

  constructor(onStatus, shouldTrack, onHands, { video, overlay }) {
    this.onStatus = onStatus;
    this.shouldTrack = shouldTrack;
    this.onHands = onHands;
    this.video = video;
    this.overlay = overlay;
    video.playsInline = true;
    video.muted = true;
  }

  setOverlay(enabled) {
    if (enabled) this.#ink ??= this.overlay.getContext('2d');
    this.overlay.hidden = !enabled;
    this.#clearOverlay();
  }

  #clearOverlay() {
    this.#ink?.clearRect(0, 0, this.overlay.width, this.overlay.height);
  }

  #drawOverlay(hands) {
    if (this.overlay.hidden || !this.#ink) return;
    this.#clearOverlay();
    if (!hands.length) return;
    const { videoWidth: width, videoHeight: height } = this.video;
    if (this.overlay.width !== width) this.overlay.width = width;
    if (this.overlay.height !== height) this.overlay.height = height;
    const gestureHand = this.label === 'Right' ? selectRightHand(hands) : undefined;
    for (const [index, hand] of hands.entries()) {
      let blue = hand.label === 'Left';
      // Keep both skeletons distinct if the model gives them the same label.
      if (index === 1 && hand.label === hands[0].label) blue = !blue;
      this.#drawHand(hand, blue ? '#a7ddff' : '#ffc2df', hand === gestureHand && isValidPinch(hand), width, height);
    }
  }

  #drawHand(hand, baseColor, active, width, height) {
    const ink = this.#ink;
    const points = hand.points.map(({ x, y }) => [x * width, y * height]);
    const unit = Math.min(width, height) / 480;
    const color = active ? '#ffe58a' : baseColor;
    const outline = '#192b41';
    ink.lineCap = ink.lineJoin = 'round';
    ink.beginPath();
    for (const [start, end] of bones) {
      ink.moveTo(...points[start]);
      ink.lineTo(...points[end]);
    }
    ink.lineWidth = (active ? 5.5 : 4.5) * unit;
    ink.strokeStyle = outline;
    ink.stroke();
    ink.lineWidth = (active ? 3.4 : 2.6) * unit;
    ink.strokeStyle = color;
    ink.stroke();
    ink.lineWidth = 1.4 * unit;
    ink.strokeStyle = outline;
    ink.fillStyle = color;
    for (const [i, [x, y]] of points.entries()) {
      ink.beginPath();
      ink.arc(x, y, (active && (i === 4 || i === 8) ? 5 : 3.2) * unit, 0, Math.PI * 2);
      ink.fill();
      ink.stroke();
    }
  }

  #report(status) {
    this.status = status;
    this.onStatus(status);
  }

  async start() {
    if (this.#session) return;
    const session = { lastFrame: -1, lastAt: -Infinity };
    this.#session = session;
    this.#report('loading');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } },
      });
      if (this.#session !== session) { stream.getTracks().forEach(track => track.stop()); return; }
      session.stream = stream;
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        if (this.#session === session) this.stop('ended');
      }, { once: true });
      this.video.srcObject = stream;
      await this.video.play();
      const { FilesetResolver, HandLandmarker } = await import(base + '/vision_bundle.mjs');
      if (this.#session !== session) return;
      const files = await FilesetResolver.forVisionTasks(base + '/wasm');
      if (this.#session !== session) return;
      const options = {
        baseOptions: { modelAssetPath, delegate: 'GPU' },
        runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .56, minHandPresenceConfidence: .56, minTrackingConfidence: .55,
      };
      let model;
      try {
        model = await HandLandmarker.createFromOptions(files, options);
      } catch {
        if (this.#session !== session) return;
        options.baseOptions.delegate = 'CPU';
        model = await HandLandmarker.createFromOptions(files, options);
      }
      if (this.#session !== session) { model.close(); return; }
      session.model = model;
      this.calibrate();
      session.raf = requestAnimationFrame(this.#frame);
    } catch (error) {
      if (this.#session !== session) return;
      console.warn('Hand camera:', error?.message);
      const blocked = ['NotAllowedError', 'SecurityError'].includes(error?.name);
      this.stop(blocked ? 'denied' : 'error');
    }
  }

  calibrate() {
    if (!this.#session?.model) return;
    this.#calibration.reset();
    this.label = undefined;
    this.#clearOverlay();
    this.#report('calibrating');
  }

  stop(status = 'off') {
    const session = this.#session;
    this.#session = undefined;
    if (session) {
      cancelAnimationFrame(session.raf);
      this.video.pause();
      this.video.srcObject = null;
      session.stream?.getTracks().forEach(track => track.stop());
      session.model?.close();
    }
    this.label = undefined;
    this.#calibration.reset();
    this.#clearOverlay();
    this.#report(status);
  }

  #frame = now => {
    const session = this.#session;
    if (!session?.model) return;
    const video = this.video;
    try {
      const trackGesture = this.shouldTrack();
      if ((this.status === 'calibrating' || trackGesture || !this.overlay.hidden) && now - session.lastAt >= 39) {
        if (video.readyState >= 2 && video.currentTime !== session.lastFrame) {
          session.lastFrame = video.currentTime;
          session.lastAt = now;
          // Only the CSS preview is mirrored. MediaPipe reads the original camera pixels.
          const result = session.model.detectForVideo(video, now);
          const hands = measureHands(result, video.videoWidth / video.videoHeight);
          if (this.status === 'calibrating') {
            this.#calibration.update(hands, now);
            if (this.#calibration.label) {
              this.label = this.#calibration.label;
              this.#report('ready');
            }
          } else if (trackGesture) {
            this.onHands(hands, this.label, now);
          }
          this.#drawOverlay(hands);
        } else if (now - session.lastAt > 180) {
          if (trackGesture && this.status === 'ready') this.onHands([], this.label, now);
          this.#clearOverlay();
        }
      }
    } catch (error) {
      console.warn('Hand tracking:', error?.message);
      this.stop('error');
      return;
    }
    session.raf = requestAnimationFrame(this.#frame);
  };
}
