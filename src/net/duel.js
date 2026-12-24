// 온라인 대전 한 판. 서버 없이 조작만 주고받고, 두 화면이 같은 판을 똑같이 계산한다.
//
// 내 조작은 몇 틱 뒤(지연)의 번호를 달아 알리고, 두 화면은 양쪽의 조작이 확정된 틱만 계산한다.
// 조작에 틱 번호가 붙어 있으므로 지연은 각자 마음대로 바꿔도 결과가 같다.
//
// 방의 이벤트는 놓칠 수 있어서 쓰지 않는다. 늘 최신 값이 전해지는 presence에 상대가 아직 받지 못한 조작을 모두 적어 둔다.
// 그래서 중간 값을 건너뛰거나 끊겼다 이어져도 다음 값 하나로 저절로 맞춰진다.
//
// presence의 duel 칸
//   open  내 조작을 확정한 틱의 수    ack  상대의 조작을 받은 틱의 수    tick  계산한 틱의 수
//   log   [[틱, 조작...], ...] 상대가 받았다고 알리지 않은 내 조작. open보다 앞인데 없는 틱은 조작이 없었던 틱이다
//   sum   [틱, 확인값] 그 틱까지 계산한 상태를 줄인 정수
//   spare 요즘 상대의 값이 쓸 때보다 얼마나 일찍 왔는지 가운데 가장 작은 것 (ms). 늦게 와서 멈췄으면 음수
//   lag   숨은 탭은 1초에 한 번쯤만 불리므로 그만큼 더 앞서 확정하는 틱. 보고 있는 화면은 0
//   beat  값을 보낼 때마다 커지는 번호. 멈춰 있을 때도 살아 있음을 알린다
//   end   null, 'left' 판을 그만둠, 'broken' 계산이 어긋남

import { CELLS, TICK_RATE, UNITS } from '../rules/data.js';
import { Match } from '../rules/match.js';

// 시험에서는 가짜 시계를 넣는다
export const NET_CLOCK = {
  now: () => performance.now(),
  later: (job, ms) => setTimeout(job, ms),
};

const DUEL_TICK_MS = 1000 / TICK_RATE;
const DUEL_DELAY = 6; // 처음의 지연 (틱). 누른 조작이 0.3초쯤 뒤에 적용된다
const DUEL_DELAY_MIN = 4;
const DUEL_DELAY_MAX = 40;
const DUEL_CHECK = 20; // 확인값과 여유를 이만큼의 틱마다 잰다
const DUEL_TUNE = 60; // 지연과 속도를 이만큼의 틱마다 고친다
const DUEL_CALM = [200, 1200]; // 지연을 줄여도 되는지 지켜보는 틱. 지연을 늘릴 때마다 두 배로 길어진다
const DUEL_FLIGHT = 64; // 상대가 아직 받지 못한 조작은 이만큼까지만 쌓는다. presence가 4KiB를 넘지 않게 한다
const DUEL_SEND_MS = 30; // 이보다 자주 보내지 않는다
const DUEL_BEAT_MS = 500; // 새로 알릴 것이 없어도 이만큼마다 보낸다
const DUEL_WAIT_MS = 400; // 이보다 오래 멈춰야 'wait'라고 알린다
const DUEL_SLOW_MS = 250; // 화면을 이보다 띄엄띄엄 부르면 숨은 탭으로 본다
const DUEL_CUT_MS = 1000; // 이보다 오래 멈춘 것은 끊긴 것이다. 지연을 늘려도 소용없으므로 여유를 잴 때 뺀다
const DUEL_GONE_MS = 8000; // 방에서 사라진 상대를 기다리는 시간. 잠깐 끊긴 사람도 목록에서 빠질 수 있다
const DUEL_SILENT_MS = 20000; // 방에는 있지만 신호가 없는 상대를 기다리는 시간
const DUEL_LINGER_MS = 3000; // 판을 떠난 뒤 마지막 값이 전해지도록 방에 남아 있는 시간

