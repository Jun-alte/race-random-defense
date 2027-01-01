// node --test dev/new-races-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { Battle } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { triPoint } from '../src/rules/triangle-map.js';
import { COLS, ROWS_PER_LANE, FIRST_SPAWN, RACES, RISEN, ROWS, TICK_RATE, TOWER, UNITS, WALL, WALL_HP } from '../src/rules/data.js';

const kind = model => UNITS.findIndex(u => u.model === model);
const deep = n => kind('deepUnit' + n), dragon = n => kind('dragonUnit' + n);
const fight = (m, ticks) => { for (let i = 0; i < ticks; i++) m.step(); };

test('기존 유닛 번호를 유지하고 심해족과 용족의 14개 병종·등급·고유 스킬을 등록한다', () => {
  assert.equal(RISEN, 66);
  assert.equal(TOWER, 67);
  assert.equal(UNITS.filter(u => u.building).length, 112);
  assert.equal(new Set(UNITS.map(u => u.name)).size, UNITS.length);
  for (const [race, id] of [['deep', 68], ['dragon', 79]]) {
    const tiers = RACES[race].kinds;
    assert.deepEqual(tiers.map(a => a.length), [4, 5, 4, 1]);
    assert.equal(tiers[1][3], id + 10);
    assert.ok(UNITS[id + 10].assassin);
    const match = new Match(1, [race, 'kingdom']);
    match.sides[0].gold = 20000;
    tiers.forEach((list, tier) => {
      let cell = tier * ROWS_PER_LANE * COLS;
      if (tier) {
        assert.ok(!match.command(0, 'build', list[0], cell));
        assert.ok(match.command(0, 'tier'));
      }
      for (const k of list) {
        const u = UNITS[k];
        assert.equal(u.model, race + (u.airOnly ? 'Interceptor' : u.airWing ? 'Wing' : u.caster ? 'Caster' : 'Unit' + (k - id)));
        assert.equal(u.level, tier);
        assert.ok(u.trait?.name && u.trait.text && u.hp > 0 && u.atk > 0);
        assert.ok(match.command(0, 'build', k, cell));
        cell += u.footprint;
      }
    });
    assert.deepEqual(new Set(tiers.flat().map(k => UNITS[k].role)), new Set(['딜러','힐러','탱커']));
  }
});

for (const triangle of [false, true]) {
  const mode = triangle ? '삼각 전장' : '일대일';
  test(mode + '의 밀물은 같은 길의 다른 역할만 인식하고 실제 첫 피해만 절반으로 줄인다', () => {
    const m = triangle ? new TriangleMatch(7, ['kingdom','dragon','deep']) : new Match(7, ['dragon','deep']);
    const side = m.sides.length - 1;
    assert.ok(m.command(side, 'build', deep(1), 0));
    assert.ok(m.command(side, 'build', deep(2), 1));
    assert.ok(m.command(side, 'build', deep(0), COLS * ROWS_PER_LANE));
    assert.ok(!m.power(side, 0).tide);
    assert.ok(m.command(side, 'move', COLS * ROWS_PER_LANE, 2));
    assert.ok(m.power(side, 0).tide);
    fight(m, FIRST_SPAWN);
    const b = m.battle;
    const i = b.id.findIndex(Boolean);
    assert.equal(b.tide[i], 1);
    const a = b.hit(i, dragon(1), 20, 0, 0, 0, 0);
    assert.equal(a, 10.6); // 새끼용의 경장갑 +6% 적용 후 밀물로 절반
    assert.equal(b.tide[i], 0);
    assert.equal(b.hit(i, dragon(1), 20, 0, 0, 0, 0), 21.2);
    b.remove(i);
    const reused = b.spawn(deep(1), side, 0, 0);
    assert.equal(reused, i);
    assert.equal(b.tide[i], 0);
  });

  test(mode + '의 비룡·흑룡은 비행 중 근접 공격을 피하고 착지 후 지상에서 싸운다', () => {
    for (const n of [4, 7]) {
      const b = triangle ? new TriangleBattle() : new Battle();
      b.guarded = false;
      const i = b.spawn(dragon(n), triangle ? 2 : 1, 0, 0);
      assert.equal(b.airborne[i], 1);
      assert.equal(b.hit(i, deep(2), 10, 0, 0, 0, 0), 0);
      assert.ok(b.hit(i, deep(1), 10, 0, 0, 0, 0) > 0);
      const t = b.spawn(deep(0), 0, 1.2, 0);
      b.step(40); // 두 모드 모두 첫 표적을 탐색하는 틱
      assert.equal(b.airborne[i], 0);
      assert.ok(b.hp[t] < b.maxHp[t]);
      assert.ok(b.hit(i, deep(2), 10, 0, 0, 0, 0) > 0);
      b.remove(t);
      b.step(40 + TICK_RATE * 2 - 1);
      assert.equal(b.airborne[i], 0);
      b.step(40 + TICK_RATE * 2);
      assert.equal(b.airborne[i], 1);
      const flyer = b.spawn(deep(3), 0, 1, 0, { hp:1, atk:1, haste:1, tide:true });
      assert.equal(b.hit(flyer, dragon(n), 20, 0, 0, 0, 1), 0);
      assert.equal(b.tide[flyer], 1);
    }
  });

  test(mode + '에서 진군하는 용도 온전한 성벽 앞에서 착지해 공성한다', () => {
    const b = triangle ? new TriangleBattle() : new Battle();
    b.guarded = false;
    const walls = Array.from({length:triangle ? 3 : 2}, () => Array(ROWS).fill(WALL_HP));
    const {x,y} = triangle ? triPoint(1, 12) : {x:WALL - 4,y:0};
    const i = b.spawn(dragon(7),0,x,y);
    if (triangle) { b.goal[i] = 1; b.rallied[i] = 1; }
    for (let t = 1; t < 30; t++) b.step(t, walls);
    assert.ok(b.wallHurt[1][2] > 0);
    assert.equal(b.airborne[i], 0);
    if (!triangle) assert.ok(b.x[i] < WALL);
  });
}

test('보호막과 착지 시각은 저장 후 이어지고 옛 비행 유닛도 복원된다', () => {
  const m = new Match(21, ['dragon','deep']), b = m.battle;
  const i = b.spawn(dragon(4), 0, 0, 0);
  const t = b.spawn(deep(2), 1, 1.15, 0, { hp:1, atk:1, haste:1, tide:true });
  m.step();
  const restored = Match.restore(m.save());
  assert.equal(restored.battle.airborne[i], 0);
  assert.equal(restored.battle.landUntil[i], b.landUntil[i]);
  assert.equal(restored.battle.tide[t], 1);
  fight(m, 130);
  fight(restored, 130);
  assert.deepEqual(m.save(), restored.save());
  const old = new Match(41, ['undead','kingdom']);
  const bat = old.battle.spawn(kind('bat'), 0, 0, 0);
  const saved = old.save();
  saved.names = saved.names.slice(0, 68);
  for (const key of ['tide', 'airborne', 'landUntil']) delete saved.battle.units[key];
  const next = Match.restore(saved);
  assert.equal(next.battle.airborne[bat], 1);
  assert.equal(next.battle.tide[bat], 0);
});
