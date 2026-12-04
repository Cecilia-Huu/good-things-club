const detent = 75;

export class KnobTurn {
  angle = 0;
  #drag;

  get held() { return Boolean(this.#drag); }

  begin(x, width) {
    this.#drag = { x, distance: Math.max(34, Math.min(68, width * .10)), fired: false };
    this.angle = 0;
  }

  move(x) {
    const drag = this.#drag;
    if (!drag) return false;
    this.angle = Math.max(0, Math.min(108, detent * (x - drag.x) / drag.distance));
    if (drag.fired || this.angle < detent) return false;
    drag.fired = true;
    return true;
  }

  finish() { this.#drag = undefined; }

  reset() {
    this.finish();
    this.angle = 0;
  }

  spring(seconds) {
    if (this.held || this.angle === 0) return false;
    this.angle = Math.max(0, this.angle - 330 * seconds);
    return true;
  }
}
