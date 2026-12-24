// 컴퓨터 상대. 사람과 똑같이 Match.command로만 조작한다.

import {
  BUILD_COST, CELLS, COLS, EDGE, MINE, MINERS_PER_MINE, MINE_COST, RACES, ROWS, SPAWN_EVERY, SPAWN_INCOME, TICK_RATE, TOWER_HP,
  UNITS, UNITS_PER_BUILDING, UPGRADE_COST,
} from './data.js';
import { Random } from './random.js';

const SLOWEST = Math.min(...UNITS.filter(({ speed }) => speed).map(({ speed }) => speed));
const MARCH = Math.floor(EDGE / SLOWEST / TICK_RATE); // 가장 느린 유닛이 가운데에 닿는 데 걸리는 시간(초)
const FIRST_MINE = 6; // 첫 광산을 짓기 전에 갖출 군대 (1레벨 건물로 쳐서)
const NEXT_MINE = 8; // 광산을 하나 더 짓기 전에 더 갖출 군대

// 건물이 1레벨 건물 몇 채에 해당하는지. 빈칸과 광산은 0이다
const botWorth = (b) => (b && b.kind !== MINE ? 3 ** UNITS[b.kind].level : 0);

// 난이도. 골드를 더 받지 않고 빠르기와 판단만 다르다.
// delay: 조작과 조작 사이의 틱 수, mines: 지을 광산 수, merges: 유닛이 몇 번 나올 때마다 합성을 살피는지,
// patient: 재료 건물의 유닛이 다 나오기를 기다렸다가 합성하는지, buys: 1레벨 셋을 모으는 대신 높은 레벨 건물을 제값에 사는 비율(%),
// finishes: 높은 레벨 건물이 둘 모이면 늘 셋째를 사서 합치는지, neat: 칸을 골라서 짓는지,
// arms: 업그레이드의 값이 군대의 값에 이것을 곱한 것보다 싸지면 산다(0.05~0.08이 가장 좋다. 0이면 사지 않는다),
// bombs: 우리 쪽에 들어온 적의 값이 이만큼이면 폭탄을 쓴다, fetches: 골드 상자가 나타난 줄로 옮길 센 건물의 수
export const BOT_LEVELS = [
  { name: '쉬움', delay: 120, mines: 1, merges: 2, patient: false, buys: 0, finishes: false, neat: false, arms: 0, bombs: 1000, fetches: 0 },
  { name: '보통', delay: 60, mines: 1, merges: 1, patient: false, buys: 20, finishes: false, neat: true, arms: 0.1, bombs: 500, fetches: 0 },
  { name: '어려움', delay: 10, mines: 1, merges: 1, patient: true, buys: 0, finishes: true, neat: true, arms: 0.06, bombs: 500, fetches: 2 },
];

