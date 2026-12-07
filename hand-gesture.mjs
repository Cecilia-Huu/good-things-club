// Pinch distances are relative to palm size, as in Make a Wish.
// Use decoded video geometry because landmark x and y are normalized separately.
const palmMin = .042;
const seenGap = 180;
const releaseDistance = .51;
const pinchDistance = .24;
const finishDistance = .82;
const clamp = n => Math.max(0, Math.min(1, n));
const distance = (a, b, aspect) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);

export function isValidPinch({ gap, others }) {
  return gap < pinchDistance && others >= .40 && others - gap > .17;
}

export function selectRightHand(hands) {
  const candidates = hands.filter(hand => hand.label === 'Right');
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function measureHands(result, aspect) {
  return result.landmarks.flatMap((points, i) => {
    const category = result.handednesses[i]?.[0];
    if (!category || !['Left', 'Right'].includes(category.categoryName) ||
        category.score < .66 || points.length !== 21) return [];
    const palm = distance(points[0], points[9], aspect);
    if (palm < palmMin) return [];
    const tip = points[4];
    const gap = distance(tip, points[8], aspect) / palm;
    const others = Math.min(...[12, 16, 20].map(index => distance(tip, points[index], aspect) / palm));
    return [{
      label: category.categoryName, confidence: category.score,
      x: points[9].x, y: points[9].y, palm, gap, others, points,
    }];
  });
}

export class RightHandCalibration {
  #candidate;
  #since;
  #lastAt;
  label;

  reset() {
    this.label = this.#candidate = this.#since = this.#lastAt = undefined;
  }

  update(hands, now) {
    const [hand] = hands;
    if (hands.length !== 1 || hand.label !== 'Right' || hand.confidence < .8 ||
        hand.gap < releaseDistance || hand.others < releaseDistance) {
      this.#candidate = undefined;
      return;
    }
    if (hand.label !== this.#candidate || now - this.#lastAt > seenGap) {
      this.#candidate = hand.label;
      this.#since = now;
    } else if (now - this.#since >= 540) {
      this.label = hand.label;
    }
    this.#lastAt = now;
  }
}

export class PinchToOpen {
  state = 'release';
  #since;
  #last;
  #home;
  #filtered;
  #finishSince;

  reset() {
    this.state = 'release';
    this.#since = this.#last = this.#home = this.#filtered = this.#finishSince = undefined;
  }

  update(hands, label, now) {
    if (label !== 'Right' || this.state === 'complete') return;
    const hand = selectRightHand(hands);
    const last = this.#last;
    if (!hand || (last && now - last.at > seenGap) ||
        (last && Math.hypot(last.x - hand.x, last.y - hand.y) > .18)) {
      // Missing frames may hold the last opening briefly, but cannot advance it.
      this.#since = this.#finishSince = undefined;
      if (hand || !last || now - last.at > seenGap) {
        this.reset();
        return { progress: 0, lost: true };
      }
      return;
    }

    const dt = last ? now - last.at : 33;
    this.#last = { x: hand.x, y: hand.y, at: now };
    const released = hand.gap >= releaseDistance && hand.others >= releaseDistance;
    const pinched = isValidPinch(hand);

    if (this.state === 'release') {
      this.#since = released ? this.#since ?? now : undefined;
      if (released && now - this.#since >= 95) { this.state = 'armed'; this.#since = undefined; }
    } else if (this.state === 'armed') {
      if (!pinched) this.#since = undefined;
      else {
        this.#since ??= now;
        if (now - this.#since >= 95) {
          this.state = 'held';
          this.#home = this.#filtered = hand.gap;
        }
      }
    } else if (this.state === 'held') {
      this.#filtered += (hand.gap - this.#filtered) * (1 - Math.exp(-dt / 48));
      const progress = clamp((this.#filtered - this.#home - .055) / (finishDistance - this.#home - .055));
      this.#finishSince = progress >= .92 ? this.#finishSince ?? now : undefined;
      const completed = this.#finishSince !== undefined && now - this.#finishSince >= 70;
      if (completed) this.state = 'complete';
      return { progress, completed };
    }
    return { progress: 0 };
  }
}
