// node --test dev/damage-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Story } from '../src/story.js';
import { Match } from '../src/rules/match.js';
import { Fronts } from '../src/rules/fronts.js';
import { CRUMBLE_FROM, RISEN, TANK_RANGED_REDUCTION, TOWER, TOWER_X, UNITS, WALL, SIEGE_SHARE } from '../src/rules/data.js';

const kind = model => UNITS.findIndex(unit => unit.model === model);
const close = (got, want) => assert.ok(Math.abs(got - want) < 0.0001, got + ' ≠ ' + want);
const skeleton = kind('skeleton'), archer = kind('archer'), zombie = kind('zombie');
const vsTank = 1 - TANK_RANGED_REDUCTION;
const stats = (story, side, type) => story.damage[side][UNITS[type].name];

function setup(m = new Match(42, ['undead', 'machine']), kept) {
  m.battle.events = [];
  return { m, b: m.battle, s: new Story(m, kept) };
}

test('출전만 한 유닛과 소환 해골병은 구별하고 방어·체력 강화 뒤 깎인 수치만 더한다', () => {
  const { m, b, s } = setup();
  b.spawn(skeleton, 0, -3, 0);
  b.spawn(RISEN, 0, -1, 0);
  const target = b.spawn(kind('bulwark'), 1, 0, 0);
  const before = b.hp[target];
  b.vigor[1] = 1.5;
  b.hit(target, RISEN, 18, 0);
  b.settle(1);
  s.note(m);
  close(before - b.hp[target], (18 - UNITS[kind('bulwark')].armor) * 0.95 / 1.5);
  close(stats(s, 0, RISEN).units, before - b.hp[target]);
  assert.deepEqual(stats(s, 0, skeleton), { units: 0, structures: 0 });
  assert.deepEqual(stats(s, 1, kind('bulwark')), { units: 0, structures: 0 });
});

test('같은 틱 초과 피해는 실제 남은 체력만 비례 배분하며 자동 사격과 폭탄 피해를 제외한다', () => {
  const { m, b, s } = setup();
  const t = b.spawn(zombie, 1, 0, 0);
  b.hp[t] = 10;
  b.hit(t, skeleton, 20, 0);
  b.hit(t, archer, 10, 0);
  b.hit(t, TOWER, 10, 0);
  b.settle(1);
  b.spawn(zombie, 1, 1, 0);
  b.bomb(0);
  s.note(m);
  // 남은 체력 10을 근접, 화살, 탑의 실제 피해 비율로 나눈다.
  const share = 10 / (20 + 10 * vsTank + 10);
  close(stats(s, 0, skeleton).units, 20 * share);
  close(stats(s, 0, archer).units, 10 * vsTank * share);
  assert.equal(stats(s, 0, TOWER), undefined);
  assert.equal(s.damage[0]['폭탄'], undefined);
});

test('마법사의 강화탄과 범위 피해는 발사자 사망 후 착탄 시점에 반영한다', () => {
  const { m, b, s } = setup();
  const mage = kind('mage');
  const i = b.spawn(mage, 0, 0, 0);
  const t = b.spawn(zombie, 1, 6, 0);
  const u = b.spawn(zombie, 1, 6, 1);
  b.hitNo[i] = 2;
  b.fillGrid();
  b.strike(i, t, 1);
  b.remove(i);
  assert.equal(stats(s, 0, mage).units, 0);
  b.landShots(100);
  b.settle(100);
  s.note(m);
  close(stats(s, 0, mage).units, UNITS[mage].atk * 1.35 * 1.6 * vsTank);
  close(stats(s, 0, mage).units, b.maxHp[t] + b.maxHp[u] - b.hp[t] - b.hp[u]);
});

test('추가 화살 및 근접 공격의 공성 보너스를 따로 센다', () => {
  const { m, b, s } = setup();
  const i = b.spawn(archer, 0, 0, 0);
  const t = b.spawn(zombie, 1, 4, 0);
  b.spawn(zombie, 1, 4, 1);
  const j = b.spawn(skeleton, 0, WALL - 4, 0);
  const v = b.spawn(zombie, 1, WALL - 3, 0);
  b.hitNo[i] = 2;
  b.fillGrid();
  b.strike(i, t, 1);
  b.strike(j, v, 1);
  b.landShots(100);
  b.settle(100);
  m.wreck(m.sides[1], 1);
  s.note(m);
  close(stats(s, 0, archer).units, UNITS[archer].atk * 1.45 * vsTank);
  close(stats(s, 0, skeleton).structures, UNITS[skeleton].atk * SIEGE_SHARE);
  close(stats(s, 0, skeleton).units, b.maxHp[v] - b.hp[v]);
});

