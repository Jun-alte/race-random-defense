// 컴퓨터 상대. 사람과 똑같이 Match.command로만 조작한다.

import {
  CELLS, COLS, MINE, MINERS_PER_MINE, MINE_COST, RACES, ROWS, SPAWN_EVERY, SPAWN_INCOME, SUMMON_COST, TICK_RATE, UNITS,
  UNITS_PER_BUILDING, WALL,
} from './data.js';

const SLOWEST = Math.min(...UNITS.filter(({ speed }) => speed).map(({ speed }) => speed));
const MARCH = Math.floor(WALL / SLOWEST / TICK_RATE); // 가장 느린 유닛이 가운데에 닿는 데 걸리는 시간(초)
const FIRST_MINE = 6; // 첫 광산을 짓기 전에 소환하는 횟수
const NEXT_MINE = 8; // 광산을 하나 더 짓기 전에 소환하는 횟수

// 난이도. 골드를 더 받지 않고 빠르기와 판단만 다르다.
// delay: 조작과 조작 사이의 틱 수, mines: 지을 광산 수, merges: 유닛이 몇 번 나올 때마다 합성을 살피는지,
// patient: 재료 건물의 유닛이 다 나오기를 기다렸다가 합성하는지
export const BOT_LEVELS = [
  { name: '쉬움', delay: 65, mines: 1, merges: 2, patient: false },
  { name: '보통', delay: 60, mines: 1, merges: 1, patient: false },
  { name: '어려움', delay: 10, mines: 2, merges: 1, patient: true },
];

// 양쪽 기지를 후반처럼 채우고 끝나지 않는 판으로 만든다. 메뉴 뒤에서 도는 전투와 시험 페이지에 쓴다.
export function fillBases(match, summons = 80) {
  for (const side of [0, 1]) {
    const bot = new Bot(match, side, { mines: 0 });
    const me = match.sides[side];
    me.gold = summons * SUMMON_COST;
    while (bot.act());
    me.gold = 0;
    me.hp = Infinity;
  }
  match.spawnAt = match.tick + 20;
}

export class Bot {
  // options에 적지 않은 것은 보통과 같다
  constructor(match, side, options = {}) {
    Object.assign(this, BOT_LEVELS[1], options, { match, side });
  }

  // 더 버는 만큼 더 바쁘게 움직인다. 그러지 않으면 왕국군이 더 번 골드를 쓰지 못하고 쌓아 두기만 한다.
  step() {
    const { match, side } = this;
    const delay = Math.round((this.delay * SPAWN_INCOME) / match.income(side));
    if (match.tick % delay === 0) this.act();
  }

  // 급한 일부터 하나만 한다. 할 일이 없으면 false를 돌려준다.
  act() {
    const { match, side } = this;
    const me = match.sides[side];
    const go = (action, a, b) => match.command(side, action, a, b);

    if (Math.floor(match.tick / SPAWN_EVERY) % this.merges === 0) {
      const ready = me.cells.findIndex((b, c) => match.canMerge(side, c) && !(this.patient && this.releasing(b.kind)));
      if (ready >= 0) return go('merge', this.mergeCell(me.cells[ready].kind));
    }
    if (me.hand.length) {
      const cell = this.bestCell(me.hand[0]);
      if (cell >= 0) return go('place', 0, cell);
    }
    // 광부는 소환과 번갈아 뽑는다. 한꺼번에 뽑으면 그동안 군대가 늘지 않아 밀린다.
    const hiring = me.cells.findIndex((b) => b?.kind === MINE && b.miners < MINERS_PER_MINE);
    if (hiring >= 0 && match.miners(side) <= me.summons - FIRST_MINE) return go('hire', hiring);
    const mines = me.cells.filter((b) => b?.kind === MINE).length;
    if (mines < this.mines && me.summons >= FIRST_MINE + mines * NEXT_MINE && this.mineCell() >= 0) {
      return me.gold >= MINE_COST && go('mine', this.mineCell());
    }
    return go('summon');
  }

  // 합성하면 아직 나오지 않은 유닛을 잃는다. 재료 건물의 유닛이 곧 다 나올 때인지 본다.
  releasing(kind) {
    const { match, side } = this;
    return match.spawnAt - match.tick > SPAWN_EVERY / 2 && match.sides[side].cells.some((b) => b?.kind === kind && b.queue);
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
  rate(cell, amount) {
    const { cells, race } = this.match.sides[this.side];
    const row = Math.floor(cell / COLS);
    let total = amount;
    let here = amount;
    cells.forEach((b, c) => {
      if (!b || b.kind === MINE || c === cell) return;
      const units = UNITS_PER_BUILDING[UNITS[b.kind].level];
      total += units;
      if (Math.floor(c / COLS) === row) here += units;
    });
    const links = RACES[race].links ? this.match.neighbors(this.side, cell) : 0;
    return links - (1.5 * here * ROWS) / total - Math.abs(row - (ROWS - 1) / 2) * 0.1;
  }

  // 느린 근접 유닛은 앞 열, 빠르거나 멀리서 쏘는 유닛은 뒤 열에 둬서 함께 싸움터에 닿게 한다
  bestCell(kind) {
    const { cells } = this.match.sides[this.side];
    const { speed, range, level } = UNITS[kind];
    const want = Math.max(0, Math.min(COLS - 1, MARCH - (WALL - range) / speed / TICK_RATE));
    return this.pick((c) => !cells[c], (c) => this.rate(c, UNITS_PER_BUILDING[level]) - Math.abs((c % COLS) - want) * 0.2);
  }

  // 합성한 건물이 놓일 칸. 재료가 놓여 있던 칸 중에서 고른다.
  mergeCell(kind) {
    const { cells } = this.match.sides[this.side];
    return this.pick((c) => cells[c]?.kind === kind, (c) => this.rate(c, UNITS_PER_BUILDING[UNITS[kind].level + 1]));
  }

  // 광산은 싸움에 방해되지 않는 맨 뒤 구석에 둔다
  mineCell() {
    const { cells } = this.match.sides[this.side];
    return this.pick((c) => !cells[c], (c) => (c % COLS) + Math.abs(Math.floor(c / COLS) - (ROWS - 1) / 2) * 0.3);
  }
}
