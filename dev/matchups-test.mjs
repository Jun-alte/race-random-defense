import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, SPLASH_SHARE } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { RISEN, TOWER, UNITS, WALL, SIEGE_SHARE } from '../src/rules/data.js';
import { matchupBonus } from '../src/rules/matchups.js';
import { canPickRace } from '../src/rules/picks.js';

const kind = name => UNITS.findIndex(u => u.name === name);
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.0001, actual + ' ≠ ' + expected);

test('장갑·계열은 하나씩, 특화는 최대 하나이며 부활한 병사와 탑은 특화가 없다', () => {
  const units = UNITS.filter((u, i) => i !== TOWER);
  const active = units.filter(u => u.building && canPickRace(u.race));
  const armor = ['경장갑', '일반', '중장갑'];
  const forms = ['생체', '사령', '기계'];
  assert.deepEqual(armor.map(tag => active.filter(u => u.tags.includes(tag)).length), [33, 34, 31]);
  for (const u of units) {
    assert.equal(u.tags.filter(tag => armor.includes(tag)).length, 1, u.name);
    assert.equal(u.tags.filter(tag => forms.includes(tag)).length, 1, u.name);
    assert.equal(u.tags.includes('비행'), u.flying);
    assert.equal(Boolean(u.bonusVs), u.bonusPct > 0);
    if (u.bonusPct) assert.ok(units.some(t => matchupBonus(u, t) === u.bonusPct), u.name);
  }
  assert.deepEqual(UNITS[RISEN].tags, ['일반', '사령']);
  assert.equal(UNITS[RISEN].bonusPct, 0);
  assert.equal(UNITS[TOWER].bonusPct, 0);
});

function fire(b, attacker, victim, number = 1) {
  const i = b.spawn(kind(attacker), 0, -1, 0);
  const t = b.spawn(kind(victim), 1, 1, 0);
  b.hitNo[i] = number - 1;
  b.fillGrid();
  b.strike(i, t, 1);
  return { i, t, atk: UNITS[b.type[i]].atk };
}

for (const Mode of [Battle, TriangleBattle]) {
  test(Mode.name + ' • 일반 특화와 기존 근접·원거리 공격 증가율은 합산한다', () => {
    const b = new Mode();
    const { t, atk } = fire(b, '구울', '좀비', 4);
    near(b.hurt[t], atk * 1.52);
    const r = new Mode(), i = r.spawn(kind('독침꾼'), 0, 0, 0), m = r.spawn(kind('민병대'), 1, 2, 0);
    r.hp[m] = r.maxHp[m] * 0.4;
    r.fillGrid();
    r.strike(i, m, 2);
    r.landShots(100);
    near(r.hurt[m], UNITS[kind('독침꾼')].atk * 1.26);
  });

  test(Mode.name + ' • 석궁은 방어력 수치와 무관하게 중장갑에만 한 번 강화된다', () => {
    for (const [target, factor] of [['모선', 1.15], ['검사', 1.15 * 0.7], ['민병대', 1], ['장궁병', 1]]) {
      const b = new Mode();
      const { t, atk } = fire(b, '석궁병', target);
      b.landShots(100);
      near(b.hurt[t], atk * factor);
    }
  });

  test(Mode.name + ' • 대공 특화는 적중 시점에 비행 중인 대상에만 한 번 적용된다', () => {
    for (const [name, factor] of [['가오리', 1.25], ['정찰선', 1.3], ['작살 어인', 1.16]]) {
      for (const landed of [true, false]) {
        const b = new Mode();
        const { t, atk } = fire(b, name, '비룡');
        if (landed) b.land(t, 2);
        b.landShots(100);
        near(b.hurt[t], atk * (landed ? 1 : factor));
      }
    }
  });

  test(Mode.name + ' • 강화된 폭발은 주 대상과 다른 장갑에도 각각 원래 피해 비율을 적용한다', () => {
    const b = new Mode();
    const light = b.spawn(kind('장궁병'), 1, 1, 0.4);
    const normal = b.spawn(kind('민병대'), Mode === TriangleBattle ? 2 : 1, 1, -0.5);
    const { t, atk } = fire(b, '복어포병', '해골병사', 4);
    b.landShots(100);
    near(b.hurt[t], atk * 1.53);
    near(b.hurt[normal], atk * SPLASH_SHARE * 1.53);
    near(b.hurt[light], atk * SPLASH_SHARE * 1.45);
  });

  test(Mode.name + ' • 사령 공격 보너스는 아군 치료량에 붙지 않는다', () => {
    const b = new Mode();
    const ally = b.spawn(kind('해골병사'), 0, -2, 0);
    b.hp[ally] = 1;
    const { t, atk } = fire(b, '사제', '해골병사');
    b.landShots(100);
    near(b.hurt[t], atk * 1.2);
    near(b.mend[ally], UNITS[kind('사제')].heal * 1.15);
  });
}

test('성벽 앞에서 싸울 때 상성은 적 유닛에게만 적용된다', () => {
  const b = new Battle();
  const i = b.spawn(kind('검사'), 0, WALL - 0.5, 0);
  const t = b.spawn(kind('좀비'), 1, WALL - 0.2, 0);
  const atk = UNITS[kind('검사')].atk;
  b.fillGrid();
  b.strike(i, t, 1);
  near(b.hurt[t], atk * 1.1);
  near(b.wallHurt[1][2], atk * SIEGE_SHARE);
});

test('저장한 투사체는 재개 후에도 합산하며 구버전의 강화된 투사체는 위력을 유지한다', () => {
  const b = new Battle();
  const { t, atk } = fire(b, '석궁병', '검사');
  const saved = b.save();
  for (const old of [false, true]) {
    if (old) {
      delete saved.shots[0].baseAtk;
      saved.shots[0].atk *= 1.15;
    }
    const restored = new Battle();
    restored.load(saved, id => id, 1, 1);
    restored.landShots(100);
    near(restored.hurt[t], atk * 1.15 * 0.7);
  }
});
