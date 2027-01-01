import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import { TriangleMatch, TriangleArena } from '../src/rules/triangle-match.js';
import { CoopArena } from '../src/rules/coop.js';
import { Scene } from '../src/view/scene.js';
import { GUARDIANS, guardianFor } from '../src/view/guardian.js';
import { VERTEX_FLOATS } from '../src/view/shape.js';
import { Fronts } from '../src/rules/fronts.js';
import { triPoint } from '../src/rules/triangle-map.js';
import { buildModel } from '../src/view/models.js';
import {
  EDGE, WALL, TOWER_X, TOWER_HP, GUARDIAN_HP, GUARDIAN_ATTACK, CRUMBLE_FROM, CRUMBLE_TIME,
  UPGRADE_COST, UPGRADE_POWER, RACES, UNITS, TICK_RATE,
} from '../src/rules/data.js';

const duel = () => new Match(13, ['undead', 'machine']);
const [sword, bow] = RACES.undead.kinds[0];
const interceptor = UNITS.findIndex(u => u.airOnly);
const wing = UNITS.findIndex(u => u.name === '혼불새');

test('잠긴 용족을 포함해 각 종족의 수호자는 이름과 입체 형상이 다르다', () => {
  assert.deepEqual(Object.keys(GUARDIANS).sort(), Object.keys(RACES).sort());
  const guards = Object.values(GUARDIANS);
  for (const key of ['model','name','attack']) assert.equal(new Set(guards.map(g => g[key])).size, guards.length);
  const shapes = new Set();
  for (const guard of guards) {
    const mesh = buildModel(guard.model);
    assert.ok(mesh.vertices.every(Number.isFinite));
    assert.ok(mesh.indices.every(i => i < mesh.vertices.length / VERTEX_FLOATS));
    assert.ok(mesh.height > 3 && mesh.height < 5.4 && mesh.width <= 6.5 && mesh.depth < 6);
    shapes.add([mesh.width, mesh.height, mesh.depth].join());
  }
  assert.equal(shapes.size, guards.length);
});

test('종족별 발사 연출이 달라도 한 발의 위력과 보호 규칙은 동일하다', () => {
  const effects = new Set();
  for (const race of Object.keys(RACES)) {
    const match = new Match(57, [race, 'machine']);
    const battle = match.battle, post = battle.guardianPosts[0];
    const models = [], shots = [];
    const scene = new Scene({
      mark() {}, flare() {},
      model(name) { models.push(name); },
      cube(...args) { assert.ok(args.every(Number.isFinite)); shots.push(args); },
    });
    battle.spawn(sword, 1, post.x + 9, post.y);
    match.tick = GUARDIAN_ATTACK.period - 1;
    match.step();
    const fired = battle.shots.filter(s => s.guardianShot);
    assert.equal(fired.length, 1);
    assert.equal(fired[0].atk, GUARDIAN_ATTACK.atk);
    scene.absorb(match);
    scene.clock += 0.11;
    scene.drawGuardian(match, 0, 0);
    assert.deepEqual(models, [GUARDIANS[race].model]);
    shots.length = 0;
    scene.drawShots(match, (fired[0].born + fired[0].lands) / 2, 0.016);
    assert.ok(shots.length > 1);
    effects.add(JSON.stringify(shots));
    assert.equal(match.sides[0].guardianHp, GUARDIAN_HP);
    match.sides[0].guardianHp = 0;
    scene.drawGuardian(match, 0, 0);
    assert.equal(models.length, 1);
  }
  assert.equal(effects.size, Object.keys(RACES).length);
});

test('협동전에서는 주장 수호자를 공유하고 삼각 전장은 관전 방향에 맞는 수호자를 표시한다', () => {
  const game = new CoopArena(7, [{race:'monster'},{race:'kingdom'}],
    {size:3,level:1,ally:'deep',enemies:['plant','machine','alien']});
  for (const seat of [0,1]) {
    const view = game.view(seat);
    assert.equal(guardianFor(view,0),GUARDIANS.monster);
    assert.equal(guardianFor(view,1),GUARDIANS.plant);
  }
  const races = ['undead','plant','alien'];
  const trio = new TriangleArena(7,races);
  for (const [p,q] of [[2,0],[0,1],[1,2]]) {
    const { match } = trio.view(p,q);
    assert.equal(guardianFor(match,0),GUARDIANS[races[p]]);
    assert.equal(guardianFor(match,1),GUARDIANS[races[q]]);
  }
});