// Match.command의 조작. 새 조작을 만들면 여기에도 적어야 상대에게 보낼 수 있다
const DUEL_ACTIONS = ['build', 'move', 'merge', 'mine', 'hire', 'upgrade', 'bomb'];
const DUEL_BASE = Math.max(CELLS, UNITS.length); // 조작에 붙는 두 수는 칸이나 건물의 번호다
const DUEL_CODES = DUEL_ACTIONS.length * DUEL_BASE * DUEL_BASE;
const duelOrder = (code) => [
  DUEL_ACTIONS[Math.floor(code / DUEL_BASE / DUEL_BASE)], Math.floor(code / DUEL_BASE) % DUEL_BASE, code % DUEL_BASE,
];

export const duelWhole = (value, from, to) => Number.isInteger(value) && value >= from && value <= to;

const duelCopy = (value) => {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(duelCopy);
  const copy = Object.create(Object.getPrototypeOf(value));
  for (const key of Object.keys(value)) copy[key] = duelCopy(value[key]);
  return copy;
};

// 판의 상태를 정수 하나로 줄인다. 어디든 다르면 값이 달라진다
const DUEL_FLOAT = new Float64Array(1);
const DUEL_BITS = new Int32Array(DUEL_FLOAT.buffer);
function duelSum({ tick, battle, sides, chest, chestAt }) {
  let sum = tick;
  const mix = (value) => {
    sum = Math.imul(sum ^ value, 0x9e3779b1);
    sum ^= sum >>> 15;
  };
  const mixFloat = (value) => {
    DUEL_FLOAT[0] = value;
    mix(DUEL_BITS[0]);
    mix(DUEL_BITS[1]);
  };
  const { id, type, top, counts } = battle;
  const [x, y, hp] = [battle.x, battle.y, battle.hp].map((list) => new Int32Array(list.buffer, list.byteOffset, top));
  for (let i = 0; i < top; i++) {
    if (!id[i]) continue;
    mix(id[i]);
    mix(type[i]);
    mix(x[i]);
    mix(y[i]);
    mix(hp[i]);
  }
  counts.forEach(mix);
  mix(chest);
  mix(chestAt);
  for (const me of sides) {
    mixFloat(me.gold);
    mixFloat(me.hp);
    me.walls.forEach(mixFloat);
    me.upgrades.forEach(mix);
    mix((me.bombed ? 2 : 0) + (me.bombing ? 1 : 0));
    for (const cell of me.cells) {
      mix(cell ? cell.kind : -2);
      if (cell) mix(cell.queue * 16 + cell.miners);
    }
  }
  return sum >>> 0;
}

