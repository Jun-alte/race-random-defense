import test from 'node:test';
import assert from 'node:assert/strict';
import { LocalGame } from '../src/game.js';
import { LocalTriangleGame } from '../src/local-triangle.js';
import { BOT_LEVELS } from '../src/rules/bot.js';
import { RACES } from '../src/rules/data.js';
import { triPoint } from '../src/rules/triangle-map.js';

const races = ['kingdom', 'deep', 'dragon'];
const fresh = (level = 2) => new LocalTriangleGame(31, races, level);
const copy = value => JSON.parse(JSON.stringify(value));
const step = (game, ticks = 1) => game.advance(ticks, () => {});
const first = RACES.kingdom.kinds[0][0];

for (const [level, { name }] of BOT_LEVELS.entries()) {
  test('혼자하기 1:1:1 ' + name + '에서 두 AI가 사람의 참전 없이도 서로 싸운다', () => {
    const game = fresh(level);
    assert.ok(game instanceof LocalGame);
    const { trio } = game.fronts;
    assert.equal(game.fronts.matches.length, 1);
    assert.equal(game.match.trio, trio);
    assert.equal(step(game, 460), 460);
    assert.equal(trio.sides[0].built, 0);
    const reports = game.damageTeams();
    assert.deepEqual(reports.map(r => r.label), ['나 · 왕국군', 'AI 1 · 심해족', 'AI 2 · 용족']);
    for (const p of [1, 2]) {
      assert.ok(trio.sides[p].built > 0 && trio.sides[p].workers.length > 2);
      assert.ok(Object.values(reports[p].damage).some(d => d.units > 0));
    }
    // 대열이 퍼져서 첫 처치 시점은 달라져도 두 번째 출전 전에는 양쪽 모두 처치한다.
    assert.equal(step(game, 120), 120);
    for (const p of [1, 2]) assert.ok(game.story.slain[p] > 0);
  });
}

test('두 번째 AI도 자기 탑 근처에 들어온 두 상대를 폭탄으로 방어한다', () => {
  const game = fresh(), { trio } = game.fronts;
  trio.sides[2].walls[2] = 0;
  const { x, y } = triPoint(2, 10);
  for (const p of [0, 1]) trio.battle.spawn(RACES[races[p]].kinds[3][0], p, x, y);
  game.select(2);
  assert.equal(game.frontReach(1), 2);
  step(game);
  assert.deepEqual(trio.sides.map(side => side.bombed), [false, false, true]);
  assert.deepEqual(game.story.slain, [0, 0, 2]);
});

test('상대 기지를 바꿔도 내 명령은 내 기지에 적용되고 이어하기가 세 진영과 통계를 보존한다', () => {
  const game = fresh();
  game.select(2);
  assert.equal(game.match.sides[1].race, races[2]);
  assert.ok(game.command('build', first, 26));
  assert.equal(game.fronts.trio.sides[0].cells[26].kind, first);
  step(game, 790);
  const save = copy(game.save());
  const resumed = LocalTriangleGame.restore(save, 2, copy(game.story));
  assert.ok(resumed?.localTriangle);
  assert.equal(resumed.enemy, 2);
  assert.deepEqual(resumed.players, game.players);
  for (const g of [game, resumed]) step(g, 1037);
  assert.deepEqual(copy(resumed.save()), copy(game.save()));
  assert.deepEqual(copy(resumed.story), copy(game.story));
  assert.equal(LocalTriangleGame.restore({ ...save, enemy: 0 }, 2), null);
  assert.equal(LocalTriangleGame.restore(save, 99), null);
});

test('한 AI가 탈락하면 남은 상대를 자동 선택하고 마지막 상대가 탈락하면 승리한다', () => {
  const game = fresh(), { trio } = game.fronts;
  trio.sides[1].hp = 0;
  step(game);
  assert.equal(game.enemy, 2);
  assert.equal(game.done, false);
  const frozen = copy(game.save().sides[1]);
  const resumed = LocalTriangleGame.restore(copy(game.save()), 2, copy(game.story));
  assert.deepEqual(resumed.fronts.alive, [true, false, true]);
  resumed.select(1);
  assert.equal(resumed.enemy, 2);
  step(resumed, 360);
  assert.deepEqual(copy(resumed.save().sides[1]), frozen);
  resumed.fronts.trio.sides[2].hp = 0;
  assert.equal(step(resumed, 50), 1);
  assert.equal(resumed.fronts.winner, 0);
  assert.equal(resumed.match.winner, 0);
  assert.equal(resumed.done, true);
});

test('사람이 먼저 탈락하면 나머지 두 AI의 경기가 끝나기 전에 바로 패배로 종료한다', () => {
  const game = fresh();
  game.fronts.trio.sides[0].hp = 0;
  assert.equal(step(game, 90), 1);
  assert.equal(game.done, true);
  assert.equal(game.match.winner, 1);
  assert.equal(game.fronts.winner, -1);
  assert.equal(game.command('build', first, 0), false);
  assert.equal(step(game), 0);
});
