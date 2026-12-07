import { EarbudControl } from './earbud.mjs';

const localOrigin = 'http://127.0.0.1:4261';
const publicOrigin = 'https://cecilia-huu.github.io';
const messages = {
  off: '先连接本机，再在助手点「开始」。',
  connecting: '正在连接本机助手…',
  waiting: '已连接网页。在本机助手点「开始」，等待左耳数据。',
  'wrong-ear': '未收到已验证的左耳数据。请戴上左耳再试。',
  connected: '左耳已就绪。点「校准旋转轴」，3 秒内慢转约 45°并保持。',
  calibrating: '正在校准旋转轴…',
  'calibration-failed': '校准未完成，请保持起始姿势再试一次。',
  zero: '回到起始姿势后点「设为零位」。',
  armed: 'AirPods 已就绪。正向转动后回零即可再次出货。',
  returning: '请将左耳回到起始姿势。',
  stale: '运动数据已暂停。恢复后回到起始姿势，再设为零位。',
  jump: '姿态发生跳变，请重新设零。',
  unavailable: '本机连接已断开。可以继续拖动，或重新连接 AirPods。',
};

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

  #report(state) {
    this.#state = state;
    const left = this.control.frame?.source === 1;
    const ready = this.control.live && left && !this.control.calibration;
    this.ui.status.textContent = messages[this.control.live && !left ? 'wrong-ear' : state] ?? messages.off;
    this.ui.toggle.textContent = this.#socket ? '断开 AirPods' : '连接 AirPods';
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
      this.ui.status.textContent = '请启动采集助手，并粘贴终端显示的连接码。';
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