export class Duel {
  // room은 두 사람만 쓰는 방, peer는 상대 창의 표시, races는 진영마다의 종족이다.
  // rejoin은 방이 끝났을 때 다시 들어가는 함수, onClose는 판을 떠날 때 부른다.
  constructor(room, { me, peer, seed, races }, { rejoin, onClose, clock = NET_CLOCK } = {}) {
    this.match = new Match(seed, races);
    this.me = me;
    this.busy = 0; // 보냈지만 아직 적용되지 않은 내 조작의 수
    this.state = 'play';
    this.met = false; // 상대의 신호를 한 번이라도 들었는지

    this.peer = peer;
    this.rejoin = rejoin;
    this.onClose = onClose;
    this.clock = clock;
    this.closed = false;
    this.end = null;

    this.open = DUEL_DELAY; // 내 조작을 확정한 틱의 수
    this.queue = []; // 아직 틱을 정하지 않은 내 조작
    this.log = []; // 상대가 아직 받았다고 알리지 않은 내 조작
    this.orders = [new Map(), new Map()]; // 진영마다, 아직 계산하지 않은 틱의 조작
    this.said = undefined; // 상대가 마지막으로 보낸 값
    this.heard = { open: 0, ack: 0, tick: 0, spare: 0, lag: 0 }; // 그 가운데 모양이 맞는 것

    this.sum = [0, duelSum(this.match)];
    this.sums = new Map([this.sum]); // 틱 → 내 확인값
    this.claims = new Map(); // 틱 → 상대의 확인값. 내가 아직 계산하지 않은 틱이다

    this.delay = DUEL_DELAY;
    this.calm = DUEL_CALM[0];
    this.calmFrom = 0; // 지켜보기 시작한 틱
    this.ease = Infinity; // 지켜보는 동안 두 사람의 여유를 더한 것 가운데 가장 작은 값
    this.arrivals = new Map(); // 틱 → 그 틱의 상대 조작을 안 때
    this.low = Infinity; // 이번 1초 동안 가장 적었던 여유
    this.lowBefore = Infinity;
    this.spare = 0;
    this.slip = 0; // 상대보다 앞서 있어서 쉬어야 하는 틱
    this.slipAt = 0; // 이 틱부터 쉴 수 있다

    this.calledAt = -1; // advance를 마지막으로 부른 때
    this.gapBefore = 0; // 바로 앞에 부른 것과의 사이
    this.gap = 0; // 요즘 이어서 두 번 이만큼씩 띄엄띄엄 불렸다
    this.gapAt = 0;
    this.lag = 0; // 숨은 탭이라서 더 앞서 확정하는 틱
    this.cover = 0; // 그래도 상대가 멈춰서 더 보탠 틱
    this.stalledAt = -1; // 상대의 조작을 기다리기 시작한 때. 기다리지 않으면 -1
    this.away = false; // 상대가 방에 없는지
    this.missing = 0; // 상대가 방에서 사라진 지 얼마나 됐는지 (ms)
    this.quiet = 0; // 상대의 마지막 신호 뒤로 얼마나 지났는지 (ms)
    this.beat = 0;
    this.fresh = true; // 상대가 기다리고 있을 새 값이 있는지
    this.spokeAt = -Infinity;

    this.attach(room);
    this.speak(clock.now());
  }

  get over() {
    return this.closed || this.state === 'left' || this.state === 'broken';
  }

  // ---- 화면에서 부르는 것 ----

  // 내 조작. 상대에게 보내고, 두 화면에서 같은 틱에 적용한다. 할 수 없는 조작이면 보내지 않고 false를 돌려준다
  command(action, a = 0, b = 0) {
    if (this.over || this.match.winner >= 0) return false;
    if (this.queue.length + this.log.reduce((sum, entry) => sum + entry.length - 1, 0) >= DUEL_FLIGHT) return false;
    const kind = DUEL_ACTIONS.indexOf(action);
    if (kind < 0 || !duelWhole(a, 0, DUEL_BASE - 1) || !duelWhole(b, 0, DUEL_BASE - 1)) return false;
    if (!this.soon().command(this.me, action, a, b)) return false;
    this.queue.push((kind * DUEL_BASE + a) * DUEL_BASE + b);
    this.busy++;
    return true;
  }

  // 지금까지 보낸 조작이 모두 적용됐을 때의 판. 내 골드와 칸만 앞서 있다.
  // 내 진영은 내 조작으로만 바뀌므로, 여기서 되는 조작은 적용될 때도 반드시 된다.
  soon() {
    const { match, me } = this;
    const soon = Object.create(match, {
      sides: { value: match.sides.map((side, k) => (k === me ? duelCopy(side) : side)) },
      battle: { value: Object.create(match.battle, { events: { value: null } }) },
    });
    for (const code of [...this.orders[me].values(), this.queue].flat()) soon.command(me, ...duelOrder(code));
    return soon;
  }

