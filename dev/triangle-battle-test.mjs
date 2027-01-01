// node --test dev/triangle-battle-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { TRI_BASES, TRI_BOMB_RADIUS, TRI_X, TRI_Z, triPoint } from '../src/rules/triangle-map.js';
import { RISE_EVERY, RISEN, ROWS, TOWER, UNITS, WALL_HP, WALL_THICK } from '../src/rules/data.js';

const field = () => {
  const battle = new TriangleBattle();
  battle.events = [];
  battle.guarded = false;
  return battle;
};
const fort = () => TRI_BASES.map(() => Array(ROWS).fill(WALL_HP));
const kind = model => UNITS.findIndex(u => u.model === model);
const ground = kind('skeleton'), air = kind('bat'), shooter = kind('archer');
const spawnAt = (b, unit, side, point) => b.spawn(unit, side, point.x, point.y);

test('세 군대가 한곳에서 만나 상대 두 진영 모두와 교전한다', () => {
  const b = field(), walls = fort(), pairs = new Set();
  for (let p = 0; p < 3; p++) {
    for (let n = 7; n; n--) assert.ok(b.enter(ground, p, 2, n) > 0);
    assert.ok(b.roomAtEdge(p)[2] < 12);
  }
  assert.deepEqual(b.counts, [7, 7, 7]);
  let together = false;
  for (let t = 1; t <= 340; t++) {
    b.step(t, walls);
    const central = new Set();
    for (let i = 0; i < b.top; i++) {
      if (!b.id[i]) continue;
      if (b.x[i] ** 2 + b.y[i] ** 2 < 100) central.add(b.side[i]);
      const aim = b.target[i];
      if (aim >= 0 && b.struckAt[i] === t) {
        assert.notEqual(b.side[i], b.side[aim]);
        pairs.add([b.side[i], b.side[aim]].sort().join(''));
      }
    }
    if (central.size === 3) together = true;
  }
  assert.ok(together);
  assert.deepEqual([...pairs].sort(), ['01', '02', '12']);
  assert.ok(b.events.some(e => e.kind === 'die' && e.killerSide === 2));
});

test('모든 방향의 5개 성벽과 공중 이동을 막고 뚫린 성문으로만 탑에 도달한다', () => {
  for (let p = 0; p < 3; p++) {
    const base = TRI_BASES[p];
    for (let row = 0; row < ROWS; row++) {
      for (const unit of [ground, air, shooter]) {
        const b = field(), walls = fort();
        const i = spawnAt(b, unit, (p + 1) % 3, triPoint(p, 13, (row - 2) * 4));
        b.goal[i] = p;
        for (let t = 1; t <= 70; t++) {
          b.step(t, walls);
          const depth = (b.x[i] - base.x) * base.dx + (b.y[i] - base.y) * base.dy;
          assert.ok(depth >= 9 + WALL_THICK + UNITS[unit].radius - 0.0001);
        }
        assert.ok(b.wallHurt[p][row] > 0, [p, row, unit].join('/'));
        assert.deepEqual(b.towerHurt, [0, 0, 0]);
        walls[p][row] = 0;
        for (let t = 71; t < 180; t++) b.step(t, walls);
        assert.ok(b.towerHurt[p] > 0);
      }
    }
    const walls = fort(), b = field();
    b.walls = walls;
    for (const across of [-13, 13]) {
      const a = triPoint(p, 13, across), z = triPoint(p, 5, across);
      assert.equal(b.blinkClear(a.x, a.y, z.x, z.y, 0), false);
    }
  }
});

test('세 진영의 성벽과 탑이 공중 유닛에 명중한다', () => {
  for (let p = 0; p < 3; p++) {
    const b = field(), walls = fort();
    b.guarded = true;
    const i = spawnAt(b, air, (p + 1) % 3, triPoint(p, 11));
    b.maxHp[i] = b.hp[i] = 5000;
    const shots = new Set();
    for (let t = 1; t <= 45; t++) {
      b.step(t, walls);
      for (const shot of b.shots) {
        if (shot.side === p && shot.type === TOWER) shots.add(shot.fromWall ? 'wall' : 'tower');
      }
    }
    assert.equal(shots.size, 2);
    assert.ok(b.hp[i] < 5000);
    assert.equal(b.killer[i], p);
  }
});

