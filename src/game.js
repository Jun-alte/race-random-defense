// 판을 이끄는 것. 온라인 대전의 Duel(net/duel.js)도 LocalGame과 모양이 같아서, main.js는 둘을 똑같이 다룬다.

import { fitsAt, footprintCells, moveTargets, occupants } from './rules/board.js';
import { canShiftFormation } from './rules/match.js';
import { BUILD_COST, MINERS_PER_MINE, MINER_COST, MINE_UPGRADES, TIER_COST, requiredTier, UNITS, UPGRADE_COST } from './rules/data.js';

// 컴퓨터와 하는 판. bot이 없으면 구경만 하는 판이다.
export class LocalGame {
  constructor(match, bot = null, { sandbox = false } = {}) {
    this.match = match;
    this.bot = bot;
    this.me = 0;
    this.sandbox = sandbox;
    // 저장하지 않는 연습 판에서 내 잔액만 무한대로 둔다. 티어와 건설 조건은 그대로 검사한다.
    if (sandbox) match.sides[this.me].gold = Infinity;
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
// 온라인에서는 조작이 확정될 때까지 시간이 걸리므로, 그때까지 같은 골드와 칸을 두 번 쓰지 않게 막는다.
export class Plan {
  constructor(match, side, sent) {
    const soon = sent.length ? match.trial(side) : match;
    this.match = match;
    this.side = side;
    this.cells = new Set(); // 적용을 기다리는 칸
    for (const { action, a, b } of sent) {
      const cells = soon.sides[side].cells;
      const before = cells.slice();
      if (!soon.command(side, action, a, b)) continue;
      // 자리 교환과 연속 이동도 이전·이후 건물 전체를 잠근다.
      for (let c = 0; c < cells.length; c++) {
        if (before[c] === cells[c]) continue;
        for (const building of [before[c], cells[c]]) {
          if (building) for (const tile of footprintCells(building.kind, c)) this.cells.add(tile);
        }
      }
    }
    this.soon = soon.sides[side]; // 보낸 조작이 모두 적용된 내 진영
    const { gold, upgrades, bombed, tier } = this.soon;
    Object.assign(this, { gold, upgrades, bombed, tier });
  }

  // 이 조작에 모자란 골드. 넉넉하면 0 이하다. 다 올린 업그레이드는 값이 없어서 NaN이고, 모자라지도 넉넉하지도 않다
  short(action, a) {
    const costs = { tier: TIER_COST[this.tier], build: BUILD_COST[UNITS[a]?.level], deepen: MINE_UPGRADES[this.soon.mineLevel], hire: MINER_COST, upgrade: UPGRADE_COST[this.upgrades[a]] };
    return costs[action] - this.gold;
  }

  // 지금 이 조작을 보내도 되는지. 고용은 앞의 고용이 적용되기를 기다리지 않고 이어서 보낼 수 있다
  can(action, a, b) {
    const { cells } = this.match.sides[this.side];
    switch (action) {
      case 'build': return Number.isInteger(a) && UNITS[a]?.race === this.soon.race && Boolean(UNITS[a].building)
        && requiredTier(a) <= this.tier && this.short(action, a) <= 0 && fitsAt(occupants(cells), a, b, this.cells);
      case 'sell': return Number.isInteger(a) && occupants(cells)[a] >= 0 && !this.cells.has(a);
      case 'shift': return this.match.winner < 0 && canShiftFormation(this.soon.cells, a, b);
      case 'move': return !!moveTargets(cells, occupants(cells), a, b, this.cells);
      case 'tier':
      case 'deepen': return this.short(action) <= 0;
      case 'hire': return this.soon.workers.length < MINERS_PER_MINE && this.short(action) <= 0;
      case 'upgrade': return this.short(action, a) <= 0;
      case 'bomb': return !this.bombed && this.match.canBomb(this.side);
      default: return false;
    }
  }
}
