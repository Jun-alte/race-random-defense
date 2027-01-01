// 광역 주문은 발사 순간의 지점과 방향을 고정한다. 발동 시의 모눈에서 적을 찾으므로
// 시전자가 사라져도 이어지고, 적이 범위를 벗어나면 피할 수 있다.
import { TICK_RATE } from './data.js';

// 초 단위 첫 발동 시각, 발동 간격과 횟수. 직선형의 radius는 반폭, reach는 표적 너머의 거리다.
export const CAST_AREAS = {
  undead:  { radius: 3,    delay: 1,    main: 1.10, other: 0.75 },
  machine: { radius: 3.3,  delay: 0.2,  chain: [1, 0.8, 0.7, 0.6, 0.5] },
  kingdom: { radius: 0.85, delay: 0.25, reach: 2, slope: 0.32, main: 1, other: 0.70 },
  plant:   { radius: 2.9,  delay: 0,    repeat: 5, interval: 0.5, main: 0.24, other: 0.18 },
  monster: { radius: 2.5,  delay: 0.2,  repeat: 3, interval: 0.3, reach: 2, main: 0.38, other: 0.25 },
  alien:   { radius: 1,    delay: 0.25, reach: 3.5, main: 1, other: 0.70 },
  deep:    { radius: 3.4,  delay: 0.1,  repeat: 8, interval: 0.1, reach: 3, trail: 1.2, main: 1, other: 0.65 },
  dragon:  { radius: 3.2,  delay: 0.8,  center: 1.2, main: 1.35, other: 0.65 },
};
const CAST_LIMIT = 6;
const castTicks = seconds => Math.round(seconds * TICK_RATE);

// 연쇄 대상은 발사 시점에 정한다. 같은 적은 두 번 선택하지 않으며,
// 도중에 전사한 적의 자리가 다른 유닛에 배정되어도 전격이 옮겨 가지 않는다.
function arcTargets(b, shot, count) {
  const { side, target, targetId, x1, y1, radius } = shot;
  const path = [{ x: x1, y: y1, target, id: targetId }];
  while (target >= 0 && path.length < count) {
    const { x, y } = path[path.length - 1];
    let best = -1, distance = radius * radius;
    b.scanEnemies(side, x - radius, y - radius, x + radius, y + radius, j => {
      if (b.isHidden(j, side)) return;
      const d = (b.x[j] - x) ** 2 + (b.y[j] - y) ** 2;
      if (d > distance || (d === distance && best >= 0 && b.id[j] > b.id[best])) return;
      for (const hop of path) if (hop.target === j) return;
      best = j;
      distance = d;
    });
    if (best < 0) break;
    path.push({ x: b.x[best], y: b.y[best], target: best, id: b.id[best] });
  }
  return path;
}

export function beginCast(b, shot, caster, distance) {
  const rule = CAST_AREAS[caster];
  shot.caster = caster;
  shot.radius = rule.radius;
  shot.length = distance + (rule.reach || 0);
  shot.dx = distance ? (shot.x1 - shot.x0) / distance : shot.side ? -1 : 1;
  shot.dy = distance ? (shot.y1 - shot.y0) / distance : 0;
  shot.lands = shot.born + castTicks(rule.delay) + ((rule.repeat || 1) - 1) * castTicks(rule.interval || 0);
  shot.pulse = 0;
  if (rule.chain) shot.chain = arcTargets(b, shot, rule.chain.length);
  if (caster === 'deep') shot.swept = [];
}

// 공통 hit를 거쳐 방어력, 원거리 피해 감소, 진영 강화, 피해량 집계와 킬 판정을 적용한다.
function hitCast(b, shot, j, share) {
  b.hit(j, shot.type, shot.atk * share, shot.chill, shot.x0, shot.y0, shot.side, (shot.baseAtk ?? shot.atk) * share);
}

