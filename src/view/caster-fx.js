import { CAST_AREAS } from '../rules/casters.js';
import { TICK_RATE } from '../rules/data.js';

// 마법의 이동과 예고 표시는 전투에서 정한 좌표·수명으로 계산한다.
// 명중 후 잔광은 castHit에서만 만든다. 화면을 전환해도 시전을 다시 시작하지 않는다.
const CAST_TAU = Math.PI * 2;
const CAST_SHADE = [0.17, 0.05, 0.29];
const CAST_VINE = [0.13, 0.41, 0.03];
const CAST_ROCK = [0.4, 0.17, 0.09];
const CAST_SEA = [0.03, 0.36, 0.61];
const CAST_BASALT = [0.21, 0.085, 0.1];

function casterCircle(r, x, z, radius, color, p) {
  const size = radius * 2;
  const inner = size * (1 - p);
  r.mark('disc', x, z, size, size, ...color, 0.25 + 0.26 * p);
  r.mark('ring', x, z, size, size, ...color, 0.93);
  r.mark('ring', x, z, inner, inner, ...color, 0.72);
}

// 등불에서 흘러나온 혼들이 소용돌이를 그리며 표식 안으로 모인다.
function casterSpirits(scene, shot, p, height, color, blast, detail) {
  const r = scene.renderer;
  const { x0, y0, x1, y1, radius } = shot;
  casterCircle(r, x1, y1, radius, color, p);
  const travel = Math.min(1, p * 3);
  const cx = x0 + (x1 - x0) * travel, cz = y0 + (y1 - y0) * travel;
  const reach = radius * Math.sin(Math.PI * Math.pow(p, 0.73)) * 0.89;
  const lift = height * (1 - p) + 0.37 + 1.74 * Math.sin(Math.PI * p);
  const size = 0.43 + 0.22 * p;
  for (let i = 0; i < 3; i++) {
    const angle = p * 8 + i * CAST_TAU / 3;
    const s = Math.sin(angle), c = Math.cos(angle);
    const x = cx + c * reach, z = cz + s * reach, y = lift + s * 0.37;
    r.cube(x, y, z, 0.4, 0.3, size, size, size, ...blast, 1);
    r.flare?.(x, y, z, 1.3, 1.12, angle, color, detail ? 0.81 : 0.33);
    if (!detail) continue;
    for (let side = -1; side <= 1; side += 2) {
      r.cube(x + side * 0.11, y + 0.12, z + 0.23, 0, 0, 0.09, 0.15, 0.13, ...CAST_SHADE);
    }
    scene.drawLine(x, y, z, x + s * 0.52, y - 0.48, z - c * 0.52, 0.31, color, 1);
    scene.drawLine(x + s * 0.52, y - 0.48, z - c * 0.52, x + s * 1.09, y - 0.61, z - c * 1.09, 0.13, color, 1);
  }
}

// 연쇄 경로는 발사 때 확정된다. 전류만 지그재그로 떨고 도착점은 흔들리지 않는다.
function casterChain(scene, shot, p, height, targetY, style, detail) {
  const { color, blast, width, bend } = style;
  let x = shot.x0, z = shot.y0, y = height;
  for (let i = 0; i < shot.chain.length; i++) {
    const target = shot.chain[i];
    const tx = target.x, tz = target.y, ty = i ? 1.2 : targetY;
    const dx = tx - x, dz = tz - z;
    const span = Math.hypot(dx, dz) || 1;
    const steps = detail ? Math.min(8, 2 + Math.ceil(span * 0.66)) : 2;
    const q = Math.min(1, Math.max(0, p * 2.2 - 0.18 * i));
    if (!q) break;
    let ax = x, ay = y, az = z;
    for (let j = 1; j <= steps; j++) {
      const d = j / steps;
      const offset = j === steps ? 0 : bend * Math.min(1, span * 0.42) * Math.sin(j * 2.78 + p * 17 + i);
      const bx = x + dx * d - dz * offset / span, bz = z + dz * d + dx * offset / span;
      const by = y + (ty - y) * d + offset * 0.81;
      scene.drawLine(ax, ay, az, bx, by, bz, width * q, color, 1);
      if (detail === 2) scene.drawLine(ax, ay + 0.08, az, bx, by + 0.08, bz, 0.09 * q, blast, 1);
      ax = bx; ay = by; az = bz;
    }
    scene.renderer.flare?.(tx, ty, tz, 1.52, 1.27, 0.48 * i, color, q * (detail ? 1.1 : 0.43));
    x = tx; y = ty; z = tz;
  }
}

