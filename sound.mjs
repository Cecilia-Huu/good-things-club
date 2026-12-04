// Original synthesis. These short, dry sounds follow solver contacts rather than a timeline loop.
const profiles = {
  detent: { noise: 1480, band: 1.8, grit: .27, body: [680,1252,2640], decay: .044, space: .034 },
  plastic: { noise: 2440, band: 1.15, grit: .16, body: [880,1675,3140], decay: .055, space: .053 },
  chute: { noise: 1050, band: .86, grit: .27, body: [338,673,1330], decay: .090, space: .10 },
  floor: { noise: 720, band: 1.05, grit: .22, body: [225,513,1066], decay: .115, space: .075 },
  open: { noise: 3850, band: .84, grit: .31, body: [950,2070,3600], decay: .113, space: .12 },
};

export class ToySound {
  context;
  enabled = false;
  #bus;
  #noise;
  #recent = new Map();
  #tooth = 0;
  #variants = 0;

  async toggle() {
    if (this.enabled) {
      this.enabled = false;
      this.#bus.gain.setTargetAtTime(0,this.context.currentTime,.02);
      return false;
    }
    if (!this.context) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      this.context = new AudioContext({ latencyHint:'interactive' });
      this.#bus = this.context.createGain();
      this.#bus.gain.value = 0;
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -11;
      compressor.ratio.value = 3.5;
      compressor.attack.value = .004;
      compressor.release.value = .16;
      this.#bus.connect(compressor).connect(this.context.destination);
      this.#noise = this.context.createBuffer(1,this.context.sampleRate/2,this.context.sampleRate);
      let seed = 77401;
      const waves = this.#noise.getChannelData(0);
      for (let i=0;i<waves.length;i++) {
        seed = (Math.imul(seed,1664525)+1013904223)>>>0;
        waves[i] = seed / 2147483648 - 1;
      }
    }
    try { await this.context.resume(); } catch { return false; }
    this.enabled = this.context.state === 'running';
    if (this.enabled) this.#bus.gain.setTargetAtTime(.48,this.context.currentTime,.025);
    return this.enabled;
  }

  resetTeeth(angle) { this.#tooth = Math.round(angle/12); }

  follow(angle, x = 0) {
    const delta = angle - this.#tooth * 12;
    if (Math.abs(delta) < 7.5) return;
    this.resetTeeth(angle);
    this.contact('detent',Math.min(.61,.25+Math.abs(delta)*.018),x);
  }

  #pan(x) {
    if (!this.context.createStereoPanner) return this.#bus;
    const stereo = this.context.createStereoPanner();
    stereo.pan.value = Math.max(-.48,Math.min(.48,x*.32));
    stereo.connect(this.#bus);
    return stereo;
  }

  #voice(to, start, tone, amp, span, attack = .004) {
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.frequency.setValueAtTime(tone,start);
    gain.gain.setValueAtTime(.00005,start);
    gain.gain.exponentialRampToValueAtTime(amp,start+attack);
    gain.gain.exponentialRampToValueAtTime(.00005,start+span);
    osc.connect(gain).connect(to);
    osc.start(start);
    osc.stop(start+span+.012);
  }

  contact(type, amount, x = 0) {
    const p = profiles[type];
    if (!p || !this.enabled || this.context.state !== 'running' || amount <= 0) return;
    const now = this.context.currentTime;
    if (now - (this.#recent.get(type) ?? -5) < p.space) return;
    this.#recent.set(type,now);
    const v = ((++this.#variants * 0.618033989) % 1);
    const pitch = .93 + v*.14;
    const strength = Math.min(1,amount);
    const to = this.#pan(x);
    const noise = this.context.createBufferSource();
    const band = this.context.createBiquadFilter();
    const grit = this.context.createGain();
    noise.buffer = this.#noise;
    band.type = 'bandpass';
    band.frequency.value = p.noise*pitch;
    band.Q.value = p.band;
    grit.gain.setValueAtTime(.00005,now);
    grit.gain.exponentialRampToValueAtTime(p.grit*strength+.00006,now+.003);
    grit.gain.exponentialRampToValueAtTime(.00005,now+p.decay*.76);
    noise.connect(band).connect(grit).connect(to);
    noise.start(now,v*.24);
    noise.stop(now+p.decay);
    for (const [i,f] of p.body.entries()) {
      this.#voice(to,now+.001,f*pitch,(.11/(i+1))*strength+.00006,p.decay*(1-i*.13));
    }
    if (type === 'open') this.#voice(to,now+.028,2720*pitch,.058*strength+.00006,.047);
    if (to !== this.#bus) noise.onended = () => setTimeout(() => to.disconnect(),140);
  }

  reveal(x = 0) {
    if (!this.enabled || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const to = this.#pan(x);
    const notes = [659.25,987.77,1318.51];
    notes.forEach((f,i) => {
      const t = now+i*.079;
      this.#voice(to,t,f,.068/(i+1),.64-i*.079,.021);
      this.#voice(to,t+.005,f*2.006,.012/(i+1),.26,.012);
    });
    if (to !== this.#bus) setTimeout(() => to.disconnect(),750);
  }
}
