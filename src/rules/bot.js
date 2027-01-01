// 컴퓨터 상대. 사람과 똑같이 Match.command로만 조작한다.

import {
  BUILD_COST, CELLS, COLS, EDGE, MINE, MINERS_PER_MINE, MINE_UPGRADES, RACES, ROWS, TICK_RATE, TOWER_HP, UNITS,
  UPGRADE_COST, TIER_COST, requiredTier,
} from './data.js';
import { buildingLane, fitsAt, moveTargets, occupants } from './board.js';
import { tacticalOrder } from './tactics.js';
import { Random } from './random.js';

const SLOWEST = Math.min(...UNITS.filter(({ speed }) => speed).map(({ speed }) => speed));
const MARCH = Math.floor(EDGE / SLOWEST / TICK_RATE); // 가장 느린 유닛이 가운데에 닿는 데 걸리는 시간(초)

// 건물이 1레벨 건물 몇 채에 해당하는지. 빈칸과 광산은 0이다
const botWorth = (b) => (b && b.kind !== MINE ? 3 ** UNITS[b.kind].level : 0);

// 난이도. 골드를 더 받지 않고 빠르기와 판단만 다르다.
// buys는 초반 이후 높은 등급 건물을 직접 살 확률이다.
// arms는 병력 규모에 따른 강화 예산의 비율, strategy는 혼자 하기에서만 쓰는 전술 단계다.
// bombs: 우리 쪽에 들어온 적의 값이 이만큼이면 폭탄을 쓴다, fetches: 골드 상자가 나타난 줄로 옮길 센 건물의 수
export const BOT_LEVELS = [
  { name: '쉬움', delay: 84, mines: 1, buys: 20, neat: true, arms: 0.09, bombs: 750, fetches: 0 },
  { name: '보통', delay: 30, strategy: 1, mines: 1, buys: 45, neat: true, arms: 0.18, bombs: 410, fetches: 1 },
  { name: '어려움', delay: 6, strategy: 2, mines: 1, buys: 65, neat: true, arms: 0.28, bombs: 320, fetches: 2 },
];

// 양쪽 기지를 후반처럼 채우고 끝나지 않는 판으로 만든다. 메뉴 뒤에서 도는 전투와 시험 페이지에 쓴다.
export function fillBases(match, count = 80) {
  for (const side of [0, 1]) {
    const bot = new Bot(match, side, { mines: 0, arms: 0 });
    const me = match.sides[side];
    me.tier = TIER_COST.length; // 메뉴 시연은 모든 등급을 개방하고 시작한다.
    me.gold = count * BUILD_COST[0];
    while (bot.act());
    me.gold = 0;
    me.hp = Infinity;
    me.walls.fill(Infinity);
  }
  match.spawnAt = match.tick + 20;
}

export class Bot {
  // options에 적지 않은 것은 보통과 같다
  constructor(match, side, options = {}) {
    Object.assign(this, BOT_LEVELS[1], options, { match, side, strategy: options.strategy ?? 0 });
  }

  get me() {
    return this.match.sides[this.side];
  }

  // 혼자 하기에서는 난이도별로 정해진 간격에 한 번씩만 명령한다.
  step() {
    if (this.match.tick % this.delay === 0 && !this.defend()) this.act();
  }

  // 급한 일부터 하나만 한다. 할 일이 없거나 골드를 모으는 중이면 false를 돌려준다.
  act() {
    return this.fetch() ?? (this.strategy ? tacticalOrder(this) : this.invest() ?? this.arm() ?? this.build());
  }

  // 골드 상자가 나타나면 가장 센 건물들을 그 줄로 옮긴다. 이렇게 하면 상자를 두 배쯤 가져간다.
  // 그 줄에 새로 짓는 것으로는 나오는 유닛이 너무 적어서 나아지지 않았다. 다음에 나올 유닛이 자물쇠가 풀리기 전에 닿을 때만 옮긴다
  fetch() {
    const { match, side, me: { cells } } = this;
    const next = match.nextFor?.(match.seat) ?? match.spawnAt;
    if (match.chest < 0 || next + MARCH * TICK_RATE > match.chestAt) return undefined;
    const near = (c) => buildingLane(c, cells[c]?.kind) === match.chest;
    const worth = (c) => botWorth(cells[c]);
    const best = [...cells.keys()].filter(worth).sort((a, b) => worth(b) - worth(a) || near(b) - near(a) || a - b).slice(0, this.fetches);
    const from = best.find((c) => !near(c));
    if (from === undefined) return undefined;
    const at = occupants(cells);
    const to = this.pick((c) => buildingLane(c, cells[from].kind) === match.chest && (at[c] < 0 || at[c] === c || at[c] === from)
      && worth(c) < worth(from) && moveTargets(cells, at, from, c), (c) => -worth(c) * COLS - Math.abs((c % COLS) - (from % COLS)));
    return to < 0 ? undefined : match.command(side, 'move', from, to);
  }

  // 병력을 확보하면서 광부를 늘리고 채굴량도 올린다.
  invest() {
    const { match, side, me } = this;
    if (!this.mines) return undefined;
    const count = me.workers.length;
    const army = this.army();
    if (count < MINERS_PER_MINE && army >= count + 1) return match.command(side, 'hire');
    if (count >= 6 + me.mineLevel * 2 && army >= 8 + me.mineLevel * 5 && MINE_UPGRADES[me.mineLevel]) {
      return match.command(side, 'deepen');
    }
    return undefined;
  }

  // 업그레이드는 군대가 클수록 이득이다. 덜 올린 것부터, 같으면 공격력부터 올린다
  arm() {
    const { match, side, me } = this;
    const next = me.upgrades.indexOf(Math.min(...me.upgrades));
    const cost = UPGRADE_COST[me.upgrades[next]] ?? Infinity;
    if (cost > this.army() * BUILD_COST[0] * this.arms) return undefined;
    return me.gold >= cost && match.command(side, 'upgrade', next);
  }

