// 세 기지가 같은 모눈, 유닛 목록, 투사체 목록과 전투 시계를 사용한다.
// 가운데에서 적을 만나면 가까운 상대를 노리고, 길이 열리면 적 기지로 나아간다.
import { Battle, MAX_UNITS, PLAIN, BOXES_X, boxX, boxY, RADIUS, MAX_RADIUS, BLINK_OFFSETS, SPLASH_SHARE } from './battle.js';
import { CHEST_REACH, CHILL_SPEED, FLYER_SIEGE, RISEN, RISEN_TICKS, RISE_EVERY, ROWS,
  SIEGE_SHARE, TICK_RATE, TOWER, TOWER_RADIUS, UNITS, UNITS_PER_BUILDING, WALL_ATTACK, WALL_THICK } from './data.js';
import { TRI_X, TRI_Z, TRI_BASES, TRI_BOMB_RADIUS, triPoint, triWall } from './triangle-map.js';
import { brawlerAttack, BRAWLERS } from './brawlers.js';
import { shooterAttack, SHOOTERS } from './shooters.js';

const TRI_WALL_DEPTH = 9;
const TRI_SIEGE_LINE = TRI_BASES.map(b => (Math.sqrt(b.x ** 2 + b.y ** 2) + TRI_WALL_DEPTH) / 2);
const TRI_OPEN = TRI_BASES.map(() => Array(ROWS).fill(0));
const triDepth = (b, x, y) => (x - b.x) * b.dx + (y - b.y) * b.dy;
const triWidth = (b, x, y) => (y - b.y) * b.dx - (x - b.x) * b.dy;
const triLimit = (v, extent) => Math.max(-extent, Math.min(extent, v));
const triLane = across => Math.min(ROWS - 1, Math.max(0, Math.floor((across + 10) / 4)));
const triDistance2 = (b, x, y) => (x - b.x) ** 2 + (y - b.y) ** 2;
const triClosest = (x, y) => {
  let best = 0;
  for (let p = 1; p < 3; p++) {
    if (triDistance2(TRI_BASES[p], x, y) < triDistance2(TRI_BASES[best], x, y)) best = p;
  }
  return best;
};

export class TriangleBattle extends Battle {
  constructor() {
    super();
    this.alive = [true, true, true];
    this.walls = TRI_OPEN;
    this.wallHurt.push(Array(ROWS).fill(0));
    this.start.push(new Int32Array(this.cursor.length));
    this.items.push(new Int32Array(MAX_UNITS));
    this.towerHurt.push(0);
    this.counts.push(0);
    this.raises.push(false);
    this.fallen.push(0);
    this.arms.push(1);
    this.vigor.push(1);
    this.edge.push(0);
    this.faceX = new Float32Array(MAX_UNITS);
    this.faceY = new Float32Array(MAX_UNITS);
    this.killer = new Int8Array(MAX_UNITS);
    this.goal = new Int8Array(MAX_UNITS);
    this.rallied = new Uint8Array(MAX_UNITS);
    this.lane = new Uint8Array(MAX_UNITS);
    this.deployed = [0, 0, 0];
  }

  spawn(type, side, x, y, power = PLAIN, expires = 0) {
    if (!this.alive[side]) return -1;
    const i = super.spawn(type, side, x, y, power, expires);
    if (i < 0) return i;
    const b = TRI_BASES[side];
    this.faceX[i] = b.dx;
    this.faceY[i] = b.dy;
    this.killer[i] = -1;
    this.lane[i] = triLane(triWidth(b, x, y));
    this.rallied[i] = triDepth(b, x, y) >= TRI_WALL_DEPTH ? 1 : 0;
    this.goal[i] = (side + 1 + this.deployed[side]++ % 2) % 3;
    return i;
  }

