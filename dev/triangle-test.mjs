// node --test dev/triangle-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Plan } from '../src/game.js';
import { Story } from '../src/story.js';
import { TriangleArena, TriangleMatch } from '../src/rules/triangle-match.js';
import { triPoint } from '../src/rules/triangle-map.js';
import {
  BASE_INCOME, CHEST_GOLD, CHEST_WAIT, CRUMBLE_FROM, CRUMBLE_TIME, FIRST_SPAWN, RACES, START_GOLD,
  RISEN, TOWER_HP, UNITS, UNITS_PER_BUILDING, WALL_HP,
} from '../src/rules/data.js';

const races = ['undead', 'machine', 'kingdom'];
const first = p => RACES[races[p]].kinds[0][0];
const fresh = () => new TriangleArena(98, races);
const advance = (arena, tick) => {
  while (arena.tick < tick && arena.winner < 0) arena.step();
};

test('세 진영에 실제 전장은 하나이고 상대 선택은 내 배치와 주문 예약을 바꾸지 않는다', () => {
  assert.throws(() => new TriangleArena(3, ['undead', 'plant']));
  assert.throws(() => new TriangleArena(3, ['undead', 'bad', 'monster']));
  const arena = fresh();
  assert.equal(arena.matches.length, 1);
  const [trio] = arena.matches;
  assert.ok(trio instanceof TriangleMatch);
  assert.equal(arena.view(2, 2), null);
  assert.equal(arena.view(3, 1), null);
  assert.ok(!arena.command(0, 'move', '__proto__', 1));
  assert.ok(!arena.command(3, 'hire'));
  for (const p of trio.players) {
    const q = (p + 1) % 3;
    const view = arena.view(p, q);
    const { match, me } = view;
    assert.equal(me, 0);
    assert.strictEqual(arena.view(p, q), view);
    assert.strictEqual(match.trio, trio);
    assert.strictEqual(match.sides[0], trio.sides[p]);
    assert.strictEqual(match.sides[1], trio.sides[q]);
    assert.strictEqual(match.battle.id, trio.battle.id);
    assert.deepEqual(match.players, [p, q]);
    const pending = [{ action: 'build', a: first(p), b: 0 }];
    const plan = new Plan(match, 0, pending);
    assert.equal(plan.gold, START_GOLD - 20);
    assert.ok(!plan.can('build', first(p), 0));
    assert.equal(trio.sides[p].cells[0], null);
    assert.ok(arena.command(p, 'build', first(p), 0));
    assert.ok(arena.command(p, 'tier'));
    assert.equal(arena.view(p, (p + 2) % 3).match.sides[0].tier, 1);
  }
  advance(arena, FIRST_SPAWN - 1);
  assert.deepEqual(trio.battle.counts, [0, 0, 0]);
  arena.step();
  assert.deepEqual(trio.battle.counts, [1, 1, 1]);
  advance(arena, FIRST_SPAWN + 12);
  assert.deepEqual(trio.battle.counts, [0, 1, 2].map(() => UNITS_PER_BUILDING[0]));
  for (const side of trio.sides) assert.equal(side.gold, BASE_INCOME + 6);
  assert.ok(arena.command(2, 'move', 0, 1));
  assert.ok(arena.command(2, 'sell', 1));
  assert.equal(trio.sides[2].gold, BASE_INCOME + 6 + 12);
});

test('모든 진영이 중앙 상자 하나를 두고 경쟁하며 보상은 한 번만 받는다', () => {
  const game = fresh(), m = game.trio;
  m.chestAt = 1;
  game.step();
  assert.equal(m.chest, 2);
  assert.equal(m.chestAt, 1 + CHEST_WAIT);
  advance(game, m.chestAt - 1);
  m.battle.spawn(first(2), 2, 0, 0);
  const before = m.sides.map(s => s.gold);
  game.step();
  assert.equal(m.chest, -1);
  assert.deepEqual(m.sides.map((s, p) => s.gold - before[p]), [0, 0, CHEST_GOLD]);
  assert.equal(m.battle.events.filter(e => e.kind === 'chest').length, 1);
  game.step();
  assert.ok(!m.battle.events.some(e => e.kind === 'chest'));
});

