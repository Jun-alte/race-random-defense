// 한 판의 진행: 골드, 소환, 배치, 합성, 광산, 승패

import { Battle, PLAIN } from './battle.js';
import {
  BASE_HP, CELLS, COLS, CRUMBLE_FROM, CRUMBLE_TIME, ELEMENTS, FIRST_SPAWN, HALF_DEPTH, HAND_SIZE, LEVEL_ODDS, LINK_BONUS, MINE, MINERS_PER_MINE,
  MINER_COST, MINER_PERIOD, MINE_COST, MOST_PAY, RACES, RISEN, ROWS, SPAWN_EVERY, SPAWN_INCOME, START_GOLD, SUMMON_COST, TOWER,
  UNITS, UNITS_PER_BUILDING, UNITS_PER_GOLD, WALL,
} from './data.js';
import { Random } from './random.js';

const SAVE_SHAPE = 1; // 저장하는 값의 종류가 달라질 때만 올린다. 숫자만 바뀌었으면 하던 판을 이어할 수 있다

// queue: 아직 나오지 않은 유닛 수, gems: 합성 재료에서 물려받은 속성(ELEMENTS의 bit를 더한 값)
const newBuilding = (kind, gems = 0) => ({ kind, queue: 0, miners: 0, gems });
const copySide = (me) => ({ ...me, hand: [...me.hand], cells: me.cells.map((b) => b && { ...b }) });

// 저장한 뒤에 기지의 열이 늘었으면, 건물을 같은 줄의 같은 열에 옮겨 놓는다
function widen(cells, cols) {
  const wide = new Array(CELLS).fill(null);
  cells.forEach((b, c) => { wide[Math.floor(c / cols) * COLS + (c % cols)] = b; });
  return wide;
}

export class Match {
  constructor(seed, races) {
    const random = new Random(seed);
    const levelSeed = random.int(2 ** 31);
    this.tick = 0;
    this.spawnAt = FIRST_SPAWN; // 다음에 유닛이 나오는 틱
    this.winner = -1; // 이긴 진영. 아직 안 끝났으면 -1
    this.battle = new Battle();
    this.sides = races.map((race, side) => {
      this.battle.raises[side] = RACES[race].raises;
      return {
        race,
        gold: START_GOLD,
        hp: BASE_HP,
        hand: [], // 보관함에 있는 건물 종류
        cells: new Array(CELLS).fill(null),
        summons: 0,
        levels: new Random(levelSeed), // 양쪽이 같은 레벨을 같은 순서로 뽑도록 시작값이 같다
        kinds: new Random(random.int(2 ** 31)),
      };
    });
  }

  // 사람과 컴퓨터의 조작은 모두 여기를 거친다. 온라인에서는 이 명령만 주고받으면 된다.
  // 할 수 없는 조작이면 아무것도 바꾸지 않고 false를 돌려준다.
  command(side, action, a, b) {
    if (this.winner >= 0) return false;
    const me = this.sides[side];
    switch (action) {
      case 'summon':
        if (me.gold < SUMMON_COST || me.hand.length >= HAND_SIZE) return false;
        me.gold -= SUMMON_COST;
        me.summons++;
        me.hand.push(this.draw(me, this.drawLevel(me)));
        break;
      case 'place': // 보관함 a번을 b칸에 놓는다
        if (me.hand[a] === undefined || me.cells[b] !== null) return false;
        me.cells[b] = newBuilding(me.hand.splice(a, 1)[0]);
        break;
      case 'move': // a칸과 b칸을 맞바꾼다
        if (!me.cells[a] || me.cells[b] === undefined || a === b) return false;
        [me.cells[a], me.cells[b]] = [me.cells[b], me.cells[a]];
        break;
      case 'merge': // 결과는 a칸에 놓인다
        if (!this.canMerge(side, a)) return false;
        this.merge(side, a);
        this.battle.events?.push({ kind: 'merge', side, cell: a });
        break;
      case 'mine': // a칸에 광산을 짓는다
        if (me.gold < MINE_COST || me.cells[a] !== null) return false;
        me.gold -= MINE_COST;
        me.cells[a] = newBuilding(MINE);
        break;
      case 'hire': // a칸 광산에 광부를 뽑는다
        if (me.cells[a]?.kind !== MINE || me.cells[a].miners >= MINERS_PER_MINE || me.gold < MINER_COST) return false;
        me.gold -= MINER_COST;
        me.cells[a].miners++;
        break;
      default:
        return false;
    }
    return true;
  }