test('공격력과 체력 모두 200, 400, 700골드를 따로 내야 한다', () => {
  assert.deepEqual(UPGRADE_COST, [200, 400, 700]);
  assert.deepEqual(UPGRADE_POWER, [1, 1.25, 1.5, 1.75]);
  const m = duel(), me = m.sides[0];
  for (const stat of [0, 1]) {
    for (const [level, cost] of UPGRADE_COST.entries()) {
      me.gold = cost - 1;
      assert.equal(m.command(0, 'upgrade', stat), false);
      assert.equal(me.gold, cost - 1);
      assert.equal(me.upgrades[stat], level);
      me.gold += 1;
      assert.equal(m.command(0, 'upgrade', stat), true);
      assert.equal(me.gold, 0);
      assert.equal(m.upgraded(0, stat), UPGRADE_POWER[level + 1]);
    }
    me.gold = 5000;
    assert.equal(m.command(0, 'upgrade', stat), false);
    assert.equal(me.gold, 5000);
  }
});

test('성벽과 탑 사이에 한 마리만 서며 남은 체력과 무관하게 탑의 모든 피해를 막는다', () => {
  const m = duel(), b = m.battle;
  assert.equal(b.guardianPosts.length, 2);
  assert.ok(buildModel(guardianFor(m, 0).model).indices.length);
  for (const p of b.guardianPosts) assert.ok(WALL < Math.abs(p.x) && Math.abs(p.x) < TOWER_X && TOWER_X < EDGE);
  assert.equal(m.sides[1].guardianHp, GUARDIAN_HP);
  m.tick = CRUMBLE_FROM;
  b.hitStructure(1, -1, sword, 300000);
  assert.equal(b.towerHurt[1], 0);
  b.towerHurt[1] = 300000;
  b.guardianHurt[1] = GUARDIAN_HP - 1;
  m.step();
  assert.equal(m.sides[1].guardianHp, 1);
  assert.equal(m.sides[1].hp, TOWER_HP);
  b.events = [];
  b.hitGuardian(1, sword, 200000);
  b.towerHurt[1] = 300000;
  m.step();
  assert.equal(m.sides[1].guardianHp, 0);
  assert.equal(b.events.filter(e => e.kind === 'guardianDown').length, 1);
  assert.equal(m.sides[1].hp, TOWER_HP);
  b.hitStructure(1, -1, sword, 77);
  m.step();
  assert.equal(m.sides[1].hp, TOWER_HP - (77 + TOWER_HP / CRUMBLE_TIME));
  assert.equal(m.sides[0].hp, TOWER_HP);
  assert.equal(b.events.filter(e => e.kind === 'guardianDown').length, 1);
});

test('양방향 돌파 병력은 수호자를 쓰러뜨린 뒤 탑을 공격한다', () => {
  for (const side of [0, 1]) for (const kind of [sword, bow, wing]) {
    const m = duel(), b = m.battle, foe = m.sides[1 - side];
    b.guarded = false;
    foe.walls[2] = 0;
    foe.guardianHp = 1;
    b.spawn(kind, side, (side ? -1 : 1) * (WALL - 5), 0);
    for (let t = 0; t < 35 * TICK_RATE && foe.hp === TOWER_HP; t++) {
      m.step();
      if (foe.guardianHp > 0) assert.equal(foe.hp, TOWER_HP);
    }
    assert.equal(foe.guardianHp, 0, UNITS[kind].name);
    assert.ok(foe.hp < TOWER_HP, UNITS[kind].name);
  }
});

