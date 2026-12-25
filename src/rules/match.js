// 한 판의 진행: 골드, 건물 짓기, 합성, 광산, 승패

import { Battle, PLAIN } from './battle.js';
import {
  BOMB_HP, BUILD_COST, CELLS, CHEST_EVERY, CHEST_FIRST, CHEST_GOLD, CHEST_WAIT, COLS, CRUMBLE_FROM, CRUMBLE_TIME, EDGE, ELEMENTS,
  FIRST_SPAWN, HALF_DEPTH, LINK_BONUS, MINE, MINERS_PER_MINE, MINER_COST, MINER_PERIOD, MINE_COST, MOST_PAY, RACES, RISEN, ROWS,
  SPAWN_EVERY, SPAWN_INCOME, START_GOLD, TOWER, TOWER_HP, UNITS, UNITS_PER_BUILDING, UNITS_PER_GOLD, UPGRADES, UPGRADE_COST,
  UPGRADE_POWER, WALL_HP, laneY,
} from './data.js';
import { Random } from './random.js';

const SAVE_SHAPE = 3; // 저장하는 값의 종류가 달라질 때만 올린다. 숫자만 바뀌었으면 하던 판을 이어할 수 있다

// queue: 아직 나오지 않은 유닛 수, gems: 합성 재료에서 물려받은 속성(ELEMENTS의 bit를 더한 값)
const newBuilding = (kind, gems = 0) => ({ kind, queue: 0, miners: 0, gems });
const copySide = (me) => ({
  ...me, walls: [...me.walls], upgrades: [...me.upgrades], cells: me.cells.map((b) => b && { ...b }),
});

// 저장한 뒤에 기지의 열이 늘었으면, 건물을 같은 줄의 같은 열에 옮겨 놓는다
function widen(cells, cols) {
  const wide = new Array(CELLS).fill(null);
  cells.forEach((b, c) => { wide[Math.floor(c / cols) * COLS + (c % cols)] = b; });
  return wide;
}

export class Match {
  constructor(seed, races) {
    const random = new Random(seed);
    this.tick = 0;
    this.spawnAt = FIRST_SPAWN; // 다음에 유닛이 나오는 틱
    this.winner = -1; // 이긴 진영. 아직 안 끝났으면 -1
    this.battle = new Battle();
    this.sides = races.map((race, side) => {
      this.battle.raises[side] = RACES[race].raises;
      return {
        race,
        gold: START_GOLD,
        hp: TOWER_HP, // 탑의 체력. 0이 되면 진다
        walls: new Array(ROWS).fill(WALL_HP), // 길마다 있는 성벽 토막의 체력
        cells: new Array(CELLS).fill(null),
        upgrades: UPGRADES.map(() => 0), // 업그레이드마다 올린 단계
        bombed: false, // 폭탄을 썼는지
        bombing: false, // 다음 틱에 폭탄이 터지는지
        built: 0, // 지은 건물 수. 합성으로 나온 것과 광산은 세지 않는다
        kinds: new Random(random.int(2 ** 31)), // 합성할 때 무엇이 나올지 정한다
      };
    });
    this.chests = new Random(random.int(2 ** 31)); // 골드 상자가 나타날 길을 정한다
    this.chest = -1; // 상자가 놓인 길. 없으면 -1
    this.chestAt = CHEST_FIRST; // 상자가 없으면 다음 것이 나타나는 틱, 있으면 자물쇠가 풀리는 틱
  }

  // 사람과 컴퓨터의 조작은 모두 여기를 거친다. 온라인에서는 이 명령만 주고받으면 된다.
  // 할 수 없는 조작이면 아무것도 바꾸지 않고 false를 돌려준다.
  command(side, action, a, b) {
    if (this.winner >= 0) return false;
    const me = this.sides[side];
    switch (action) {
      case 'build': { // a번 건물을 b칸에 짓는다
        if (UNITS[a]?.race !== me.race || !UNITS[a].building || me.cells[b] !== null) return false;
        const cost = BUILD_COST[UNITS[a].level];
        if (me.gold < cost) return false;
        me.gold -= cost;
        me.built++;
        me.cells[b] = newBuilding(a);
        break;
      }
      case 'move': // a칸과 b칸을 맞바꾼다
        if (!me.cells[a] || me.cells[b] === undefined || a === b) return false;
        [me.cells[a], me.cells[b]] = [me.cells[b], me.cells[a]];
        break;
      case 'merge': // 결과는 a칸에 놓인다. 끌어다 합쳤으면 b칸의 건물부터 재료로 쓴다
        if (!this.canMerge(side, a)) return false;
        this.merge(side, a, b);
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
      case 'upgrade': { // a번 업그레이드를 한 단계 올린다
        const cost = UPGRADE_COST[me.upgrades[a]];
        if (cost === undefined || me.gold < cost) return false;
        me.gold -= cost;
        me.upgrades[a]++;
        break;
      }
      case 'bomb': // 여기서는 쓴다고 적기만 한다. 온라인에서는 전장을 함께 쓰는 사본에도 조작을 해 보기 때문이다
        if (!this.canBomb(side)) return false;
        me.bombed = true;
        me.bombing = true;
        break;
      default:
        return false;
    }
    return true;
  }

