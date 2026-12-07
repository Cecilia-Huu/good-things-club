export const identity = [0, 0, 0, 1];
export const radians = Math.PI / 180;
export const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const norm = values => Math.hypot(...values);
const unit = values => values.map(x => x / norm(values));
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

function multiply([x, y, z, w], [a, b, c, d]) {
  return [w*a + x*d + y*c - z*b, w*b - x*c + y*d + z*a,
    w*c + x*b - y*a + z*d, w*d - x*a - y*b - z*c];
}

export function relative(q, zero) {
  const [x, y, z, w] = zero;
  return unit(multiply([-x, -y, -z, w], q));
}

export function slerp(a, target, weight) {
  let b = target;
  let cosine = dot(a, b);
  if (cosine < 0) {
    b = b.map(x => -x);
    cosine = -cosine;
  }
  if (cosine > 0.9995) return unit(a.map((x, i) => x + weight * (b[i] - x)));
  const theta = Math.acos(Math.max(-1, Math.min(1, cosine)));
  const p = Math.sin((1 - weight) * theta) / Math.sin(theta);
  const q = Math.sin(weight * theta) / Math.sin(theta);
  return a.map((x, i) => p*x + q*b[i]);
}

export function cssMatrix([x, y, z, w]) {
  // Rotate the basis 180° around X so CSS uses screen-down Y and outward Z.
  y = -y;
  z = -z;
  return `matrix3d(${[
    1 - 2*(y*y + z*z), 2*(x*y + z*w), 2*(x*z - y*w), 0,
    2*(x*y - z*w), 1 - 2*(x*x + z*z), 2*(y*z + x*w), 0,
    2*(x*z + y*w), 2*(y*z - x*w), 1 - 2*(x*x + y*y), 0,
    0, 0, 0, 1,
  ].join(',')})`;
}

export function fitAxis(samples, zero) {
  const vectors = samples.map(sample => {
    const q = relative(sample, zero);
    const xyz = q.slice(0, 3);
    const scale = (q[3] < 0 ? -1 : 1) * 2 * Math.atan2(norm(xyz), Math.abs(q[3]));
    return norm(xyz) > 0.0001 ? unit(xyz).map(x => x * scale) : [0, 0, 0];
  });
  const farthest = vectors.reduce((best, value) => norm(value) > norm(best) ? value : best, [0, 0, 0]);
  if (norm(farthest) < 25 * radians) return null;
  let axis = unit(farthest);
  // Fit the dominant angular direction in the zero pose's coordinate frame.
  for (let i = 0; i < 8; i++) {
    const projected = [0, 0, 0];
    for (const v of vectors) {
      const amount = dot(v, axis);
      for (let j = 0; j < 3; j++) projected[j] += amount * v[j];
    }
    axis = unit(projected);
  }
  const total = vectors.reduce((sum, v) => sum + dot(v, v), 0);
  const aligned = vectors.reduce((sum, v) => sum + dot(v, axis)**2, 0);
  return aligned / total >= 0.8 ? axis : null;
}

export function twistAngle(q, axis) {
  const component = dot(q.slice(0, 3), axis);
  if (Math.hypot(component, q[3]) < 0.05) return null;
  return wrap(2 * Math.atan2(component, q[3]));
}

export class TurnGesture {
  #previous = 0;
  #angle = 0;
  #settledMs = 0;
  degrees = 0;
  ready = true;

  inhibit() {
    this.ready = false;
    this.#settledMs = 0;
  }

  update(principalAngle, elapsedMs, direction, threshold) {
    const increment = wrap(principalAngle - this.#previous);
    if (Math.abs(increment) > 90 * radians) return null;
    this.#previous = principalAngle;
    this.#angle += increment;
    const raw = direction * this.#angle / radians;
    const weight = 1 - Math.exp(-elapsedMs / 28);
    this.degrees += weight * (raw - this.degrees);
    if (!this.ready) {
      this.#settledMs = Math.abs(raw) <= 12 && Math.abs(this.degrees) <= 12
        ? this.#settledMs + elapsedMs : 0;
      if (this.#settledMs >= 140) this.ready = true;
      return false;
    }
    if (this.degrees < threshold || raw < threshold) return false;
    this.inhibit();
    return true;
  }
}