  roomAtEdge(side) {
    const b = TRI_BASES[side], room = Array(ROWS).fill(12);
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i] || this.side[i] !== side || triDepth(b, this.x[i], this.y[i]) > 7.2) continue;
      room[triLane(triWidth(b, this.x[i], this.y[i]))] -= 4 * RADIUS[this.type[i]] ** 2;
    }
    return room;
  }

  enter(type, side, row, remaining, power) {
    const order = UNITS_PER_BUILDING[UNITS[type].level] - remaining;
    const lateral = (row - 2) * 4 + (order % 3 === 0 ? 0 : order % 3 === 1 ? -1.16 : 1.16);
    const point = triPoint(side, 4.2, lateral);
    const i = this.spawn(type, side, point.x, point.y, power);
    if (i < 0) return 0;
    this.lane[i] = row;
    return 4 * RADIUS[type] ** 2;
  }

  eliminate(side) {
    if (!this.alive[side]) return;
    this.alive[side] = false;
    let withdrawn = 0;
    this.shots = this.shots.filter(shot => shot.side !== side && shot.defender !== side);
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      if (this.side[i] === side) {
        if (this.type[i] !== RISEN) withdrawn++;
        this.remove(i);
      } else if (this.target[i] >= 0 && this.side[this.target[i]] === side) {
        this.target[i] = -1;
        this.targetId[i] = 0;
      }
    }
    if (withdrawn) this.events?.push({ kind: 'withdraw', side, count: withdrawn });
    this.wallHurt[side].fill(0);
    this.towerHurt[side] = 0;
  }

  step(tick, walls = TRI_OPEN) {
    super.step(tick, walls);
  }

  save() {
    return {
      ...super.save(),
      alive: [...this.alive], deployed: [...this.deployed],
      lane: Array.from(this.lane.subarray(0, this.top)),
      goal: Array.from(this.goal.subarray(0, this.top)),
      rallied: Array.from(this.rallied.subarray(0, this.top)),
    };
  }

  load(saved, renew, long = 1, wide = 1) {
    super.load(saved, renew, long, wide);
    this.alive = [...saved.alive];
    this.deployed = [...saved.deployed];
    this.lane.set(saved.lane);
    this.goal.set(saved.goal);
    this.rallied.set(saved.rallied);
    this.killer.fill(-1);
  }

  // 같은 칸의 유닛은 슬롯 순으로 저장한다. 어느 화면을 보는지와 관계없이 동률을 같은 순서로 푼다.
  fillGrid() {
    const { top, id, side, x, y, start, items, cursor } = this;
    for (const offsets of start) offsets.fill(0);
    for (let i = 0; i < top; i++) {
      if (id[i]) start[side[i]][boxY(y[i]) * BOXES_X + boxX(x[i]) + 1]++;
    }
    for (let owner = 0; owner < 3; owner++) {
      const offsets = start[owner];
      for (let box = 1; box < offsets.length; box++) offsets[box] += offsets[box - 1];
      cursor.set(offsets);
      for (let i = 0; i < top; i++) {
        if (id[i] && side[i] === owner) items[owner][cursor[boxY(y[i]) * BOXES_X + boxX(x[i])]++] = i;
      }
    }
  }

  nearestEnemy(side, px, py, sight, canHitAir = true, except = -1, ambush = false) {
    let best = -1, d2 = sight * sight;
    const x0 = boxX(px - sight), x1 = boxX(px + sight);
    const y0 = boxY(py - sight), y1 = boxY(py + sight);
    for (let p = 0; p < 3; p++) {
      if (p === side || !this.counts[p]) continue;
      const start = this.start[p], items = this.items[p];
      for (let row = y0; row <= y1; row++) {
        const end = start[row * BOXES_X + x1 + 1];
        for (let k = start[row * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          if (j === except || (!canHitAir && this.airborne[j])) continue;
          const d = (this.x[j] - px) ** 2 + (this.y[j] - py) ** 2;
          if (d > d2 || (d === d2 && best >= 0 && j > best)) continue;
          if (ambush && (!UNITS[this.type[j]].shot || !this.blinkClear(px, py, this.x[j], this.y[j], 0))) continue;
          d2 = d;
          best = j;
        }
      }
    }
    return best;
  }

  // 성벽의 옆을 돌아 안으로 들어가거나 두 구간 사이를 비스듬히 넘는 경로도 차단한다.
  // 선분이 성벽 두께와 만나는 구간 전체가 파괴된 성문 안에 들어가야 한다.
  blinkClear(px, py, tx, ty, radius, friendly = -1) {
    const width = WALL_THICK + radius - 0.00001;
    for (let p = 0; p < 3; p++) {
      if (!this.alive[p] || p === friendly) continue;
      const b = TRI_BASES[p];
      const start = triDepth(b, px, py) - TRI_WALL_DEPTH;
      const end = triDepth(b, tx, ty) - TRI_WALL_DEPTH;
      if (Math.min(start, end) >= width || Math.max(start, end) <= -width) continue;
      const a = triWidth(b, px, py), delta = triWidth(b, tx, ty) - a;
      const u = start === end ? 0 : (-width - start) / (end - start);
      const v = start === end ? 1 : (width - start) / (end - start);
      const x0 = a + delta * Math.max(0, Math.min(u, v));
      const x1 = a + delta * Math.min(1, Math.max(u, v));
      const left = Math.min(x0, x1) - radius, right = Math.max(x0, x1) + radius;
      if (left < -10 || right > 10) return false;
      for (let row = triLane(left); row <= triLane(right); row++) {
        if (this.walls[p][row] > 0) return false;
      }
    }
    return true;
  }

  blink(i, tick) {
    const { x, y, type, id } = this;
    const side = this.side[i], unit = UNITS[type[i]];
    const fromX = x[i], fromY = y[i];
    const t = this.nearestEnemy(side, fromX, fromY, unit.trait.blink, false, -1, true);
    if (t < 0) return false;
    if (this.gap(i, t) <= unit.range) {
      this.target[i] = t;
      this.targetId[i] = id[t];
      return false;
    }
    const r = unit.radius, reach = r + RADIUS[type[t]] + 0.12;
    const dx = x[t] - fromX, dy = y[t] - fromY;
    const scale = reach / (Math.sqrt(dx * dx + dy * dy) || 1);
    for (let k = 0; k < BLINK_OFFSETS.length; k++) {
      const [forward, across] = BLINK_OFFSETS[(id[i] + k) % BLINK_OFFSETS.length];
      const tx = x[t] + (forward * dx - across * dy) * scale;
      const ty = y[t] + (forward * dy + across * dx) * scale;
      if (Math.abs(tx) > TRI_X - r || Math.abs(ty) > TRI_Z - r) continue;
      if (TRI_BASES.some((b, s) => this.alive[s] && triDistance2(b, tx, ty) < (TOWER_RADIUS + r) ** 2)) continue;
      if (!this.blinkClear(fromX, fromY, tx, ty, r) || !this.blinkClear(tx, ty, x[t], y[t], 0)) continue;
      x[i] = tx;
      y[i] = ty;
      this.target[i] = t;
      this.targetId[i] = id[t];
      this.moveReady[i] = tick + unit.trait.cooldown;
      this.events?.push({ kind: 'blink', side, type: type[i], x: x[i], y: y[i], fromX, fromY });
      return true;
    }
    return false;
  }

  towerGap(i, owner = this.goal[i]) {
    return Math.sqrt(triDistance2(TRI_BASES[owner], this.x[i], this.y[i])) - TOWER_RADIUS - RADIUS[this.type[i]];
  }

  act(i, tick) {
    const { x, y, type, id, cool } = this;
    const side = this.side[i], home = TRI_BASES[side];
    const unit = UNITS[type[i]], tactic = unit.trait;
    const px = x[i], py = y[i], r = unit.radius;
    const safe = tactic?.retreat ? unit.range * tactic.retreat : 0;
    let speed = unit.speed * this.haste[i] * (this.coldUntil[i] > tick ? CHILL_SPEED : 1);
    let t = this.target[i];
    if (t >= 0 && (!id[t] || id[t] !== this.targetId[i] || (!unit.shot && this.airborne[t]))) t = -1;
    let gap = t < 0 ? Infinity : this.gap(i, t);
    if (gap > unit.range && (tick === 1 || (tick + i) % 5 === 0 || t !== this.target[i])) {
      t = this.nearestEnemy(side, px, py, Math.max(11, unit.range + 1.5), Boolean(unit.shot));
      gap = t < 0 ? Infinity : this.gap(i, t);
    }
    if (safe && gap > safe && (tick + i) % 4 === 0) {
      const threat = this.nearestEnemy(side, px, py, safe + r + MAX_RADIUS);
      if (threat >= 0 && this.gap(i, threat) < safe) {
        t = threat;
        gap = this.gap(i, t);
      }
    }

    // 중앙에 모인 뒤 병력을 양쪽 기지로 나눈다. 적을 쫓아 다른 기지 가까이
    // 도착했다면 그쪽을 먼저 공략하고, 기지가 탈락하면 남은 적에게 간다.
    if (px * px + py * py <= 36) this.rallied[i] = 1;
    let owner = this.goal[i];
    if (!this.alive[owner]) owner = 3 - side - owner;
    for (let p = 0; p < 3; p++) {
      if (p === side || !this.alive[p]) continue;
      if (triDistance2(TRI_BASES[p], px, py) < 13 * 13) {
        owner = p;
        this.rallied[i] = 1;
      }
    }
    if (t >= 0 && !unit.shot && !this.blinkClear(px, py, x[t], y[t], 0, side)) {
      owner = this.side[t];
      this.rallied[i] = 1;
      t = -1;
      gap = Infinity;
    }
    this.goal[i] = owner;
    if (t < 0 || t !== this.target[i]) this.moveUntil[i] = 0;
    this.target[i] = t;
    this.targetId[i] = t < 0 ? 0 : id[t];

    let tx = px, ty = py, move = 1;
    if (gap <= unit.range) {
      tx = x[t];
      ty = y[t];
      move = 0;
      if (!cool[i]) this.strike(i, t, tick);
      if (tactic?.dash) this.moveUntil[i] = 0;
      if (safe && gap < safe) {
        if (tick >= this.moveReady[i]) {
          this.moveUntil[i] = tick + Math.round(0.4 * TICK_RATE);
          this.moveReady[i] = tick + Math.round(1.5 * TICK_RATE);
        }
        if (tick < this.moveUntil[i]) move = -0.76;
      }
    } else if (t >= 0) {
      tx = x[t];
      ty = y[t];
      if (tactic?.dash && !cool[i]) {
        if (gap <= tactic.dash && tick >= this.moveReady[i]) {
          this.moveUntil[i] = tick + TICK_RATE / 2;
          this.moveReady[i] = tick + 4 * TICK_RATE;
          this.events?.push({ kind: 'dash', x: px, y: py, type: type[i] });
        }
        if (tick < this.moveUntil[i]) speed = Math.min(speed * 2, gap);
      }
    } else if (!this.rallied[i] || !this.alive[owner]) {
      // 서로 다른 배치 줄은 집결 지점에서도 좌우 순서를 유지한다.
      const offset = (this.lane[i] - 2) * 1.55;
      tx = -home.dy * offset;
      ty = home.dx * offset;
    } else {
      const base = TRI_BASES[owner];
      const depth = triDepth(base, px, py), across = triWidth(base, px, py);
      const row = triLane(across), center = (row - 2) * 4;
      if (depth <= TRI_WALL_DEPTH - WALL_THICK - r) {
        tx = base.x;
        ty = base.y;
        if (this.towerGap(i, owner) <= unit.range) {
          move = 0;
          if (!cool[i]) this.strikeTower(i, tick);
        }
      } else if (this.walls[owner][row] > 0) {
        const point = triPoint(owner, TRI_WALL_DEPTH + WALL_THICK, center + triLimit(across - center, 1.8));
        tx = point.x;
        ty = point.y;
        // 성벽까지 절반 이상 전진한 뒤 공성한다. 중앙에서 짧은 위쪽 길만 바로 포격할 수 없게 한다.
        if (depth <= TRI_SIEGE_LINE[owner] && (px - tx) ** 2 + (py - ty) ** 2 <= (unit.range + r) ** 2) {
          move = 0;
          if (!cool[i]) this.strikeWall(i, tick);
        }
      } else {
        const point = triPoint(owner, TRI_WALL_DEPTH - 2.5, center);
        tx = point.x;
        ty = point.y;
      }
    }
    const dx = tx - px, dy = ty - py, distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > 0.0001) {
      this.faceX[i] = dx / distance;
      this.faceY[i] = dy / distance;
    }
    const scale = move * Math.min(speed, distance);
    this.moveUnit(i, this.faceX[i] * scale, this.faceY[i] * scale, r);
  }

  moveUnit(i, vx, vy, r) {
    const { x, y, type } = this;
    const px = x[i], py = y[i], fly = this.airborne[i];
    const x0 = boxX(px - r - MAX_RADIUS), x1 = boxX(px + r + MAX_RADIUS);
    const y0 = boxY(py - r - MAX_RADIUS), y1 = boxY(py + r + MAX_RADIUS);
    let sx = 0, sy = 0;
    for (let owner = 0; owner < 3; owner++) {
      const start = this.start[owner], items = this.items[owner];
      for (let row = y0; row <= y1; row++) {
        const end = start[row * BOXES_X + x1 + 1];
        for (let k = start[row * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          if (j === i || this.airborne[j] !== fly) continue;
          const dx = px - x[j], dy = py - y[j];
          const reach = r + RADIUS[type[j]], d2 = dx * dx + dy * dy;
          if (d2 >= reach * reach) continue;
          if (d2 < 1e-6) {
            sx += i < j ? -0.12 : 0.12;
            continue;
          }
          const d = Math.sqrt(d2), push = (reach - d) / d * RADIUS[type[j]] / reach;
          sx += dx * push;
          sy += dy * push;
        }
      }
    }
    const ease = 0.65 * 0.45 / Math.max(0.45, Math.sqrt(sx * sx + sy * sy));
    this.newX[i] = triLimit(px + vx + sx * ease, TRI_X - r);
    this.newY[i] = triLimit(py + vy + sy * ease, TRI_Z - r);
    this.keepOut(i, r);
  }

  keepOut(i, r) {
    const side = this.side[i];
    let x = this.newX[i], y = this.newY[i];
    for (let p = 0; p < 3; p++) {
      if (!this.alive[p]) continue;
      const b = TRI_BASES[p];
      if (p !== side) {
        const old = triDepth(b, this.x[i], this.y[i]) - TRI_WALL_DEPTH;
        const next = triDepth(b, x, y) - TRI_WALL_DEPTH;
        const half = WALL_THICK + r;
        if (Math.min(old, next) < half && Math.max(old, next) > -half &&
            !this.blinkClear(this.x[i], this.y[i], x, y, r, side)) {
          const push = (old >= 0 ? half : -half) - next;
          x += b.dx * push;
          y += b.dy * push;
        }
      }
      const body = TOWER_RADIUS + r, d2 = triDistance2(b, x, y);
      if (d2 < body * body) {
        const d = Math.sqrt(d2);
        x = b.x + (d ? (x - b.x) / d : b.dx) * body;
        y = b.y + (d ? (y - b.y) / d : b.dy) * body;
      }
    }
    this.newX[i] = triLimit(x, TRI_X - r);
    this.newY[i] = triLimit(y, TRI_Z - r);
  }

  strike(i, t, tick) {
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const kind = this.type[i], unit = UNITS[kind], side = this.side[i], foe = this.side[t];
    const base = unit.atk * this.boost[i] * this.arms[side], hitNo = ++this.hitNo[i];
    const attack = SHOOTERS[unit.model] ? shooterAttack : BRAWLERS[unit.model] ? brawlerAttack : null;
    const effect = attack?.(this, i, t, base, hitNo, UNITS);
    const atk = effect?.atk ?? base, chill = this.chills[i] || effect?.chill || 0;
    const x = this.x[i], y = this.y[i];
    let active = effect?.active;
    if (effect?.extra) {
      const other = this.nearestEnemy(side, x, y, unit.range, true, t);
      if (other >= 0) this.shoot(kind, side, x, y, other, this.x[other], this.y[other], effect.extra, tick, chill);
      else active = false;
    }
    if (active) this.events?.push({ kind: 'skill', type: kind, x, y });
    this.swing(i, tick);

    // 중앙 교전이 가장 가까운 위쪽 성에 피해를 주지 않게, 상대 성 앞에서만 공성 피해를 준다.
    const b = TRI_BASES[foe], depth = triDepth(b, x, y), across = triWidth(b, x, y);
    if (depth < TRI_WALL_DEPTH - WALL_THICK && this.towerGap(i, foe) < 6) {
      this.hitStructure(foe, -1, kind, atk * SIEGE_SHARE * (this.airborne[i] ? FLYER_SIEGE : 1), side);
    } else if (depth >= TRI_WALL_DEPTH && depth < TRI_WALL_DEPTH + 2 && Math.abs(across) < 10) {
      const row = triLane(across);
      if (this.walls[foe][row] > 0) this.hitStructure(foe, row, kind, atk * SIEGE_SHARE, side);
    }
    if (unit.shot) {
      this.shoot(kind, side, x, y, t, this.x[t], this.y[t], atk, tick, chill);
      return;
    }
    const dealt = this.hit(t, kind, atk, chill, x, y, side);
    if (unit.splash) this.burst(foe, this.x[t], this.y[t], kind, atk, t, chill, side);
    if (effect?.tentacles) this.lashTentacles(i, t, atk, effect.tentacles);
    const drain = unit.lifesteal + (effect?.drain ?? 0) + (unit.model === 'zombie' ? 0.5 : 0);
    if (drain && this.hp[i] < this.maxHp[i]) {
      this.hp[i] = Math.min(this.maxHp[i], this.hp[i] + dealt * drain);
      this.events?.push({ kind: 'drain', x, y, type: kind });
    }
  }

  hit(t, type, atk, chill, sourceX, sourceY, attackerSide) {
    const damage = super.hit(t, type, atk, chill, sourceX, sourceY, attackerSide);
    if (damage > 0) this.killer[t] = attackerSide ?? -1;
    return damage;
  }

  // 같은 폭발에 두 적 진영이 모두 들어올 수 있다. 주 대상과 아군은 제외한다.
  burst(foe, x, y, type, atk, main, chill, attackerSide) {
    const { splash } = UNITS[type];
    const x0 = boxX(x - splash), x1 = boxX(x + splash);
    const y0 = boxY(y - splash), y1 = boxY(y + splash);
    for (let p = 0; p < 3; p++) {
      if (p === attackerSide || !this.counts[p]) continue;
      const start = this.start[p], items = this.items[p];
      for (let row = y0; row <= y1; row++) {
        const end = start[row * BOXES_X + x1 + 1];
        for (let k = start[row * BOXES_X + x0]; k < end; k++) {
          const j = items[k];
          if (j !== main && (this.x[j] - x) ** 2 + (this.y[j] - y) ** 2 <= splash * splash) {
            this.hit(j, type, atk * SPLASH_SHARE, chill, x, y, attackerSide);
          }
        }
      }
    }
    this.events?.push({ kind: 'burst', type, x, y });
  }

  strikeWall(i, tick) {
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const owner = this.goal[i], across = triWidth(TRI_BASES[owner], this.x[i], this.y[i]);
    const center = (triLane(across) - 2) * 4;
    const wall = triPoint(owner, TRI_WALL_DEPTH + WALL_THICK, center + triLimit(across - center, 1.8));
    this.batter(i, wall.x, wall.y, 1, tick);
  }

  strikeTower(i, tick) {
    if (UNITS[this.type[i]].landing) this.land(i, tick);
    const b = TRI_BASES[this.goal[i]];
    const dx = this.x[i] - b.x, dy = this.y[i] - b.y;
    const near = TOWER_RADIUS / (Math.sqrt(dx * dx + dy * dy) || 1);
    this.batter(i, b.x + dx * near, b.y + dy * near, this.airborne[i] ? FLYER_SIEGE : 1, tick);
  }

  shoot(type, side, x0, y0, t, x1, y1, atk, tick, chill = 0, fromWall = false) {
    super.shoot(type, side, x0, y0, t, x1, y1, atk, tick, chill, fromWall);
    // 표적의 슬롯이 다른 유닛으로 바뀌어도 탈락한 진영의 투사체만 정리한다.
    const shot = this.shots[this.shots.length - 1];
    // 장판과 광역 주문은 첫 표적이 탈락해도 남은 적 진영을 맞힐 수 있다.
    if (!shot.caster || t < 0) shot.defender = t >= 0 ? this.side[t] : triClosest(x1, y1);
  }

  // 공통 투사체 처리기는 발사 진영과 착탄점을 보존한다. 건물 주인은 착탄점으로 구분한다.
  crack(foe, x, y, atk, type, attackerSide) {
    const side = triClosest(x, y), b = TRI_BASES[side];
    if (!this.alive[side] || side === attackerSide) return;
    const row = triDistance2(b, x, y) < 36 ? -1 : triLane(triWidth(b, x, y));
    if (row >= 0 && !this.walls[side][row]) return;
    this.hitStructure(side, row, type, atk, attackerSide);
    this.events?.push({ kind: row < 0 ? 'tower' : 'wall', side, row, x, y });
  }

  guardWalls(tick) {
    const { atk, period, range } = WALL_ATTACK;
    if (tick % period) return;
    for (let side = 0; side < 3; side++) {
      if (!this.alive[side]) continue;
      for (let row = 0; row < ROWS; row++) {
        if (this.walls[side][row] <= 0) continue;
        const { x, y } = triWall(side, row);
        const t = this.nearestEnemy(side, x, y, range);
        if (t >= 0) this.shoot(TOWER, side, x, y, t, this.x[t], this.y[t], atk, tick, 0, true);
      }
    }
  }

  guardTowers(tick) {
    const { atk, period, range } = UNITS[TOWER];
    if (tick % period) return;
    for (let side = 0; side < 3; side++) {
      if (!this.alive[side]) continue;
      const { x, y } = TRI_BASES[side];
      const t = this.nearestEnemy(side, x, y, range);
      if (t >= 0) this.shoot(TOWER, side, x, y, t, this.x[t], this.y[t], atk, tick);
    }
  }

  exposed(i, side) {
    return this.id[i] !== 0 && this.side[i] !== side &&
      triDistance2(TRI_BASES[side], this.x[i], this.y[i]) <= TRI_BOMB_RADIUS ** 2;
  }

  bomb(side) {
    if (!this.alive[side]) return;
    this.events?.push({ kind: 'bomb', side });
    for (let i = 0; i < this.top; i++) {
      if (!this.exposed(i, side)) continue;
      this.events?.push({ kind: 'die', slot: i, type: this.type[i], side: this.side[i],
        x: this.x[i], y: this.y[i], bombed: side, killerSide: side });
      this.remove(i);
    }
  }

  claim(x = 0, y = 0) {
    let closest = CHEST_REACH ** 2, winner = -1;
    const near = [closest, closest, closest];
    for (let i = 0; i < this.top; i++) {
      if (!this.id[i]) continue;
      const p = this.side[i];
      near[p] = Math.min(near[p], (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2);
    }
    for (let p = 0; p < 3; p++) {
      if (near[p] < closest) {
        closest = near[p];
        winner = p;
      } else if (near[p] === closest) winner = -1;
    }
    return winner;
  }

  die(i, tick) {
    const killerSide = this.killer[i], x = this.x[i], y = this.y[i];
    const risen = this.type[i] === RISEN;
    this.events?.push({ kind: 'die', slot: i, type: this.type[i], side: this.side[i], x, y,
      by: this.struckBy[i], killerSide });
    this.remove(i);
    if (!this.alive[killerSide] || !this.raises[killerSide] || risen) return;
    if (++this.fallen[killerSide] < RISE_EVERY) return;
    this.fallen[killerSide] = 0;
    if (this.spawn(RISEN, killerSide, x, y, PLAIN, tick + RISEN_TICKS) >= 0) {
      this.events?.push({ kind: 'rise', x, y, side: killerSide });
    }
  }
}
