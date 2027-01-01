// 한 판의 진행: 골드, 건물 짓기, 광산, 승패

import { adjacentBuildings, buildingLane, fitsAt, footprintCells, moveTargets, occupants, restoreBoard, spanOf } from './board.js';
import { Battle, PLAIN } from './battle.js';
import {
  BASE_ROWS, BOMB_HP, BUILD_COST, CELLS, CHEST_EVERY, CHEST_FIRST, CHEST_GOLD, CHEST_WAIT, COLS, CRUMBLE_FROM, CRUMBLE_TIME, DUEL_FIELD, EDGE,
  FIRST_SPAWN, LINK_BONUS, MINE, MINERS_PER_MINE, MINER_COST, MINER_PERIOD, MINE_UPGRADES, MINE_YIELD, START_WORKERS, MOST_PAY, RACES, RISEN, ROWS,
  SPAWN_EVERY, COLUMN_DELAY, GOLD_PERIOD, BASE_INCOME, START_GOLD, TOWER, TOWER_HP, GUARDIAN_HP, UNITS, UNITS_PER_GOLD, UPGRADES, UPGRADE_COST,
  UPGRADE_POWER, WALL_HP, sellValue, TIER_COST, requiredTier,
} from './data.js';
import { Random } from './random.js';

const SAVE_SHAPE = 3; // 저장하는 값의 종류가 달라질 때만 올린다. 숫자만 바뀌었으면 하던 판을 이어할 수 있다

const newBuilding = (kind) => ({ kind, queue: 0 });
const copySide = (me) => ({
  ...me, workers: [...me.workers], walls: [...me.walls], upgrades: [...me.upgrades], cells: me.cells.map((b) => b && { ...b }),
});

// 0은 앞(화면 오른쪽, 열 번호 감소), 1은 뒤. 모든 줄이 움직일 수 있을 때만 허용한다.
export function canShiftFormation(cells, direction, b = 0) {
  if ((direction !== 0 && direction !== 1) || b !== 0) return false;
  const step = direction === 0 ? -1 : 1;
  let occupied = false;
  for (let c = 0; c < cells.length; c++) {
    if (!cells[c] || cells[c].kind === MINE) continue;
    if (direction === 0 ? c % COLS === 0 : c % COLS + spanOf(cells[c].kind) >= COLS) return false;
    if (footprintCells(cells[c].kind, c + step).some(t => cells[t]?.kind === MINE)) return false;
    occupied = true;
  }
  return occupied;
}

export class Match {
  constructor(seed, races, field = DUEL_FIELD) {
    const random = new Random(seed);
    this.tick = 0;
    this.round = 0; // 첫 출전 전에는 0, 양쪽이 동시에 출전하면 한 라운드
    this.spawnAt = FIRST_SPAWN; // 다음에 유닛이 나오는 틱
    this.winner = -1; // 이긴 진영. 아직 안 끝났으면 -1
    this.battle = new Battle(field);
    this.seat = 0;
    this.sides = races.map((race, side) => {
      this.battle.raises[side] = RACES[race].raises;
      return {
        race,
        gold: START_GOLD,
        tier: 0, // 첫 등급은 처음부터 건설할 수 있다.
        mineLevel: 0,
        workers: Array(START_WORKERS).fill(0), // 각 광부가 고용된 틱
        guardianHp: GUARDIAN_HP,
        hp: TOWER_HP, // 탑의 체력. 0이 되면 진다
        walls: new Array(ROWS).fill(WALL_HP), // 길마다 있는 성벽 토막의 체력
        cells: new Array(CELLS).fill(null),
        upgrades: UPGRADES.map(() => 0), // 업그레이드마다 올린 단계
        bombed: false, // 폭탄을 썼는지
        bombing: false, // 다음 틱에 폭탄이 터지는지
        built: 0, // 지은 건물 수. 광산은 세지 않는다
        kinds: new Random(random.int(2 ** 31)), // 컴퓨터의 건물 선택에 쓰는 난수
      };
    });
    this.battle.forts = this.sides;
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
        if (!Number.isInteger(a) || UNITS[a]?.race !== me.race || !UNITS[a].building || !fitsAt(occupants(me.cells), a, b)) return false;
        if (requiredTier(a) > me.tier) return false;
        const cost = BUILD_COST[UNITS[a].level];
        if (me.gold < cost) return false;
        me.gold -= cost;
        me.built++;
        me.cells[b] = newBuilding(a);
        break;
      }
      case 'sell': {
        if (!Number.isInteger(a) || a < 0 || a >= CELLS) return false;
        a = occupants(me.cells)[a];
        const building = me.cells[a];
        if (!building || building.kind === MINE || !UNITS[building.kind]?.building) return false;
        me.gold += sellValue(building.kind);
        me.cells[a] = null; // 출전 대기분만 취소하고 전장에 있는 유닛은 유지한다.
        me.built = Math.max(0, me.built - 1);
        break;
      }
      case 'move': {
        const move = moveTargets(me.cells, occupants(me.cells), a, b);
        if (!move) return false;
        const { from, to } = move;
        [me.cells[from], me.cells[to]] = [me.cells[to], me.cells[from]];
        break;
      }
      case 'shift': {
        if (!Number.isInteger(side) || !me || !canShiftFormation(me.cells, a, b)) return false;
        // 이동 방향의 끝부터 옮겨 이웃 건물을 덮어쓰지 않는다. 출전 중인 대열과 대기 수는 그대로 둔다.
        const step = a === 0 ? -1 : 1;
        for (let c = a === 0 ? 0 : CELLS - 1; c >= 0 && c < CELLS; c -= step) {
          if (!me.cells[c] || me.cells[c].kind === MINE) continue;
          me.cells[c + step] = me.cells[c];
          me.cells[c] = null;
        }
        break;
      }
      case 'tier': {
        const cost = TIER_COST[me.tier];
        if (cost === undefined || me.gold < cost) return false;
        me.gold -= cost;
        me.tier++;
        break;
      }
      case 'deepen': {
        const cost = MINE_UPGRADES[me.mineLevel];
        if (cost === undefined || me.gold < cost) return false;
        me.gold -= cost;
        me.mineLevel++;
        break;
      }
      case 'hire':
        if (me.workers.length >= MINERS_PER_MINE || me.gold < MINER_COST) return false;
        me.gold -= MINER_COST;
        me.workers.push(this.tick);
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

