// 유닛의 이동과 전투.
// 같은 틱에 같은 명령을 넣으면 어느 컴퓨터에서나 똑같은 결과가 나와야 한다.
// 그래서 rules 폴더에서는 Math.random, 시계, 삼각함수를 쓰지 않는다.

import { matchupBonus } from './matchups.js';
import { beginCast, copyShot, landCast } from './casters.js';
import { brawlerAttack, BRAWLERS } from './brawlers.js';
import { shooterAttack, SHOOTERS } from './shooters.js';
import { supportGuard, supportHeal } from './support.js';
import {
  BASIC_SHOOTER_ELITE_DAMAGE, BOMB_PAST, CELLS, CHEST_REACH, CHILL_SPEED, CHILL_TICKS, EDGE, FLYER_SIEGE, GUARDIAN_ATTACK, DUEL_FIELD, HALF_DEPTH, HEAL_EVERY, HEAL_RANGE,
  RISEN, RISEN_TICKS, RISE_EVERY, ROWS, SHOT_SPEED, SIEGE_RANGE, SIEGE_SHARE, TICK_RATE, TOWER, TOWER_RADIUS,
  TEAM_TURN_TICKS, TOWER_X, UNIT_LIFETIME, UNITS, WALK, WALL, WALL_ATTACK, WALL_THICK,
} from './data.js';

// 팀전에서 양쪽 기지가 매 차례 가득 차도 이전 대열의 후열까지 살아 있을 수 있다.
const overlappingWaves = Math.ceil(UNIT_LIFETIME / TEAM_TURN_TICKS) + 1;
export const MAX_UNITS = 2 * CELLS * Math.max(...UNITS.map(u => u.squadSize)) * overlappingWaves;
// 유닛이 건물에서 더 받는 힘: 체력, 공격력, 빠르기에 곱하는 값과 맞은 적을 느리게 하는지
export const PLAIN = { hp: 1, atk: 1, haste: 1, chill: false };
const RANK_WIDTH = 1.35; // 같은 편은 무기와 날개를 펼칠 여유를 둔다.
const RANK_DEPTH = 1.85; // 비스듬히 내려다보는 화면에서 뒷줄의 동작까지 보이게 한다.
const FORMATION_DISTANCE = 22; // 교전 직전부터 무기를 휘두를 간격을 확보한다.
const LOCAL_SIGHT = 11; // 먼저 가까운 적부터 찾고, 야전에서는 다섯 길 전체로 탐색을 넓힌다.
export const SPLASH_SHARE = 0.6; // 범위 공격에 휘말린 적이 받는 피해 비율
const MIN_DAMAGE = 0.25; // 방어력이 아무리 높아도 이 비율만큼은 다친다
const SPREAD = 0.25; // 나아가는 동안 한산한 쪽으로 비켜 가는 정도. 크면 줄을 고르는 뜻이 흐려진다
const FLANK_RESPONSE = 0.18; // 매 틱 원하는 우회 방향으로 남은 차이의 18%만큼 선회
const SETTLE_STEP = 0.1; // 한 틱 이동 거리의 제곱이 이보다 작을 때만 아군 사이의 떨림을 줄인다.
const GATE_DEPTH = 3; // 전장의 끝에서 이만큼까지가 비어야 다음 유닛이 나온다
const NARROWS = 3.5; // 성벽에서 이만큼 떨어진 곳부터 성문이나 뚫린 자리로 모여든다
const NO_WALLS = [0, 1].map(() => new Array(ROWS).fill(0)); // 싸움만 따로 시험할 때

// 가까운 유닛을 빨리 찾으려고 전장을 나눈 모눈
export const BOX = 1.5;
export const BOXES_X = Math.ceil((2 * EDGE) / BOX);
export const BOXES_Y = Math.ceil((2 * HALF_DEPTH) / BOX);
export const boxX = (x) => Math.min(BOXES_X - 1, Math.max(0, Math.floor((x + EDGE) / BOX)));
export const boxY = (y) => Math.min(BOXES_Y - 1, Math.max(0, Math.floor((y + HALF_DEPTH) / BOX)));

// 안쪽 반복문에서 자주 읽는 값은 배열로 따로 둔다
export const RADIUS = Float32Array.from(UNITS, (unit) => unit.radius);
export const FLYING = Uint8Array.from(UNITS, (unit) => (unit.flying ? 1 : 0));
export const MAX_RADIUS = Math.max(...RADIUS);
const COMBAT_RADIUS = Float32Array.from(UNITS, unit => unit.combatRadius);
const MAX_COMBAT_RADIUS = Math.max(...COMBAT_RADIUS);
export const BLINK_OFFSETS = [[1, 0], [0.71, 0.71], [0, 1], [0, -1], [0.71, -0.71], [-1, 0]];

const unitLifetime = type => type === RISEN ? RISEN_TICKS : UNIT_LIFETIME;

// 저장할 유닛의 값. 지난 위치와 공격한 때처럼 화면에만 쓰는 값은 뺀다.
const TACTICS = ['stealthAt', 'hitNo', 'moveUntil', 'moveReady', 'airborne', 'landUntil', 'tide', 'flank'];
const SAVED = [
  ...TACTICS,
  'id', 'type', 'side', 'x', 'y', 'hp', 'maxHp', 'boost', 'haste', 'chills', 'coldUntil', 'healedUntil', 'cool', 'target',
  'targetId', 'expires',
];

export class Battle {
  constructor(field = DUEL_FIELD) {
    this.field = field;
    this.boxesY = Math.ceil(2 * field.halfDepth / BOX);
    this.boxY = field === DUEL_FIELD ? boxY : y => Math.min(this.boxesY - 1, Math.max(0, Math.floor((y + field.halfDepth) / BOX)));
    const floats = () => new Float32Array(MAX_UNITS);
    const ints = () => new Int32Array(MAX_UNITS);

    this.tick = 0; // 마지막으로 시작한 전투 틱
    this.top = 0; // 지금까지 쓴 자리의 끝
    this.free = []; // 유닛이 죽어서 빈 자리
    this.nextId = 1;
    this.counts = [0, 0]; // 진영마다 살아 있는 유닛 수

    this.id = ints(); // 0이면 빈 자리
    this.type = new Uint8Array(MAX_UNITS);
    this.side = new Uint8Array(MAX_UNITS);
    this.stealthAt = ints(); // 암살자가 다시 숨는 틱
    this.concealedFrom = new Uint8Array(MAX_UNITS); // 보이지 않는 진영마다 1비트
    this.scouts = [[], [], []];
    this.airborne = new Uint8Array(MAX_UNITS); // 지금 공중에 떠 있는지
    this.landUntil = ints(); // 교전이 끝난 뒤 이 틱에 다시 이륙한다
    this.tide = new Uint8Array(MAX_UNITS); // 첫 피해를 줄이는 밀물 보호막
    this.x = floats();
    this.y = floats();
    this.oldX = floats(); // 지난 틱의 위치. 화면에서 부드럽게 이어 그릴 때 쓴다.
    this.oldY = floats();
    this.newX = floats();
    this.newY = floats();
    this.hp = floats();
    this.maxHp = floats();
    this.boost = floats(); // 공격력에 곱하는 값
    this.haste = floats(); // 걸음과 공격의 빠르기에 곱하는 값
    this.chills = new Uint8Array(MAX_UNITS); // 맞은 적을 느리게 하는지
    this.coldUntil = ints(); // 이 틱까지 느려진다
    this.hurt = floats(); // 이번 틱에 받은 피해
    this.mend = floats(); // 이번 틱에 되찾을 체력
    this.healedUntil = ints(); // 이 틱까지는 다시 치료받지 못한다
    this.chilled = new Uint8Array(MAX_UNITS); // 이번 틱에 얼음에 맞았는지
    this.hitNo = ints(); // 유닛을 공격한 횟수
    this.moveUntil = ints(); // 돌진 또는 후퇴 종료 시각
    this.moveReady = ints(); // 다음 기동 가능 시각
    this.flank = floats(); // 진행 축에 수직인 우회 방향과 세기
    this.cool = ints(); // 다음 공격까지 남은 틱
    this.target = ints(); // 노리는 적의 자리. 없으면 -1
    this.targetId = ints();
    this.expires = ints(); // 이 틱이 시작될 때 사망한다
    this.struckAt = ints(); // 마지막으로 공격한 틱
    this.hurtDirectionX = floats(); // 피격 연출 전용. 한 틱의 피해 방향을 합산하고 settle에서 정규화한다.
    this.hurtDirectionY = floats();
    this.hurtAt = ints(); // 마지막으로 맞은 틱
    this.struckBy = ints(); // 마지막으로 때린 유닛의 종류. 사건에 적을 뿐 계산에는 쓰지 않는다

    this.shots = []; // 날아가고 있는 공격
    this.wallHurt = [0, 1].map(() => new Array(ROWS).fill(0)); // 이번 틱에 성벽 토막마다 받은 피해
    this.forts = null; // 실제 대전에서만 진영당 한 마리의 수호자를 둔다.
    this.guardianPosts = [-1, 1].map(sign => ({ x: sign * (TOWER_X - 24), y: 0, radius: 3.4 }));
    this.guardianHurt = [0, 0];
    this.towerHurt = [0, 0]; // 이번 틱에 탑이 받은 피해
    this.guarded = true; // 성벽과 탑이 쏘는지. 싸움만 따로 시험할 때 끈다.
    this.raises = [false, false]; // 쓰러진 적을 해골병으로 일으키는 진영인지
    this.fallen = [0, 0];
    this.arms = [1, 1]; // 진영마다 업그레이드가 공격력에 곱하는 값
    this.vigor = [1, 1]; // 진영마다 업그레이드가 체력에 곱하는 값. 체력을 늘리는 대신 받는 피해를 이것으로 나눈다

    const boxes = BOXES_X * this.boxesY;
    this.start = [new Int32Array(boxes + 1), new Int32Array(boxes + 1)];
    this.items = [ints(), ints()];
    this.cursor = new Int32Array(boxes + 1);
    this.edge = [0, 0]; // 진영마다 가장 앞에 나간 유닛의 x

    this.damageLog = null; // Story를 쓰는 판에서만 통계를 모은다. 전투 계산에는 쓰지 않는다.
    this.events = null; // 배열을 넣어 두면 화면 효과에 쓸 사건을 모은다
  }

