import assert from 'node:assert/strict';
import test from 'node:test';
import { Plan } from '../src/game.js';
import { Duel } from '../src/net/duel.js';
import { Match } from '../src/rules/match.js';
import { TriangleArena } from '../src/rules/triangle-match.js';
import {
  CELLS, COLS, COLUMN_DELAY, FIRST_SPAWN, MINE, RACES, SPAWN_EVERY, UNITS_PER_BUILDING, sellValue,
} from '../src/rules/data.js';

const [soldier, archer] = RACES.kingdom.kinds[0];
const fresh = () => new Match(1, ['kingdom', 'dragon']);
const layout = base => base.cells.flatMap((b, i) => b ? [[i, b.kind]] : []);

test('전진과 후퇴는 붙은 건물과 빈칸을 행마다 한 칸씩 옮기고 개별 이동과 판매도 유지한다', () => {
  const match = fresh(), base = match.sides[0];
  const formation = [[1, soldier], [2, archer], [2 * COLS + 4, archer], [CELLS - 2, soldier]];
  for (const [cell, kind] of formation) assert.ok(match.command(0, 'build', kind, cell));
  assert.ok(match.command(1, 'build', RACES.dragon.kinds[0][0], 0));
  const before = match.save(), gold = base.gold;
  for (const [direction, offset] of [[0, -1], [1, 0], [1, 1], [0, 0]]) {
    assert.ok(match.command(0, 'shift', direction));
    assert.deepEqual(layout(base), formation.map(([cell, type]) => [cell + offset, type]));
    assert.equal(base.built, formation.length);
    assert.equal(base.gold, gold);
  }
  assert.deepEqual(match.save(), before);
  assert.ok(match.command(0, 'shift', 0));
  assert.ok(match.command(0, 'move', 1, COLS));
  assert.ok(match.command(0, 'sell', COLS));
  assert.equal(base.gold, gold + sellValue(archer));
  assert.equal(base.built, formation.length - 1);
  assert.equal(base.cells[0].kind, soldier);
});

test('배치가 비었거나 한 줄이라도 끝에 닿으면 전체 이동을 취소하고 잘못된 방향도 거부한다', () => {
  const match = fresh();
  const reject = (a, b = 0) => {
    const before = match.save();
    assert.equal(new Plan(match, 0, []).can('shift', a, b), false);
    assert.equal(match.command(0, 'shift', a, b), false);
    assert.deepEqual(match.save(), before);
  };
  reject(0);
  reject(1);
  assert.ok(match.command(0, 'build', soldier, 2));
  for (const invalid of [-1, 2, 0.5, '1', null]) reject(invalid);
  reject(0, 1);
  assert.ok(match.command(0, 'build', soldier, 2 * COLS));
  reject(0);
  assert.ok(match.command(0, 'build', soldier, 3 * COLS - 1));
  reject(1);
});

test('이전 버전의 광산은 고정되고 광산이 길을 막으면 다른 줄도 움직이지 않는다', () => {
  const match = fresh(), base = match.sides[0];
  base.cells[1] = { kind: MINE, queue: 0 };
  assert.equal(match.command(0, 'shift', 0), false);
  assert.ok(match.command(0, 'build', soldier, 3));
  assert.ok(match.command(0, 'build', archer, COLS + 4));
  assert.ok(match.command(0, 'shift', 0));
  assert.equal(match.command(0, 'shift', 0), false);
  assert.deepEqual(layout(base), [[1, MINE], [2, soldier], [COLS + 3, archer]]);
});

test('소환 도중 대열을 옮기고 이어해도 남은 병력은 원래 열에서 나오고 다음 라운드부터 바뀐다', () => {
  const match = fresh();
  assert.ok(match.command(0, 'build', soldier, 0));
  for (let i = 0; i < FIRST_SPAWN; i++) match.step();
  const count = UNITS_PER_BUILDING[0];
  assert.equal(match.battle.counts[0], 1);
  assert.ok(match.command(0, 'shift', 1));
  const resumed = Match.restore(JSON.parse(JSON.stringify(match.save())));
  const building = resumed.sides[0].cells[1];
  assert.equal(building.queue, count - 1);
  assert.equal(building.launchCell, 0);
  resumed.step();
  assert.equal(resumed.battle.counts[0], 2);
  const until = FIRST_SPAWN + SPAWN_EVERY + COLUMN_DELAY - 1;
  while (resumed.tick < until && resumed.winner < 0) resumed.step();
  assert.equal(resumed.tick, until);
  assert.equal(building.launchCell, 1);
  assert.equal(building.queue, count);
  resumed.step();
  assert.equal(building.queue, count - 1);
});

test('예약된 건설·이동·판매·대열 이동을 순서대로 계산하고 본 기지는 확정 전까지 유지한다', () => {
  const match = fresh();
  assert.ok(match.command(0, 'build', soldier, 0));
  assert.ok(match.command(0, 'build', archer, 2));
  const before = match.save();
  const pending = [
    { action: 'sell', a: 0 },
    { action: 'move', a: 2, b: 1 },
    { action: 'build', a: soldier, b: COLS + 3 },
  ];
  const ready = new Plan(match, 0, pending);
  assert.ok(ready.can('shift', 0));
  const shifted = new Plan(match, 0, [...pending, { action: 'shift', a: 0, b: 0 }]);
  assert.deepEqual(layout(shifted.soon), [[0, archer], [COLS + 2, soldier]]);
  assert.equal(shifted.can('shift', 0), false);
  assert.ok(shifted.can('shift', 1));
  for (const cell of [0, 1, COLS + 2, COLS + 3]) assert.ok(shifted.cells.has(cell));
  assert.deepEqual(match.save(), before);
});

test('삼각 전장은 어느 상대를 선택해도 자기 대열만 한 번 이동한다', () => {
  const arena = new TriangleArena(42, ['dragon', 'plant', 'kingdom']);
  assert.ok(arena.command(2, 'build', soldier, COLS + 1));
  assert.ok(arena.command(2, 'shift', 0));
  for (const enemy of [0, 1]) {
    const { match, me } = arena.view(2, enemy);
    assert.deepEqual(layout(match.sides[me]), [[COLS, soldier]]);
    assert.equal(new Plan(match, me, []).can('shift', 0), false);
    assert.equal(match.sides[1].built, 0);
  }
});

test('일대일 대전 양쪽이 대열 이동을 전송하고 같은 순서로 적용한다', () => {
  const peers = [{ peer: 0 }, { peer: 1 }];
  let now = 0;
  const games = peers.map(({ peer: me }) => new Duel({
    onConnection() {},
    peers: () => peers,
    presence: async value => { peers[me].presence = value; },
  }, { me, peer: 1 - me, seed: 7, races: ['kingdom', 'kingdom'] }, { clock: { now: () => now } }));
  for (const game of games) {
    assert.ok(game.command('build', soldier, 1));
    assert.ok(game.command('shift', game.me));
    assert.deepEqual(layout(game.soon().sides[game.me]), [[2 * game.me, soldier]]);
  }
  for (let i = 0; i < 8; i++) {
    now += 50;
    for (const game of games) game.advance(1);
  }
  for (const game of games) {
    assert.equal(game.busy, 0);
    assert.deepEqual(game.match.sides.map(layout), [[[0, soldier]], [[2, soldier]]]);
  }
  assert.deepEqual(games[0].match.save(), games[1].match.save());
});