test('진영 2의 폭탄 한 발은 반경 안의 다른 두 팀만 타격하고 통계에서 피해를 제외한다', () => {
  const game = fresh(), m = game.trio;
  const story = new Story(m), b = m.battle;
  b.wallHurt[2][3] = WALL_HP;
  game.step();
  const { x, y } = triPoint(2, 6);
  for (const p of m.players) b.spawn(first(p), p, x, y);
  const view = game.view(2, 1).match;
  assert.equal(view.battle.reach(0), 2);
  assert.equal(view.frontReach(0), 2);
  assert.ok(new Plan(view, 0, []).can('bomb'));
  assert.ok(game.command(2, 'bomb'));
  assert.ok(!game.command(2, 'bomb'));
  game.step();
  story.note(m);
  assert.deepEqual(b.counts, [0, 0, 1]);
  assert.deepEqual(view.battle.counts, [1, 0]);
  assert.deepEqual(story.slain, [0, 0, 2]);
  assert.deepEqual(story.sent(m), [1, 1, 1]);
  assert.equal(story.damage[2][UNITS[first(2)].name].units, 0);
});

test('두 팀이 한 탑을 동시에 무너뜨리면 초과 피해를 뺀다. 남은 둘은 승부를 계속한다', () => {
  const game = fresh(), m = game.trio;
  const story = new Story(m), b = m.battle;
  m.sides[1].guardianHp = 0;
  m.sides[1].hp = 10;
  b.spawn(first(1), 1, 1, 1);
  b.spawn(RISEN, 1, 2, 1);
  b.hitStructure(1, -1, first(0), 20, 0);
  b.hitStructure(1, -1, first(2), 30, 2);
  game.step();
  story.note(m);
  assert.equal(story.damage[0][UNITS[first(0)].name].structures, 4);
  assert.equal(story.damage[2][UNITS[first(2)].name].structures, 6);
  assert.deepEqual(game.alive, [true, false, true]);
  assert.equal(b.counts[1], 0);
  assert.deepEqual(story.sent(m), [0, 1, 0]); // 소환수는 제외하고 철수한 1명만 센다.
  assert.deepEqual(story.slain, [0, 0, 0]);
  assert.equal(game.winner, -1);
  assert.equal(game.view(1, 2).match.winner, 1);
  assert.equal(game.view(0, 1).match.winner, -1);
  assert.ok(!game.command(1, 'hire'));
  assert.ok(game.command(2, 'hire'));
  const balance = m.sides[1].gold;
  advance(game, FIRST_SPAWN + 2);
  assert.equal(m.sides[1].gold, balance);
  assert.equal(game.hp[1], 0);
  assert.ok(game.forfeit(0));
  assert.ok(!game.forfeit(0));
  assert.ok(!game.command(0, 'hire'));
  game.step();
  assert.equal(game.winner, 2);
  assert.equal(game.view(2, 0).match.winner, 0);
  assert.equal(game.view(0, 2).match.winner, 1);
  const finished = game.tick;
  game.step();
  assert.equal(game.tick, finished);
});

test('자연 붕괴 속도와 동시 탈락 판정은 세 진영에 동일하게 적용한다', () => {
  const game = fresh();
  for (const side of game.trio.sides) side.guardianHp = 0;
  game.trio.tick = CRUMBLE_FROM;
  game.step();
  for (const hp of game.hp) assert.equal(hp, TOWER_HP - TOWER_HP / CRUMBLE_TIME);
  for (const p of game.trio.players) {
    game.trio.sides[p].hp = 1;
    game.trio.battle.towerHurt[p] = 5;
  }
  game.trio.sides[0].walls[0] = 0;
  game.step();
  assert.equal(game.winner, 1);
  assert.deepEqual(game.alive, [false, true, false]);
});

test('실제 교전 중 시점 변경과 결과 집계가 승패와 시뮬레이션에 영향을 주지 않는다', () => {
  const a = fresh(), b = fresh();
  const story = new Story(a.trio);
  for (const game of [a, b]) {
    for (const p of game.trio.players) {
      for (let row = 0; row < 5; row++) {
        const melee = RACES[races[p]].kinds[0][row % 2];
        assert.ok(game.command(p, 'build', melee, row * 13));
      }
    }
  }
  for (let i = 0; i < 1800; i++) {
    a.step(); b.step();
    story.note(a.trio);
    const selected = a.view(2, i % 2).match;
    assert.equal(selected.battle.counts[0], a.trio.battle.counts[2]);
    selected.battle.events.length = 0;
  }
  assert.deepEqual(a.trio.save(), b.trio.save());
  assert.deepEqual(a.alive, b.alive);
  for (const team of story.damage) assert.ok(Object.values(team).some(d => d.units > 0));
  assert.ok(story.slain.every(n => n > 0));
});
