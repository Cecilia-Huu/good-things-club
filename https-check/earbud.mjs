import { fitAxis, relative, radians, TurnGesture, twistAngle } from './motion.mjs';

const gapMs = 350;
const neutralDegrees = 12;
export const threshold = 75;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

export class EarbudControl {
  frame;
  live = false;
  axis;
  calibration;
  zero;
  gesture;
  direction = 1;
  angle = 0;
  #principal = 0;
  #parked = false;
  #status = '';

  constructor({ available, turn, status }) {
    this.available = available;
    this.onTurn = turn;
    this.onStatus = status;
  }

  #report(value) {
    if (this.#status === value) return;
    this.#status = value;
    this.onStatus(value, this);
  }

  #invalidate() {
    this.calibration = undefined;
    this.zero = undefined;
    this.gesture = undefined;
    this.#parked = false;
  }

  lost(status = 'stale') {
    this.live = false;
    this.#invalidate();
    this.#report(status);
  }

  check(now = performance.now()) {
    if (this.live && now - this.frame.arrival >= gapMs) this.lost();
  }

  calibrate(now = performance.now()) {
    this.check(now);
    if (!this.live || !this.frame.source || this.calibration) return false;
    this.#invalidate();
    this.axis = undefined;
    this.calibration = { start: now, zero: this.frame.q, samples: [] };
    this.#report('calibrating');
    return true;
  }

  setZero(now = performance.now()) {
    this.check(now);
    if (!this.live || !this.axis || this.calibration) return false;
    this.zero = this.frame.q;
    this.gesture = new TurnGesture();
    this.gesture.inhibit();
    this.#principal = 0;
    this.#parked = false;
    this.angle = 0;
    this.#report('armed');
    return true;
  }

  reverse(now = performance.now()) {
    this.check(now);
    if (!this.live || !this.axis || this.calibration) return false;
    this.direction *= -1;
    this.#invalidate();
    this.#report('zero');
    return true;
  }

  #nearNeutral() {
    return Math.abs(this.#principal) <= neutralDegrees * radians &&
      Math.abs(this.gesture.degrees) <= neutralDegrees;
  }

  resetTurn() {
    if (!this.gesture) {
      this.angle = 0;
      return;
    }
    if (this.#parked || (this.gesture.ready && this.#nearNeutral())) return;
    // Keep tracking the calibrated pose while the new machine's knob rests.
    this.gesture.inhibit();
    this.#parked = true;
    this.angle = 0;
    this.#report('returning');
  }

  ingest(sample, now = performance.now(), time = Date.now()) {
    if (sample?.input !== 'real-udp' || ![0, 1, 2].includes(sample.source) ||
        !Number.isFinite(sample.tick) || !Number.isFinite(sample.time) ||
        Math.abs(time - sample.time) > gapMs || !Array.isArray(sample.q) ||
        sample.q.length !== 4 || !sample.q.every(Number.isFinite) ||
        Math.abs(Math.hypot(...sample.q) - 1) > .001) return false;

    const changed = this.frame && this.frame.source !== sample.source;
    const delta = this.frame ? ((sample.tick - this.frame.tick + 10000) % 10000) * 1000 : 0;
    const broken = !this.live || (this.frame && (now - this.frame.arrival >= gapMs || delta >= gapMs));
    if (!changed && !broken && delta === 0) return false;
    this.frame = { ...sample, arrival: now };
    this.live = true;

    if (changed || broken) {
      this.#invalidate();
      if (changed) this.axis = undefined;
      this.#report(this.axis ? 'zero' : 'connected');
    }
    if (this.calibration) {
      this.calibration.samples.push(sample.q);
      if (now - this.calibration.start >= 3000) {
        this.axis = fitAxis(this.calibration.samples, this.calibration.zero);
        this.calibration = undefined;
        this.direction = 1;
        this.#report(this.axis ? 'zero' : 'calibration-failed');
      }
      return true;
    }

    if (!this.gesture) return true;
    const principal = twistAngle(relative(sample.q, this.zero), this.axis);
    if (principal === null) {
      this.#invalidate();
      this.#report('jump');
      return true;
    }
    const speed = this.direction * wrap(principal - this.#principal) / radians / Math.max(delta, 1) * 1000;
    this.#principal = principal;
    const open = this.available();
    // A return to neutral can complete while a capsule is falling or being opened.
    if (!open && !this.#nearNeutral()) this.gesture.inhibit();
    const fired = this.gesture.update(principal, Math.max(1, delta), this.direction, open && speed >= 5 ? threshold : Infinity);
    if (fired === null) {
      this.#invalidate();
      this.#report('jump');
      return true;
    }
    if (this.#parked && !this.gesture.ready) return true;
    this.angle = this.gesture.degrees;
    if (this.#parked) {
      this.#parked = false;
      this.#report('armed');
    }
    if (fired) this.onTurn();
    return true;
  }
}