// 책에서 펼쳐진 얼음 결정의 세 갈래가 전방 끝까지 관통한다.
function casterIce(scene, shot, p, height, targetY, color, blast, detail) {
  const { x0, y0, dx, dy, length } = shot;
  const r = scene.renderer;
  const y = height + (targetY - height) * p;
  const d = p * length, tail = Math.max(0, d - 4);
  for (let i = -1; i <= 1; i++) {
    const vx = dx + dy * i * CAST_AREAS.kingdom.slope, vz = dy - dx * i * CAST_AREAS.kingdom.slope;
    const x = x0 + vx * d, z = y0 + vz * d;
    const yaw = Math.atan2(vx, vz);
    const w = i ? 0.32 : 0.44;
    scene.drawLine(x0 + vx * tail, y + 0.18, y0 + vz * tail, x, y, z, 0.14, color, 1);
    r.cube(x, y, z, yaw, 0.1, w, w, 1.28, ...color, 1);
    r.cube(x + vx * 0.65, y - 0.07, z + vz * 0.65, yaw, 0.1, 0.19, 0.19, 0.72, ...blast, 1);
    r.flare?.(x, y, z, 1.53, 1.07, yaw, color, detail ? 0.92 : 0.31);
    if (detail) {
      r.cube(x - vx * 0.48, y + 0.16, z - vz * 0.48, yaw, 0.39, 0.22, 0.29, 1.12, ...blast, 1);
      r.light(x, 0, z, yaw, 0.47, y + 0.72, 1.6, ...color, 0.36);
    }
  }
}

// 땅을 타고 엮인 장미 덩굴은 반 초마다 가시가 튀어나온다.
function casterBriar(scene, shot, p, color, blast, detail) {
  const r = scene.renderer;
  const { x1, y1, radius } = shot;
  const beats = p * (CAST_AREAS.plant.repeat - 1);
  const pulse = (1 - beats % 1) ** 2;
  const size = radius * 2;
  r.mark('ring', x1, y1, size, size, ...color, 0.97);
  r.mark('disc', x1, y1, size, size, ...CAST_VINE, 0.56);
  const n = 6 + 3 * detail;
  const step = CAST_TAU / n;
  const reach = radius * 0.9;
  for (let k = 0; k < n; k++) {
    const angle = k * step;
    const c = Math.cos(angle), s = Math.sin(angle);
    const x = x1 + c * reach, z = y1 + s * reach;
    const h = 0.36 + pulse * 0.92 + 0.19 * Math.sin(k * 2 + beats * CAST_TAU);
    if (detail) {
      scene.drawLine(x, 0.17, z, x1 + Math.cos(angle + step) * reach, 0.17, y1 + Math.sin(angle + step) * reach, 0.22, CAST_VINE, 0.3);
    }
    scene.drawLine(x, 0.16, z, x - c * 0.28, h, z - s * 0.28, 0.18, color, 0.69);
    if (k % 3 === 0) {
      r.cube(x, h, z, angle, 0.73, 0.55, 0.43, 0.55, ...blast, 0.85);
      if (detail) r.cube(x, h + 0.18, z, angle + 0.78, 0.23, 0.29, 0.3, 0.29, 1, 0.83, 0.2, 1);
      r.flare?.(x, h, z, 1.26, 1, angle, blast, 0.9 * pulse);
    }
  }
}

// 북소리에 맞춰 호를 그리며 솟는 바위가 세 번 밀려 나간다.
function casterQuake(scene, shot, elapsed, color, blast, detail) {
  const { delay, interval } = CAST_AREAS.monster;
  const p = elapsed < delay ? elapsed / delay : ((elapsed - delay) / interval) % 1;
  const { x0, y0, dx, dy, length, radius } = shot;
  const r = scene.renderer;
  const yaw = Math.atan2(dx, dy);
  const n = 4 + detail * 2;
  const beat = Math.sin(Math.PI * p);
  let ax, az;
  for (let i = 0; i <= n; i++) {
    const side = 2 * i / n - 1;
    const d = Math.max(0, length * p - side * side * 0.91 * beat);
    const lateral = radius * side * (0.56 + 0.44 * p);
    const x = x0 + dx * d + dy * lateral, z = y0 + dy * d - dx * lateral;
    const h = 0.24 + beat * (0.56 + 0.74 * (i % 2));
    if (i) scene.drawLine(ax, 0.2, az, x, 0.2, z, 0.21, blast, 1);
    r.cube(x, h * 0.32, z, yaw + i, 0.47, 0.54, h, 0.49, ...CAST_ROCK, 0.12);
    if (detail) r.light(x, 0.24, z, yaw, 0.48, h * 2, 0.35, ...color, 0.65);
    ax = x; az = z;
  }
  const span = 1 + 2.8 * p;
  r.flare?.(x0, 1.24, y0, span, span, yaw, color, (1 - p) * (detail ? 1.1 : 0.4), 1);
}

