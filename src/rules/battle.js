// 유닛의 이동과 전투.
// 같은 틱에 같은 명령을 넣으면 어느 컴퓨터에서나 똑같은 결과가 나와야 한다.
// 그래서 rules 폴더에서는 Math.random, 시계, 삼각함수를 쓰지 않는다.

import {
  BOMB_PAST, CHEST_REACH, CHILL_SPEED, CHILL_TICKS, EDGE, FLYER_SIEGE, GATE_HALF, HALF_DEPTH, HEAL_EVERY, HEAL_RANGE,
  LANE_WIDTH, RISEN, RISEN_TICKS, RISE_EVERY, ROWS, SHOT_SPEED, SIEGE_RANGE, SIEGE_SHARE, TICK_RATE, TOWER, TOWER_RADIUS,
  TOWER_X, UNITS, WALL, WALL_THICK, laneY,
} from './data.js';

export const MAX_UNITS = 6000; // 동시에 살아 있을 수 있는 유닛 수
// 유닛이 건물에서 더 받는 힘: 체력, 공격력, 빠르기에 곱하는 값과 맞은 적을 느리게 하는지
export const PLAIN = { hp: 1, atk: 1, haste: 1, chill: false };
const SIGHT = 11; // 적을 알아보는 거리
const ROW_WEIGHT = 2.5; // 적을 고를 때 앞뒤로 떨어진 거리를 이만큼 무겁게 봐서, 자기 줄 앞의 적부터 노린다
const SPLASH_SHARE = 0.6; // 범위 공격에 휘말린 적이 받는 피해 비율
const MIN_DAMAGE = 0.25; // 방어력이 아무리 높아도 이 비율만큼은 다친다
const SPREAD = 0.25; // 나아가는 동안 한산한 쪽으로 비켜 가는 정도. 크면 줄을 고르는 뜻이 흐려진다
const GATE_DEPTH = 3; // 전장의 끝에서 이만큼까지가 비어야 다음 유닛이 나온다
const NARROWS = 3.5; // 성벽에서 이만큼 떨어진 곳부터 성문이나 뚫린 자리로 모여든다
const NO_WALLS = [0, 1].map(() => new Array(ROWS).fill(0)); // 싸움만 따로 시험할 때

// 가까운 유닛을 빨리 찾으려고 전장을 나눈 모눈
const BOX = 1.5;
const BOXES_X = Math.ceil((2 * EDGE) / BOX);
const BOXES_Y = Math.ceil((2 * HALF_DEPTH) / BOX);
const boxX = (x) => Math.min(BOXES_X - 1, Math.max(0, Math.floor((x + EDGE) / BOX)));
const boxY = (y) => Math.min(BOXES_Y - 1, Math.max(0, Math.floor((y + HALF_DEPTH) / BOX)));
const rowAt = (y) => Math.min(ROWS - 1, Math.max(0, Math.floor((y + HALF_DEPTH) / LANE_WIDTH))); // 어느 길에 있는지

// 안쪽 반복문에서 자주 읽는 값은 배열로 따로 둔다
const RADIUS = Float32Array.from(UNITS, (unit) => unit.radius);
const FLYING = Uint8Array.from(UNITS, (unit) => (unit.flying ? 1 : 0));
const SIEGE = Float32Array.from(UNITS, (unit) => (unit.flying ? FLYER_SIEGE : 1)); // 탑에 주는 피해에 곱하는 값
const MAX_RADIUS = Math.max(...RADIUS);

// 저장할 유닛의 값. 지난 위치와 공격한 때처럼 화면에만 쓰는 값은 뺀다.
const SAVED = [
  'id', 'type', 'side', 'x', 'y', 'hp', 'maxHp', 'boost', 'haste', 'chills', 'coldUntil', 'healedUntil', 'cool', 'target',
  'targetId', 'expires',
];

