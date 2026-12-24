// 판을 이끄는 것. 온라인 대전의 Duel(net/duel.js)도 LocalGame과 모양이 같아서, main.js는 둘을 똑같이 다룬다.

import { HAND_SIZE, MINE, MINERS_PER_MINE, MINER_COST, MINE_COST, SUMMON_COST } from './rules/data.js';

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
// 온라인에서는 조작이 0.2~0.5초 뒤에 적용되므로, 그때까지 같은 골드, 카드, 칸을 두 번 쓰지 않게 막는다.
export class Plan {
  constructor(match, side, sent) {
    const { gold, hand, cells } = match.sides[side];
    this.match = match;
    this.side = side;
    this.gold = gold; // 보낸 조작의 값을 뺀 골드
    this.hand = hand.map((kind, i) => i); // 남을 카드의 지금 번호. 뽑는 중인 카드는 -1
    this.cells = new Set(); // 적용을 기다리는 칸
    for (const { action, a, b, kind } of sent) {
      if (action === 'summon') {
        this.gold -= SUMMON_COST;
        this.hand.push(-1);
      } else if (action === 'place') {
        const used = this.hand.find((i) => hand[i] === kind); // 같은 카드가 여럿이면 앞에 있는 것부터 쓰인다
        this.hand = this.hand.filter((i) => i !== used);
        this.cells.add(b);
      } else if (action === 'merge') {
        // 어느 것이 재료로 쓰일지 여기서는 알 수 없으므로, 같은 건물과 카드를 모두 묶어 둔다
        this.hand = this.hand.filter((i) => hand[i] !== kind);
        cells.forEach((building, cell) => { if (building?.kind === kind) this.cells.add(cell); });
      } else {
        this.cells.add(a);
        if (action === 'move') this.cells.add(b);
        if (action === 'mine') this.gold -= MINE_COST;
        if (action === 'hire') this.gold -= MINER_COST;
      }
    }
  }

  // 지금 이 조작을 보내도 되는지
  can(action, a, b) {
    const { cells } = this.match.sides[this.side];
    const empty = (cell) => cells[cell] === null && !this.cells.has(cell);
    const still = (cell) => Boolean(cells[cell]) && !this.cells.has(cell);
    switch (action) {
      case 'summon': return this.gold >= SUMMON_COST && this.hand.length < HAND_SIZE;
      case 'place': return this.hand.includes(a) && empty(b);
      case 'move': return still(a) && a !== b && (empty(b) || still(b));
      case 'merge': return still(a) && this.match.canMerge(this.side, a);
      case 'mine': return this.gold >= MINE_COST && empty(a);
      case 'hire': return still(a) && cells[a].kind === MINE && cells[a].miners < MINERS_PER_MINE && this.gold >= MINER_COST;
      default: return false;
    }
  }
}