  // 최대 want틱을 계산하고 실제로 계산한 틱 수를 돌려준다. 모자란 만큼의 시간은 버려야 두 화면의 빠르기가 맞는다.
  // 숨은 탭처럼 1초에 한 번쯤만 부를 때는, 상대가 기다리지 않도록 want보다 많아도 받아 둔 틱을 모두 계산한다.
  advance(want, each) {
    if (this.closed) return 0;
    const now = this.clock.now();
    const gap = this.calledAt < 0 ? 0 : Math.max(0, now - this.calledAt);
    this.calledAt = now;
    this.hear();
    this.watch(now, gap);

    let left = Math.floor(want);
    if (left > 0 && gap > DUEL_SLOW_MS && this.lag) left = Infinity;
    let made = 0;
    for (; left > 0 && this.match.winner < 0 && !this.over; left--) {
      if (this.slip > 0 && this.match.tick >= this.slipAt) {
        this.slip--;
        this.slipAt = this.match.tick + 4;
        continue;
      }
      if (!this.ready(now)) break;
      this.begin();
      if (this.over) break; // 방금 견준 확인값이 어긋났다
      this.match.step();
      made++;
      each?.();
    }
    if (!this.over && this.match.winner < 0) {
      this.state = this.stalledAt >= 0 && now - this.stalledAt > DUEL_WAIT_MS ? 'wait' : 'play';
    }
    this.speak(now);
    return made;
  }

  // 판을 떠난다. 끝난 판은 상대가 마지막 틱까지 계산할 수 있게, 그만둔 판은 그 말이 전해지게 잠깐 방에 남아 있는다
  close() {
    if (this.closed) return;
    this.closed = true;
    if (this.match.winner < 0) this.end ??= 'left';
    this.spokeAt = -Infinity;
    this.speak(this.clock.now());
    this.clock.later(() => this.room.leave().catch(() => {}), DUEL_LINGER_MS);
    this.onClose?.();
  }

  // ---- 틱 ----

  // 다음 틱을 계산해도 되는지
  ready(now) {
    const { tick } = this.match;
    if (this.heard.open <= tick) {
      if (this.stalledAt < 0) this.stalledAt = now;
      return false;
    }
    const spare = (this.stalledAt < 0 ? now : this.stalledAt) - this.arrivals.get(tick);
    if (spare > -DUEL_CUT_MS) this.low = Math.min(this.low, spare);
    this.arrivals.delete(tick);
    this.stalledAt = -1;
    return true;
  }

  // 틱을 계산하기 전에 할 일: 확인값을 재고, 앞으로의 틱을 확정하고, 이번 틱의 조작을 적용한다
  begin() {
    const { tick } = this.match;
    if (tick && tick % DUEL_CHECK === 0) {
      this.check(tick);
      this.measure(tick);
      if (this.over) return;
    }

    const until = tick + Math.min(DUEL_DELAY_MAX, this.delay + this.lag + this.cover);
    for (; this.open <= until; this.open++) {
      if (!this.queue.length) continue;
      this.log.push([this.open, ...this.queue]);
      this.orders[this.me].set(this.open, this.queue);
      this.queue = [];
    }
    this.fresh = true;

    // 두 화면에서 순서가 같도록 늘 0번 진영의 조작부터 적용한다
    this.orders.forEach((orders, side) => {
      for (const code of orders.get(tick) ?? []) {
        this.match.command(side, ...duelOrder(code));
        if (side === this.me) this.busy--;
      }
      orders.delete(tick);
    });
  }

  check(tick) {
    this.sum = [tick, duelSum(this.match)];
    this.sums.set(...this.sum);
    this.sums.delete(tick - DUEL_CHECK * 10);
    if (this.claims.has(tick)) this.compare(tick, this.claims.get(tick));
    this.claims.delete(tick);
  }

  // 같은 틱을 두 화면이 다르게 계산했으면 판이 어긋난 것이다
  compare(tick, value) {
    if (this.sums.has(tick)) {
      if (this.sums.get(tick) !== value) this.finish('broken');
    } else if (tick > this.match.tick) {
      this.claims.set(tick, value);
    }
  }