test('근접은 지상만 공격하고 암살자는 성벽 너머 또는 공중 사수에게 뛰지 않는다', () => {
  for (let p = 0; p < 3; p++) {
    const b = field(), walls = fort();
    const a = b.spawn(kind('undeadAssassin'), p, 0, 0);
    const fly = b.spawn(kind('wraith'), (p + 1) % 3, 1, 0);
    const ranged = b.spawn(shooter, (p + 2) % 3, 5, 0);
    b.step(1, walls);
    assert.equal(b.target[a], ranged);
    assert.ok(b.events.some(e => e.kind === 'blink' && e.side === p));
    assert.equal(b.hp[fly], b.maxHp[fly]);
    assert.ok(b.hp[ranged] < b.maxHp[ranged]);

    const c = field();
    spawnAt(c, kind('machineAssassin'), (p + 1) % 3, triPoint(p, 12));
    spawnAt(c, shooter, p, triPoint(p, 7));
    c.step(1, walls);
    assert.ok(!c.events.some(e => e.kind === 'blink'));
  }
});

test('광역 공격은 적 두 진영에만 닿고, 아군만 회복한다', () => {
  const b = field();
  const caster = b.spawn(kind('mage'), 2, -4, 0);
  const friend = b.spawn(ground, 2, 1, 0);
  const first = b.spawn(ground, 0, 0, 0);
  const second = b.spawn(ground, 1, 0, 1);
  b.fillGrid();
  b.strike(caster, first, 1);
  b.landShots(100);
  assert.ok(b.hurt[first] > 0 && b.hurt[second] > 0);
  assert.equal(b.hurt[friend], 0);
  assert.equal(b.killer[second], 2);
  assert.equal(b.events.filter(e => e.kind === 'burst').length, 1);
  const healer = b.spawn(kind('priest'), 2, 1, 1);
  b.fillGrid();
  b.hp[friend] = b.hp[second] = 2;
  b.healAround(healer, 10, 101);
  assert.ok(b.mend[friend] > 0);
  assert.equal(b.mend[second], 0);
});

test('공격에 함께 참여해도 마지막 가해자에게만 해골병 부활을 준다', () => {
  const b = field();
  b.raises = [true, true, true];
  for (let n = 0; n < RISE_EVERY; n++) {
    const t = b.spawn(ground, 1, 0, 0);
    b.hit(t, ground, 1, 0, 0, 1, 0);
    b.hit(t, ground, 9999, 0, 0, -1, 2);
    b.settle(n);
  }
  assert.deepEqual(b.counts, [0, 0, 1]);
  assert.deepEqual(b.fallen, [0, 0, 0]);
  assert.equal(b.type[b.id.findIndex(Boolean)], RISEN);
  assert.ok(b.events.filter(e => e.kind === 'die').every(e => e.killerSide === 2));
});

test('중앙 상자의 동률, 반경 폭탄, 탈락 진영의 병력 및 탄환 정리', () => {
  const b = field();
  b.spawn(ground, 1, 1, 0);
  b.spawn(ground, 0, -1, 0);
  assert.equal(b.claim(), -1);
  b.spawn(ground, 2, 0, 0);
  assert.equal(b.claim(), 2);
  for (let s = 0; s < 3; s++) spawnAt(b, ground, s, triPoint(2, TRI_BOMB_RADIUS - 0.5));
  spawnAt(b, air, 0, triPoint(2, TRI_BOMB_RADIUS + 0.5));
  assert.equal(b.reach(2), 2);
  b.bomb(2);
  assert.deepEqual(b.counts, [2, 1, 2]);
  assert.deepEqual(b.events.filter(e => e.bombed === 2).map(e => e.side), [0, 1]);
  for (let s = 0; s < 3; s++) b.shoot(shooter, s, 0, 0, s, 3, 0, 10, 1);
  b.spawn(RISEN, 0, 0, 2);
  b.eliminate(0);
  assert.deepEqual(b.events.filter(e => e.kind === 'withdraw'), [{ kind: 'withdraw', side: 0, count: 2 }]);
  assert.equal(b.counts[0], 0);
  assert.deepEqual(b.alive, [false, true, true]);
  assert.ok(b.shots.length > 0 && b.shots.every(s => s.defender !== 0 && s.side !== 0));
  assert.equal(b.spawn(air, 0, 1, 2), -1);
});

test('112종 동시 전투의 좌표와 저장 후 재생이 결정적이다', () => {
  const b = field(), walls = fort();
  for (let i = 0; i < UNITS.length; i++) {
    if (!UNITS[i].building) continue;
    b.enter(i, i % 3, i % 5, 1);
  }
  assert.equal(b.top, 112);
  for (let tick = 1; tick <= 45; tick++) b.step(tick, walls);
  const restored = field();
  restored.load(b.save(), n => n);
  for (let tick = 46; tick <= 240; tick++) {
    b.step(tick, walls);
    restored.step(tick, walls);
    for (let i = 0; i < b.top; i++) {
      if (!b.id[i]) continue;
      const r = UNITS[b.type[i]].radius;
      assert.ok(Math.abs(b.x[i]) <= TRI_X - r + 1e-5 && Math.abs(b.y[i]) <= TRI_Z - r + 1e-5);
    }
  }
  assert.deepEqual(restored.save(), b.save());
});
