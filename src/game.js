// 판을 이끄는 것. 온라인 대전의 Duel(net/duel.js)도 LocalGame과 모양이 같아서, main.js는 둘을 똑같이 다룬다.

import { BUILD_COST, MINE, MINERS_PER_MINE, MINER_COST, MINE_COST, UNITS, UPGRADE_COST } from './rules/data.js';

// 컴퓨터와 하는 판. bot이 없으면 구경만 하는 판이다.
export class LocalGame {
  constructor(match, bot = null) {
    this.match = match;
    this.bot = bot;
    this.me = 0;
    this.busy = 0;
    this.state = 'play';
  }

  command(action, a, b) {
    return this.match.command(this.me, action, a, b);
  }

  advance(want, each) {
    let done = 0;
    while (done < want && this.match.winner < 0) {
      this.bot?.step();
      this.match.step();
      each();
      done++;
    }
    return done;
  }

  close() {}
}

// 보냈지만 아직 적용되지 않은 조작(sent)까지 셈한 내 진영.
// 온라인에서는 조작이 0.2~0.5초 뒤에 적용되므로, 그때까지 같은 골드와 칸을 두 번 쓰지 않게 막는다.
export class Plan {
  constructor(match, side, sent) {
    const { cells } = match.sides[side];
    const soon = sent.length ? match.trial(side) : match;
    this.match = match;
    this.side = side;
    this.cells = new Set(); // 적용을 기다리는 칸
    this.hiring = new Set(); // 그중 고용만 기다리는 광산
    for (const { action, a, b, kind } of sent) {
      soon.command(side, action, a, b);
      if (action === 'move' || action === 'mine' || action === 'hire') this.cells.add(a);
      if (action === 'move' || action === 'build') this.cells.add(b);
      if (action === 'hire') this.hiring.add(a);
      // 재료로 쓰일 수 있는 같은 건물은 모두 묶어 둔다
      if (action === 'merge') cells.forEach((building, cell) => { if (building?.kind === kind) this.cells.add(cell); });
    }
    this.soon = soon.sides[side]; // 보낸 조작이 모두 적용된 내 진영
    const { gold, upgrades, bombed } = this.soon;
    Object.assign(this, { gold, upgrades, bombed });
  }

  // 보낸 고용까지 셈한 광부의 수
  miners(cell) {
    const { cells } = this.hiring.has(cell) ? this.soon : this.match.sides[this.side];
    return cells[cell].miners;
  }

  // 이 조작에 모자란 골드. 넉넉하면 0 이하다. 다 올린 업그레이드는 값이 없어서 NaN이고, 모자라지도 넉넉하지도 않다
  short(action, a) {
    const costs = { build: BUILD_COST[UNITS[a]?.level], mine: MINE_COST, hire: MINER_COST, upgrade: UPGRADE_COST[this.upgrades[a]] };
    return costs[action] - this.gold;
  }

  // 지금 이 조작을 보내도 되는지. 고용은 앞의 고용이 적용되기를 기다리지 않고 이어서 보낼 수 있다
  can(action, a, b) {
    const { cells } = this.match.sides[this.side];
    const empty = (cell) => cells[cell] === null && !this.cells.has(cell);
    const still = (cell) => Boolean(cells[cell]) && !this.cells.has(cell);
    switch (action) {
      case 'build': return this.short(action, a) <= 0 && empty(b);
      case 'move': return still(a) && a !== b && (empty(b) || still(b));
      case 'merge': return still(a) && this.match.canMerge(this.side, a);
      case 'mine': return this.short(action) <= 0 && empty(a);
      case 'hire':
        return (still(a) || this.hiring.has(a)) && cells[a].kind === MINE && this.miners(a) < MINERS_PER_MINE && this.short(action) <= 0;
      case 'upgrade': return this.short(action, a) <= 0;
      case 'bomb': return !this.bombed && this.match.canBomb(this.side);
      default: return false;
    }
  }
}