test('수호자는 비행체도 공격하고 공중 전용 유닛은 수호자를 공격하지 못한다', () => {
  const m = duel(), b = m.battle, p = b.guardianPosts[1];
  const i = b.spawn(interceptor, 0, p.x - 5, 0);
  b.strikeGuardian(i, 1, 1);
  assert.equal(b.shots.length, 0);
  b.hitGuardian(1, interceptor, 50);
  assert.equal(b.guardianHurt[1], 0);
  m.tick = GUARDIAN_ATTACK.period - 1;
  m.step();
  assert.ok(b.shots.some(s => s.guardianShot && s.target === i));
  m.sides[1].guardianHp = 0;
  b.shots.length = 0;
  b.guardGates(2 * GUARDIAN_ATTACK.period);
  assert.equal(b.shots.length, 0);
});

test('늦게 도착한 수호자 공격은 성에 넘어가지 않으며 저장과 복구 뒤에도 같다', () => {
  const m = duel(), b = m.battle;
  const i = b.spawn(bow, 0, b.guardianPosts[1].x - 6, 0);
  b.strikeGuardian(i, 1, 0);
  assert.equal(b.shots[0].guardianTarget, 1);
  m.sides[1].guardianHp = 0;
  const saved = m.save(), again = Match.restore(saved);
  assert.equal(again.sides[1].guardianHp, 0);
  again.battle.landShots(100);
  assert.equal(again.battle.guardianHurt[1], 0);
  assert.equal(again.battle.towerHurt[1], 0);
  for (const s of saved.sides) delete s.guardianHp;
  saved.sides[1].hp--;
  assert.deepEqual(Match.restore(saved).sides.map(s => s.guardianHp), [GUARDIAN_HP, 0]);
  saved.sides[0].guardianHp = -1;
  assert.ok(Match.restore(saved) === null);
});

test('2대2와 3대3은 수호자 한 마리의 체력을 팀 전체가 공유한다', () => {
  for (const size of [2, 3]) {
    const m = new TeamMatch(31, [Array(size).fill('machine'), Array(size).fill('undead')]);
    assert.equal(m.battle.guardianPosts.length, 2);
    m.battle.guardianHurt[0] = 37;
    m.step();
    const again = TeamMatch.restore(m.save());
    for (const base of again.bases[0]) assert.equal(base.guardianHp, GUARDIAN_HP - 37);
    again.battle.guardianHurt[0] = GUARDIAN_HP;
    again.step();
    for (const base of again.bases[0]) assert.equal(base.guardianHp, 0);
  }
});

test('세 진영의 수호자만 각각 타격하며 다른 성에 피해가 새지 않는다', () => {
  for (let target = 0; target < 3; target++) {
    const m = new TriangleMatch(31, ['undead','machine','kingdom']);
    assert.equal(m.battle.guardianPosts.length, 3);
    const p = triPoint(target, 6.8);
    m.battle.guarded = false;
    m.sides[target].walls[2] = 0;
    m.battle.spawn(sword, (target+1)%3, p.x, p.y);
    m.step();
    const again = TriangleMatch.restore(m.save());
    for (const side of m.players) {
      assert.equal(again.sides[side].guardianHp < GUARDIAN_HP, side === target);
      assert.equal(again.sides[side].hp, TOWER_HP);
    }
  }
});

test('여러 전선에서 같은 수호자에게 합산 피해를 주며 같은 틱에 성을 때릴 수 없다', () => {
  const game = new Fronts(3, ['undead', 'machine', 'kingdom', 'plant']);
  const views = game.views[1].filter(Boolean);
  for (const { match, me } of views) {
    match.battle.guardianHurt[me] = GUARDIAN_HP / 3 + 1;
    match.battle.towerHurt[me] = 20;
  }
  game.step();
  for (const { match, me } of views) {
    assert.equal(match.sides[me].guardianHp, 0);
    assert.equal(match.sides[me].hp, TOWER_HP);
    match.battle.towerHurt[me] = 20;
  }
  game.step();
  assert.equal(game.hp[1], TOWER_HP - 60);
});

test('제한 시간이 지나도 수호자가 살아 있는 탑은 그대로 두고 남은 체력으로 판정한다', () => {
  for (const m of [duel(), new TriangleMatch(7, ['undead', 'machine', 'plant'])]) {
    m.tick = CRUMBLE_FROM + CRUMBLE_TIME - 1;
    m.sides[0].guardianHp = 20;
    m.step();
    assert.equal(m.winner, 1);
    assert.ok(m.sides.every(s => s.hp === TOWER_HP));
  }
});
