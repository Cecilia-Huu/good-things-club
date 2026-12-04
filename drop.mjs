const stepSize = 1 / 120;
const gravity = 9.8;
const globeHeight = 2.518;
const stockFloor = 1.553;
const globeInside = 1.21;
const trayHeight = .241;
const mouthZ = .965;
const opening = .19;
const approachTime = .52;
const chuteTime = .74;
const exitPath = [
  [0, 0, 1.767, 0],
  [.24, 0, 1.55, 0],
  [.42, .006, 1.11, -.08],
  [.58, .012, .69, .18],
  [.74, .02, .489, .58],
  [1, .032, .46, mouthZ],
];
const mix = (a, b, t) => a + (b - a) * t;
const clamp01 = t => Math.max(0, Math.min(1, t));
const soften = t => t*t*(3-2*t);

function runPath(ball, time) {
  const at = clamp01(time / chuteTime);
  const stop = exitPath.findIndex(([t]) => t >= at && t > 0);
  const [a, x, y, z] = exitPath[stop - 1];
  const [b, x1, y1, z1] = exitPath[stop];
  const portion = (at - a) / (b - a);
  ball.x = mix(x, x1, portion);
  ball.y = Math.max(trayHeight + ball.radius, mix(y, y1, portion));
  ball.z = mix(z, z1, portion);
}

function stockBounds(ball) {
  ball.y = Math.max(stockFloor + ball.radius, ball.y);
  const dy = ball.y - globeHeight;
  const length = Math.hypot(ball.x, dy, ball.z);
  const limit = globeInside - ball.radius;
  if (length > limit) {
    const k = limit / length;
    ball.x *= k;
    ball.y = globeHeight + dy * k;
    ball.z *= k;
  }
}

function separate(a, b, fixed = false) {
  const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z;
  const distance = Math.hypot(x, y, z);
  const overlap = a.radius + b.radius - distance;
  if (overlap <= 0 || distance < 1e-6) return;
  const unit = [x/distance, y/distance, z/distance];
  const shift = overlap * (fixed ? 1 : .5);
  a.x += unit[0] * shift;
  a.y += unit[1] * shift;
  a.z += unit[2] * shift;
  if (!fixed) {
    b.x -= unit[0] * shift;
    b.y -= unit[1] * shift;
    b.z -= unit[2] * shift;
  }
  return unit;
}

function groundCollision(a, b) {
  const unit = separate(a, b);
  if (!unit) return;
  const [x,y,z] = unit;
  const closing = (a.vx-b.vx)*x + (a.vy-b.vy)*y + (a.vz-b.vz)*z;
  if (closing >= 0) return;
  const impulse = -.6 * closing;
  a.vx += x*impulse; a.vy += y*impulse; a.vz += z*impulse;
  b.vx -= x*impulse; b.vy -= y*impulse; b.vz -= z*impulse;
  return -closing;
}

export class Dispense {
  balls;
  active;
  count = 0;
  hinge = 0;
  #remain = 0;
  #stockTime = 0;

  constructor(layout, onChange = () => {}, onContact = () => {}) {
    this.layout = layout;
    this.onChange = onChange;
    this.onContact = onContact;
    this.refill();
  }

  get stock() { return this.balls.length - this.count; }
  get canRelease() { return !this.active && this.stock > 0; }

  refill() {
    if (this.active) return false;
    this.balls = this.layout.map(ball => ({ ...ball, phase:'stock', vx:0, vy:0, vz:0 }));
    this.count = 0;
    this.hinge = 0;
    this.#stockTime = 0;
    this.#remain = 0;
    this.onChange('refill');
    return true;
  }

  release() {
    if (!this.canRelease) return false;
    const score = b => Math.hypot(b.x,b.z) + 1.6*(b.y-stockFloor-b.radius);
    const ball = this.balls.filter(b => b.phase === 'stock').reduce((a,b) => score(a) <= score(b) ? a:b);
    this.active = { ball, from: [ball.x,ball.y,ball.z], time: 0, settle: 0 };
    ball.phase = 'feed';
    this.count++;
    this.#stockTime = approachTime + 1.1;
    this.onChange('release');
    return true;
  }

  step(seconds) {
    if (!this.active) return false;
    this.#remain += Math.min(.1, Math.max(0,seconds));
    while (this.#remain >= stepSize && this.active) {
      this.#remain -= stepSize;
      this.#update(stepSize);
    }
    return true;
  }

