import { EarbudControl } from './earbud.mjs';
import { t } from './i18n.mjs';

const localOrigin = 'http://127.0.0.1:4261';
const publicOrigin = 'https://cecilia-huu.github.io';
export class AirPodsInput {
  #socket;
  #timer;
  #state = 'off';

  constructor(ui, { available, turn, draw }) {
    this.ui = ui;
    this.requiresPairing = window.location.origin === publicOrigin;
    ui.pairing.hidden = !this.requiresPairing;
    this.draw = draw;
    this.control = new EarbudControl({
      available: () => this.control.frame?.source === 1 && available(),
      turn,
      status: state => this.#report(state),
    });
    ui.toggle.addEventListener('click', () => this.#socket ? this.close() : this.connect());
    ui.calibrate.addEventListener('click', () => {
      if (this.control.frame?.source === 1) this.control.calibrate();
    });
    ui.zero.addEventListener('click', () => {
      if (this.control.frame?.source === 1 && this.control.setZero()) this.draw();
    });
    this.#report('off');
  }

  get angle() {
    const { live, zero, frame, angle } = this.control;
    return live && zero && frame?.source === 1 ? angle : 0;
  }

  park() {
    this.control.resetTurn();
  }

  refreshLanguage() {
    this.#report(this.#state);
  }

  #report(state) {
    this.#state = state;
    const left = this.control.frame?.source === 1;
    const ready = this.control.live && left && !this.control.calibration;
    this.ui.status.textContent = t('air.' + (this.control.live && !left ? 'wrong-ear' : state)) || t('air.off');
    this.ui.toggle.textContent = t(this.#socket ? 'air.disconnect' : 'air.connect');
    this.ui.calibrate.disabled = !ready;
    this.ui.zero.disabled = !ready || !this.control.axis;
  }

  connect() {
    if (this.#socket) return;
    if ((!this.requiresPairing && window.location.origin !== localOrigin) || typeof WebSocket !== 'function') {
      this.#report('unavailable');
      return;
    }
    const code = this.requiresPairing ? this.ui.code.value.trim() : '';
    if (this.requiresPairing && !/^[a-f0-9]{32}$/.test(code)) {
      this.#report('need-code');
      return;
    }
    let socket;
    try {
      const protocols = this.requiresPairing ? ['gtc.' + code] : [];
      socket = new WebSocket('ws://127.0.0.1:4261/motion', protocols);
    } catch {
      this.#report('unavailable');
      return;
    }
    this.#socket = socket;
    this.#report('connecting');
    let ticks = 0;
    this.#timer = setInterval(() => {
      const oldAngle = this.angle;
      this.control.check();
      if (oldAngle !== this.angle) this.draw();
      if (socket.readyState === WebSocket.CONNECTING && ++ticks > 40) this.close('unavailable');
    }, 100);
    socket.addEventListener('open', () => {
      if (this.#socket === socket) {
        if (this.requiresPairing) this.ui.code.value = '';
        this.#report('waiting');
      }
    });
    socket.addEventListener('message', event => {
      if (this.#socket !== socket) return;
      let sample;
      try { sample = JSON.parse(event.data); } catch { return; }
      const oldAngle = this.angle;
      const previousSource = this.control.frame?.source;
      if (!this.control.ingest(sample)) return;
      if (previousSource !== this.control.frame.source) this.#report(this.#state);
      if (this.angle !== oldAngle) this.draw();
    });
    socket.addEventListener('error', () => {
      if (this.#socket === socket) this.close('unavailable');
    });
    socket.addEventListener('close', () => {
      if (this.#socket === socket) this.close('unavailable');
    });
  }

  close(status = 'off') {
    const socket = this.#socket;
    this.#socket = undefined;
    clearInterval(this.#timer);
    if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
    this.control.lost(status);
    this.#report(status);
    this.draw();
  }
}
