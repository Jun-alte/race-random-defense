// 전장은 화면보다 넓다. 화면이 싸움을 따라가게 전장을 좌우로 밀고, 사람이 직접 옮기면 그만둔다.
// 여기의 x는 모두 화면에서 본 것이다. 어느 진영이든 내 쪽이 왼쪽(-)이다.

import { TICK_RATE, TOWER_X } from '../rules/data.js';

const FIGHTING = 2 * TICK_RATE; // 이 안에 공격한 유닛은 싸우고 있는 것으로 본다 (틱)
const SLACK = 14; // 싸움이 화면의 가운데에서 이만큼 벗어날 때까지는 천천히 움직인다. 조금 밀고 밀릴 때마다 화면이 흔들리지 않게 한다
const DRIFT = 6; // 그동안 가운데로 다가가는 데 걸리는 시간 (초)
const GLIDE = 0.5; // 벗어난 것을 따라잡는 데 걸리는 시간 (초)
const RUSH = 0.2; // 탑이 무너질 때

export class Follow {
  on = true; // 싸움을 따라가는지
  spot = 0; // 싸움이 벌어지는 자리
  #aim = 0; // 화면의 가운데에 두려는 자리
  #fresh = true; // 새 판의 첫 화면은 미끄러지지 않고 바로 그 자리에서 시작한다

  reset() {
    this.on = true;
    this.#fresh = true;
  }

  // 싸우는 유닛들의 한가운데. 싸움이 없으면 앞장선 우리 유닛, 그것도 없으면 앞장선 적, 아무도 없으면 우리 탑이다.
  // 승패가 났으면 무너지는 탑이다
  find({ battle, tick, winner, triangle }, me) {
    if (triangle) return 0;
    const out = me === 0 ? 1 : -1; // 규칙의 x에 곱하면 화면의 x가 된다
    if (winner >= 0) return winner === me ? TOWER_X : -TOWER_X;
    const { id, side, x, struckAt } = battle;
    const lead = [-Infinity, Infinity]; // 앞장선 우리 유닛과 적
    let [sum, count] = [0, 0];
    for (let i = 0; i < battle.top; i++) {
      if (!id[i]) continue;
      const at = out * x[i];
      if (side[i] === me) lead[0] = Math.max(lead[0], at);
      else lead[1] = Math.min(lead[1], at);
      if (tick - struckAt[i] > FIGHTING) continue;
      sum += at;
      count++;
    }
    if (count) return sum / count;
    return lead.find(Number.isFinite) ?? -TOWER_X;
  }

  // 화면을 그릴 때마다 부른다. 확대해서 보는 동안에는 움직이지 않는다
  step(camera, match, me, seconds) {
    if (match.triangle) {
      // 단일 전장에서는 교전 위치에 따라 화면을 옮기지 않는다. 직접 확대하거나 끌면 그대로 둔다.
      this.spot = this.#aim = 0;
      if (this.on && camera.zoom === 1) camera.slideTo(0);
      return;
    }
    const { reach } = camera;
    const within = (x) => Math.min(reach, Math.max(-reach, x));
    const ended = match.winner >= 0;
    this.spot = this.find(match, me);
    if (camera.zoom > 1 || (!this.on && !ended)) {
      this.#aim = camera.slide;
      return;
    }
    const near = this.#aim + (this.spot - this.#aim) * (1 - Math.exp(-seconds / DRIFT));
    this.#aim = within(ended || this.#fresh ? this.spot : Math.min(this.spot + SLACK, Math.max(this.spot - SLACK, near)));
    const pace = this.#fresh ? 1 : 1 - Math.exp(-seconds / (ended ? RUSH : GLIDE));
    camera.slideTo(camera.slide + (this.#aim - camera.slide) * pace);
    this.#fresh = false;
  }
}