  #update(dt) {
    const drop = this.active;
    const ball = drop.ball;
    const t = drop.time += dt;
    const flight = approachTime + chuteTime;
    for (const [offset, energy] of [[0,.44],[.28,.29],[.56,.51]]) {
      const contact = approachTime + offset;
      if (t >= contact && t-dt < contact) this.onContact('chute', energy, ball.x);
    }
    this.hinge = .95 * soften(clamp01((t-approachTime) / opening))
      * (1 - soften(clamp01((t-flight-.13)/.27)));

    if (t < approachTime) {
      const p = soften(t / approachTime);
      ball.x = mix(drop.from[0],0,p);
      ball.y = mix(drop.from[1],stockFloor+ball.radius,p) + .025*Math.sin(Math.PI*p);
      ball.z = mix(drop.from[2],0,p);
    } else if (t < flight) {
      ball.phase = 'chute';
      runPath(ball, t - approachTime);
    } else if (ball.phase === 'chute') {
      ball.phase = 'floor';
      ball.y = trayHeight + ball.radius;
      ball.z = mouthZ;
      ball.vy = -.32;
      ball.vz = 1.63;
      ball.vx = (.1 + .23 * ((this.count-1) % 7 - 3));
    }

    if (this.#stockTime > 0) {
      this.#stockTime -= dt;
      const stock = this.balls.filter(b => b.phase === 'stock');
      const previous = stock.map(b => [b.x,b.y,b.z]);
      let collision = 0;
      let contactX = 0;
      for (const b of stock) {
        b.vy -= 6.8 * dt;
        b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
      }
      for (let pass=0;pass<8;pass++) {
        for (let i=0;i<stock.length;i++) {
          for (let j=0;j<i;j++) {
            const a = stock[i], b = stock[j];
            const unit = separate(a,b);
            if (pass === 0 && unit) {
              const impact = -(a.vx-b.vx)*unit[0] - (a.vy-b.vy)*unit[1] - (a.vz-b.vz)*unit[2];
              if (impact > collision) { collision = impact; contactX = (a.x+b.x)/2; }
            }
          }
          if (ball.phase === 'feed' || (ball.phase === 'chute' && ball.y > stockFloor-ball.radius)) {
            const a = stock[i];
            const unit = separate(a,ball,true);
            if (pass === 0 && unit && ball.phase === 'feed') {
              const speed = Math.hypot(...drop.from.map((v,i) => v-[0,stockFloor+ball.radius,0][i]));
              const impact = speed*.7;
              if (impact > collision) { collision = impact; contactX = a.x; }
            }
          }
          stockBounds(stock[i]);
        }
      }
      stock.forEach((b,i) => {
        b.vx = (b.x-previous[i][0])/dt*.73;
        b.vy = (b.y-previous[i][1])/dt*.73;
        b.vz = (b.z-previous[i][2])/dt*.73;
      });
      if (collision > .13) this.onContact('plastic', Math.min(.72,collision*.65), contactX);
    }

    if (ball.phase !== 'floor') return;
    const floor = this.balls.filter(b => b.phase === 'floor');
    for (const b of floor) {
      b.vy -= gravity * dt;
      b.x += b.vx*dt; b.y += b.vy*dt; b.z += b.vz*dt;
      if (b.y <= b.radius) {
        if (b.vy < -.33) this.onContact('floor', Math.min(1,-b.vy/2.65), b.x);
        b.y = b.radius;
        b.vy = b.vy < -.33 ? -b.vy*.33 : 0;
        b.vx *= Math.exp(-3.1*dt);
        b.vz *= Math.exp(-3.1*dt);
      }
      if (b.z < 1.02 + b.radius && Math.abs(b.x) < 1.14 + b.radius && b.y <= b.radius+.024) {
        b.z = 1.02 + b.radius;
        b.vz = Math.max(0,b.vz);
      }
    }
    for (let i=1;i<floor.length;i++) {
      for (let j=0;j<i;j++) {
        const strength = groundCollision(floor[i],floor[j]);
        if (strength > .18) this.onContact('plastic', Math.min(.62,strength*.55), floor[i].x);
      }
    }
    for (const b of floor) b.y = Math.max(b.y,b.radius);
    const still = floor.every(b => Math.hypot(b.vx,b.vy,b.vz) < .065 && b.y <= b.radius+.002);
    drop.settle = still ? drop.settle+dt : 0;
    if (drop.settle >= .20 || t > 4.5) {
      for (const b of floor) b.vx = b.vy = b.vz = 0;
      this.active = undefined;
      this.#remain = 0;
      this.onChange('settled');
    }
  }
}