  // 여유를 재고 지연과 빠르기를 고친다. 한쪽만 멈추면 그쪽이 앞서 있는 것이므로 조금 쉬어서 맞추고,
  // 두 사람의 여유를 더해도 모자라면 지연이 짧은 것이므로 늘린다.
  measure(tick) {
    const low = Math.min(this.low, this.lowBefore);
    this.spare = Number.isFinite(low) ? Math.round(Math.min(low, 5000)) : 0;
    this.lowBefore = this.low;
    this.low = Infinity;
    if (tick % DUEL_TUNE) return;
    const { spare, lag } = this.heard;
    const both = this.spare + spare;
    const more = Math.min(3, Math.ceil(-both / 2 / DUEL_TICK_MS)); // 두 사람이 이만큼씩 늘리면 모자라지 않는다
    if (this.lag || lag) {
      // 숨은 탭이 더 앞서 확정하면 된다. 보고 있는 사람의 지연은 그대로 둔다
      if (this.lag >= lag && more > 0) this.cover = Math.min(DUEL_DELAY_MAX, this.cover + more * 2);
      this.slip = 0;
      this.watchFrom(tick);
      return;
    }
    this.ease = Math.min(this.ease, both);
    let change = 0; // 두 사람이 저마다 지연을 이만큼 바꾼다
    if (more > 0) {
      change = more;
      this.calm = Math.min(DUEL_CALM[1], this.calm * 2);
      this.watchFrom(tick);
    } else if (tick - this.calmFrom >= this.calm) {
      // 줄곧 남았던 만큼만 줄인다. 두 사람을 더해 한 틱의 여유는 남겨 둔다
      change = Math.min(0, -Math.floor((this.ease - DUEL_TICK_MS) / 2 / DUEL_TICK_MS));
      this.calm = Math.max(DUEL_CALM[0], this.calm / 2);
      this.watchFrom(tick);
    }
    this.delay = Math.max(DUEL_DELAY_MIN, Math.min(DUEL_DELAY_MAX, this.delay + this.share(change)));
    this.slip = Math.max(0, Math.min(4, Math.floor((spare - this.spare) / 2 / DUEL_TICK_MS)));
  }

  // 판이 멈추지 않으려면 두 사람의 지연을 더한 값만 넉넉하면 된다. 한 사람의 조작만 느려지지 않도록,
  // 늘릴 때는 짧은 쪽이 더 늘리고 줄일 때는 긴 쪽이 더 줄이며, 그대로 둘 때도 서로 한 틱씩 다가간다.
  share(change) {
    const theirs = this.heard.open - this.heard.tick;
    const apart = (theirs - this.delay) / 2 + change;
    if (change > 0) return Math.max(0, Math.min(change * 2, Math.ceil(apart)));
    if (change < 0) return Math.min(0, Math.max(change * 2, Math.trunc(apart)));
    return Math.max(-1, Math.min(1, Math.trunc(apart)));
  }

  watchFrom(tick) {
    this.calmFrom = tick;
    this.ease = Infinity;
  }

  // ---- 주고받기 ----

  // 상대가 적어 둔 값을 읽는다
  hear() {
    const other = this.room.peers().find((p) => p.peer === this.peer);
    this.away = !other;
    const said = other?.presence.duel;
    if (said === undefined || said === this.said) return;
    this.said = said;
    if (!this.valid(said)) return;
    const now = this.clock.now();
    for (let tick = this.heard.open; tick < said.open; tick++) this.arrivals.set(tick, now);
    for (const [tick, ...codes] of said.log) {
      if (tick >= this.heard.open) this.orders[1 - this.me].set(tick, codes);
    }
    this.log = this.log.filter(([tick]) => tick >= said.ack);
    this.heard = said;
    this.met = true;
    this.quiet = 0;
    this.compare(...said.sum);
    if (said.end === 'left' || said.end === 'broken') this.finish(said.end);
  }