  spawn(type, side, x, y, power = PLAIN, expires = 0) {
    if (!this.free.length && this.top >= MAX_UNITS) return -1;
    const i = this.free.length ? this.free.pop() : this.top++;
    this.id[i] = this.nextId++;
    this.type[i] = type;
    this.stealthAt[i] = 0;
    this.concealedFrom[i] = UNITS[type].assassin ? ((1 << this.counts.length) - 1) ^ (1 << side) : 0;
    this.airborne[i] = FLYING[type];
    this.landUntil[i] = 0;
    this.tide[i] = power.tide ? 1 : 0;
    this.side[i] = side;
    this.x[i] = this.oldX[i] = x;
    this.y[i] = this.oldY[i] = y;
    this.hp[i] = this.maxHp[i] = UNITS[type].hp * power.hp;
    this.boost[i] = power.atk;
    this.haste[i] = power.haste;
    this.chills[i] = power.chill ? 1 : 0;
    this.hurt[i] = this.mend[i] = 0;
    this.hurtDirectionX[i] = this.hurtDirectionY[i] = 0;
    this.chilled[i] = 0;
    this.coldUntil[i] = 0;
    this.healedUntil[i] = 0;
    this.hitNo[i] = this.moveUntil[i] = this.moveReady[i] = 0;
    this.flank[i] = 0;
    this.cool[i] = 0;
    this.target[i] = -1;
    this.targetId[i] = 0;
    this.expires[i] = expires || this.tick + unitLifetime(type);
    this.struckAt[i] = this.hurtAt[i] = -1000;
    this.counts[side]++;
    this.damageLog?.field(side, type);
    return i;
  }