  // 기존의 최대 연결 보너스(+40%)는 큰 건물에도 동일하다.
  neighbors(side, cell, kind, at) {
    const { cells } = this.sides[side];
    at ??= occupants(cells);
    if (kind === undefined && at[cell] >= 0) cell = at[cell];
    return Math.min(4, adjacentBuildings(cells, at, cell, kind ?? cells[cell]?.kind).size);
  }

  // 이 칸의 건물에서 나오는 유닛이 더 받는 힘
  power(side, cell) {
    const { race } = this.sides[side];
    if (RACES[race].tide) {
      const cells = this.sides[side].cells;
      const lane = buildingLane(cell, cells[cell]?.kind);
      const role = UNITS[cells[cell]?.kind]?.role;
      if (role) for (let c = 0; c < cells.length; c++) {
        const other = UNITS[cells[c]?.kind]?.role;
        if (other && other !== role && buildingLane(c, cells[c].kind) === lane) return { ...PLAIN, tide: true };
      }
    }
    if (RACES[race].links) {
      const link = 1 + LINK_BONUS * this.neighbors(side, cell);
      return { ...PLAIN, hp: link, atk: link };
    }
    return { ...PLAIN, ...RACES[race].bonus };
  }

  // 유닛이 나올 때 버는 골드. 왕국군은 전장에 살아 있는 유닛만큼 더 번다.
  musterBonus(side) {
    const { pays } = RACES[this.sides[side].race];
    return (pays ? Math.min(MOST_PAY, Math.floor(this.battle.counts[side] / UNITS_PER_GOLD)) : 0);
  }

  get turnTicks() { return SPAWN_EVERY; }
  get waveAge() { return this.round ? this.tick - (this.spawnAt - this.turnTicks) : -1; }

  advanceRound() {
    this.round++;
    this.spawnAt += this.turnTicks;
  }

  // 출전 대열을 확정한다. 이후 옮긴 건물은 다음 출전부터 새 자리에서 나온다.
  muster(side) {
    const me = this.sides[side];
    me.gold += this.musterBonus(side);
    me.cells.forEach((b, c) => {
      if (!b || b.kind === MINE) return;
      b.queue = UNITS[b.kind].squadSize;
      b.launchCell = c;
    });
  }

  startWave() {
    this.advanceRound();
    for (let side = 0; side < 2; side++) this.muster(side);
  }

  collectIncome(side) {
    const me = this.sides[side];
    if (this.tick % GOLD_PERIOD === 0) me.gold += BASE_INCOME;
    for (const hired of me.workers) {
      if ((this.tick - hired) % MINER_PERIOD === 0) me.gold += MINE_YIELD[me.mineLevel];
    }
  }