  // 상대가 보낸 값은 믿지 않는다. 모양과 범위가 모두 맞고, 앞서 보낸 값보다 뒤로 가지 않은 것만 쓴다
  valid(said) {
    if (said === null || typeof said !== 'object') return false;
    const { open, ack, tick, log, sum, spare, lag } = said;
    const { heard } = this;
    // 상대는 내가 확정한 틱까지만 계산할 수 있고, 거기서 지연만큼만 앞서 확정할 수 있다
    if (!duelWhole(tick, heard.tick, this.open) || !duelWhole(open, heard.open, tick + DUEL_DELAY_MAX)) return false;
    if (!duelWhole(ack, heard.ack, this.open)) return false;
    if (!duelWhole(spare, -DUEL_CUT_MS, 5000) || !duelWhole(lag, 0, DUEL_DELAY_MAX)) return false;
    if (!Array.isArray(sum) || !duelWhole(sum[0], 0, tick) || sum[0] % DUEL_CHECK || !duelWhole(sum[1], 0, 0xffffffff)) return false;
    if (!Array.isArray(log) || log.length > DUEL_FLIGHT) return false;
    let before = -1;
    return log.every((entry) => {
      if (!Array.isArray(entry) || entry.length < 2 || !duelWhole(entry[0], before + 1, open - 1)) return false;
      [before] = entry;
      return entry.slice(1).every((code) => duelWhole(code, 0, DUEL_CODES - 1));
    });
  }

  speak(now) {
    if (now - this.spokeAt < (this.fresh ? DUEL_SEND_MS : DUEL_BEAT_MS)) return;
    this.spokeAt = now;
    this.fresh = false;
    const { open, sum, spare, lag, end } = this;
    const log = this.log.map((entry) => [...entry]);
    const duel = { open, ack: this.heard.open, tick: this.match.tick, log, sum: [...sum], spare, lag, beat: ++this.beat, end };
    this.room.presence({ duel }).catch(() => {});
  }

  // 화면이 얼마나 띄엄띄엄 부르는지, 상대의 신호가 끊겼는지 본다
  watch(now, gap) {
    const steady = Math.min(gap, this.gapBefore); // 한 번 멈칫한 것은 세지 않는다
    this.gapBefore = gap;
    if (steady >= this.gap || now - this.gapAt > 3000) {
      this.gap = Math.min(steady, 2000);
      this.gapAt = now;
      this.lag = this.gap > DUEL_SLOW_MS ? Math.ceil(this.gap / DUEL_TICK_MS) : 0;
      if (!this.lag) this.cover = 0;
    }

    const passed = Math.min(gap, 1000); // 내 화면이 멈춰 있던 시간은 세지 않도록 한 번에 1초까지만 더한다
    this.quiet += passed;
    this.missing = this.away && this.room.connected() ? this.missing + passed : 0;
    if (this.heard.open > this.match.tick) return; // 받아 둔 틱이 남아 있다
    if (this.missing > DUEL_GONE_MS || this.quiet > DUEL_SILENT_MS) this.finish('left');
  }

  finish(state) {
    if (this.over || this.match.winner >= 0) return;
    this.state = state;
    this.end = state;
    this.spokeAt = -Infinity; // 상대도 알 수 있게 바로 보낸다
  }

  attach(room) {
    this.room = room;
    room.onConnection(() => {}, ({ code }) => this.lost(code));
  }

  // 연결을 새로 맺을 때 방에 다시 들어가지 못하면 방이 끝난다. 이름으로 다시 들어가서 이어 간다
  async lost(code) {
    if (this.over) return;
    if (code !== 'upstream_error' && code !== 'limit_reached') {
      this.finish('left');
      return;
    }
    try {
      const room = await this.rejoin();
      if (this.closed) {
        room.leave().catch(() => {});
        return;
      }
      this.attach(room);
      this.spokeAt = -Infinity;
    } catch (error) {
      this.clock.later(() => this.lost(error.code), 1000);
    }
  }
}