  // 전장의 끝에서 길마다 비어 있는 넓이
  roomAtEdge(side) {
    const room = new Array(ROWS).fill(GATE_DEPTH * this.field.laneWidth);
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i] || this.side[i] !== side || (side === 0 ? this.x[i] : -this.x[i]) > GATE_DEPTH - EDGE) continue;
      const r = RADIUS[this.type[i]];
      room[this.field.rowAt(this.y[i])] -= 4 * r * r;
    }
    return room;
  }

  // 한 건물의 병력은 길 가운데에서 좌우로 번갈아 퍼지며 입장한다.
  enter(type, side, row, remaining, power, seat = 0) {
    const r = RADIUS[type];
    const total = UNITS[type].squadSize;
    const order = total - remaining;
    const x = EDGE - r - 0.1;
    const { members, laneWidth, gateHalf, laneY } = this.field;
    let y = laneY(row);
    if (members === 1) {
      const offset = Math.ceil(order / 2) * (order % 2 ? -1 : 1);
      y += offset * Math.min(laneWidth / total, 2 * r + 0.22);
    } else {
      // 같은 줄에서도 각 기지가 성문의 서로 다른 구간을 쓴다. 연속 출전은 좌우로 벌린다.
      const track = 2 * gateHalf / members;
      const mid = Math.floor(total / 2);
      const offset = (order * (mid + 1) + mid) % total - mid;
      const spacing = Math.min(2 * r + 0.22, (track - 2 * r) / Math.max(1, total - 1));
      y += track * (seat - (members - 1) / 2) + offset * spacing;
    }
    if (this.spawn(type, side, side === 0 ? -x : x, y, power) < 0) return 0;
    return 4 * r * r;
  }

  remove(i) {
    this.id[i] = 0;
    this.concealedFrom[i] = 0;
    this.counts[this.side[i]]--;
    this.free.push(i);
  }

  // 출전 보너스, 폭탄, 표적 선택보다 먼저 처리한다. 팀원은 같은 전투 시계를 쓴다.
  beginTick(tick) {
    if (this.tick === tick) return;
    this.tick = tick;
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i] || tick < this.expires[i]) continue;
      // 수명이 끝난 유닛은 전사 연출과 출전 집계에만 포함하고 처치·부활에는 넣지 않는다.
      this.events?.push({ kind: 'die', slot: i, type: this.type[i], side: this.side[i],
        x: this.x[i], y: this.y[i], killerSide: -1, expired: true });
      this.remove(i);
    }
  }

  // 모든 유닛이 이번 틱이 시작할 때의 위치를 보고 움직인다. 피해도 마지막에 한꺼번에 준다.
  // 그래서 먼저 계산되는 유닛이 유리해지지 않는다. walls는 진영마다 성벽 토막들의 체력이다.
  step(tick, walls = NO_WALLS) {
    this.beginTick(tick); // 전투를 단독으로 실행할 때도 같은 시계를 쓴다
    this.walls = walls;
    this.fillGrid();
    // 순간이동을 먼저 끝낸 뒤 모두가 같은 위치에서 표적을 고른다.
    // 암살자는 지상 사수만 노리므로 한 암살자의 이동이 다른 암살자의 표적을 바꾸지 않는다.
    let blinked = false;
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      if (UNITS[this.type[i]].landing) this.updateFlight(i, tick);
      if (this.cool[i] > 0 && !(this.coldUntil[i] > tick && tick % 3 === 0)) this.cool[i]--;
      if (this.cool[i] || !UNITS[this.type[i]].assassin || this.moveReady[i] > tick) continue;
      if (this.blink(i, tick)) blinked = true;
    }
    if (blinked) this.fillGrid();
    for (let i = 0; i < this.top; i++) {
      if (this.id[i]) this.act(i, tick);
    }
    if (this.guarded) {
      this.guardWalls(tick);
      this.guardTowers(tick);
      this.guardGates(tick);
    }
    this.landShots(tick);
    [this.oldX, this.x, this.newX] = [this.x, this.newX, this.oldX];
    [this.oldY, this.y, this.newY] = [this.y, this.newY, this.oldY];
    this.settle(tick);
  }

  // 비룡끼리 마주쳐도 양쪽이 함께 지상전에 들어간다. 공중에 고정된
  // 적은 착지할 이유가 되지 않는다. 공성 직전에도 같은 착지 시간을 적용한다.
  land(i, tick) {
    this.airborne[i] = 0;
    this.landUntil[i] = tick + 2 * TICK_RATE;
  }

  updateFlight(i, tick) {
    const side = this.side[i], x = this.x[i], y = this.y[i];
    let t = this.nearestEnemy(side, x, y, 5);
    if (t >= 0 && this.airborne[t] && !UNITS[this.type[t]].landing) {
      t = this.nearestEnemy(side, x, y, 5, false);
    }
    if (t >= 0 && this.gap(i, t) <= 2) this.land(i, tick);
    else if (tick >= this.landUntil[i]) this.airborne[i] = 1;
  }

  fillGrid() {
    const { x, y, id, side, start, items, cursor, top } = this;
    start[0].fill(0);
    start[1].fill(0);
    this.edge[0] = -Infinity;
    this.edge[1] = Infinity;
    for (let i = 0; i < top; i++) {
      if (!id[i]) continue;
      const s = side[i];
      start[s][this.boxY(y[i]) * BOXES_X + boxX(x[i]) + 1]++;
      if (s === 0 ? x[i] > this.edge[0] : x[i] < this.edge[1]) this.edge[s] = x[i];
    }
    for (let s = 0; s < 2; s++) {
      const from = start[s];
      for (let b = 1; b < from.length; b++) from[b] += from[b - 1];
      cursor.set(from);
      for (let i = 0; i < top; i++) {
        if (id[i] && side[i] === s) items[s][cursor[this.boxY(y[i]) * BOXES_X + boxX(x[i])]++] = i;
      }
    }
    this.updateStealth();
  }

  // 같은 틱에는 모두 같은 시야를 사용한다. 팀끼리는 시야를 공유하고 삼각 전장은 따로 계산한다.
  updateStealth() {
    const { id, side, type, x, y, scouts, top, concealedFrom, airborne } = this;
    for (const list of scouts) list.length = 0;
    for (let i = 0; i < top; i++) {
      if (id[i] && airborne[i] && UNITS[type[i]].detection) scouts[side[i]].push(i);
    }
    for (let i = 0; i < top; i++) {
      if (!id[i] || !UNITS[type[i]].assassin) continue;
      concealedFrom[i] = 0;
      if (this.tick < this.stealthAt[i]) continue;
      for (let s = 0; s < this.counts.length; s++) {
        if (s === side[i]) continue;
        concealedFrom[i] |= 1 << s;
        for (const j of scouts[s]) {
          if ((x[j] - x[i]) ** 2 + (y[j] - y[i]) ** 2 <= UNITS[type[j]].detection ** 2) {
            concealedFrom[i] &= ~(1 << s);
            break;
          }
        }
      }
    }
  }

  isHidden(i, viewer) {
    return (this.concealedFrom[i] & (1 << viewer)) !== 0;
  }

  // 두 유닛 몸 사이의 빈 거리
  gap(i, j) {
    const dx = this.x[j] - this.x[i];
    const dy = this.y[j] - this.y[i];
    return Math.sqrt(dx * dx + dy * dy) - RADIUS[this.type[i]] - RADIUS[this.type[j]];
  }

  // 근접전은 두 모델의 가장자리에서 타격한다. 사격과 스킬은 원래의 사거리를 유지한다.
  attackGap(i, j) {
    if (UNITS[this.type[i]].shot) return this.gap(i, j);
    const dx = this.x[j] - this.x[i], dy = this.y[j] - this.y[i];
    return Math.sqrt(dx * dx + dy * dy) - COMBAT_RADIUS[this.type[i]] - COMBAT_RADIUS[this.type[j]];
  }

  // 상대의 탑까지 빈 거리
  towerGap(i) {
    const dx = (this.side[i] === 0 ? TOWER_X : -TOWER_X) - this.x[i];
    return Math.sqrt(dx * dx + this.y[i] * this.y[i]) - RADIUS[this.type[i]] - TOWER_RADIUS;
  }

  // (px, py)에서 가까운 칸부터 고리 모양으로 넓혀 가며 가장 가까운 적을 찾는다. 없으면 -1
  nearestEnemy(side, px, py, sight, canHitAir = true, except = -1, ambush = false, airOnly = false) {
    const { x, y } = this;
    const foe = 1 - side;
    const ahead = foe === 1 ? this.edge[1] - px : px - this.edge[0];
    if (!this.counts[foe] || ahead > sight) return -1;

    const start = this.start[foe];
    const items = this.items[foe];
    const cx = boxX(px);
    const cy = this.boxY(py);
    const rings = Math.ceil(sight / BOX);
    let best = -1;
    let bestD = sight * sight;
    for (let r = 0; r <= rings; r++) {
      const near = (r - 1) * BOX; // 이 고리에서 있을 수 있는 가장 가까운 거리
      if (best >= 0 && near > 0 && near * near > bestD) break;
      for (let by = Math.max(0, cy - r); by <= Math.min(this.boxesY - 1, cy + r); by++) {
        const step = r === 0 || by === cy - r || by === cy + r ? 1 : 2 * r;
        for (let bx = cx - r; bx <= cx + r; bx += step) {
          if (bx < 0 || bx >= BOXES_X) continue;
          const box = by * BOXES_X + bx;
          for (let k = start[box]; k < start[box + 1]; k++) {
            const j = items[k];
            if (j === except || this.isHidden(j, side) || (airOnly ? !this.airborne[j] : !canHitAir && this.airborne[j])) continue;
            const dx = x[j] - px;
            const dy = y[j] - py;
            if (ambush && !UNITS[this.type[j]].shot) continue;
            const d = dx * dx + dy * dy;
            if (d < bestD || (d === bestD && (best < 0 || j < best))) {
              if (ambush && !this.blinkClear(px, py, x[j], y[j], 0)) continue;
              bestD = d;
              best = j;
            }
          }
        }
      }
    }
    return best;
  }

  // 출발점과 도착점 사이에서 실제로 통과하는 성벽 구간을 검사한다.
  // 대각선으로 뛰면서 다른 줄에 뚫린 틈을 이용해 멀쩡한 벽을 넘을 수 없다.
  blinkClear(px, py, tx, ty, radius) {
    if (Math.max(Math.abs(px), Math.abs(tx)) < WALL - WALL_THICK - radius) return true;
    const side = px < 0 ? 0 : 1;
    const wallX = side ? WALL : -WALL;
    const half = WALL_THICK + radius - 0.00001; // Float32로 반올림한 벽 접촉 위치를 허용한다
    if (Math.max(px, tx) <= wallX - half || Math.min(px, tx) >= wallX + half) return true;
    const dx = tx - px;
    const a = dx ? (wallX - half - px) / dx : 0;
    const b = dx ? (wallX + half - px) / dx : 1;
    const y0 = py + (ty - py) * Math.max(0, Math.min(a, b));
    const y1 = py + (ty - py) * Math.min(1, Math.max(a, b));
    const last = this.field.rowAt(Math.max(y0, y1) + radius);
    for (let row = this.field.rowAt(Math.min(y0, y1) - radius); row <= last; row++) {
      if (this.walls[side][row] > 0) return false;
    }
    return true;
  }

  blink(i, tick) {
    const { x, y, type } = this;
    const unit = UNITS[type[i]], side = this.side[i];
    const fromX = x[i], fromY = y[i];
    const t = this.nearestEnemy(side, fromX, fromY, unit.trait.blink, false, -1, true);
    if (t < 0) return false;
    if (this.gap(i, t) <= unit.range) {
      this.target[i] = t;
      this.targetId[i] = this.id[t];
      return false;
    }
    // 여러 명이 한 점에 겹치지 않도록 적의 뒤와 양옆을 번갈아 노린다.
    const r = unit.radius;
    const reach = r + RADIUS[type[t]] + 0.12;
    for (let k = 0; k < BLINK_OFFSETS.length; k++) {
      const [dx, dy] = BLINK_OFFSETS[(this.id[i] + k) % BLINK_OFFSETS.length];
      const tx = x[t] + (side ? -dx : dx) * reach, ty = y[t] + dy * reach;
      if (Math.abs(tx) > EDGE - r || Math.abs(ty) > this.field.halfDepth - r) continue;
      if ((Math.abs(tx) - TOWER_X) ** 2 + ty * ty < (TOWER_RADIUS + r) ** 2) continue;
      if (!this.blinkClear(fromX, fromY, tx, ty, r) || !this.blinkClear(tx, ty, x[t], y[t], 0)) continue;
      x[i] = tx;
      y[i] = ty;
      this.target[i] = t;
      this.targetId[i] = this.id[t];
      this.moveReady[i] = tick + unit.trait.cooldown;
      this.events?.push({ kind: 'blink', side, type: type[i], x: x[i], y: y[i], fromX, fromY });
      return true;
    }
    return false;
  }

  // 직사각형과 겹친 모눈 칸에서 적만 순회한다. 정확한 범위와 정렬은 주문이 결정한다.
  scanEnemies(side, left, top, right, bottom, visit) {
    const x0 = boxX(left), x1 = boxX(right);
    const y0 = this.boxY(top), y1 = this.boxY(bottom);
    for (let owner = 0; owner < this.counts.length; owner++) {
      if (owner === side || !this.counts[owner]) continue;
      const start = this.start[owner], items = this.items[owner];
      for (let row = y0; row <= y1; row++) {
        const end = start[row * BOXES_X + x1 + 1];
        for (let k = start[row * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          if (this.id[j] && this.side[j] === owner) visit(j);
        }
      }
    }
  }

  // 같은 편이 덜 붐비는 쪽. 1에 가까우면 y가 커지는 쪽이, -1에 가까우면 작아지는 쪽이 한산하다.
  openSide(i, local = this.field.scale > 1) {
    const start = this.start[this.side[i]];
    const row = this.boxY(this.y[i]);
    // 팀전이나 교전 중에는 자기 주변과 진행 방향의 아군 밀집도를 본다.
    if (local && Math.abs(this.y[i]) >= this.field.halfDepth - BOX) return this.y[i] < 0 ? 1 : -1;
    const col = local ? boxX(this.x[i]) : 0;
    const left = local ? Math.max(0, col - (this.side[i] ? 3 : 1)) : 0;
    const right = local ? Math.min(BOXES_X, col + (this.side[i] ? 2 : 4)) : BOXES_X;
    let low = 0;
    let high = 0;
    for (let k = 1; k <= 3; k++) {
      const a = Math.max(0, row - k) * BOXES_X;
      const b = Math.min(this.boxesY - 1, row + k) * BOXES_X;
      low += start[a + right] - start[a + left];
      high += start[b + right] - start[b + left];
    }
    return low === high ? 0 : (low - high) / (low + high);
  }

  // 공격 사거리와 추격할 적을 찾는 범위는 다르다. 가까운 교전은 기존 모눈만 살핀다.
  pursuitTarget(i) {
    const side = this.side[i], foe = 1 - side, unit = UNITS[this.type[i]];
    const px = this.x[i], py = this.y[i], dir = side ? -1 : 1;
    const near = this.nearestEnemy(side, px, py, unit.airOnly ? 18 : Math.max(LOCAL_SIGHT, unit.range + 1),
      Boolean(unit.shot), -1, false, unit.airOnly);
    if (near >= 0 || !this.counts[foe]) return near;

    // 성문을 빠져나오면 두 성벽 사이의 적을 어느 길에서든 쫓는다.
    // 아군 기지 안에서는 침입자에게만 합류하고, 적진 깊숙이 들어가면 공성을 이어 간다.
    const front = dir * px;
    if (front > WALL) return -1;
    const defending = front < -WALL;
    if (!defending && front < -WALL + WALL_THICK + NARROWS) return -1;
    if (dir * this.edge[foe] > (defending ? -WALL : WALL)) return -1;
    const left = defending ? (side ? WALL : -EDGE) : -WALL;
    const right = defending ? (side ? EDGE : -WALL) : WALL;
    const depth = this.field.halfDepth;
    let best = -1, bestD = Infinity;
    this.scanEnemies(side, left, -depth, right, depth, j => {
      const x = this.x[j];
      if (x < left || x > right || this.isHidden(j, side)) return;
      if (unit.airOnly ? !this.airborne[j] : !unit.shot && this.airborne[j]) return;
      const d = (x - px) ** 2 + (this.y[j] - py) ** 2;
      if (d < bestD || (d === bestD && j < best)) {
        best = j;
        bestD = d;
      }
    });
    return best;
  }

  act(i, tick) {
    const { x, y, id, type, target, cool } = this;
    const side = this.side[i];
    const unit = UNITS[type[i]];
    const px = x[i];
    const py = y[i];
    const ahead = side === 0 ? 1 : -1; // 상대의 기지가 있는 방향
    const front = ahead * px; // 상대의 기지에 가까울수록 크다
    const past = front > WALL; // 상대의 성벽을 지났는지
    const post = past && this.hasGuardian(1 - side) ? this.guardianPosts[1 - side] : null;
    const cold = this.coldUntil[i] > tick;
    let speed = unit.speed * this.haste[i] * (cold ? CHILL_SPEED : 1);

    // 누구를 때릴지 정한다. 닿는 적이 없을 때만 8틱에 한 번씩 새로 찾는다.
    let t = target[i];
    let lost = false;
    if (t >= 0 && (id[t] !== this.targetId[i] || this.isHidden(t, side) ||
        (unit.airOnly ? !this.airborne[t] : !unit.shot && this.airborne[t]))) {
      t = -1;
      lost = true;
    }
    let gap = t >= 0 ? this.attackGap(i, t) : Infinity;
    if (gap > unit.range && (lost || (i + tick) % 8 === 0)) {
      t = this.pursuitTarget(i);
      gap = t >= 0 ? this.attackGap(i, t) : Infinity;
    }
    // 원거리 딜러는 기존 목표를 쏘는 중에도 근처에 파고든 적을 살핀다.
    const tactic = unit.trait;
    const safe = tactic?.retreat ? unit.range * tactic.retreat : 0;
    if (safe && gap > safe && (tick + i) % 4 === 0) {
      const threat = this.nearestEnemy(side, px, py, safe + unit.radius + MAX_RADIUS, true, -1, false, unit.airOnly);
      if (threat >= 0 && this.gap(i, threat) < safe) {
        t = threat;
        gap = this.gap(i, t);
      }
    }
    if (t < 0 || t !== target[i] || lost) this.moveUntil[i] = 0;
    target[i] = t;
    this.targetId[i] = t >= 0 ? id[t] : 0;

    // 적을 만나기 전 아군 기지에서는 열 사이의 거리를 유지한다.
    const marching = t < 0 && front < -WALL && this.type[i] !== RISEN && !cold;
    if (marching) speed = 3 * WALK / TICK_RATE;
    let mx = 0;
    let my = 0;
    if (gap <= unit.range) {
      if (cool[i] === 0) this.strike(i, t, tick);
      if (tactic?.dash) this.moveUntil[i] = 0;
      if (safe && gap < safe) {
        if (tick >= this.moveReady[i]) {
          this.moveUntil[i] = tick + Math.round(0.4 * TICK_RATE);
          this.moveReady[i] = tick + Math.round(1.5 * TICK_RATE);
        }
        if (tick < this.moveUntil[i]) {
          const dx = px - x[t], dy = py - y[t];
          const distance = Math.sqrt(dx * dx + dy * dy);
          mx = distance ? dx / distance : -ahead;
          my = distance ? dy / distance : 0;
          speed *= 0.76;
        }
      }
    } else if (unit.airOnly && t < 0 && front >= WALL - unit.range) {
      // 적 성벽 앞에서 공중 증원 병력을 기다린다.
      mx = 0;
    } else if (post && this.guardianGap(i, 1 - side) <= unit.range) {
      if (!cool[i]) this.strikeGuardian(i, 1 - side, tick);
    } else if (!post && past && this.towerGap(i) <= unit.range) {
      if (cool[i] === 0) this.strikeTower(i, tick);
    } else if (!past && !unit.airOnly && (t < 0 || ahead * x[t] >= WALL) &&
        WALL - WALL_THICK - front - unit.radius <= unit.range && this.walls[1 - side][this.field.rowAt(py)] > 0) {
      if (cool[i] === 0) this.strikeWall(i, tick);
    } else if (t >= 0 || past) {
      // 상대 성벽을 지나면 수호자부터 쓰러뜨리고 탑으로 간다
      const dx = (t >= 0 ? x[t] : post?.x ?? ahead * TOWER_X) - px;
      const dy = (t >= 0 ? y[t] : 0) - py;
      const far = Math.sqrt(dx * dx + dy * dy);
      mx = dx / (far || 1);
      my = dy / (far || 1);
      if (t >= 0 && !unit.shot) speed = Math.min(speed, gap);
      if (t >= 0 && tactic?.dash && !cool[i]) {
        if (gap <= tactic.dash && tick >= this.moveReady[i]) {
          this.moveUntil[i] = tick + TICK_RATE / 2;
          this.moveReady[i] = tick + 4 * TICK_RATE;
          this.events?.push({ kind: 'dash', x: px, y: py, type: type[i] });
        }
        if (tick < this.moveUntil[i]) speed = Math.min(speed * 2, gap);
      }
    } else {
      // 곧장 나아가며 한산한 쪽으로 조금씩 퍼진다
      mx = ahead;
      my = marching || front > WALL - SIEGE_RANGE ? 0 : SPREAD * this.openSide(i);
    }

    const fighting = gap <= FORMATION_DISTANCE || past || (front > WALL - SIEGE_RANGE && this.walls[1 - side][this.field.rowAt(py)] > 0);
    const approach = this.field.scale > 1 && gap > unit.range + 2 * BOX &&
      (past ? this.towerGap(i) > unit.range + 2 * BOX
        : front < WALL - SIEGE_RANGE || !this.walls[1 - side][this.field.rowAt(py)]);
    this.steer(i, mx, my, speed, fighting, marching, approach);
    const r = unit.radius;
    const endX = EDGE - r;
    const endY = this.field.halfDepth - r;
    this.newX[i] = Math.min(endX, Math.max(-endX, this.newX[i]));
    this.newY[i] = Math.min(endY, Math.max(-endY, this.newY[i]));
    if (Math.abs(this.newX[i]) > WALL - NARROWS) this.keepOut(i, r);
  }

  // 전투 중에는 몸집에 맞게 벌어지고, 막힌 후열은 전열을 밀지 않고 측면을 돌아간다.
  steer(i, mx, my, speed, fighting, marching, approach) {
    const { x, y, type, id } = this;
    const px = x[i], py = y[i], side = this.side[i], fly = this.airborne[i];
    const radii = fighting ? COMBAT_RADIUS : RADIUS;
    const r = radii[type[i]];
    const margin = r + (fighting ? MAX_COMBAT_RADIUS : MAX_RADIUS);
    const width = fighting ? margin * RANK_WIDTH : margin;
    const x0 = boxX(px - width), x1 = boxX(px + width);
    const depth = fighting ? margin * RANK_DEPTH : margin;
    const y0 = this.boxY(py - depth), y1 = this.boxY(py + depth);
    let sx = 0;
    let sy = 0;
    const planted = fighting && !mx && !my;
    let jammed = false; // 바로 앞이 같은 편에게 막혔는지
    let touchingEnemy = false;
    for (let s = 0; s < this.counts.length; s++) {
      if (marching && s === side) continue;
      // 같은 편끼리 타원형으로 여유를 둔다. 적과 맞닿는 거리와 무기 사거리는 그대로 둔다.
      const widthScale = fighting && s === side ? 1 / RANK_WIDTH : 1;
      const depthScale = fighting && s === side ? 1 / RANK_DEPTH : 1;
      const start = this.start[s];
      const items = this.items[s];
      for (let by = y0; by <= y1; by++) {
        const end = start[by * BOXES_X + x1 + 1];
        for (let k = start[by * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          const other = type[j];
          if (j === i || this.airborne[j] !== fly) continue;
          const dx = px - x[j];
          const dy = py - y[j];
          const reach = r + radii[other];
          const d2 = (dx * widthScale) ** 2 + (dy * depthScale) ** 2;
          if (d2 >= reach * reach) continue;
          if (s !== side) touchingEnemy = true;
          if (d2 < 1e-6) {
            if ((i + j) % 2) sx += i < j ? -0.12 : 0.12;
            else sy += i < j ? -0.12 : 0.12;
            continue;
          }
          const d = Math.sqrt(d2);
          const ahead = -(dx * mx + dy * my);
          if (s === side && ahead > 0 && ahead * ahead > 0.49 * (dx * dx + dy * dy)) jammed = true;
          // 사격·타격 중인 전열은 후열의 압력에 밀려 적과 포개지지 않는다.
          const weight = planted && s === side ? 0.28 : 1;
          const push = ((reach - d) / d) * (radii[other] / reach) * weight;
          sx += dx * push;
          sy += dy * push;
        }
      }
    }
    let desired = 0;
    if (jammed) {
      // 목표를 향하는 축에 수직인 양쪽 중 비어 있는 쪽으로 돌아간다.
      // 정확히 일렬로 선 경우에는 유닛 번호에 따라 양쪽으로 나눈다.
      if (fighting) {
        const lateral = mx * sy - my * sx;
        const open = Math.abs(mx) > Math.abs(my) ? mx * this.openSide(i, true) : 0;
        desired = Math.sign(open || lateral || this.flank[i]) || (id[i] % 2 ? 1 : -1);
      } else {
        const open = this.openSide(i) || (id[i] % 2 ? 1 : -1);
        desired = Math.sign(open) * (mx < 0 ? -1 : 1);
      }
    }
    // 아군이 모눈 경계를 넘을 때마다 좌우로 급선회하지 않도록 우회량을 연속적으로 바꾼다.
    const last = this.flank[i];
    if ((!mx && !my) || marching) this.flank[i] = 0;
    else if (desired || last) {
      const turn = last + (desired - last) * FLANK_RESPONSE;
      this.flank[i] = Math.abs(turn) < 0.01 ? 0 : turn;
      const forward = jammed ? (approach ? 0.8 : fighting ? 0.56 : 0) : 1;
      const across = turn * (approach ? 0.6 : 0.82);
      const along = mx;
      mx = forward * along - across * my;
      my = forward * my + across * along;
    }
    const shove = Math.sqrt(sx * sx + sy * sy);
    const cap = fighting ? 0.75 : 0.30;
    const ease = 0.6 * cap / Math.max(cap, shove);
    const vx = mx * speed + sx * ease;
    const vy = my * speed + sy * ease;
    // 밀집한 후열의 미세한 왕복만 줄인다. 적과 겹치거나 전선에 합류하는 중에는 지체하지 않는다.
    const settle = fighting && jammed && !approach && !touchingEnemy
      ? Math.min(1, 0.3 + 0.7 * (vx * vx + vy * vy) / SETTLE_STEP) : 1;
    this.newX[i] = px + vx * settle;
    this.newY[i] = py + vy * settle;
  }

  // 아군은 자기 성의 중앙 통로를 직진한다. 적의 성벽과 탑은 그대로 막힌다.
  keepOut(i, r) {
    const owner = this.newX[i] < 0 ? 0 : 1; // 가까운 성벽과 탑의 주인
    const out = owner === 0 ? -1 : 1; // 그 기지가 있는 쪽
    const mine = owner === this.side[i];
    const deep = out * this.newX[i]; // 기지 쪽으로 들어간 정도
    const y = this.newY[i];

    const off = Math.abs(deep - WALL) - WALL_THICK; // 성벽의 면에서 떨어진 거리
    if (off < NARROWS) {
      const walls = this.walls[owner];
      const row = this.field.rowAt(y);
      const stands = walls[row] > 0;
      if (stands && !mine) { // 상대의 성벽은 있던 쪽에서 막힌다
        const before = out * this.x[i] < WALL;
        const limit = WALL + (before ? -1 : 1) * (WALL_THICK + r);
        if (before ? deep > limit : deep < limit) this.newX[i] = out * limit;
      } else { // 우리 성문이나 뚫린 자리로 모여서 지나간다
        const half = (stands ? this.field.gateHalf : this.field.laneWidth / 2) - r + Math.max(0, off);
        const beside = y - this.field.laneY(row);
        const next = row + (beside > 0 ? 1 : -1);
        if (Math.abs(beside) > half && (stands || walls[next] > 0)) this.newY[i] = this.field.laneY(row) + (beside > 0 ? half : -half);
      }
      return;
    }

    if (mine || this.airborne[i]) return;
    const body = TOWER_RADIUS + r;
    const behind = deep - TOWER_X; // 탑의 뒤쪽이면 0보다 크다
    if (behind < -body || behind > 2 * body) return;
    const far = Math.sqrt(behind * behind + y * y);
    if (far >= body || far === 0) return;
    this.newX[i] = out * (TOWER_X + (behind * body) / far);
    this.newY[i] = (y * body) / far;
  }

  strike(i, t, tick) {
    if (this.isHidden(t, this.side[i]) || (UNITS[this.type[i]].airOnly && !this.airborne[t])) return;
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const unit = UNITS[this.type[i]];
    const side = this.side[i];
    const base = unit.atk * this.boost[i] * this.arms[side];
    const hitNo = ++this.hitNo[i];
    const attack = SHOOTERS[unit.model] ? shooterAttack : BRAWLERS[unit.model] ? brawlerAttack : null;
    const effect = attack?.(this, i, t, base, hitNo, UNITS);
    const atk = effect?.atk ?? base;
    const chill = this.chills[i] || effect?.chill || 0;
    let active = effect?.active;
    if (effect?.extra) {
      const other = this.nearestEnemy(side, this.x[i], this.y[i], unit.range, true, t);
      if (other >= 0) this.shoot(this.type[i], side, this.x[i], this.y[i], other, this.x[other], this.y[other], effect.extra, tick, chill);
      else active = false;
    }
    if (active) this.events?.push({ kind: 'skill', type: this.type[i], x: this.x[i], y: this.y[i] });
    this.swing(i, tick);
    // 성벽이나 탑 가까이에서 싸우면 함께 무너뜨린다
    const front = side === 0 ? this.x[i] : -this.x[i];
    if (front > WALL) {
      if (this.hasGuardian(1 - side)) {
        if (this.guardianGap(i, 1 - side) <= SIEGE_RANGE) this.hitGuardian(1 - side, this.type[i], atk * SIEGE_SHARE);
      } else if (this.towerGap(i) <= SIEGE_RANGE) this.hitStructure(1 - side, -1, this.type[i], atk * SIEGE_SHARE * (this.airborne[i] ? FLYER_SIEGE : 1), side);
    } else if (front > WALL - SIEGE_RANGE) this.hitStructure(1 - side, this.field.rowAt(this.y[i]), this.type[i], atk * SIEGE_SHARE, side);
    if (unit.shot) {
      this.shoot(this.type[i], side, this.x[i], this.y[i], t, this.x[t], this.y[t], atk, tick, chill, false, base);
      return;
    }
    const dealt = this.hit(t, this.type[i], atk, chill, this.x[i], this.y[i], side, base);
    if (unit.splash) this.burst(1 - side, this.x[t], this.y[t], this.type[i], atk, t, chill, side, base);
    if (effect?.tentacles) this.lashTentacles(i, t, atk, effect.tentacles);
    const drain = unit.lifesteal + (effect?.drain ?? 0);
    if (drain && this.hp[i] < this.maxHp[i]) {
      this.hp[i] = Math.min(this.maxHp[i], this.hp[i] + dealt * drain);
      this.events?.push({ kind: 'drain', x: this.x[i], y: this.y[i], type: this.type[i] });
    }
  }

  // 공격을 한 번 하고 다음 공격까지 쉰다. 치료하는 유닛은 공격할 때마다 둘레의 아군을 치료한다.
  swing(i, tick) {
    const { period, heal, stealthDelay } = UNITS[this.type[i]];
    if (stealthDelay) this.stealthAt[i] = tick + stealthDelay;
    this.cool[i] = Math.round(period / this.haste[i]);
    this.struckAt[i] = tick;
    if (heal) this.healAround(i, heal, tick);
  }

  // 치료하는 유닛이 여럿 모여 있어도 한 유닛은 HEAL_EVERY에 한 번만 치료받는다
  healAround(i, amount, tick) {
    const side = this.side[i];
    const start = this.start[side];
    const items = this.items[side];
    const x = this.x[i];
    const y = this.y[i];
    const healer = UNITS[this.type[i]];
    const radius = healer.trait?.healRadius ?? HEAL_RANGE;
    this.events?.push({ kind: 'heal', side, x, y, radius, type: this.type[i],
      empowered: healer.model === 'paladin' && healer.trait.heal(this.hp[i]/this.maxHp[i]) > 1 });
    const x0 = boxX(x - radius);
    const x1 = boxX(x + radius);
    const y1 = this.boxY(y + radius);
    for (let by = this.boxY(y - radius); by <= y1; by++) {
      const end = start[by * BOXES_X + x1 + 1];
      for (let k = start[by * BOXES_X + x0]; k < end; k++) {
        const j = items[k];
        const dx = this.x[j] - x;
        const dy = this.y[j] - y;
        if (dx * dx + dy * dy > radius * radius || this.healedUntil[j] > tick) continue;
        if (this.hp[j] >= this.maxHp[j]) continue;
        const scale = supportHeal(healer.model, this.hp[i] / this.maxHp[i], this.hp[j] / this.maxHp[j],
          Boolean(this.airborne[j]), this.hitNo[i]);
        this.mend[j] = Math.max(this.mend[j], amount * scale);
      }
    }
  }

  strikeWall(i, tick) {
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const wallX = WALL - WALL_THICK;
    this.batter(i, this.side[i] === 0 ? wallX : -wallX, this.y[i], 1, tick);
  }

  hasGuardian(side) {
    return this.forts?.[side]?.guardianHp > 0 && this.forts[side].hp > 0;
  }

  guardianGap(i, side) {
    const post = this.guardianPosts[side];
    return Math.hypot(post.x - this.x[i], post.y - this.y[i]) - RADIUS[this.type[i]] - post.radius;
  }

  hitGuardian(side, type, atk) {
    if (this.hasGuardian(side) && !UNITS[type].airOnly) this.guardianHurt[side] += atk;
  }

  strikeGuardian(i, side, tick) {
    if (!this.hasGuardian(side) || UNITS[this.type[i]].airOnly) return;
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const post = this.guardianPosts[side];
    this.batter(i, post.x, post.y, 1, tick, side);
  }

  strikeTower(i, tick) {
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const towerX = this.side[i] === 0 ? TOWER_X : -TOWER_X;
    const dx = this.x[i] - towerX;
    const dy = this.y[i];
    const near = TOWER_RADIUS / Math.sqrt(dx * dx + dy * dy);
    this.batter(i, towerX + dx * near, dy * near, (this.airborne[i] ? FLYER_SIEGE : 1), tick);
  }

  // 성벽이나 탑의 (x, y)를 때린다
  batter(i, x, y, share, tick, guardianTarget = null) {
    const { atk, shot, airOnly } = UNITS[this.type[i]];
    if (airOnly) return;
    if (UNITS[this.type[i]].heal) this.hitNo[i]++;
    const power = atk * this.boost[i] * this.arms[this.side[i]] * share;
    this.swing(i, tick);
    if (shot) this.shoot(this.type[i], this.side[i], this.x[i], this.y[i], -1, x, y, power, tick, 0, false, power, guardianTarget);
    else if (guardianTarget !== null) this.hitGuardian(guardianTarget, this.type[i], power);
    else this.crack(1 - this.side[i], x, y, power, this.type[i], this.side[i]);
  }

  // 직접 공격과 근처에서 싸울 때 생기는 공성 피해를 함께 기록한다. -1은 탑이다.
  hitStructure(side, row, type, atk, attackerSide = 1 - side) {
    if (UNITS[type]?.airOnly || (row < 0 && this.hasGuardian(side))) return;
    if (row < 0) this.towerHurt[side] += atk;
    else this.wallHurt[side][row] += atk;
    if (type !== undefined && type !== TOWER) this.damageLog?.structures[side].push(row, type, atk, attackerSide);
  }

  // side의 성벽이나 탑이 (x, y)를 맞는다
  crack(side, x, y, atk, type, attackerSide = 1 - side) {
    if (Math.abs(x) > (WALL + TOWER_X) / 2) {
      this.hitStructure(side, -1, type, atk, attackerSide);
      this.events?.push({ kind: 'tower', side, x, y });
      return;
    }
    const row = this.field.rowAt(y);
    this.hitStructure(side, row, type, atk, attackerSide);
    this.events?.push({ kind: 'wall', side, row, x, y });
  }

  // 살아 있는 성벽 구간마다 지상과 공중의 적 한 명을 향해 발사한다.
  guardWalls(tick) {
    const { period, range, atk } = WALL_ATTACK;
    if (tick % period) return;
    for (let side = 0; side < 2; side++) {
      const x = side === 0 ? -WALL : WALL;
      for (let row = 0; row < ROWS; row++) {
        if (this.walls[side][row] <= 0) continue;
        const y = this.field.laneY(row);
        const t = this.nearestEnemy(side, x, y, range);
        if (t >= 0) this.shoot(TOWER, side, x, y, t, this.x[t], this.y[t], atk, tick, 0, true);
      }
    }
  }

  // 탑은 사거리 안에서 가장 가까운 적을 쏜다
  guardGates(tick) {
    const { period, range, atk } = GUARDIAN_ATTACK;
    if (!this.forts || tick % period) return;
    for (let side = 0; side < this.guardianPosts.length; side++) {
      if (!this.hasGuardian(side)) continue;
      const { x, y } = this.guardianPosts[side];
      const t = this.nearestEnemy(side, x, y, range);
      if (t < 0) continue;
      this.shoot(TOWER, side, x, y, t, this.x[t], this.y[t], atk, tick);
      this.shots[this.shots.length - 1].guardianShot = true;
    }
  }

  guardTowers(tick) {
    const { atk, period, range } = UNITS[TOWER];
    if (tick % period) return;
    for (let side = 0; side < 2; side++) {
      const x = side === 0 ? -TOWER_X : TOWER_X;
      const t = this.nearestEnemy(side, x, 0, range);
      if (t >= 0) this.shoot(TOWER, side, x, 0, t, this.x[t], this.y[t], atk, tick);
    }
  }

  // (x0, y0)에서 (x1, y1)로 날아가는 공격을 만든다. t는 맞을 유닛이고, 성벽이나 탑을 쏠 때는 -1이다.
  shoot(type, side, x0, y0, t, x1, y1, atk, tick, chill = 0, fromWall = false, baseAtk = atk, guardianTarget = null) {
    const far = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
    const time = Math.max(1, Math.round((far / SHOT_SPEED[UNITS[type].shot]) * TICK_RATE));
    const shot = {
      type, side, x0, y0, x1, y1, fromWall, target: t, targetId: t >= 0 ? this.id[t] : 0, atk, baseAtk, chill, born: tick, lands: tick + time,
    };
    if (guardianTarget !== null) shot.guardianTarget = guardianTarget;
    else if (UNITS[type].caster) beginCast(this, shot, UNITS[type].caster, far);
    this.shots.push(shot);
  }

  landShots(tick) {
    let kept = 0;
    for (const shot of this.shots) {
      if (shot.caster) {
        if (!landCast(this, shot, tick)) this.shots[kept++] = shot;
        continue;
      }
      const alive = shot.target >= 0 && this.id[shot.target] === shot.targetId;
      if (alive) {
        shot.x1 = this.x[shot.target];
        shot.y1 = this.y[shot.target];
      }
      if (tick < shot.lands) {
        this.shots[kept++] = shot;
        continue;
      }
      const unit = UNITS[shot.type];
      if (shot.guardianTarget != null) {
        this.hitGuardian(shot.guardianTarget, shot.type, shot.atk);
        continue;
      }
      if (shot.target < 0) {
        this.crack(1 - shot.side, shot.x1, shot.y1, shot.atk, shot.type, shot.side);
        continue;
      }
      if (alive) {
        this.hit(shot.target, shot.type, shot.atk, shot.chill, shot.x0, shot.y0, shot.side, shot.baseAtk);
        if (!unit.splash && shot.type !== TOWER) {
          this.events?.push({ kind: 'impact', type: shot.type, victim: this.type[shot.target], id: shot.targetId, x: shot.x1, y: shot.y1 });
        }
      }
      if (unit.splash) this.burst(1 - shot.side, shot.x1, shot.y1, shot.type, shot.atk, alive ? shot.target : -1, shot.chill, shot.side, shot.baseAtk);
    }
    this.shots.length = kept;
  }

  // type은 때린 유닛의 종류
  hit(t, type, atk, chill, sourceX = this.x[t], sourceY = this.y[t], attackerSide = 1 - this.side[t], baseAtk = atk) {
    // 근접 범위 공격에 휘말려도 공중 유닛은 피해와 둔화를 받지 않는다.
    const attacker = UNITS[type], target = UNITS[this.type[t]];
    const ranged = Boolean(attacker.shot);
    if (attacker.airOnly ? !this.airborne[t] : !ranged && this.airborne[t]) return 0;
    // 기존 공격 특성과 합산한다. 범위 공격의 각 대상도 자기 몫의 기본 공격력으로 한 번만 판정한다.
    const bonus = matchupBonus(attacker, target, this.airborne[t]);
    if (bonus) atk += baseAtk * bonus / 100;
    if (attacker.basicShooter && target.level >= 2) atk *= BASIC_SHOOTER_ELITE_DAMAGE;
    const armor = attacker.pierce ? 0 : target.armor;
    let guard = supportGuard(target.model, this.hp[t] / this.maxHp[t], ranged);
    // 성벽과 탑은 모두 TOWER로 사격한다. 탱커의 추가 방어는 유닛의 사격에만 적용한다.
    if (ranged && type !== TOWER) guard *= 1 - target.rangedReduction;
    if (this.tide[t] && atk > 0) {
      guard *= 0.5;
      this.tide[t] = 0;
    }
    if (guard < 1 && !this.hurt[t]) this.events?.push({ kind: 'guard', x: this.x[t], y: this.y[t], type: this.type[t] });
    const damage = Math.max(atk * MIN_DAMAGE, atk - armor) * guard / this.vigor[this.side[t]];
    if (!this.hurt[t]) this.hurtDirectionX[t] = this.hurtDirectionY[t] = 0;
    const dx = this.x[t] - sourceX;
    const dy = this.y[t] - sourceY;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > 1e-6) {
      this.hurtDirectionX[t] += damage * dx / distance;
      this.hurtDirectionY[t] += damage * dy / distance;
    }
    const before = this.hurt[t];
    this.hurt[t] += damage;
    if (type !== TOWER) this.damageLog?.hits.push(t, type, this.hurt[t] - before, attackerSide);
    this.struckBy[t] = type;
    if (chill) this.chilled[t] = 1;
    return damage;
  }

  // 모눈의 칸과 진영을 훑는 순서에 상관없이 가까운 순, 동률이면 생성 순으로 고른다.
  // 삼각 전장에서도 두 적 진영을 합쳐 최대 count명이다.
  lashTentacles(i, main, atk, { radius, count, share }) {
    const type = this.type[i], side = this.side[i], x = this.x[i], y = this.y[i];
    const cx = this.x[main], cy = this.y[main];
    const x0 = boxX(cx - radius), x1 = boxX(cx + radius);
    const y0 = this.boxY(cy - radius), y1 = this.boxY(cy + radius);
    const selected = [], distances = [];
    for (let owner = 0; owner < this.counts.length; owner++) {
      if (owner === side || !this.counts[owner]) continue;
      const start = this.start[owner], items = this.items[owner];
      for (let row = y0; row <= y1; row++) {
        const end = start[row * BOXES_X + x1 + 1];
        for (let k = start[row * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          if (j === main || !this.id[j] || this.airborne[j] || this.isHidden(j, side)) continue;
          const d = (this.x[j] - cx) ** 2 + (this.y[j] - cy) ** 2;
          if (d > radius * radius) continue;
          let at = selected.length;
          while (at > 0 && (d < distances[at - 1] ||
              (d === distances[at - 1] && this.id[j] < this.id[selected[at - 1]]))) at--;
          if (at >= count) continue;
          for (let slot = Math.min(selected.length, count - 1); slot > at; slot--) {
            selected[slot] = selected[slot - 1];
            distances[slot] = distances[slot - 1];
          }
          selected[at] = j;
          distances[at] = d;
        }
      }
    }
    for (const j of selected) {
      const tx = this.x[j], ty = this.y[j];
      this.hit(j, type, atk * share, 0, x, y, side);
      this.events?.push({ kind: 'tentacle', type, x, y, tx, ty });
    }
  }

  // main은 이미 온전한 피해를 받은 유닛이라 건너뛴다
  burst(foe, x, y, type, atk, main, chill, attackerSide = 1 - foe, baseAtk = atk) {
    const { splash } = UNITS[type];
    const start = this.start[foe];
    const items = this.items[foe];
    const x0 = boxX(x - splash);
    const x1 = boxX(x + splash);
    const y1 = this.boxY(y + splash);
    for (let by = this.boxY(y - splash); by <= y1; by++) {
      const end = start[by * BOXES_X + x1 + 1];
      for (let k = start[by * BOXES_X + x0]; k < end; k++) {
        const j = items[k];
        const dx = this.x[j] - x;
        const dy = this.y[j] - y;
        if (j !== main && dx * dx + dy * dy <= splash * splash) this.hit(j, type, atk * SPLASH_SHARE, chill, x, y, attackerSide, baseAtk * SPLASH_SHARE);
      }
    }
    this.events?.push({ kind: 'burst', type, x, y });
  }

  settle(tick) {
    this.damageLog?.settle(this);
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      if (this.hurt[i] > 0) {
        const dx = this.hurtDirectionX[i];
        const dy = this.hurtDirectionY[i];
        const length = Math.sqrt(dx * dx + dy * dy);
        // 공격 방향이 상쇄되거나 겹친 자리에서 맞으면 자기 진영 쪽으로 움찔한다.
        const directed = length > 1e-6 * this.hurt[i];
        this.hurtDirectionX[i] = directed ? dx / length : (this.side[i] ? 1 : -1);
        this.hurtDirectionY[i] = directed ? dy / length : 0;
        this.hp[i] -= this.hurt[i];
        this.hurt[i] = 0;
        this.hurtAt[i] = tick;
      }
      if (this.chilled[i]) {
        this.chilled[i] = 0;
        this.coldUntil[i] = tick + CHILL_TICKS;
      }
      if (this.mend[i] > 0) { // 이번 틱에 쓰러진 유닛은 살아나지 않는다
        if (this.hp[i] > 0) this.hp[i] = Math.min(this.maxHp[i], this.hp[i] + this.mend[i]);
        this.mend[i] = 0;
        this.healedUntil[i] = tick + HEAL_EVERY;
      }
      if (this.stealthAt[i] > tick) this.concealedFrom[i] = 0;
      if (this.hp[i] <= 0) this.die(i, tick);
    }
  }

  // i번 유닛이 side의 폭탄이 닿는 곳에 있는 적인지. past는 가운데를 넘어 어디까지 세는지
  exposed(i, side, past = BOMB_PAST) {
    return this.id[i] !== 0 && this.side[i] !== side && (side === 0 ? this.x[i] : -this.x[i]) <= past;
  }

  // 지금 side가 폭탄을 쓰면 쓰러질 적의 수. past를 적으면 그 자리까지 들어온 적만 센다
  reach(side, past) {
    let count = 0;
    for (let i = 0; i < this.top; i++) if (this.exposed(i, side, past)) count++;
    return count;
  }

  // side의 폭탄. 가운데에서 우리 쪽 끝까지 들어온 적이 모두 쓰러진다. 여기서 쓰러진 적은 해골병으로 일어나지 않는다.
  // die 사건의 bombed는 그 폭탄을 쓴 진영이다
  bomb(side) {
    this.events?.push({ kind: 'bomb', side });
    for (let i = 0; i < this.top; i++) {
      if (!this.exposed(i, side)) continue;
      this.events?.push({ kind: 'die', slot: i, type: this.type[i], side: 1 - side, x: this.x[i], y: this.y[i], bombed: side });
      this.remove(i);
    }
  }

  // (x, y)의 골드 상자에 닿은 진영. 양쪽이 함께 닿으면 더 가까운 쪽이고, 아무도 없으면 -1
  claim(x, y) {
    const near = [CHEST_REACH * CHEST_REACH, CHEST_REACH * CHEST_REACH];
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      const dx = this.x[i] - x;
      const dy = this.y[i] - y;
      near[this.side[i]] = Math.min(near[this.side[i]], dx * dx + dy * dy);
    }
    return near[0] === near[1] ? -1 : near[0] < near[1] ? 0 : 1;
  }

  die(i, tick) {
    const side = this.side[i];
    const foe = 1 - side;
    const x = this.x[i];
    const y = this.y[i];
    const risen = this.type[i] === RISEN;
    this.events?.push({ kind: 'die', slot: i, type: this.type[i], side, x, y, by: this.struckBy[i] });
    this.remove(i);
    if (!this.raises[foe] || risen) return;
    this.fallen[foe]++;
    if (this.fallen[foe] < RISE_EVERY) return;
    this.fallen[foe] = 0;
    this.spawn(RISEN, foe, x, y, PLAIN, tick + RISEN_TICKS);
    this.events?.push({ kind: 'rise', x, y });
  }

  // 빈 자리가 다시 쓰이는 순서까지 담아야, 되살린 판이 끊지 않은 판과 똑같이 흘러간다
  save() {
    const units = {};
    for (const field of SAVED) units[field] = Array.from(this.id.subarray(0, this.top), (id, i) => (id ? this[field][i] : 0));
    return {
      tick: this.tick,
      units,
      free: [...this.free],
      nextId: this.nextId,
      counts: [...this.counts],
      fallen: [...this.fallen],
      shots: this.shots.map(copyShot),
    };
  }

  // renew(번호)는 저장할 때의 유닛 번호를 지금 번호로 바꾼다. long과 wide는 그사이 전장이 길어지고 넓어진 배율이다
  load({ units, free, nextId, counts, fallen, shots, tick = 0 }, renew, long, wide) {
    this.tick = tick;
    this.top = units.id.length;
    for (const field of SAVED) {
      if (units[field] == null && (field === 'expires' || TACTICS.includes(field))) this[field].fill(0);
      else this[field].set(units[field]);
    }
    for (let i = 0; i < this.top; i++) {
      if (this.id[i]) {
        this.type[i] = renew(units.type[i]);
        // 예전 저장에는 일반 유닛의 출전 시각이 없다. 저장 시점부터 한 번만 수명을 부여한다.
        if (!this.expires[i]) this.expires[i] = tick + unitLifetime(this.type[i]);
        if (units.airborne == null) this.airborne[i] = FLYING[this.type[i]];
      }
      this.x[i] *= long;
      this.y[i] *= wide;
    }
    this.oldX.set(this.x);
    this.oldY.set(this.y);
    this.struckAt.fill(-1000);
    this.hurtAt.fill(-1000);
    this.hurtDirectionX.fill(0);
    this.hurtDirectionY.fill(0);
    this.free = [...free];
    this.nextId = nextId;
    this.counts = [...counts];
    this.fallen = [...fallen];
    this.concealedFrom.fill(0);
    this.updateStealth();
    // 구버전 투사체는 발사 때 이미 대공·갑옷 파쇄가 적용됐을 수 있어 그 위력을 유지한다.
    this.shots = shots.map((shot) => ({
      ...copyShot(shot), baseAtk: shot.baseAtk ?? 0, type: renew(shot.type), x0: shot.x0 * long, y0: shot.y0 * wide, x1: shot.x1 * long, y1: shot.y1 * wide,
    }));
  }
}