  step() {
    if (this.winner >= 0) return;
    this.tick++;
    this.battle.beginTick(this.tick);
    if (this.tick >= this.spawnAt) this.startWave();
    for (let side = 0; side < 2; side++) {
      this.collectIncome(side);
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
    if (this.tick >= CRUMBLE_FROM + CRUMBLE_TIME || this.sides.some((me) => me.hp <= 0)) this.winner = this.better();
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
    const y = this.battle.field.laneY(this.chest);
    const side = this.battle.claim(0, y);
    if (side < 0) return;
    this.sides[side].gold += CHEST_GOLD;
    this.chest = -1;
    this.chestAt = this.tick + CHEST_EVERY;
    this.battle.events?.push({ kind: 'chest', side, x: 0, y });
  }

  // 이번 틱에 받은 피해만큼 성벽과 탑이 무너진다
  wreck(me, side) {
    const { wallHurt, towerHurt, guardianHurt, guardianPosts, events } = this.battle;
    // 수호자가 쓰러진 틱까지 보호한다. 초과 피해는 탑으로 넘어가지 않는다.
    const protectedNow = me.guardianHp > 0;
    if (protectedNow) {
      towerHurt[side] = 0;
      me.guardianHp = Math.max(0, me.guardianHp - guardianHurt[side]);
      if (!me.guardianHp) events?.push({ kind: 'guardianDown', side, ...guardianPosts[side] });
    }
    guardianHurt[side] = 0;
    this.battle.damageLog?.wreck(side, me, wallHurt[side], towerHurt[side]);
    wallHurt[side].forEach((hurt, row) => {
      if (!hurt || me.walls[row] <= 0) return;
      me.walls[row] = Math.max(0, me.walls[row] - hurt);
      if (!me.walls[row]) events?.push({ kind: 'breach', side, row });
    });
    wallHurt[side].fill(0);
    if (!protectedNow) me.hp -= towerHurt[side] + (this.tick > CRUMBLE_FROM ? TOWER_HP / CRUMBLE_TIME : 0);
    towerHurt[side] = 0;
  }

  // 이기고 있는 진영. 탑의 체력, 남은 성벽, 살아 있는 유닛의 차례로 견준다.
  better() {
    const { sides: [left, right], battle: { counts } } = this;
    const rest = ({ walls }) => walls.reduce((sum, hp) => sum + hp, 0);
    return (left.hp - right.hp || left.guardianHp - right.guardianHp || rest(left) - rest(right) || counts[0] - counts[1]) < 0 ? 1 : 0;
  }

  // 줄마다 정해진 길로 유닛을 내보낸다. 앞 열의 건물부터 차례로 나오고, 들어설 자리가 꽉 차면 안에서 기다린다.
  release(side, elapsed = this.waveAge) {
    const { cells } = this.sides[side];
    let room;
    for (let c = 0; c < cells.length; c++) {
      const b = cells[c];
      if (!b?.queue) continue;
      const slot = b.launchCell ?? c;
      if (elapsed < (slot % COLS) * COLUMN_DELAY) continue;
      room ??= this.battle.roomAtEdge(side);
      const row = buildingLane(slot, b.kind);
      if (room[row] <= 0) continue;
      const area = this.battle.enter(b.kind, side, row, b.queue, this.power(side, c), this.seat);
      if (!area) continue;
      room[row] -= area;
      b.queue--;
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
      halfDepth: battle.field.halfDepth,
      cols: COLS,
      baseRows: BASE_ROWS,
      tick,
      round: this.round,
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
  static restore(saved, field = DUEL_FIELD) {
    try {
      const data = fromPlainArms(fromHands(updateRoster(fromTwoRaces(saved))));
      const rows = data.baseRows ?? ROWS;
      if (data.shape !== SAVE_SHAPE || !Number.isInteger(data.cols) || data.cols <= 0 || data.cols > COLS
        || (rows !== ROWS && rows !== BASE_ROWS)) return null;
      if (data.sides.some(({ cells }) => cells.length !== rows * data.cols)) return null;
      if (data.sides.some(({ guardianHp }) => guardianHp !== undefined &&
          (!Number.isFinite(guardianHp) || guardianHp < 0 || guardianHp > GUARDIAN_HP))) return null;
      if (data.sides.some(({ tier }) => tier !== undefined && (!Number.isInteger(tier) || tier < 0 || tier > TIER_COST.length))) return null;
      if (data.sides.some(({ workers, mineLevel }) => !Number.isInteger(mineLevel) || !MINE_YIELD[mineLevel]
        || workers.length > MINERS_PER_MINE || workers.some((t) => !Number.isInteger(t) || t < 0 || t > data.tick))) return null;
      const now = data.names.map((name) => UNITS.findIndex((unit) => unit.name === name));
      const renew = (kind) => {
        if (kind !== MINE && !UNITS[now[kind]]) throw new Error(`없는 유닛: ${data.names[kind]}`);
        return kind === MINE ? MINE : now[kind];
      };
      // 삼각 전장도 자기 전투 객체로 복원해 세 기지와 투사체를 함께 이어간다.
      const match = new this(0, data.sides.map((me) => me.race), field);
      match.tick = data.tick;
      match.spawnAt = data.spawnAt;
      // 라운드 저장 이전에는 팀전도 모든 기지가 20초 간격으로 함께 출전했다.
      match.round = data.round ?? Math.max(0, Math.round((data.spawnAt - FIRST_SPAWN) / SPAWN_EVERY));
      if (!Number.isSafeInteger(match.round) || match.round < 0) return null;
      match.winner = data.winner;
      match.chests.state = data.chests;
      match.chestAt = data.chestAt;
      match.chest = data.chest;
      match.battle.load({ ...data.battle, tick: data.tick }, renew, EDGE / data.edge, match.battle.field.halfDepth / data.halfDepth);
      match.sides.forEach((me, side) => {
        const { kinds, ...rest } = copySide(data.sides[side]);
        Object.assign(me, rest);
        me.hp *= TOWER_HP / data.towerHp;
        // 이전 판에서 이미 공격받은 성에는 새 보호막을 씌우지 않는다.
        if (rest.guardianHp === undefined) me.guardianHp = me.hp < TOWER_HP ? 0 : GUARDIAN_HP;
        me.walls = me.walls.map((hp) => hp * (WALL_HP / data.wallHp));
        for (const b of me.cells) {
          if (!b) continue;
          if (b.launchCell != null && (!Number.isInteger(b.launchCell) || b.launchCell < 0 || b.launchCell >= rows * data.cols)) throw new Error('잘못된 출전 위치');
          b.kind = renew(b.kind);
          b.queue = Math.min(b.queue ?? 0, UNITS[b.kind].squadSize);
        }
        // 이전 판에서는 이미 보유한 최고 등급까지 열어 둔다.
        if (rest.tier === undefined) {
          me.tier = me.cells.reduce((tier, b) => b ? Math.max(tier, requiredTier(b.kind)) : tier, 0);
        }
        restoreBoard(me, data.cols, rows);
        me.kinds.state = kinds;
      });
      return match;
    } catch {
      return null;
    }
  }
}

// 이전 저장의 유닛 번호는 유지하고 같은 등급의 새 이름으로 연결한다.
function updateRoster(data) {
  const replacements = {
    흡혈귀: '망령', 뼈용: '죽음의 기사', '강철 거인': '전차', '비행 전함': '타이탄', 투석기: '마법사', '그리핀 기사': '성기사',
    불씨: '새싹병', 눈송이: '가시꽃', 돌멩이: '껍질목', 산들바람: '꿀꽃',
    '불꽃 정령': '포자버섯', '서리 늑대': '덩굴손', 새싹지기: '떡갈수호자',
    '용암 골렘': '식충화', '얼음 수정': '연꽃무녀', '폭풍 정령': '연꽃무녀', 불사조: '세계수', '고대 나무': '세계수',
  };
  return {
    ...data,
    names: data.names.map((name) => replacements[name] ?? name),
    sides: data.sides.map((side) => ({
      ...side, race: side.race === 'spirit' ? 'plant' : side.race,
      mineLevel: side.mineLevel ?? 0,
      workers: side.workers ?? Array(Math.min(MINERS_PER_MINE, Math.max(START_WORKERS,
        side.cells.reduce((n, b) => n + (b?.kind === MINE ? b.miners : 0), 0)))).fill(0),
      cells: side.cells.map((b) => b && b.kind !== MINE ? { kind: b.kind, queue: b.queue, launchCell: b.launchCell } : null),
    })),
  };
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
    names: ['해골병사','해골궁수','좀비','흡혈박쥐','구울','주술사','해골 방패병','망령','누더기 골렘','흡혈귀','죽음의 기사','뼈용','톱니병','볼트 사수','방패 로봇','정찰 드론','톱날 로봇','박격포차','증기 보행병','전격 로봇','전차','강철 거인','타이탄','비행 전함','일어난 해골병','탑'],
    baseHp: 800000,
    wall: 44,
    halfDepth: 15,
    cols: 10,
    battle: { ...data.battle, units: { ...units, haste: every(1), chills: every(0), coldUntil: every(0) } },
  };
}
