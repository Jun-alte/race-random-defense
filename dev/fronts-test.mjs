// 저장소 루트에서 node dev/fronts-test.mjs
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { Fronts } from '../src/rules/fronts.js';
import { Bot, BOT_LEVELS } from '../src/rules/bot.js';
import {
  RACES, START_GOLD, BASE_INCOME, CHEST_GOLD, CRUMBLE_FROM, CRUMBLE_TIME, FIRST_SPAWN,
  GOLD_PERIOD, MINER_PERIOD, TOWER_HP, UNITS_PER_BUILDING, UNITS_PER_GOLD, WALL_HP,
} from '../src/rules/data.js';

const races = ['kingdom', 'undead', 'machine', 'plant'];
const first = player => RACES[races[player]].kinds[0][0];
const state = (game, p, q) => {
  const { match, me } = game.view(p, q);
  return match.sides[me];
};
const defeatGuardian = (game, p) => {
  game.bases[p].guardianHp = 0;
  for (const view of game.views[p]) if (view) view.match.sides[view.me].guardianHp = 0;
};
const play = (game, until) => {
  while (game.tick < until && game.winner < 0) game.step();
};

assert.throws(() => new Fronts(1, ['kingdom']));
assert.throws(() => new Fronts(1, [...races, 'alien']));
assert.throws(() => new Fronts(1, ['kingdom', 'unknown']));

// 1:1의 난수, 출전 및 보상 규칙을 같은 입력으로 대조한다.
{
  const old = new Match(333, races.slice(0, 2));
  const game = new Fronts(333, races.slice(0, 2));
  const { match } = game.view(0, 1);
  const bots = [0, 1].map(i => new Bot(old, i, BOT_LEVELS[2]));
  const command = old.command.bind(old);
  old.command = (...args) => {
    const ok = command(...args);
    assert.equal(game.command(...args), ok);
    return ok;
  };
  for (let i = 0; i < 3300 && old.winner < 0; i++) {
    for (const bot of bots) bot.step();
    old.step();
    game.step();
    if ((i + 1) % 300 === 0) assert.deepEqual(match.save(), old.save());
  }
  assert.equal(game.winner, old.winner);
}

// 한 번만 결제한 기지에서 양방향으로 출전한다. 상대를 바꿔 보아도 배치가 동일하다.
{
  const game = new Fronts(111, races.slice(0, 3));
  assert.equal(game.matches.length, 3);
  assert.strictEqual(game.view(2, 0).match, game.view(0, 2).match);
  assert.equal(game.view(2, 0).me, 1);
  assert.equal(game.view(2, 2), null);
  assert.equal(game.command(9, 'hire'), false);
  assert.equal(game.command(1, 'build', first(0), 0), false);
  assert.equal(game.command(1, 'move', '__proto__', 1), false);
  assert.ok(game.command(1, 'build', first(1), 0));
  assert.ok(game.command(1, 'hire'));
  assert.ok(game.command(1, 'deepen'));
  assert.equal(game.command(1, 'tier'), false);
  play(game, FIRST_SPAWN + 12);
  for (const enemy of [0, 2]) {
    const { match, me } = game.view(1, enemy);
    assert.equal(state(game, 1, enemy).gold, START_GOLD - 20 - 20 - 60 + BASE_INCOME + 3 * 4);
    assert.equal(match.battle.counts[me], UNITS_PER_BUILDING[0]);
  }
  assert.ok(game.command(1, 'move', 0, 14));
  assert.equal(state(game, 1, 2).cells[14].kind, first(1));
  assert.ok(game.command(1, 'sell', 14));
  play(game, GOLD_PERIOD * 10);
  assert.ok(game.command(1, 'upgrade', 0));
  play(game, GOLD_PERIOD * 15);
  assert.ok(game.command(1, 'tier'));
  assert.deepEqual(state(game, 1, 2).cells, state(game, 1, 0).cells);
  assert.equal(state(game, 1, 0).tier, 1);
  assert.equal(state(game, 1, 2).upgrades[0], 1);
  assert.equal(state(game, 1, 2).gold, state(game, 1, 0).gold);
}

// 왕국군의 생존 보상과 동시 상자 획득이 겹쳐도 두 번씩 지급하지 않는다.
{
  const game = new Fronts(23, races);
  play(game, FIRST_SPAWN - 2);
  const initialGold = state(game, 0, 1).gold;
  for (const q of [1, 2, 3]) {
    const { match } = game.view(0, q);
    for (let i = 0; i < q * UNITS_PER_GOLD; i++) {
      match.battle.spawn(first(0), 0, -20 - i, 0);
    }
  }
  game.step();
  assert.equal(game.view(0, 1).match.musterBonus(0), 3);
  for (const q of [1, 2]) {
    const { match } = game.view(0, q);
    match.chest = 2;
    match.chestAt = FIRST_SPAWN;
    match.battle.spawn(first(0), 0, 0, 0);
  }
  game.step();
  for (const q of [1, 2, 3]) assert.equal(state(game, 0, q).gold, initialGold + 3 + CHEST_GOLD);
}