// 서로 마주 보는 균열의 입구 둘레를 보랏빛 결정이 공전한다.
function casterRift(scene, shot, p, height, color, blast, detail) {
  const { x0, y0, dx, dy, length, radius } = shot;
  const r = scene.renderer;
  const yaw = Math.atan2(dx, dy);
  const open = Math.min(1, p * 3.2);
  const n = 4 + 2 * detail;
  for (let end = 0; end <= 1; end++) {
    const x = x0 + dx * length * end, z = y0 + dy * length * end;
    const spin = p * (end ? 3 : -3);
    const spread = (0.14 + open) * radius;
    r.flare?.(x, height, z, spread * 1.26, spread * 1.72, 0, color, 0.91, 1);
    r.cube(x, height, z, yaw, 0, spread * 1.15, spread * 1.69, 0.29, ...CAST_SHADE, 0.75);
    for (let k = 0; k < n; k++) {
      const a = k * CAST_TAU / n + spin, lateral = Math.cos(a) * spread * 0.74;
      r.cube(x + dy * lateral, height + Math.sin(a) * spread * 1.1, z - dx * lateral,
        yaw + spin, a, 0.27, 0.34, 0.22, ...(k % 2 ? color : blast), 1);
    }
  }
  const d = length * Math.min(1, p * 1.84);
  const x = x0 + dx * d, z = y0 + dy * d;
  scene.drawLine(x0, height, y0, x, height, z, 0.17 + p * 0.27, color, 1);
  scene.drawLine(x0, height + 0.13, y0, x, height + 0.13, z, 0.14, blast, 1);
  if (detail) r.light((x0 + x) / 2, 0.03, (y0 + z) / 2, yaw, radius * 2, height + 0.62, d, ...color, 0.21);
}

// 해일 앞면에 흰 포말을 얹고 뒤편에 잘게 부서지는 물보라를 남긴다.
function casterTide(scene, shot, p, color, blast, detail) {
  const { x0, y0, dx, dy, length, radius } = shot;
  const r = scene.renderer;
  const yaw = Math.atan2(dx, dy);
  const n = 6 + 3 * detail;
  const width = 2 * radius / n;
  const lift = Math.min(1, 0.27 + p * 4, 0.46 + (1 - p) * 3);
  for (let i = 0; i < n; i++) {
    const side = (2 * i + 1) / n - 1, phase = i * 1.39 + p * 17;
    const d = Math.max(0, length * p - 0.58 * side * side);
    const x = x0 + dx * d + dy * radius * side, z = y0 + dy * d - dx * radius * side;
    const h = (1.77 - 0.76 * side * side + 0.21 * Math.sin(phase)) * lift;
    r.cube(x - dx * 0.45, h * 0.35, z - dy * 0.45, yaw, -0.66, width * 1.05, 0.69, h * 1.36, ...color, 0.76);
    r.cube(x, h * 0.84, z, yaw, 0.33, width, 0.27, 0.57, ...blast, 1);
    if (!detail) continue;
    r.cube(x - dx * 1.11, 0.22, z - dy * 1.11, yaw, -0.24, width, 0.35, 1.56, ...CAST_SEA, 0.72);
    const spray = (p * 3.7 + 0.36 * i) % 1;
    const w = (1 - spray) * 0.24;
    r.cube(x + dx * spray, h + Math.sin(Math.PI * spray), z + dy * spray, phase, phase, w, w, w, ...blast, 1);
    if (i % 2) r.flare?.(x, h, z, width * 1.93, h * 0.89, phase, color, 0.63);
  }
}

// 중심의 작은 표식은 추가 피해 범위이다. 운석은 마지막 반초에 가속한다.
function casterMeteor(scene, shot, p, color, blast, detail) {
  const { x1, y1, dx, dy, radius } = shot;
  const r = scene.renderer;
  casterCircle(r, x1, y1, radius, color, p);
  const core = CAST_AREAS.dragon.center * 2;
  r.mark('ring', x1, y1, core, core, ...blast, 1);
  if (p < 0.28) return;
  const descent = (p - 0.28) / 0.72;
  const left = 1 - descent * descent;
  const x = x1 - dx * 5 * left, y = 0.6 + 10 * left, z = y1 - dy * 5 * left;
  const spin = 7 * p;
  r.cube(x, y, z, spin, 0.51, 1.23, 1.23, 1.23, ...color, 1);
  r.cube(x, y, z, spin + 0.7, spin, 1.31, 1.33, 1.26, ...CAST_BASALT, 0.55);
  r.flare?.(x, y, z, 2.54, 2.21, 0.23, color, detail ? 1.22 : 0.48);
  const count = detail * 2 + 1;
  for (let i = 0; i < count; i++) {
    const a = i * CAST_TAU / count + spin;
    const ox = x + Math.cos(a) * 0.49, oz = z + Math.sin(a) * 0.49;
    const len = (2 + 2.1 * Math.cos(a) ** 2) * (0.49 + descent);
    scene.drawLine(ox, y + 0.28, oz, ox - dx * len * 0.5, y + len, oz - dy * len * 0.5, 0.32, i % 2 ? color : blast, 1);
  }
}