export class Battle {
  constructor() {
    const floats = () => new Float32Array(MAX_UNITS);
    const ints = () => new Int32Array(MAX_UNITS);

    this.top = 0; // 지금까지 쓴 자리의 끝
    this.free = []; // 유닛이 죽어서 빈 자리
    this.nextId = 1;
    this.counts = [0, 0]; // 진영마다 살아 있는 유닛 수

    this.id = ints(); // 0이면 빈 자리
    this.type = new Uint8Array(MAX_UNITS);
    this.side = new Uint8Array(MAX_UNITS);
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
    this.cool = ints(); // 다음 공격까지 남은 틱
    this.target = ints(); // 노리는 적의 자리. 없으면 -1
    this.targetId = ints();
    this.expires = ints(); // 0이 아니면 이 틱에 사라진다
    this.struckAt = ints(); // 마지막으로 공격한 틱
    this.hurtAt = ints(); // 마지막으로 맞은 틱
    this.struckBy = ints(); // 마지막으로 때린 유닛의 종류. 사건에 적을 뿐 계산에는 쓰지 않는다

    this.shots = []; // 날아가고 있는 공격
    this.wallHurt = [0, 1].map(() => new Array(ROWS).fill(0)); // 이번 틱에 성벽 토막마다 받은 피해
    this.towerHurt = [0, 0]; // 이번 틱에 탑이 받은 피해
    this.guarded = true; // 탑이 쏘는지. 싸움만 따로 시험할 때 끈다.
    this.raises = [false, false]; // 쓰러진 적을 해골병으로 일으키는 진영인지
    this.fallen = [0, 0];
    this.arms = [1, 1]; // 진영마다 업그레이드가 공격력에 곱하는 값
    this.vigor = [1, 1]; // 진영마다 업그레이드가 체력에 곱하는 값. 체력을 늘리는 대신 받는 피해를 이것으로 나눈다

    const boxes = BOXES_X * BOXES_Y;
    this.start = [new Int32Array(boxes + 1), new Int32Array(boxes + 1)];
    this.items = [ints(), ints()];
    this.cursor = new Int32Array(boxes + 1);
    this.edge = [0, 0]; // 진영마다 가장 앞에 나간 유닛의 x

    this.events = null; // 배열을 넣어 두면 화면 효과에 쓸 사건을 모은다
  }

  spawn(type, side, x, y, power = PLAIN, expires = 0) {
    if (!this.free.length && this.top >= MAX_UNITS) return -1;
    const i = this.free.length ? this.free.pop() : this.top++;
    this.id[i] = this.nextId++;
    this.type[i] = type;
    this.side[i] = side;
    this.x[i] = this.oldX[i] = x;
    this.y[i] = this.oldY[i] = y;
    this.hp[i] = this.maxHp[i] = UNITS[type].hp * power.hp;
    this.boost[i] = power.atk;
    this.haste[i] = power.haste;
    this.chills[i] = power.chill ? 1 : 0;
    this.hurt[i] = this.mend[i] = 0;
    this.chilled[i] = 0;
    this.coldUntil[i] = 0;
    this.healedUntil[i] = 0;
    this.cool[i] = 0;
    this.target[i] = -1;
    this.targetId[i] = 0;
    this.expires[i] = expires;
    this.struckAt[i] = this.hurtAt[i] = -1000;
    this.counts[side]++;
    return i;
  }

