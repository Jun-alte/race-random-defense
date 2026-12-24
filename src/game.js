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
    const { gold, cells, upgrades, bombed } = match.sides[side];
    this.match = match;
    this.side = side;
    this.gold = gold; // 보낸 조작의 값을 뺀 골드
    this.cells = new Set(); // 적용을 기다리는 칸
    this.hired = new Map(); // 그중 고용만 기다리는 광산 → 보낸 고용의 수
    this.upgrades = [...upgrades];
    this.bombed = bombed;
    for (const { action, a, b, kind } of sent) {
      if (action === 'build') {
        this.gold -= BUILD_COST[UNITS[a].level];
        this.cells.add(b);
      } else if (action === 'merge') {
        // 어느 것이 재료로 쓰일지 여기서는 알 수 없으므로, 같은 건물을 모두 묶어 둔다
        cells.forEach((building, cell) => { if (building?.kind === kind) this.cells.add(cell); });
      } else if (action === 'upgrade') {
        this.gold -= UPGRADE_COST[this.upgrades[a]++];
      } else if (action === 'bomb') {
        this.bombed = true;
      } else {
        this.cells.add(a);
        if (action === 'move') this.cells.add(b);
        if (action === 'mine') this.gold -= MINE_COST;
        if (action === 'hire') {
          this.gold -= MINER_COST;
          this.hired.set(a, (this.hired.get(a) ?? 0) + 1);
        }
      }
    }
  }

  // 보낸 고용까지 셈한 광부의 수
  miners(cell) {
    return this.match.sides[this.side].cells[cell].miners + (this.hired.get(cell) ?? 0);
  }

  // 지금 이 조작을 보내도 되는지. 고용은 앞의 고용이 적용되기를 기다리지 않고 이어서 보낼 수 있다
  can(action, a, b) {
    const { cells } = this.match.sides[this.side];
    const empty = (cell) => cells[cell] === null && !this.cells.has(cell);
    const still = (cell) => Boolean(cells[cell]) && !this.cells.has(cell);
    switch (action) {
      case 'build': return this.gold >= BUILD_COST[UNITS[a].level] && empty(b);
      case 'move': return still(a) && a !== b && (empty(b) || still(b));
      case 'merge': return still(a) && this.match.canMerge(this.side, a);
      case 'mine': return this.gold >= MINE_COST && empty(a);
      case 'hire':
        return (still(a) || this.hired.has(a)) && cells[a].kind === MINE && this.miners(a) < MINERS_PER_MINE && this.gold >= MINER_COST;
      case 'upgrade': return this.gold >= UPGRADE_COST[this.upgrades[a]]; // 다 올렸으면 값이 없어서 거짓이다
      case 'bomb': return !this.bombed && this.match.canBomb(this.side);
      default: return false;
    }
  }
}
