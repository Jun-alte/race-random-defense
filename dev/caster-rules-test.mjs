// node --test dev/caster-rules-test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { Battle } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { triPoint } from '../src/rules/triangle-map.js';
import { Story } from '../src/story.js';
import { TANK_RANGED_REDUCTION, TOWER_X, UNITS, WALL, teamField } from '../src/rules/data.js';

const kind = model => UNITS.findIndex(unit => unit.model === model);
const mage = race => kind(race + 'Caster');
const ground = kind('skeleton'), air = kind('bat');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.001, actual + ' ≠ ' + expected);
const spells = {
  undead:  { times: [20], main: 1.1, other: 0.75 },
  machine: { times: [4], main: 1, other: 0.8 },
  kingdom: { times: [5], main: 1, other: 0.7 },
  plant:   { times: [0, 10, 20, 30, 40], main: 1.2, other: 0.9 },
  monster: { times: [4, 10, 16], main: 1.14, other: 0.75 },
  alien:   { times: [5], main: 1, other: 0.7 },
  deep:    { times: [2, 4, 6, 8, 10, 12, 14, 16], main: 1, other: 0.65 },
  dragon:  { times: [16], main: 1.35, other: 1.35 },
};

function launch(b, actor, target, at = 1) {
  b.fillGrid();
  b.strike(actor, target, at);
  return b.shots.at(-1);
}

for (const [race, { times, main, other }] of Object.entries(spells)) {
  const type = mage(race), unit = UNITS[type];
  test(race + ' 주문의 발동 시각·공중 피해·아군 보호·세 진영 동시 교전', () => {
    for (const b of [new Battle(), new Battle(teamField(2)), new Battle(teamField(3)), new TriangleBattle()]) {
      const tri = b instanceof TriangleBattle;
      const own = tri ? 2 : 0, y = b.field.halfDepth - 3;
      b.events = [];
      const actor = b.spawn(type, own, 0, y);
      const primary = b.spawn(ground, 1, 6, y);
      const secondary = b.spawn(air, tri ? 0 : 1, 6, y + 0.5);
      const friendly = b.spawn(ground, own, 6, y);
      const far = b.spawn(ground, 1, 6, y - 10);
      b.arms[own] = 1.25;
      const shot = launch(b, actor, primary);
      assert.equal(shot.caster, race);
      assert.equal(shot.lands, shot.born + times.at(-1));
      const fired = [];
      for (let tick = shot.born; tick <= shot.lands; tick++) {
        b.events.length = 0;
        b.landShots(tick);
        b.landShots(tick); // 같은 틱을 두 번 처리해도 중복 발동하지 않는다
        for (const event of b.events) {
          if (event.kind !== 'castHit') continue;
          assert.equal(event.caster, race);
          assert.equal(event.pulse, fired.length);
          fired.push(tick - shot.born);
        }
      }
      assert.deepEqual(fired, times);
      assert.equal(b.shots.length, 0);
      // 해골병(일반·사령)과 흡혈박쥐(경장갑·생체)는 서로 다른 상성으로 피해를 받는다.
      near(b.hurt[primary], unit.atk * 1.25 * main * (race === 'deep' ? 1.15 : 1));
      const batFactor = race === 'undead' ? 1.06 : race === 'plant' ? 1.08 : 1;
      near(b.hurt[secondary], unit.atk * 1.25 * other * batFactor);
      for (const i of [actor, friendly, far]) assert.equal(b.hurt[i], 0);
      if (tri) assert.equal(b.killer[secondary], own);
    }
  });
}

test('영역 주문은 원래 목표 지점에 남고 전사·재배정·첫 표적 진영 탈락에 영향받지 않는다', () => {
  const b = new TriangleBattle();
  const actor = b.spawn(mage('undead'), 2, 0, 0);
  const target = b.spawn(ground, 1, 6, 0);
  const newcomer = b.spawn(ground, 0, 12, 0);
  const shot = launch(b, actor, target);
  b.remove(actor);
  b.eliminate(1);
  b.x[newcomer] = 6;
  const reused = b.spawn(ground, 0, 6, 1);
  assert.equal(reused, target);
  b.fillGrid();
  b.landShots(shot.lands);
  near(b.hurt[newcomer], shot.atk * 0.75);
  near(b.hurt[reused], shot.atk * 0.75);
  assert.equal(b.killer[reused], 2);
});