  drawLevel(me) {
    let r = me.levels.next();
    for (let level = 0; level < LEVEL_ODDS.length; level++) {
      r -= LEVEL_ODDS[level];
      if (r < 0) return level;
    }
    return 0;
  }

  draw(me, level) {
    const kinds = RACES[me.race].kinds[level];
    return kinds[me.kinds.int(kinds.length)];
  }

  // 판과 보관함에 있는 같은 건물의 수
  copies(side, kind) {
    const me = this.sides[side];
    return me.hand.filter((k) => k === kind).length + me.cells.filter((b) => b?.kind === kind).length;
  }

  canMerge(side, cell) {
    const building = this.sides[side].cells[cell];
    if (!building || building.kind === MINE || UNITS[building.kind].level === 3) return false;
    return this.copies(side, building.kind) >= 3;
  }

  // 이 칸에서 합성할 때 함께 쓰는 재료 둘과, 새 건물에 남을 속성.
  // 보관함에 있는 것부터 쓰고, 모자라면 판에 있는 것을 쓴다.
  materials(side, cell) {
    const me = this.sides[side];
    const { kind } = me.cells[cell];
    const hand = [];
    for (let h = me.hand.length - 1; h >= 0 && hand.length < 2; h--) if (me.hand[h] === kind) hand.push(h);
    const cells = [];
    for (let c = 0; c < CELLS && hand.length + cells.length < 2; c++) {
      if (c !== cell && me.cells[c]?.kind === kind) cells.push(c);
    }
    let gems = me.cells[cell].gems | (ELEMENTS[UNITS[kind].element]?.bit ?? 0);
    for (const c of cells) gems |= me.cells[c].gems;
    return { hand, cells, gems };
  }

  merge(side, cell) {
    const me = this.sides[side];
    const { hand, cells, gems } = this.materials(side, cell);
    for (const h of hand) me.hand.splice(h, 1); // 뒤의 것부터 빼므로 번호가 밀리지 않는다
    for (const c of cells) me.cells[c] = null;
    me.cells[cell] = newBuilding(this.draw(me, UNITS[me.cells[cell].kind].level + 1), gems);
  }

  // 위아래와 양옆에 붙은 건물 수. 광산은 세지 않는다.
  neighbors(side, cell) {
    const { cells } = this.sides[side];
    const col = cell % COLS;
    const beside = [cell - COLS, cell + COLS];
    if (col > 0) beside.push(cell - 1);
    if (col < COLS - 1) beside.push(cell + 1);
    return beside.filter((c) => cells[c] && cells[c].kind !== MINE).length;
  }

  // 이 칸의 건물에서 나오는 유닛이 더 받는 힘
  power(side, cell) {
    const { race, cells } = this.sides[side];
    if (RACES[race].links) {
      const link = 1 + LINK_BONUS * this.neighbors(side, cell);
      return { ...PLAIN, hp: link, atk: link };
    }
    const power = { ...PLAIN };
    for (const { bit, hp = 1, atk = 1, haste = 1, chill = false } of Object.values(ELEMENTS)) {
      if (!(cells[cell].gems & bit)) continue;
      power.hp *= hp;
      power.atk *= atk;
      power.haste *= haste;
      power.chill ||= chill;
    }
    return power;
  }

  // 유닛이 나올 때 버는 골드. 왕국군은 전장에 살아 있는 유닛만큼 더 번다.
  income(side) {
    const { pays } = RACES[this.sides[side].race];
    return SPAWN_INCOME + (pays ? Math.min(MOST_PAY, Math.floor(this.battle.counts[side] / UNITS_PER_GOLD)) : 0);
  }

  miners(side) {
    return this.sides[side].cells.reduce((sum, b) => sum + (b ? b.miners : 0), 0);
  }

  step() {
    if (this.winner >= 0) return;
    this.tick++;
    if (this.tick >= this.spawnAt) {
      this.spawnAt += SPAWN_EVERY;
      this.sides.forEach((me, side) => {
        me.gold += this.income(side);
        for (const b of me.cells) {
          if (b && b.kind !== MINE) b.queue = UNITS_PER_BUILDING[UNITS[b.kind].level];
        }
      });
    }
    for (let side = 0; side < 2; side++) {
      if (this.tick % MINER_PERIOD === 0) this.sides[side].gold += this.miners(side);
      this.release(side);
    }
    this.battle.step(this.tick);

    const [left, right] = this.sides;
    left.hp -= this.battle.wallHurt[0];
    right.hp -= this.battle.wallHurt[1];
    this.battle.wallHurt.fill(0);
    if (this.tick >= CRUMBLE_FROM) for (const me of this.sides) me.hp -= BASE_HP / CRUMBLE_TIME;
    if (left.hp > 0 && right.hp > 0) return;
    const { counts } = this.battle;
    this.winner = (left.hp - right.hp || counts[0] - counts[1]) > 0 ? 0 : 1; // 함께 무너지면 덜 상한 쪽이, 그것도 같으면 유닛이 많은 쪽이 이긴다
  }