function castArea(b, shot, rule) {
  const { side, x0, y0, x1, y1, dx, dy, radius, length, pulse, swept } = shot;
  const limit = CAST_LIMIT - (swept?.length || 0);
  if (!limit) return;
  // 두 판정 사이에 적이 파도와 교차해 빠지지 않도록 물결의 꼬리를 남긴다.
  // 뒤따라오는 같은 유닛은 swept로 거른다.
  const start = swept ? Math.max(0, length * pulse / rule.repeat - rule.trail) : 0;
  const end = swept ? length * (pulse + 1) / rule.repeat : length;
  const ax = rule.reach ? x0 + dx * start : x1, ay = rule.reach ? y0 + dy * start : y1;
  const bx = rule.reach ? x0 + dx * end : x1, by = rule.reach ? y0 + dy * end : y1;
  const pad = radius + (rule.slope || 0) * end;
  const targets = [], distances = [];
  b.scanEnemies(side, Math.min(ax, bx) - pad, Math.min(ay, by) - pad,
    Math.max(ax, bx) + pad, Math.max(ay, by) + pad, j => {
      const x = b.x[j], y = b.y[j];
      let d = (x - x1) ** 2 + (y - y1) ** 2;
      if (rule.reach) {
        const along = (x - x0) * dx + (y - y0) * dy;
        if (along < start || along > end) return;
        const across = Math.abs((y - y0) * dx - (x - x0) * dy);
        // 세 얼음 파편의 폭이 겹치는 부분에서도 한 번만 맞는다.
        if (across > radius && (!rule.slope || Math.abs(across - along * rule.slope) > radius)) return;
        if (swept?.includes(b.id[j])) return;
      } else if (d > radius * radius) return;
      // 유성은 실제 낙하 지점에 가까울수록 강하다. 다른 주문은 원래 표적부터 친다.
      if (!rule.center && b.id[j] === shot.targetId) d = -1;
      let k = targets.length;
      while (k && (d < distances[k - 1] || (d === distances[k - 1] && b.id[j] < b.id[targets[k - 1]]))) k--;
      if (k >= limit) return;
      for (let m = Math.min(targets.length, limit - 1); m > k; m--) {
        targets[m] = targets[m - 1];
        distances[m] = distances[m - 1];
      }
      targets[k] = j;
      distances[k] = d;
    });
  for (let k = 0; k < targets.length; k++) {
    const j = targets[k];
    const main = rule.center ? distances[k] <= rule.center ** 2 : distances[k] < 0;
    hitCast(b, shot, j, main ? rule.main : rule.other);
    if (swept) swept.push(b.id[j]);
  }
}

// born과 lands는 연출용으로도 쓰므로 바꾸지 않는다. 저장 중이던 다음 발동부터 재개한다.
export function landCast(b, shot, tick) {
  const { caster, type, side, x0: x, y0: y, x1: tx, y1: ty, dx, dy, radius, length } = shot;
  const rule = CAST_AREAS[caster];
  const count = rule.repeat || 1;
  const first = shot.born + castTicks(rule.delay);
  const interval = castTicks(rule.interval || 0);
  if (tick < first + shot.pulse * interval) return false;
  if (shot.target < 0) {
    // 성벽과 탑은 지속 공격이나 연쇄 개수에 상관없이 공성 피해를 한 번만 받는다.
    if (tick < shot.lands) return false;
    b.crack(shot.defender ?? 1 - side, tx, ty, shot.atk, type, side);
    b.events?.push({ kind: 'castHit', caster, type, side, x, y, tx, ty, dx, dy, radius, length, pulse: count - 1 });
    return true;
  }
  while (shot.pulse < count && tick >= first + shot.pulse * interval) {
    if (shot.chain) {
      for (let k = 0; k < shot.chain.length; k++) {
        const { target, id } = shot.chain[k];
        if (b.id[target] === id) hitCast(b, shot, target, rule.chain[k]);
      }
    } else castArea(b, shot, rule);
    b.events?.push({ kind: 'castHit', caster, type, side, x, y, tx, ty, dx, dy, radius, length, pulse: shot.pulse });
    shot.pulse++;
  }
  return shot.pulse === count;
}

export function copyShot(shot) {
  const copy = { ...shot };
  if (shot.chain) copy.chain = shot.chain.map(hop => ({ ...hop }));
  if (shot.swept) copy.swept = [...shot.swept];
  return copy;
}