  // 우리 쪽에 적이 많이 들어왔으면 폭탄을 쓴다. 탑이 위험하면 적이 적어도 쓴다
  defend() {
    const { match, side, me } = this;
    if (!match.canBomb(side)) return false;
    const { battle } = match;
    let worth = 0; // 우리 쪽에 들어온 적을 내보내는 데 든 골드
    for (let i = 0; i < battle.top; i++) {
      if (!battle.exposed(i, side, 0)) continue;
      const { level, building, squadSize } = UNITS[battle.type[i]];
      if (building) worth += BUILD_COST[level] / squadSize;
    }
    return worth >= this.bombs * (me.hp < TOWER_HP * 0.5 ? 0.3 : 1) && match.command(side, 'bomb');
  }

  build() {
    const kind = this.wanted();
    // 목표 건물을 지을 수 있을 때까지 한 번에 한 단계씩 올린다.
    if (this.me.tier < requiredTier(kind)) return this.match.command(this.side, 'tier');
    const cell = this.bestCell(kind);
    if (cell >= 0) return this.match.command(this.side, 'build', kind, cell);
    return this.fillGap();
  }

  // 큰 정사각형이 남지 않아도 한 칸짜리 부대는 계속 배치한다.
  fillGap() {
    const options = RACES[this.me.race].kinds[0].filter(k => UNITS[k].footprint === 1);
    const kind = this.choose(options);
    const cell = this.bestCell(kind);
    return cell >= 0 && this.match.command(this.side, 'build', kind, cell);
  }

  // 가진 건물이 1레벨 건물 몇 채에 해당하는지
  army() {
    return this.me.cells.reduce((sum, b) => sum + botWorth(b), 0);
  }

  // 지을 건물. 판의 상태만 보고 정하므로, 골드가 모일 때까지 몇 번을 물어도 같은 답이 나온다.
  wanted() {
    const { me } = this;
    const levels = RACES[me.race].kinds;
    const all = levels.flat();
    // 초반에 고급 힐러를 기다리느라 전선을 비우지 않도록 기본 병력을 먼저 배치한다.
    const role = ['탱커', '딜러', '힐러', '딜러', '탱커', '힐러'][me.built];
    if (role) {
      const options = all.filter((kind) => UNITS[kind].role === role);
      const first = requiredTier(options[0]);
      if (me.built < 5 && first > me.tier) return this.choose(levels[0]);
      return this.choose(options.filter((kind) => UNITS[kind].level === first));
    }
    // 난수에 따라 상위 등급을 한 번도 고르지 못하는 판을 막는다.
    if (this.buys > 0) {
      const goal = me.built >= 16 ? 3 : me.built >= 10 ? 2 : me.built >= 6 ? 1 : 0;
      if (goal && !me.cells.some(b => b && requiredTier(b.kind) >= goal)) return this.choose(levels[goal]);
    }
    const roll = this.roll(100, 1);
    const level = me.built >= 12 && roll < this.buys / 10 ? 3
      : me.built >= 7 && roll < this.buys / 3 ? 2 : roll < this.buys ? 1 : 0;
    return this.choose(levels[level]);
  }

  choose(kinds) {
    return kinds[this.roll(kinds.length, 3)];
  }

  // 0 이상 n 미만의 정수. 판의 난수를 건드리지 않고 지금 상태에서 뽑으므로, 되살린 판에서도 같은 값이 나온다.
  roll(n, salt) {
    const { kinds, built } = this.me;
    return new Random(Math.imul(kinds.state ^ (built * 1009 + salt), 0x9e3779b1)).int(n);
  }

  // open이 참인 칸 가운데 점수가 가장 높은 칸. 없으면 -1
  pick(open, score) {
    let best = -1;
    let bestScore = -Infinity;
    for (let c = 0; c < CELLS; c++) {
      if (!open(c)) continue;
      const s = score(c);
      if (s > bestScore) {
        bestScore = s;
        best = c;
      }
    }
    return best;
  }

  // 유닛 amount명이 나오는 건물을 놓기에 얼마나 좋은 칸인지.
  // 줄마다 나오는 유닛 수를 고르게 하고, 기계족은 건물끼리 붙인다.
  rate(cell, amount, kind, at) {
    const { cells, race } = this.me;
    const row = buildingLane(cell, kind);
    let total = amount;
    let here = amount;
    cells.forEach((b, c) => {
      if (!b || b.kind === MINE || c === cell) return;
      const units = UNITS[b.kind].squadSize;
      total += units;
      if (buildingLane(c, b.kind) === row) here += units;
    });
    const links = RACES[race].links ? this.match.neighbors(this.side, cell, kind, at) : 0;
    return links - (1.5 * here * ROWS) / total - Math.abs(row - (ROWS - 1) / 2) * 0.1;
  }

  // 느린 근접 유닛은 앞 열, 빠르거나 멀리서 쏘는 유닛은 뒤 열에 둬서 함께 싸움터에 닿게 한다
  bestCell(kind) {
    const { cells } = this.me;
    const at = occupants(cells);
    const open = c => fitsAt(at, kind, c);
    if (!this.neat) return this.pick(open, (c) => this.roll(1000, 100 + c));
    const { speed, range, squadSize } = UNITS[kind];
    const want = Math.max(0, Math.min(COLS - 1, MARCH - (EDGE - range) / speed / TICK_RATE));
    return this.pick(open, (c) => this.rate(c, squadSize, kind, at) - Math.abs((c % COLS) - want) * 0.2);
  }

}