export function drawCasterShot(scene, shot, p, height, targetY, style, detail) {
  const { color, blast } = style;
  const elapsed = (shot.lands - shot.born) * p / TICK_RATE;
  if (elapsed < 0.24 && detail) {
    scene.renderer.flare?.(shot.x0, height, shot.y0, 2.3, 1.68, 0, color, 1 - elapsed / 0.24);
  }
  switch (shot.caster) {
    case 'undead': return casterSpirits(scene, shot, p, height, color, blast, detail);
    case 'machine': return casterChain(scene, shot, p, height, targetY, style, detail);
    case 'kingdom': return casterIce(scene, shot, p, height, targetY, color, blast, detail);
    case 'plant': return casterBriar(scene, shot, p, color, blast, detail);
    case 'monster': return casterQuake(scene, shot, elapsed, color, blast, detail);
    case 'alien': return casterRift(scene, shot, p, height, color, blast, detail);
    case 'deep': return casterTide(scene, shot, p, color, blast, detail);
    case 'dragon': return casterMeteor(scene, shot, p, color, blast, detail);
  }
}

// 충돌 효과는 기존 수량 제한·동일 지점 합치기를 사용한다.
export function addCasterHit(scene, event, { color, blast }) {
  const { caster, x, y, tx, ty, dx, dy, radius, length, pulse } = event;
  const { impacts, clock, detail } = scene;
  if (caster === 'deep') {
    const progress = (pulse + 1) / CAST_AREAS.deep.repeat;
    const wx = x + dx * length * progress, wz = y + dy * length * progress;
    if (progress === 1) impacts.push(clock, wx, 0.66, wz, color, radius * 0.7, 'cast');
    if (detail) scene.scatter(2, wx, 0.94, wz, blast, { speed: 2, up: 3, size: 0.21, wide: 1.7, life: 0.33, glow: 1 });
    return;
  }
  if (caster === 'plant') {
    scene.addRing(tx, ty, radius * 2, blast, 0.34);
    if (detail) scene.scatter(3, tx, 0.38, ty, blast, { speed: 3.6, up: 3.2, size: 0.26, wide: radius, life: 0.47, glow: 1 });
    return;
  }
  if (caster === 'monster') {
    impacts.push(clock, tx, 0.41, ty, color, 1.58, 'blast');
    if (detail) scene.scatter(5, tx, 0.25, ty, CAST_ROCK, { speed: 3.4, up: 4, size: 0.35, wide: radius, life: 0.52 });
    return;
  }
  if (caster === 'kingdom') {
    for (let i = -1; i <= 1; i++) {
      const offset = i * CAST_AREAS.kingdom.slope * length;
      const px = x + dx * length + dy * offset, pz = y + dy * length - dx * offset;
      impacts.push(clock, px, 0.99, pz, color, 1.29);
      if (detail) scene.addPillar(px, pz, 0.76, 2.6, blast, 0.24, 0);
    }
    return;
  }
  if (caster === 'machine' || caster === 'alien') {
    const ex = caster === 'alien' ? x + dx * length : tx;
    const ez = caster === 'alien' ? y + dy * length : ty;
    impacts.push(clock, ex, 1.2, ez, color, 1.74, 'cast');
    if (detail) scene.scatter(4, ex, 1.15, ez, blast, { speed: 4.1, up: 3.6, size: 0.19, life: 0.35, glow: 1 });
    return;
  }
  const meteor = caster === 'dragon';
  impacts.push(clock, tx, 0.72, ty, color, radius * 0.94, 'blast');
  scene.addRing(tx, ty, radius * 2.1, blast, 0.47);
  scene.addPillar(tx, ty, meteor ? 2.4 : 1.8, meteor ? 5.8 : 4.5, color, 0.39, 0);
  if (!detail) return;
  scene.scatter(5 * detail, tx, 0.52, ty, blast, {
    speed: meteor ? 6 : 3.2, up: 5, gravity: meteor ? 10 : 2, size: 0.29, life: 0.63, glow: 1,
  });
  if (meteor) scene.scatter(5, tx, 0.43, ty, CAST_BASALT, { speed: 4.2, up: 5.4, size: 0.49, life: 0.74 });
}
