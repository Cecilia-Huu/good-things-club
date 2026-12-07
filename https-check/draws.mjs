export class CapsuleDraws {
  #issued = new Map();
  #last = new Map();
  #sequence = 0;

  constructor(catalog, random = Math.random, newId = () => globalThis.crypto?.randomUUID?.()) {
    this.catalog = catalog;
    this.random = random;
    this.newId = newId;
  }

  issue(slot, theme) {
    if (this.#issued.has(slot)) return this.#issued.get(slot).result;
    const { pools, gifts, secretChance } = this.catalog;
    const edition = this.random() < secretChance ? 'secret' : theme;
    const pool = pools[edition];
    const alternatives = edition !== 'secret' && pool.length > 1 ?
      pool.filter(wish => wish.id !== this.#last.get(theme)) : pool;
    const wish = alternatives[Math.floor(this.random() * alternatives.length)];
    if (edition !== 'secret') this.#last.set(theme, wish.id);
    const number = ++this.#sequence;
    const result = Object.freeze({
      capsuleId: this.newId() ?? `capsule-${number}`, number, theme, edition,
      wish: Object.freeze({ ...wish }), gift: Object.freeze({ id: wish.gift, ...gifts[wish.gift] }),
    });
    this.#issued.set(slot, { result, state: 'falling' });
    return result;
  }

  settle(slot) {
    const draw = this.#issued.get(slot);
    if (draw?.state === 'falling') draw.state = 'waiting';
  }

  open(slot) {
    const draw = this.#issued.get(slot);
    if (draw?.state !== 'waiting') return;
    draw.state = 'opened';
    return draw.result;
  }

  get(slot) { return this.#issued.get(slot)?.result; }

  waiting() {
    return [...this.#issued].filter(([, draw]) => draw.state === 'waiting')
      .map(([slot, draw]) => ({ slot, result: draw.result }));
  }

  refill() {
    if ([...this.#issued.values()].some(draw => draw.state !== 'opened')) return false;
    this.#issued.clear();
    return true;
  }
}