  // side의 조작을 미리 해 볼 수 있는 사본. 조작은 자기 진영만 바꾸므로 그 진영만 베끼고, 전장은 함께 쓴다
  trial(side) {
    const sides = [...this.sides];
    sides[side] = { ...copySide(sides[side]), kinds: new Random(sides[side].kinds.state) };
    return Object.create(this, {
      sides: { value: sides },
      battle: { value: Object.create(this.battle, { events: { value: null } }) },
    });
  }

  // 폭탄은 우리 성벽이 뚫렸거나 탑의 체력이 BOMB_HP 아래일 때 한 번만 쓸 수 있다
  canBomb(side) {
    const { bombed, walls, hp } = this.sides[side];
    return !bombed && (walls.some((rest) => rest <= 0) || hp < BOMB_HP);
  }

  // 기지에 있는 같은 건물의 수
  copies(side, kind) {
    return this.sides[side].cells.filter((b) => b?.kind === kind).length;
  }

  canMerge(side, cell) {
    const building = this.sides[side].cells[cell];
    if (!building || building.kind === MINE || UNITS[building.kind].level === 3) return false;
    return this.copies(side, building.kind) >= 3;
  }

  // 이 칸에서 합성할 때 함께 쓰는 재료 둘과, 새 건물에 남을 속성. first칸에 같은 건물이 있으면 그것부터 쓴다
  materials(side, cell, first = cell) {
    const me = this.sides[side];
    const { kind } = me.cells[cell];
    const cells = first !== cell && me.cells[first]?.kind === kind ? [first] : [];
    for (let c = 0; c < CELLS && cells.length < 2; c++) if (c !== cell && c !== first && me.cells[c]?.kind === kind) cells.push(c);
    let gems = me.cells[cell].gems | (ELEMENTS[UNITS[kind].element]?.bit ?? 0);
    for (const c of cells) gems |= me.cells[c].gems;
    return { cells, gems };
  }

  // 한 레벨 위의 건물 가운데 하나가 무작위로 나온다
  merge(side, cell, first) {
    const me = this.sides[side];
    const { cells, gems } = this.materials(side, cell, first);
    const kinds = RACES[me.race].kinds[UNITS[me.cells[cell].kind].level + 1];
    for (const c of cells) me.cells[c] = null;
    me.cells[cell] = newBuilding(kinds[me.kinds.int(kinds.length)], gems);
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
    this.sides.forEach((me, side) => {
      this.battle.arms[side] = this.upgraded(side, 0);
      this.battle.vigor[side] = this.upgraded(side, 1);
      if (me.bombing) this.battle.bomb(side);
      me.bombing = false;
    });
    this.battle.step(this.tick, this.sides.map((me) => me.walls));
    this.sides.forEach((me, side) => this.wreck(me, side));
    this.offerChest();
    if (this.sides.some((me) => me.hp <= 0)) this.winner = this.better();
  }

  // which번 업그레이드가 그 진영의 유닛에게 곱하는 값
  upgraded(side, which) {
    return UPGRADE_POWER[this.sides[side].upgrades[which]];
  }

  // 때가 되면 잠긴 골드 상자를 놓고, 자물쇠가 풀리면 가장 가까이 있는 진영에 골드를 준다
  offerChest() {
    if (this.tick < this.chestAt) return;
    if (this.chest < 0) {
      this.chest = this.chests.int(ROWS);
      this.chestAt = this.tick + CHEST_WAIT;
      return;
    }
    const y = laneY(this.chest);
    const side = this.battle.claim(0, y);
    if (side < 0) return;
    this.sides[side].gold += CHEST_GOLD;
    this.chest = -1;
    this.chestAt = this.tick + CHEST_EVERY;
    this.battle.events?.push({ kind: 'chest', side, x: 0, y });
  }

  // 이번 틱에 받은 피해만큼 성벽과 탑이 무너진다
  wreck(me, side) {
    const { wallHurt, towerHurt, events } = this.battle;
    wallHurt[side].forEach((hurt, row) => {
      if (!hurt || me.walls[row] <= 0) return;
      me.walls[row] = Math.max(0, me.walls[row] - hurt);
      if (!me.walls[row]) events?.push({ kind: 'breach', side, row });
    });
    wallHurt[side].fill(0);
    me.hp -= towerHurt[side] + (this.tick > CRUMBLE_FROM ? TOWER_HP / CRUMBLE_TIME : 0);
    towerHurt[side] = 0;
  }