  // 전장의 끝에서 길마다 비어 있는 넓이
  roomAtEdge(side) {
    const room = new Array(ROWS).fill(GATE_DEPTH * LANE_WIDTH);
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i] || this.side[i] !== side || (side === 0 ? this.x[i] : -this.x[i]) > GATE_DEPTH - EDGE) continue;
      const r = RADIUS[this.type[i]];
      room[rowAt(this.y[i])] -= 4 * r * r;
    }
    return room;
  }

  // 전장의 끝에 한 줄로 늘어서며 나온다. 차지한 넓이를 돌려준다.
  enter(type, side, row, turn, power) {
    const r = RADIUS[type];
    const abreast = Math.floor(LANE_WIDTH / (2 * r));
    const x = EDGE - r - 0.1;
    const y = laneY(row) + ((turn % abreast) - (abreast - 1) / 2) * (LANE_WIDTH / abreast);
    this.spawn(type, side, side === 0 ? -x : x, y, power);
    return 4 * r * r;
  }

  remove(i) {
    this.id[i] = 0;
    this.counts[this.side[i]]--;
    this.free.push(i);
  }

  // 모든 유닛이 이번 틱이 시작할 때의 위치를 보고 움직인다. 피해도 마지막에 한꺼번에 준다.
  // 그래서 먼저 계산되는 유닛이 유리해지지 않는다. walls는 진영마다 성벽 토막들의 체력이다.
  step(tick, walls = NO_WALLS) {
    this.walls = walls;
    this.fillGrid();
    for (let i = 0; i < this.top; i++) {
      if (this.id[i]) this.act(i, tick);
    }
    if (this.guarded) this.guardTowers(tick);
    this.landShots(tick);
    [this.oldX, this.x, this.newX] = [this.x, this.newX, this.oldX];
    [this.oldY, this.y, this.newY] = [this.y, this.newY, this.oldY];
    this.settle(tick);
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
      start[s][boxY(y[i]) * BOXES_X + boxX(x[i]) + 1]++;
      if (s === 0 ? x[i] > this.edge[0] : x[i] < this.edge[1]) this.edge[s] = x[i];
    }
    for (let s = 0; s < 2; s++) {
      const from = start[s];
      for (let b = 1; b < from.length; b++) from[b] += from[b - 1];
      cursor.set(from);
      for (let i = 0; i < top; i++) {
        if (id[i] && side[i] === s) items[s][cursor[boxY(y[i]) * BOXES_X + boxX(x[i])]++] = i;
      }
    }
  }

  // 두 유닛 몸 사이의 빈 거리
  gap(i, j) {
    const dx = this.x[j] - this.x[i];
    const dy = this.y[j] - this.y[i];
    return Math.sqrt(dx * dx + dy * dy) - RADIUS[this.type[i]] - RADIUS[this.type[j]];
  }

  // 상대의 탑까지 빈 거리
  towerGap(i) {
    const dx = (this.side[i] === 0 ? TOWER_X : -TOWER_X) - this.x[i];
    return Math.sqrt(dx * dx + this.y[i] * this.y[i]) - RADIUS[this.type[i]] - TOWER_RADIUS;
  }

  // (px, py)에서 가까운 칸부터 고리 모양으로 넓혀 가며 가장 가까운 적을 찾는다. 없으면 -1
  nearestEnemy(side, px, py, sight) {
    const { x, y } = this;
    const foe = 1 - side;
    const ahead = foe === 1 ? this.edge[1] - px : px - this.edge[0];
    if (!this.counts[foe] || ahead > sight) return -1;

    const start = this.start[foe];
    const items = this.items[foe];
    const cx = boxX(px);
    const cy = boxY(py);
    const rings = Math.ceil(sight / BOX);
    let best = -1;
    let bestD = sight * sight;
    for (let r = 0; r <= rings; r++) {
      const near = (r - 1) * BOX; // 이 고리에서 있을 수 있는 가장 가까운 거리
      if (best >= 0 && near > 0 && near * near > bestD) break;
      for (let by = Math.max(0, cy - r); by <= Math.min(BOXES_Y - 1, cy + r); by++) {
        const step = r === 0 || by === cy - r || by === cy + r ? 1 : 2 * r;
        for (let bx = cx - r; bx <= cx + r; bx += step) {
          if (bx < 0 || bx >= BOXES_X) continue;
          const box = by * BOXES_X + bx;
          for (let k = start[box]; k < start[box + 1]; k++) {
            const j = items[k];
            const dx = x[j] - px;
            const dy = y[j] - py;
            const d = dx * dx + ROW_WEIGHT * dy * dy;
            if (d < bestD) {
              bestD = d;
              best = j;
            }
          }
        }
      }
    }
    return best;
  }

  // 같은 편이 덜 붐비는 쪽. 1에 가까우면 y가 커지는 쪽이, -1에 가까우면 작아지는 쪽이 한산하다.
  openSide(i) {
    const start = this.start[this.side[i]];
    const row = boxY(this.y[i]);
    let low = 0;
    let high = 0;
    for (let k = 1; k <= 3; k++) {
      const a = Math.max(0, row - k) * BOXES_X;
      const b = Math.min(BOXES_Y - 1, row + k) * BOXES_X;
      low += start[a + BOXES_X] - start[a];
      high += start[b + BOXES_X] - start[b];
    }
    return low === high ? 0 : (low - high) / (low + high);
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
    const fly = FLYING[type[i]];
    const cold = this.coldUntil[i] > tick;
    const speed = unit.speed * this.haste[i] * (cold ? CHILL_SPEED : 1);
    if (cool[i] > 0 && !(cold && tick % 3 === 0)) cool[i]--;

    // 누구를 때릴지 정한다. 닿는 적이 없을 때만 8틱에 한 번씩 새로 찾는다.
    let t = target[i];
    let lost = false;
    if (t >= 0 && id[t] !== this.targetId[i]) {
      t = -1;
      lost = true;
    }
    let gap = t >= 0 ? this.gap(i, t) : Infinity;
    if (gap > unit.range && (lost || (i + tick) % 8 === 0)) {
      t = this.nearestEnemy(side, px, py, Math.max(SIGHT, unit.range + 1));
      gap = t >= 0 ? this.gap(i, t) : Infinity;
    }
    target[i] = t;
    this.targetId[i] = t >= 0 ? id[t] : 0;

    let mx = 0;
    let my = 0;
    if (gap <= unit.range) {
      if (cool[i] === 0) this.strike(i, t, tick);
    } else if (past && this.towerGap(i) <= unit.range) {
      if (cool[i] === 0) this.strikeTower(i, tick);
    } else if (!past && !fly && WALL - WALL_THICK - front - unit.radius <= unit.range && this.walls[1 - side][rowAt(py)] > 0) {
      if (cool[i] === 0) this.strikeWall(i, tick);
    } else if (t >= 0 || past) {
      // 상대의 성벽을 지났으면 탑으로 간다
      const dx = (t >= 0 ? x[t] : ahead * TOWER_X) - px;
      const dy = (t >= 0 ? y[t] : 0) - py;
      const far = Math.sqrt(dx * dx + dy * dy);
      mx = dx / far;
      my = dy / far;
    } else {
      // 곧장 나아가며 한산한 쪽으로 조금씩 퍼진다
      mx = ahead;
      my = SPREAD * this.openSide(i);
    }

    // 겹친 유닛끼리 밀어낸다. 큰 유닛일수록 덜 밀린다.
    const r = unit.radius;
    const x0 = boxX(px - r - MAX_RADIUS);
    const x1 = boxX(px + r + MAX_RADIUS);
    const y0 = boxY(py - r - MAX_RADIUS);
    const y1 = boxY(py + r + MAX_RADIUS);
    let sx = 0;
    let sy = 0;
    let jammed = false; // 바로 앞이 같은 편에게 막혔는지
    for (let s = 0; s < 2; s++) {
      const start = this.start[s];
      const items = this.items[s];
      for (let by = y0; by <= y1; by++) {
        const end = start[by * BOXES_X + x1 + 1];
        for (let k = start[by * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          const other = type[j];
          if (j === i || FLYING[other] !== fly) continue;
          const dx = px - x[j];
          const dy = py - y[j];
          const reach = r + RADIUS[other];
          const d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach) continue;
          if (d2 < 1e-6) {
            sx += i < j ? -0.05 : 0.05;
            continue;
          }
          const d = Math.sqrt(d2);
          if (s === side && -(dx * mx + dy * my) > 0.7 * d) jammed = true;
          const push = ((reach - d) / d) * (RADIUS[other] / reach);
          sx += dx * push;
          sy += dy * push;
        }
      }
    }
    // 앞이 막히면 뒤에서 밀지 않고, 덜 붐비는 쪽으로 옆걸음해서 빈 앞자리를 찾는다
    if (jammed) {
      const open = this.openSide(i) || (id[i] % 2 ? 1 : -1);
      mx = 0;
      my = open > 0 ? 0.8 : -0.8;
    }
    const shove = Math.sqrt(sx * sx + sy * sy);
    const ease = shove > 0.3 ? (0.6 * 0.3) / shove : 0.6;
    const nx = px + mx * speed + sx * ease;
    const ny = py + my * speed + sy * ease;
    const endX = EDGE - r;
    const endY = HALF_DEPTH - r;
    this.newX[i] = nx > endX ? endX : nx < -endX ? -endX : nx;
    this.newY[i] = ny > endY ? endY : ny < -endY ? -endY : ny;
    if (!fly && Math.abs(this.newX[i]) > WALL - NARROWS) this.keepOut(i, r, t < 0);
  }

  // 땅으로 다니는 유닛이 성벽과 탑을 뚫고 지나가지 않게 새 자리를 고친다. free는 노리는 적 없이 걷고 있는지
  keepOut(i, r, free) {
    const owner = this.newX[i] < 0 ? 0 : 1; // 가까운 성벽과 탑의 주인
    const out = owner === 0 ? -1 : 1; // 그 기지가 있는 쪽
    const mine = owner === this.side[i];
    const deep = out * this.newX[i]; // 기지 쪽으로 들어간 정도
    const y = this.newY[i];

    const off = Math.abs(deep - WALL) - WALL_THICK; // 성벽의 면에서 떨어진 거리
    if (off < NARROWS) {
      const walls = this.walls[owner];
      const row = rowAt(y);
      const stands = walls[row] > 0;
      if (stands && !mine) { // 상대의 성벽은 있던 쪽에서 막힌다
        const before = out * this.x[i] < WALL;
        const limit = WALL + (before ? -1 : 1) * (WALL_THICK + r);
        if (before ? deep > limit : deep < limit) this.newX[i] = out * limit;
      } else { // 우리 성문이나 뚫린 자리로 모여서 지나간다
        const half = (stands ? GATE_HALF : LANE_WIDTH / 2) - r + Math.max(0, off);
        const beside = y - laneY(row);
        const next = row + (beside > 0 ? 1 : -1);
        if (Math.abs(beside) > half && (stands || walls[next] > 0)) this.newY[i] = laneY(row) + (beside > 0 ? half : -half);
      }
      return;
    }

    const body = TOWER_RADIUS + r;
    const behind = deep - TOWER_X; // 탑의 뒤쪽이면 0보다 크다
    if (behind < -body || behind > 2 * body) return;
    if (mine && free && behind > 0) { // 우리 탑은 미리 비켜서 돌아 나간다
      const share = behind / (2 * body);
      const room = body * (1 - share * share);
      if (Math.abs(y) < room) this.newY[i] = y > 0 || (y === 0 && this.id[i] % 2) ? room : -room;
      return;
    }
    const far = Math.sqrt(behind * behind + y * y);
    if (far >= body || far === 0) return;
    this.newX[i] = out * (TOWER_X + (behind * body) / far);
    this.newY[i] = (y * body) / far;
  }

  strike(i, t, tick) {
    const unit = UNITS[this.type[i]];
    const side = this.side[i];
    const atk = unit.atk * this.boost[i] * this.arms[side];
    const chill = this.chills[i];
    this.swing(i, tick);
    // 성벽이나 탑 가까이에서 싸우면 함께 무너뜨린다
    const front = side === 0 ? this.x[i] : -this.x[i];
    if (front > WALL) {
      if (this.towerGap(i) <= SIEGE_RANGE) this.towerHurt[1 - side] += atk * SIEGE_SHARE * SIEGE[this.type[i]];
    } else if (front > WALL - SIEGE_RANGE) this.wallHurt[1 - side][rowAt(this.y[i])] += atk * SIEGE_SHARE;
    if (unit.shot) {
      this.shoot(this.type[i], side, this.x[i], this.y[i], t, this.x[t], this.y[t], atk, tick, chill);
      return;
    }
    const dealt = this.hit(t, this.type[i], atk, chill);
    if (unit.splash) this.burst(1 - side, this.x[t], this.y[t], this.type[i], atk, t, chill);
    if (unit.lifesteal) this.hp[i] = Math.min(this.maxHp[i], this.hp[i] + dealt * unit.lifesteal);
  }

  // 공격을 한 번 하고 다음 공격까지 쉰다. 치료하는 유닛은 공격할 때마다 둘레의 아군을 치료한다.
  swing(i, tick) {
    const { period, heal } = UNITS[this.type[i]];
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
    this.events?.push({ kind: 'heal', side, x, y });
    const x0 = boxX(x - HEAL_RANGE);
    const x1 = boxX(x + HEAL_RANGE);
    const y1 = boxY(y + HEAL_RANGE);
    for (let by = boxY(y - HEAL_RANGE); by <= y1; by++) {
      const end = start[by * BOXES_X + x1 + 1];
      for (let k = start[by * BOXES_X + x0]; k < end; k++) {
        const j = items[k];
        const dx = this.x[j] - x;
        const dy = this.y[j] - y;
        if (dx * dx + dy * dy > HEAL_RANGE * HEAL_RANGE || this.healedUntil[j] > tick) continue;
        if (this.hp[j] < this.maxHp[j] && this.mend[j] < amount) this.mend[j] = amount;
      }
    }
  }

  strikeWall(i, tick) {
    const wallX = WALL - WALL_THICK;
    this.batter(i, this.side[i] === 0 ? wallX : -wallX, this.y[i], 1, tick);
  }

  strikeTower(i, tick) {
    const towerX = this.side[i] === 0 ? TOWER_X : -TOWER_X;
    const dx = this.x[i] - towerX;
    const dy = this.y[i];
    const near = TOWER_RADIUS / Math.sqrt(dx * dx + dy * dy);
    this.batter(i, towerX + dx * near, dy * near, SIEGE[this.type[i]], tick);
  }

  // 성벽이나 탑의 (x, y)를 때린다
  batter(i, x, y, share, tick) {
    const { atk, shot } = UNITS[this.type[i]];
    const power = atk * this.boost[i] * this.arms[this.side[i]] * share;
    this.swing(i, tick);
    if (shot) this.shoot(this.type[i], this.side[i], this.x[i], this.y[i], -1, x, y, power, tick);
    else this.crack(1 - this.side[i], x, y, power);
  }

  // side의 성벽이나 탑이 (x, y)를 맞는다
  crack(side, x, y, atk) {
    if (Math.abs(x) > (WALL + TOWER_X) / 2) {
      this.towerHurt[side] += atk;
      this.events?.push({ kind: 'tower', side, x, y });
      return;
    }
    const row = rowAt(y);
    this.wallHurt[side][row] += atk;
    this.events?.push({ kind: 'wall', side, row, x, y });
  }

  // 탑은 사거리 안에서 가장 가까운 적을 쏜다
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
  shoot(type, side, x0, y0, t, x1, y1, atk, tick, chill = 0) {
    const far = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0));
    const time = Math.max(1, Math.round((far / SHOT_SPEED[UNITS[type].shot]) * TICK_RATE));
    this.shots.push({
      type, side, x0, y0, x1, y1, target: t, targetId: t >= 0 ? this.id[t] : 0, atk, chill, born: tick, lands: tick + time,
    });
  }

  landShots(tick) {
    let kept = 0;
    for (const shot of this.shots) {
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
      if (shot.target < 0) {
        this.crack(1 - shot.side, shot.x1, shot.y1, shot.atk);
        continue;
      }
      if (alive) this.hit(shot.target, shot.type, shot.atk, shot.chill);
      if (unit.splash) this.burst(1 - shot.side, shot.x1, shot.y1, shot.type, shot.atk, alive ? shot.target : -1, shot.chill);
    }
    this.shots.length = kept;
  }

  // type은 때린 유닛의 종류
  hit(t, type, atk, chill) {
    const armor = UNITS[type].pierce ? 0 : UNITS[this.type[t]].armor;
    const damage = Math.max(atk * MIN_DAMAGE, atk - armor) / this.vigor[this.side[t]];
    this.hurt[t] += damage;
    this.struckBy[t] = type;
    if (chill) this.chilled[t] = 1;
    return damage;
  }

  // main은 이미 온전한 피해를 받은 유닛이라 건너뛴다
  burst(foe, x, y, type, atk, main, chill) {
    const { splash } = UNITS[type];
    const start = this.start[foe];
    const items = this.items[foe];
    const x0 = boxX(x - splash);
    const x1 = boxX(x + splash);
    const y1 = boxY(y + splash);
    for (let by = boxY(y - splash); by <= y1; by++) {
      const end = start[by * BOXES_X + x1 + 1];
      for (let k = start[by * BOXES_X + x0]; k < end; k++) {
        const j = items[k];
        const dx = this.x[j] - x;
        const dy = this.y[j] - y;
        if (j !== main && dx * dx + dy * dy <= splash * splash) this.hit(j, type, atk * SPLASH_SHARE, chill);
      }
    }
    this.events?.push({ kind: 'burst', type, x, y });
  }

  settle(tick) {
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      if (this.hurt[i] > 0) {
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
      if (this.hp[i] <= 0) this.die(i, tick);
      else if (this.expires[i] && tick >= this.expires[i]) {
        this.events?.push({ kind: 'die', slot: i, type: this.type[i], side: this.side[i], x: this.x[i], y: this.y[i] });
        this.remove(i);
      }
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
    const risen = this.expires[i] !== 0;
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
      units,
      free: [...this.free],
      nextId: this.nextId,
      counts: [...this.counts],
      fallen: [...this.fallen],
      shots: this.shots.map((shot) => ({ ...shot })),
    };
  }

  // renew(번호)는 저장할 때의 유닛 번호를 지금 번호로 바꾼다. long과 wide는 그사이 전장이 길어지고 넓어진 배율이다
  load({ units, free, nextId, counts, fallen, shots }, renew, long, wide) {
    this.top = units.id.length;
    for (const field of SAVED) this[field].set(units[field]);
    for (let i = 0; i < this.top; i++) {
      if (this.id[i]) this.type[i] = renew(units.type[i]);
      this.x[i] *= long;
      this.y[i] *= wide;
    }
    this.oldX.set(this.x);
    this.oldY.set(this.y);
    this.struckAt.fill(-1000);
    this.hurtAt.fill(-1000);
    this.free = [...free];
    this.nextId = nextId;
    this.counts = [...counts];
    this.fallen = [...fallen];
    this.shots = shots.map((shot) => ({
      ...shot, type: renew(shot.type), x0: shot.x0 * long, y0: shot.y0 * wide, x1: shot.x1 * long, y1: shot.y1 * wide,
    }));
  }
}
