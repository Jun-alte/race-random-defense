import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, PLAIN, SPLASH_SHARE } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { RACES, TANK_RANGED_REDUCTION, TOWER, UNITS } from '../src/rules/data.js';

const kind = model => UNITS.findIndex(u => u.model === model);
const received = 1 - TANK_RANGED_REDUCTION;
const close = (got, expected) => assert.ok(Math.abs(got - expected) < 0.0001, got + ' ≠ ' + expected);

test('모든 종족에서 탱커만 원거리 유닛의 공격을 덜 받는다', () => {
  assert.ok(received > 0 && received < 1);
  const b = new Battle();
  for (const [i, unit] of UNITS.entries()) {
    const tank = unit.role === '탱커';
    assert.equal(unit.rangedReduction, tank ? TANK_RANGED_REDUCTION : 0, unit.name);
    if (i === TOWER) continue;
    const t = b.spawn(i, 1, 0, 0);
    // 같은 공격력의 탑 사격에도 기존 방어력과 고유 특성은 적용된다.
    const baseline = b.hit(t, TOWER, 100, 0);
    close(b.hit(t, kind('alienUnit9'), 100, 0), baseline * (tank ? received : 1));
    const basic = unit.level >= 2 ? b.hit(t, TOWER, 30, 0) : baseline;
    close(b.hit(t, kind('archer'), 100, 0), basic * (tank ? received : 1));
  }
  for (const race of Object.values(RACES)) {
    assert.ok(race.kinds.flat().some(i => UNITS[i].role === '탱커'), race.name);
  }
});

test('바다거북의 철갑 방패와 밀물은 곱해서 적용하고 근접 공격은 그대로 둔다', () => {
  const b = new Battle();
  const turtle = kind('deepUnit5');
  const t = b.spawn(turtle, 1, 0, 0, { ...PLAIN, tide: true });
  const base = 40 - UNITS[turtle].armor;
  close(b.hit(t, kind('archer'), 40, 0), base * 0.82 * received * 0.5);
  close(b.hit(t, kind('archer'), 40, 0), base * 0.82 * received);
  close(b.hit(t, kind('pikeman'), 40, 0), base);
  close(b.hit(t, TOWER, 40, 0), base * 0.82);
});

test('삼각 전장에서도 관통탄에 직격하거나 폭발에 휘말린 탱커에게만 감소 효과가 적용된다', () => {
  const b = new TriangleBattle();
  const main = b.spawn(kind('trooper'), 1, 0, 0);
  const nearby = b.spawn(kind('zombie'), 2, 0, 1);
  const dealer = b.spawn(kind('archer'), 2, 0, -1);
  b.fillGrid();
  b.shoot(kind('mage'), 0, -5, 0, main, 0, 0, 40, 1);
  b.landShots(100);
  close(b.hurt[main], 40 * received);
  close(b.hurt[nearby], 40 * SPLASH_SHARE * received);
  close(b.hurt[dealer], 40 * SPLASH_SHARE);
});