  // 이기고 있는 진영. 탑의 체력, 남은 성벽, 살아 있는 유닛의 차례로 견준다.
  better() {
    const { sides: [left, right], battle: { counts } } = this;
    const rest = ({ walls }) => walls.reduce((sum, hp) => sum + hp, 0);
    return (left.hp - right.hp || rest(left) - rest(right) || counts[0] - counts[1]) < 0 ? 1 : 0;
  }

  // 줄마다 정해진 길로 유닛을 내보낸다. 앞 열의 건물부터 차례로 나오고, 들어설 자리가 꽉 차면 안에서 기다린다.
  release(side) {
    const { cells } = this.sides[side];
    if (!cells.some((b) => b?.queue)) return;
    const room = this.battle.roomAtEdge(side);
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
    const { tick, spawnAt, winner, battle, sides, chests, chestAt, chest } = this;
    return {
      shape: SAVE_SHAPE,
      names: UNITS.map(({ name }) => name),
      towerHp: TOWER_HP,
      wallHp: WALL_HP,
      edge: EDGE,
      halfDepth: HALF_DEPTH,
      cols: COLS,
      tick,
      spawnAt,
      winner,
      chests: chests.state,
      chestAt,
      chest,
      battle: battle.save(),
      sides: sides.map((me) => ({ ...copySide(me), kinds: me.kinds.state })),
    };
  }

  // 저장한 판을 되살린다. 저장한 뒤에 숫자가 바뀌었으면 남은 판은 지금 숫자로 이어 간다.
  // 모양이 틀리거나, 저장할 때 있던 유닛이 없어졌으면 null
  static restore(saved) {
    try {
      const data = fromPlainArms(fromHands(fromTwoRaces(saved)));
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
      match.chests.state = data.chests;
      match.chestAt = data.chestAt;
      match.chest = data.chest;
      match.battle.load(data.battle, renew, EDGE / data.edge, HALF_DEPTH / data.halfDepth);
      match.sides.forEach((me, side) => {
        const { kinds, ...rest } = copySide(data.sides[side]);
        Object.assign(me, rest);
        me.hp *= TOWER_HP / data.towerHp;
        me.walls = me.walls.map((hp) => hp * (WALL_HP / data.wallHp));
        for (const b of me.cells) if (b) b.kind = renew(b.kind);
        me.cells = widen(me.cells, data.cols);
        me.kinds.state = kinds;
      });
      return match;
    } catch {
      return null;
    }
  }
}

// 업그레이드, 폭탄, 골드 상자가 없던 판의 저장을 지금 모양으로 바꾼다. 첫 상자는 조금 뒤에 나타난다
function fromPlainArms(data) {
  if (data.shape !== 2) return data;
  return {
    ...data,
    shape: 3,
    chests: data.sides[0].kinds,
    chestAt: Math.max(CHEST_FIRST, data.tick + CHEST_EVERY),
    chest: -1,
    sides: data.sides.map((me) => ({ ...me, upgrades: UPGRADES.map(() => 0), bombed: false, bombing: false })),
  };
}

// 무작위로 소환하던 판의 저장을 그다음 판의 모양으로 바꾼다. 보관함에 있던 건물은 지금 값으로 쳐서 골드로 돌려준다.
// 그때는 성벽이 전장의 끝에 있었고 무너지면 졌다. 그 체력은 탑이 이어받고, 새 성벽은 온전하게 선다.
function fromHands(data) {
  if (data.shape !== 1) return data;
  const cost = (kind) => BUILD_COST[UNITS.find(({ name }) => name === data.names[kind]).level];
  const { units } = data.battle;
  return {
    ...data,
    shape: 2,
    names: data.names.map((name) => (name === '성벽' ? '탑' : name)), // 스스로 쏘던 성벽
    towerHp: data.baseHp,
    wallHp: WALL_HP,
    edge: data.wall,
    battle: { ...data.battle, units: { ...units, healedUntil: units.id.map(() => 0) } },
    sides: data.sides.map(({ hand, levels, summons, gold, ...me }) => ({
      ...me,
      gold: gold + hand.reduce((sum, kind) => sum + cost(kind), 0),
      built: summons,
      walls: new Array(ROWS).fill(WALL_HP),
    })),
  };
}

// 2026-12-25 01:06에 올린 두 종족 판의 저장을 그다음 판의 모양으로 바꾼다
function fromTwoRaces(data) {
  if (data.version !== 4185669005) return data;
  const { units } = data.battle;
  const every = (value) => units.id.map((id) => (id ? value : 0));
  return {
    ...data,
    shape: 1,
    names: [...RACES.undead.kinds.flat(), ...RACES.machine.kinds.flat(), RISEN, TOWER].map((kind) => UNITS[kind].name),
    baseHp: 800000,
    wall: 44,
    halfDepth: 15,
    cols: 10,
    battle: { ...data.battle, units: { ...units, haste: every(1), chills: every(0), coldUntil: every(0) } },
    sides: data.sides.map((me) => ({ ...me, cells: me.cells.map((b) => b && { ...b, gems: 0 }) })),
  };
}
