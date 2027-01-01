import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle } from '../src/rules/battle.js';
import { RACES, ROWS, TICK_RATE, UNITS, WALL, teamField } from '../src/rules/data.js';

const [militia, bow] = RACES.kingdom.kinds[0];
const kind = model => UNITS.findIndex(u => u.model === model);

for (const n of [1, 2, 3]) {
  for (const type of [militia, bow]) {
    test(n + '대' + n + ' 양 끝 길의 ' + UNITS[type].name + '가 성벽을 공격하기 전에 서로 교전한다', () => {
      const b = new Battle(teamField(n));
      b.guarded = false;
      b.enter(type, 0, 0, UNITS[type].squadSize, undefined, 0);
      b.enter(type, 1, ROWS - 1, UNITS[type].squadSize, undefined, n - 1);
      assert.ok(Math.abs(b.y[0] - b.y[1]) > b.field.halfDepth);
      for (let t = 1; t <= 30 * TICK_RATE; t++) {
        b.step(t);
        assert.ok(!b.wallHurt.flat().some(Boolean));
        if (b.hurtAt[0] > 0 && b.hurtAt[1] > 0) break;
      }
      for (const i of [0, 1]) {
        assert.ok(b.hp[i] < b.maxHp[i] && b.hp[i] > 0);
        assert.ok(Math.abs(b.x[i]) < WALL);
      }
    });
  }
}

test('가까운 옆길의 적을 우선하고 먼 길의 은신과 공중 전용 조건을 지킨다', () => {
  const b = new Battle();
  const a = b.spawn(militia, 0, 0, 6);
  b.spawn(militia, 1, 9, 6);
  const next = b.spawn(militia, 1, 0, 12);
  b.fillGrid();
  assert.notEqual(b.field.rowAt(6), b.field.rowAt(12));
  assert.equal(b.pursuitTarget(a), next);

  const c = new Battle();
  const ground = c.spawn(militia, 0, 0, -25);
  const air = c.spawn(kind('kingdomInterceptor'), 0, 0, -25);
  c.spawn(kind('undeadAssassin'), 1, 0, 0);
  const far = c.spawn(militia, 1, 0, 15);
  const flying = c.spawn(kind('falcon'), 1, 0, 10);
  c.fillGrid();
  assert.equal(c.pursuitTarget(ground), far);
  assert.equal(c.pursuitTarget(air), flying);
});

for (const type of [kind('zombie'), militia, bow]) {
  test(UNITS[type].name + ' 60명이 몰려도 몸집에 맞춰 흩어지고 양쪽 모두 공격한다', () => {
    const b = new Battle();
    b.guarded = false;
    for (let s = 0; s < 2; s++) {
      for (let p = 0; p < 30; p++) {
        const j = b.spawn(type, s, (s ? 1 : -1) * (9 + Math.floor(p / 6)), (p % 6 - 2.5) * 0.96);
        b.hp[j] = 1e5; // 사망으로 인해 간격이 벌어지는 경우 제외
      }
    }
    for (let t = 1; t <= 5 * TICK_RATE; t++) b.step(t);
    const distances = [];
    const attackers = [0, 0];
    for (let i = 0; i < b.top; i++) {
      let gap = Infinity;
      for (let j = 0; j < b.top; j++) {
        if (i !== j) gap = Math.min(gap, Math.hypot(b.x[i] - b.x[j], b.y[i] - b.y[j]));
      }
      distances.push(gap);
      if (b.hitNo[i]) attackers[b.side[i]]++;
    }
    distances.sort((a, b) => a - b);
    const diameter = UNITS[type].combatRadius * 2;
    assert.ok(distances[0] > diameter * 0.8);
    assert.ok(distances[29] > diameter * 0.9);
    assert.ok(attackers.every(count => count >= 10));
  });
}

test('20골드 원거리 딜러만 3티어와 전설 상대 공격력이 감소한다', () => {
  const b = new Battle();
  for (const [type, unit] of UNITS.entries()) {
    assert.equal(unit.basicShooter, Boolean(unit.building && unit.level === 0 && unit.shot && unit.role === '딜러'));
  }
  for (const [model, expected] of [['archer', 100], ['alienUnit9', 30]]) {
    const target = b.spawn(kind(model), 1, 0, 0);
    assert.equal(b.hit(target, bow, 100, 0), expected);
    assert.equal(b.hit(target, kind('drone'), 100, 0), 100);
  }
});
