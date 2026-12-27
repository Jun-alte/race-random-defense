// node --test dev/kraken-test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { Battle, SPLASH_SHARE } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { UNITS } from '../src/rules/data.js';

const kind = name => UNITS.findIndex(u => u.model === name);
const kraken = kind('deepUnit9'), ground = kind('bowman'), flying = kind('bat');
const armor = UNITS[ground].armor;
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' ≠ ' + expected);

for (const trio of [false, true]) {
  const mode = trio ? '삼각 전장' : '일대일';
  const make = () => trio ? new TriangleBattle() : new Battle();
  const own = trio ? 2 : 0, other = trio ? 0 : 1;

  test(mode + '에서 심연의 난타는 짝수 공격에 한해 주 대상 반경 5의 지상 적 셋을 거리와 생성 순으로 친다', () => {
    const b = make();
    b.events = [];
    const actor = b.spawn(kraken, own, -1, 0);
    const main = b.spawn(ground, 1, 1, 0);
    const decoy = b.spawn(ground, 1, 1, 0.5);
    const first = b.spawn(ground, 1, 5, 3); // 정확히 거리 5
    const nearest = b.spawn(ground, other, 1, 3);
    const second = b.spawn(ground, 1, 1, 4);
    b.remove(decoy);
    const tied = b.spawn(ground, other, -3, -3); // 생성 순과 칸 순서, 배열 순서가 서로 다르다.
    assert.ok(tied < first);
    const far = b.spawn(ground, other, -4.01, 0);
    const ally = b.spawn(ground, own, 1, -1);
    const air = b.spawn(flying, 1, 1.25, 0);
    b.arms[own] = 1.25;
    const atk = UNITS[kraken].atk * 1.25;
    for (let j=0; j<b.top; j++) b.maxHp[j] = b.hp[j] = 10000;
    b.fillGrid();
    for (let hit=1; hit<=4; hit++) {
      b.events.length = 0;
      b.strike(actor, main, hit * 25);
      const active = !(hit % 2);
      assert.equal(b.events.filter(e => e.kind === 'skill').length, Number(active));
      const extras = b.events.filter(e => e.kind === 'tentacle');
      assert.deepEqual(extras, (active ? [nearest, second, first] : []).map(j => ({
        kind:'tentacle', type:kraken, x:-1, y:0, tx:b.x[j], ty:b.y[j],
      })));
      near(b.hurt[main], atk - armor);
      for (const j of [nearest, second, first]) {
        near(b.hurt[j], active ? atk * 0.55 - armor : 0);
        if (trio && active) assert.equal(b.killer[j], own);
      }
      for (const j of [tied, far, ally, air, actor]) assert.equal(b.hurt[j], 0);
      b.settle(hit * 25);
      assert.ok(!b.coldUntil.some(Boolean));
    }
  });

  test(mode + '에서 기존 범위 공격과 추가 촉수는 한 번씩만 적용되고 공중의 적을 무시한다', () => {
    const b = make();
    const actor = b.spawn(kraken, own, -1, 0);
    const main = b.spawn(ground, 1, 1, 0);
    const splash = b.spawn(ground, other, 1, 1);
    const air = b.spawn(flying, other, 1, 0.25);
    b.events = [];
    b.fillGrid();
    b.hitNo[actor] = 1;
    b.strike(actor, main, 30);
    const atk = UNITS[kraken].atk;
    near(b.hurt[splash], (atk * SPLASH_SHARE - armor) + (atk * 0.55 - armor));
    assert.equal(b.events.filter(e => e.kind === 'tentacle').length, 1);
    assert.equal(b.hurt[air], 0);
    b.remove(splash);
    b.fillGrid();
    b.events.length = 0;
    b.hitNo[actor] = 3;
    b.strike(actor, main, 90);
    assert.equal(b.events.filter(e => e.kind === 'skill').length, 1);
    assert.ok(!b.events.some(e => e.kind === 'tentacle'));
  });
}