// 양쪽 기지를 후반처럼 채우고 끝나지 않는 판으로 만든다. 메뉴 뒤에서 도는 전투와 시험 페이지에 쓴다.
export function fillBases(match, count = 80) {
  for (const side of [0, 1]) {
    const bot = new Bot(match, side, { mines: 0, arms: 0 });
    const me = match.sides[side];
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
    Object.assign(this, BOT_LEVELS[1], options, { match, side });
  }

  get me() {
    return this.match.sides[this.side];
  }

  // 더 버는 만큼 더 바쁘게 움직인다. 그러지 않으면 왕국군이 더 번 골드를 쓰지 못하고 쌓아 두기만 한다.
  step() {
    const { match, side } = this;
    const delay = Math.round((this.delay * SPAWN_INCOME) / match.income(side));
    if (match.tick % delay === 0 && !this.defend()) this.act();
  }

  // 급한 일부터 하나만 한다. 할 일이 없거나 골드를 모으는 중이면 false를 돌려준다.
  act() {
    return this.merge() ?? this.fetch() ?? this.invest() ?? this.arm() ?? this.build();
  }

  merge() {
    const { match, side, me } = this;
    if (Math.floor(match.tick / SPAWN_EVERY) % this.merges) return undefined;
    const ready = me.cells.find((b, c) => match.canMerge(side, c) && this.ripe(b.kind));
    return ready ? match.command(side, 'merge', this.mergeCell(ready.kind)) : undefined;
  }

  // 지금 합성해도 좋은지. 합성하면 재료 건물에서 아직 나오지 않은 유닛을 잃는다.
  ripe(kind) {
    const { match, me } = this;
    const soon = match.spawnAt - match.tick < SPAWN_EVERY / 2; // 곧 다시 채워지므로 기다릴 까닭이 없다
    return !this.patient || soon || !me.cells.some((b) => b?.kind === kind && b.queue);
  }

  // 골드 상자가 나타나면 가장 센 건물들을 그 줄로 옮긴다. 이렇게 하면 상자를 두 배쯤 가져간다.
  // 그 줄에 새로 짓는 것으로는 나오는 유닛이 너무 적어서 나아지지 않았다. 다음에 나올 유닛이 자물쇠가 풀리기 전에 닿을 때만 옮긴다
  fetch() {
    const { match, side, me: { cells } } = this;
    if (match.chest < 0 || match.spawnAt + MARCH * TICK_RATE > match.chestAt) return undefined;
    const near = (c) => Math.floor(c / COLS) === match.chest;
    const worth = (c) => botWorth(cells[c]);
    const best = [...cells.keys()].filter(worth).sort((a, b) => worth(b) - worth(a) || near(b) - near(a) || a - b).slice(0, this.fetches);
    const from = best.find((c) => !near(c));
    if (from === undefined) return undefined;
    const to = this.pick((c) => near(c) && worth(c) < worth(from), (c) => -worth(c) * COLS - Math.abs((c % COLS) - (from % COLS)));
    return to < 0 ? undefined : match.command(side, 'move', from, to);
  }

  // 광부는 건물과 번갈아 뽑는다. 한꺼번에 뽑으면 그동안 군대가 늘지 않아 밀린다.
  invest() {
    const { match, side, me } = this;
    const army = this.army();
    const hiring = me.cells.findIndex((b) => b?.kind === MINE && b.miners < MINERS_PER_MINE);
    if (hiring >= 0 && match.miners(side) <= army - FIRST_MINE) return match.command(side, 'hire', hiring);
    const mines = me.cells.filter((b) => b?.kind === MINE).length;
    const cell = this.mineCell();
    if (mines >= this.mines || army < FIRST_MINE + mines * NEXT_MINE || cell < 0) return undefined;
    return me.gold >= MINE_COST && match.command(side, 'mine', cell);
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
      const { level, building } = UNITS[battle.type[i]];
      if (building) worth += BUILD_COST[level] / UNITS_PER_BUILDING[level];
    }
    return worth >= this.bombs * (me.hp < TOWER_HP * 0.5 ? 0.3 : 1) && match.command(side, 'bomb');
  }

  build() {
    const kind = this.wanted();
    const cell = this.bestCell(kind);
    return cell >= 0 && this.match.command(this.side, 'build', kind, cell);
  }

  // 가진 건물이 1레벨 건물 몇 채에 해당하는지
  army() {
    return this.me.cells.reduce((sum, b) => sum + botWorth(b), 0);
  }

  // 지을 건물. 판의 상태만 보고 정하므로, 골드가 모일 때까지 몇 번을 물어도 같은 답이 나온다.
  wanted() {
    const { match, side, me } = this;
    const [low, ...high] = RACES[me.race].kinds;
    const extra = (kind) => match.copies(side, kind) % 3;
    // 모으던 셋을 먼저 채운다
    const begun = low.filter(extra);
    if (begun.length) return begun.reduce((a, b) => (extra(b) > extra(a) ? b : a));
    // 가끔은 높은 레벨 건물을 제값에 산다. 둘이 모인 것이 있으면 셋째를 채워서 바로 합친다
    const buying = this.roll(100, 1) < this.buys;
    const third = high.slice(0, 2).flat().find((kind) => extra(kind) === 2);
    if (third !== undefined && (buying || this.finishes)) return third;
    return this.choose(buying ? high[this.roll(2, 2)] : low);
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
  rate(cell, amount) {
    const { cells, race } = this.me;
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
    const { cells } = this.me;
    if (!this.neat) return this.pick((c) => !cells[c], (c) => this.roll(1000, 100 + c));
    const { speed, range, level } = UNITS[kind];
    const want = Math.max(0, Math.min(COLS - 1, MARCH - (EDGE - range) / speed / TICK_RATE));
    return this.pick((c) => !cells[c], (c) => this.rate(c, UNITS_PER_BUILDING[level]) - Math.abs((c % COLS) - want) * 0.2);
  }

  // 합성한 건물이 놓일 칸. 재료가 놓여 있던 칸 중에서 고른다.
  mergeCell(kind) {
    const { cells } = this.me;
    return this.pick((c) => cells[c]?.kind === kind, (c) => this.rateMerge(c));
  }

  // 이 칸의 건물을 여기서 합치면 얼마나 좋은지
  rateMerge(cell) {
    return this.rate(cell, UNITS_PER_BUILDING[UNITS[this.me.cells[cell].kind].level + 1]);
  }

  // 광산은 싸움에 방해되지 않는 맨 뒤 구석에 둔다
  mineCell() {
    const { cells } = this.me;
    return this.pick((c) => !cells[c], (c) => (c % COLS) + Math.abs(Math.floor(c / COLS) - (ROWS - 1) / 2) * 0.3);
  }
}