// 성벽은 독립이고 탑은 하나다. 폭탄은 뚫리지 않은 전선에서 써도 함께 터진다.
{
  const game = new Fronts(8, races);
  defeatGuardian(game, 1);
  const { match: firstFront } = game.view(1, 0);
  firstFront.battle.wallHurt[1][2] = WALL_HP;
  assert.equal(game.command(1, 'bomb'), false);
  for (const enemy of [0, 2, 3]) {
    const { match, me } = game.view(1, enemy);
    match.battle.towerHurt[me] = 10 + enemy;
    match.battle.spawn(first(enemy), 1 - me, me ? 10 : -10, 0);
  }
  game.step();
  assert.equal(game.hp[1], TOWER_HP - 35);
  assert.equal(state(game, 1, 2).hp, game.hp[1]);
  assert.equal(state(game, 1, 3).walls[2], WALL_HP);
  assert.equal(state(game, 1, 0).walls[2], 0);
  assert.equal(game.reach(1), 3);
  assert.equal(firstFront.frontReach(1), 3);
  assert.ok(game.view(1, 3).match.canBomb(0));
  assert.ok(game.command(1, 'bomb'));
  assert.equal(game.command(1, 'bomb'), false);
  game.step();
  assert.equal(game.reach(1), 0);
  for (const enemy of [0, 2, 3]) {
    const { match } = game.view(1, enemy);
    assert.ok(match.battle.events.some(e => e.kind === 'bomb'));
  }
  game.step();
  assert.equal(firstFront.battle.events.length, 0);
  assert.equal(game.command(1, 'bomb'), false);
}

// 어느 한 전선에서도 치명타가 아니어도 합계로 탈락하며, 나머지는 끝까지 계속한다.
{
  const game = new Fronts(192, races);
  defeatGuardian(game, 0);
  for (const q of [1, 2]) game.view(0, q).match.battle.towerHurt[0] = TOWER_HP / 2;
  game.step();
  assert.deepEqual(game.alive, [false, true, true, true]);
  assert.equal(game.winner, -1);
  assert.equal(game.command(0, 'hire'), false);
  assert.equal(game.view(0, 3).match.winner, 1);
  assert.ok(game.forfeit(2));
  assert.equal(game.forfeit(2), false);
  assert.equal(game.alive[2], true);
  game.step();
  assert.deepEqual(game.alive, [false, true, false, true]);
  assert.equal(game.view(0, 3).match.tick, 1);
  assert.equal(game.view(1, 2).match.winner, 0);
  assert.ok(game.command(3, 'hire'));
  assert.ok(game.forfeit(1));
  game.step();
  assert.equal(game.winner, 3);
  game.step();
  assert.equal(game.tick, 3);
  assert.equal(game.command(3, 'hire'), false);
}

// 화면 선택이나 효과 소비 순서가 달라도 재생 결과는 동일하다.
{
  const games = [new Fronts(20, races), new Fronts(20, races)];
  for (const game of games) {
    for (let p = 0; p < 4; p++) {
      assert.ok(game.command(p, 'build', first(p), 0));
      assert.ok(game.command(p, 'build', RACES[races[p]].kinds[0][1], 2));
    }
  }
  for (let i = 0; i < 1300; i++) {
    for (const game of games) game.step();
    games[0].view(2, i % 2).match.battle.events.length = 0;
    games[1].view(3, i % 3).match.battle.events.length = 0;
  }
  assert.deepEqual(games[0].matches.map(m => m.save()), games[1].matches.map(m => m.save()));
}

// 자연 붕괴는 전선 수와 상관없이 한 번만 계산한다. 완전 동률도 결과가 정해진다.
{
  const game = new Fronts(52, races);
  for (let p = 0; p < races.length; p++) defeatGuardian(game, p);
  play(game, CRUMBLE_FROM + 1);
  assert.equal(game.hp[2], TOWER_HP - TOWER_HP / CRUMBLE_TIME);
  play(game, CRUMBLE_FROM + CRUMBLE_TIME + 2);
  assert.equal(game.winner, 0);
  assert.deepEqual(game.alive, [true, false, false, false]);
}

console.log('2~4인 개인전 검증 통과 · 1:1 일치, 경제, 출전, 성벽·폭탄·탑, 탈락과 기권, 시점 독립, 동시 붕괴');