test('연쇄 전격은 징검다리로 5명까지 이어지며 사라진 적의 자리를 물려받은 유닛은 맞지 않는다', () => {
  const b = new Battle(), actor = b.spawn(mage('machine'), 0, 0, 0);
  const row = Array.from({ length: 6 }, (_, i) => b.spawn(ground, 1, 5 + 3 * i, 0));
  const shot = launch(b, actor, row[0]);
  assert.deepEqual(shot.chain.map(hop => hop.target), row.slice(0, 5));
  b.remove(row[2]);
  assert.equal(b.spawn(ground, 1, 11, 0), row[2]);
  b.landShots(shot.lands);
  [1, 0.8, 0, 0.6, 0.5, 0].forEach((share, i) => near(b.hurt[row[i]], share * shot.atk));
});

test('세 갈래, 관통, 유성 가장자리와 뒤쪽 판정은 실제 조준 방향을 따른다', () => {
  for (const [race, points] of [
    ['kingdom', [[0, 2, 0.7], [2.56, 8, 0.7], [-2.56, 8, 0.7], [1.25, 8, 0], [0, -1, 0]]],
    ['alien', [[0, -1, 0], [0.9, 11, 0.7], [1.1, 5, 0], [0, 12, 0]]],
    ['dragon', [[0, 7, 1.35], [0, 10, 0.65], [3.3, 8, 0]]],
  ]) {
    const b = new Battle(), actor = b.spawn(mage(race), 0, 0, 0), target = b.spawn(ground, 1, 0, 8);
    const victims = points.map(([x, y]) => b.spawn(ground, 1, x, y));
    const shot = launch(b, actor, target);
    b.landShots(shot.lands);
    points.forEach(([, , share], i) => near(b.hurt[victims[i]], share * shot.atk));
  }
});

test('해일은 시간에 따라 이동하고 겹친 적도 1회만 치며 최대 인원을 넘지 않는다', () => {
  const b = new Battle(), actor = b.spawn(mage('deep'), 1, 9, 0);
  const front = b.spawn(ground, 0, 8, 3);
  const target = b.spawn(ground, 0, 4, 0);
  const crowd = Array.from({ length: 8 }, (_, i) => b.spawn(ground, 0, 3, i * 0.1));
  const shot = launch(b, actor, target);
  b.landShots(shot.born + 2);
  near(b.hurt[front], 0.65 * shot.atk * 1.15);
  near(b.hurt[target], 0);
  b.x[front] = 6;
  b.fillGrid();
  b.landShots(shot.lands);
  near(b.hurt[front], 0.65 * shot.atk * 1.15);
  near(b.hurt[target], shot.atk * 1.15);
  assert.equal(crowd.filter(i => b.hurt[i]).length, 4);
});

test('파도의 두 판정 사이에 전진한 적도 물결에 맞는다', () => {
  const b = new Battle(), actor = b.spawn(mage('deep'), 0, 0, 0);
  const target = b.spawn(ground, 1, 5, 0);
  const runner = b.spawn(ground, 1, 2.2, 0);
  const shot = launch(b, actor, target);
  b.landShots(shot.born + 4);
  near(b.hurt[runner], 0);
  b.x[runner] = 1.5;
  b.fillGrid();
  b.landShots(shot.born + 6);
  near(b.hurt[runner], shot.atk * 0.65 * 1.15);
  b.landShots(shot.lands);
  near(b.hurt[runner], shot.atk * 0.65 * 1.15);
});

test('8종족 모두 성벽과 탑에는 연타·연쇄 없이 한 번만 피해를 준다', () => {
  for (const race of Object.keys(spells)) {
    const b = new Battle(), actor = b.spawn(mage(race), 0, WALL - 5, 0);
    b.strikeWall(actor, 1);
    b.x[actor] = TOWER_X - 6;
    b.strikeTower(actor, 2);
    for (let tick = 1; tick < 50; tick++) b.landShots(tick);
    near(b.wallHurt[1][2], UNITS[mage(race)].atk);
    near(b.towerHurt[1], UNITS[mage(race)].atk);
    assert.equal(b.shots.length, 0);
  }
});

test('원거리 피해 감소와 초과 피해 제외가 실제 마법사 피해량에 반영된다', () => {
  const m = new Match(42, ['alien', 'undead']), b = m.battle, story = new Story(m);
  b.events = [];
  const actor = b.spawn(mage('alien'), 0, 0, 0);
  const tank = b.spawn(kind('zombie'), 1, 6, 0);
  const weak = b.spawn(ground, 1, 7, 0);
  b.hp[weak] = 1;
  const shot = launch(b, actor, tank);
  b.landShots(shot.lands);
  b.settle(shot.lands);
  story.note(m);
  near(story.damage[0][UNITS[mage('alien')].name].units, shot.atk * (1 - TANK_RANGED_REDUCTION) + 1);
});