  // 줄마다 정해진 성문으로 유닛을 내보낸다. 앞 열의 건물부터 차례로 나오고, 성문 앞이 꽉 차면 안에서 기다린다.
  release(side) {
    const { cells } = this.sides[side];
    if (!cells.some((b) => b?.queue)) return;
    const room = this.battle.roomAtGates(side);
    for (let row = 0; row < ROWS; row++) {
      for (let c = row * COLS; c < (row + 1) * COLS && room[row] > 0; c++) {
        const b = cells[c];
        if (!b?.queue) continue;
        const power = this.power(side, c);
        while (b.queue && room[row] > 0) {
          room[row] -= this.battle.enter(b.kind, side, row, b.queue, power);
          b.queue--;
        }
      }
    }
  }

  // 이어하기에 쓴다. JSON으로 바꿀 수 있는 값만 담는다.
  // 유닛의 번호, 성벽 체력, 전장과 기지의 크기는 규칙이 바뀌면 달라지므로, 되살릴 때 맞출 수 있게 지금 것을 함께 적는다.
  save() {
    const { tick, spawnAt, winner, battle, sides } = this;
    return {
      shape: SAVE_SHAPE,
      names: UNITS.map(({ name }) => name),
      baseHp: BASE_HP,
      wall: WALL,
      halfDepth: HALF_DEPTH,
      cols: COLS,
      tick,
      spawnAt,
      winner,
      battle: battle.save(),
      sides: sides.map((me) => ({ ...copySide(me), levels: me.levels.state, kinds: me.kinds.state })),
    };
  }

  // 저장한 판을 되살린다. 저장한 뒤에 숫자가 바뀌었으면 남은 판은 지금 숫자로 이어 간다.
  // 모양이 틀리거나, 저장할 때 있던 유닛이 없어졌으면 null
  static restore(saved) {
    try {
      const data = upgrade(saved);
      if (data.shape !== SAVE_SHAPE || data.cols > COLS) return null;
      if (data.sides.some(({ cells }) => cells.length !== ROWS * data.cols)) return null;
      const now = data.names.map((name) => UNITS.findIndex((unit) => unit.name === name));
      const renew = (kind) => {
        if (kind !== MINE && !UNITS[now[kind]]) throw new Error(`없는 유닛: ${data.names[kind]}`);
        return kind === MINE ? MINE : now[kind];
      };
      const match = new Match(0, data.sides.map((me) => me.race));
      match.tick = data.tick;
      match.spawnAt = data.spawnAt;
      match.winner = data.winner;
      match.battle.load(data.battle, renew, WALL / data.wall, HALF_DEPTH / data.halfDepth);
      match.sides.forEach((me, side) => {
        const { levels, kinds, ...rest } = copySide(data.sides[side]);
        Object.assign(me, rest);
        me.hp *= BASE_HP / data.baseHp;
        me.hand = me.hand.map(renew);
        for (const b of me.cells) if (b) b.kind = renew(b.kind);
        me.cells = widen(me.cells, data.cols);
        me.levels.state = levels;
        me.kinds.state = kinds;
      });
      return match;
    } catch {
      return null;
    }
  }
}

// 2026-12-25 01:06에 올린 두 종족 판의 저장을 지금 모양으로 바꾼다. 다음에 판을 올릴 때 지운다.
function upgrade(data) {
  if (data.version !== 4185669005) return data;
  const { units } = data.battle;
  const every = (value) => units.id.map((id) => (id ? value : 0));
  return {
    ...data,
    shape: SAVE_SHAPE,
    names: [...RACES.undead.kinds.flat(), ...RACES.machine.kinds.flat(), RISEN, TOWER].map((kind) => UNITS[kind].name),
    baseHp: BASE_HP,
    wall: 44,
    halfDepth: 15,
    cols: 10,
    battle: { ...data.battle, units: { ...units, haste: every(1), chills: every(0), coldUntil: every(0) } },
    sides: data.sides.map((me) => ({ ...me, cells: me.cells.map((b) => b && { ...b, gems: 0 }) })),
  };
}