test('벽과 탑은 남은 내구도까지만 계산하고 철거된 성벽 및 자연 붕괴를 제외한다', () => {
  const { m, b, s } = setup();
  const base = m.sides[1];
  base.walls[2] = 4;
  const i = b.spawn(skeleton, 0, WALL - 1, 0);
  b.strikeWall(i, 1);
  b.shoot(archer, 0, WALL - 5, 0, -1, WALL, 0, 30, 1);
  b.landShots(200);
  m.wreck(base, 1);
  s.note(m);
  close(stats(s, 0, skeleton).structures + stats(s, 0, archer).structures, 4);
  b.strikeWall(i, 201);
  base.guardianHp = 0;
  m.tick = CRUMBLE_FROM + 1;
  const hp = base.hp;
  m.wreck(base, 1);
  s.note(m);
  assert.ok(base.hp < hp);
  close(stats(s, 0, skeleton).structures + stats(s, 0, archer).structures, 4);
  base.hp = 7;
  b.x[i] = TOWER_X - 4;
  b.strikeTower(i, 202);
  m.wreck(base, 1);
  s.note(m);
  close(stats(s, 0, skeleton).structures + stats(s, 0, archer).structures, 11);
});

test('저장한 전투는 통계를 유지하고 통계가 없는 이전 저장도 이어진다', () => {
  const { m, b, s } = setup();
  b.spawn(skeleton, 0, 0, 0);
  b.spawn(zombie, 1, 1, 0);
  for (let i = 0; i < 20; i++) { b.events.length = 0; m.step(); s.note(m); }
  const save = JSON.parse(JSON.stringify({ match: m.save(), story: s }));
  const resumed = setup(Match.restore(save.match), save.story);
  assert.deepEqual(resumed.s.damage, s.damage);
  for (let i = 0; i < 70; i++) {
    b.events.length = resumed.b.events.length = 0;
    m.step();
    s.note(m);
    resumed.m.step();
    resumed.s.note(resumed.m);
  }
  assert.deepEqual(resumed.s.damage, s.damage);
  const old = JSON.parse(JSON.stringify(s));
  delete old.damage;
  delete old.lost;
  const previous = setup(Match.restore(m.save()), old);
  assert.deepEqual(previous.s.sent(previous.m), s.sent(m));
  assert.ok(previous.s.damage.every(side => Object.values(side).every(d => d.units === 0 && d.structures === 0)));
});

test('두 전선이 하나의 탑에 준 피해를 합쳐도 탑의 체력을 넘지 않는다', () => {
  const game = new Fronts(1, ['undead', 'kingdom', 'machine', 'plant']);
  const stories = game.matches.map(match => new Story(match));
  game.bases[0].guardianHp = 0;
  for (const view of game.views[0]) if (view) Object.assign(view.match.sides[view.me], { hp: 10, guardianHp: 0 });
  for (const other of [1, 2]) {
    const { match, me } = game.view(0, other);
    match.battle.hitStructure(me, -1, archer, 20, 1 - me);
  }
  game.step();
  game.matches.forEach((match, i) => stories[i].note(match));
  const total = stories.flatMap(story => story.damage).flatMap(side => Object.values(side)).reduce((sum, row) => sum + row.structures, 0);
  close(total, 10);
});

test('세 진영은 같은 유닛 이름도 실제 공격 진영에 따라 구분한다', () => {
  const { m, b, s } = setup(new Match(7, ['undead', 'machine', 'undead']));
  const t = b.spawn(zombie, 1, 0, 0);
  b.hp[t] = 10;
  b.hit(t, archer, 10, 0, 0, 1, 0);
  b.hit(t, archer, 30, 0, 2, 0, 2);
  b.settle(1);
  b.events.find(e => e.kind === 'die').killerSide = 2;
  m.sides[1].guardianHp = 0;
  b.hitStructure(1, -1, archer, 17, 2);
  m.wreck(m.sides[1], 1);
  s.note(m);
  close(stats(s, 0, archer).units, 2.5);
  close(stats(s, 2, archer).units, 7.5);
  close(stats(s, 2, archer).structures, 17);
  assert.deepEqual(s.slain, [0, 0, 1]);
});

test('집계 여부와 관계없이 대전 판정과 저장 데이터가 동일하다', () => {
  const make = () => {
    const m = new Match(19, ['undead', 'kingdom']);
    for (let n = 0; n < 24; n++) {
      const y = (n % 8 - 4) * 1.2;
      m.battle.spawn([skeleton, archer, zombie][n % 3], 0, -3 - Math.floor(n / 8), y);
      m.battle.spawn(kind(['pikeman', 'mage', 'priest'][n % 3]), 1, 3 + Math.floor(n / 8), y);
    }
    return m;
  };
  const m = make(), reference = make(), story = new Story(m);
  for (let i = 0; i < 400; i++) {
    m.step();
    reference.step();
    story.note(m);
  }
  assert.deepEqual(m.save(), reference.save());
  assert.ok(story.damage.every(side => Object.values(side).some(row => row.units > 0)));
});