test('진행 중인 8종족 주문은 저장·복원 뒤에도 두 전장에서 동일하게 흘러간다', () => {
  for (const Mode of [Battle, TriangleBattle]) {
    const b = new Mode();
    for (const race of Object.keys(spells)) {
      const actor = b.spawn(mage(race), 0, 0, 0);
      const target = b.spawn(ground, 1, 6, 0);
      b.spawn(ground, 1, 1, 0);
      launch(b, actor, target);
    }
    b.landShots(3);
    b.settle(3);
    const saved = b.save(), snapshot = JSON.stringify(saved);
    const reloaded = new Mode();
    reloaded.load(saved, id => id, 1, 1);
    for (let tick = 4; tick <= 46; tick++) {
      b.step(tick);
      reloaded.step(tick);
    }
    assert.equal(JSON.stringify(saved), snapshot);
    assert.deepEqual(reloaded.save(), b.save());
  }
});

test('팀전과 세 진영에서 겹친 주문은 같은 시점의 처치와 실제 피해량을 재현한다', () => {
  for (const m of [
    new TeamMatch(71, [['dragon', 'deep'], ['undead', 'alien']]),
    new TeamMatch(71, [['dragon', 'deep', 'monster'], ['undead', 'alien', 'kingdom']]),
    new TriangleMatch(71, ['dragon', 'undead', 'monster']),
  ]) {
    const b = m.battle;
    const third = m instanceof TriangleMatch;
    const row = third ? 0 : b.field.laneY(4);
    const left = b.spawn(mage('dragon'), 0, -6, row);
    const right = b.spawn(mage('monster'), third ? 2 : 0, third ? 6 : -5, row);
    // 두 주문이 겹치는 곳에서 세 명이 서로 밀지 않게 삼각형으로 배치한다.
    const victims = [[0, 0], [-1.4, 2.2], [1.4, 2.2]].map(([x, y]) => b.spawn(ground, 1, x, row + y));
    for (const victim of victims) {
      b.hp[victim] = b.maxHp[victim] = 55;
      // 이동 중 범위를 벗어나지 않도록 저속으로 접근한다.
      b.target[victim] = left;
      b.targetId[victim] = b.id[left];
      b.haste[victim] = 0.001;
    }
    launch(b, left, victims[0], 0);
    launch(b, right, victims[0], 0);
    const restored = m.constructor.restore(JSON.parse(JSON.stringify(m.save())));
    assert.ok(restored);
    const results = [m, restored].map(match => {
      const story = new Story(match);
      match.battle.events = [];
      for (let tick = 1; tick <= 16; tick++) {
        match.battle.events.length = 0;
        match.step();
        story.note(match);
      }
      return story;
    });
    assert.deepEqual(restored.save(), m.save());
    assert.deepEqual(results[0], results[1]);
    const { slain, lost, damage } = results[0];
    assert.equal(slain.reduce((a, b) => a + b), victims.length);
    assert.equal(lost[1], victims.length);
    const amount = (s, race) => damage[s][UNITS[mage(race)].name].units;
    const dragon = amount(0, 'dragon'), monster = amount(third ? 2 : 0, 'monster');
    assert.ok(dragon > 0 && monster > 0);
    near(dragon + monster, 55 * victims.length);
  }
});

test('세 진영의 모든 성벽 방향과 탑에는 상대 진영의 공성 피해만 한 번 기록된다', () => {
  for (const race of Object.keys(spells)) {
    for (let defender = 0; defender < 3; defender++) {
      const attacker = (defender + 1) % 3;
      const m = new TriangleMatch(19, [race, race, race]), b = m.battle;
      const story = new Story(m), type = mage(race);
      b.walls = m.sides.map(side => side.walls);
      const point = triPoint(defender, 13, 0);
      const actor = b.spawn(type, attacker, point.x, point.y);
      b.goal[actor] = defender;
      for (let row = 0; row < 5; row++) {
        const wall = triPoint(defender, 13, (row - 2) * 4);
        b.x[actor] = wall.x;
        b.y[actor] = wall.y;
        b.strikeWall(actor, 1);
      }
      m.sides[defender].guardianHp = 0;
      const tower = triPoint(defender, 6, 0);
      b.x[actor] = tower.x;
      b.y[actor] = tower.y;
      b.strikeTower(actor, 1);
      b.landShots(45);
      const atk = UNITS[type].atk;
      for (let s = 0; s < 3; s++) {
        for (const hurt of b.wallHurt[s]) near(hurt, s === defender ? atk : 0);
        near(b.towerHurt[s], s === defender ? atk : 0);
        m.wreck(m.sides[s], s);
      }
      story.note(m);
      near(story.damage[attacker][UNITS[type].name].structures, 6 * atk);
    }
  }
});
