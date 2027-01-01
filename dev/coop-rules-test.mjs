import test from 'node:test';
import assert from 'node:assert/strict';
import { CoopArena } from '../src/rules/coop.js';
import { TeamMatch } from '../src/rules/team.js';
import { Match } from '../src/rules/match.js';
import { Plan } from '../src/game.js';
import {
  BUILD_COST, COLS, FIRST_SPAWN, RACES, START_GOLD, TEAM_TURN_TICKS, TICK_RATE, UNITS, UPGRADE_POWER,
} from '../src/rules/data.js';

const players = [{ race: 'kingdom', n: '첫째' }, { race: 'deep', n: '둘째' }];
const config = { size: 3, level: 2, ally: 'plant', enemies: ['machine', 'alien', 'monster'] };
const unit = (arena, player) => RACES[arena.view(player).sides[0].race].kinds[0][0];
const advance = (arena, ticks) => { for (let i = 0; i < ticks; i++) arena.step(); };

test('양 팀의 지정 종족을 보존하고 나머지 자리를 시드로 중복 없이 추첨', () => {
  const options = { ...config, ally: '', enemies: ['', 'undead', ''] };
  const rolls = new Set();
  for (let seed = 1; seed <= 24; seed++) {
    const a = new CoopArena(seed, players, options);
    const b = new CoopArena(seed, players, options);
    const { rosters } = a.match;
    assert.deepEqual(rosters, b.match.rosters);
    assert.deepEqual(rosters[0].slice(0, 2), ['kingdom', 'deep']);
    assert.equal(rosters[1][1], 'undead');
    assert.equal(new Set(rosters.flat()).size, 6);
    assert.ok(!rosters.flat().includes('dragon'));
    rolls.add(rosters.flat().join('/'));
  }
  assert.ok(rolls.size > 1);
  assert.deepEqual(options.enemies, ['', 'undead', '']);
  const explicit = new CoopArena(7, [players[0], players[0]], { ...config, size: 2, enemies: ['deep', 'deep'] });
  assert.deepEqual(explicit.match.rosters, [['kingdom', 'kingdom'], ['deep', 'deep']]);
});

for (const size of [2, 3]) {
  test(size + '대' + size + ' 두 사람의 독립 기지와 공용 전장, AI별 출전', () => {
    const arena = new CoopArena(91, players, { ...config, size });
    const { match } = arena;
    assert.ok(match instanceof TeamMatch);
    assert.equal(match.bots.length, size * 2 - 2);
    assert.deepEqual(arena.alive, [true, true]);
    match.battle.events = [];
    for (let i = 0; i < 2; i++) {
      const view = arena.view(i);
      assert.ok(view instanceof Match);
      assert.equal(view, arena.view(i));
      assert.equal(view.player, undefined);
      view.coopSeat = i;
      view.coopAlive = arena.alive;
      assert.equal(view.battle, match.battle);
      assert.equal(view.bases, match.bases);
      assert.equal(view.rosters, match.rosters);
      assert.equal(view.sides[0], match.bases[0][i]);
      assert.equal(view.sides[1], match.sides[1]);
      assert.equal(view.sides[0].walls, match.sides[0].walls);
      assert.equal(view.spawnAt, FIRST_SPAWN);
      assert.equal(view.nextFor(i), FIRST_SPAWN + TEAM_TURN_TICKS * i);
      assert.equal(arena.command(i, 'build', unit(arena, 1 - i), 0), false);
      assert.ok(arena.command(i, 'build', unit(arena, i), 0));
    }
    advance(arena, FIRST_SPAWN);
    assert.equal(match.battle.counts[0], 1);
    for (const view of [arena.view(0), arena.view(1)]) {
      assert.equal(view.round, 1);
      assert.equal(view.activeSeat, 0);
      assert.equal(view.nextSeat, 1);
      assert.equal(view.spawnAt - arena.tick, TEAM_TURN_TICKS);
      assert.equal(view.nextFor(view.coopSeat) - arena.tick, TEAM_TURN_TICKS * (view.coopSeat ? 1 : size));
    }
    advance(arena, TEAM_TURN_TICKS - 1);
    assert.equal(match.battle.counts[0], 7);
    arena.step();
    assert.equal(match.battle.counts[0], 8);
    for (const view of [arena.view(0), arena.view(1)]) {
      assert.equal(view.round, 2);
      assert.equal(view.activeSeat, 1);
      assert.equal(view.nextSeat, 2 % size);
      assert.equal(view.spawnAt - arena.tick, TEAM_TURN_TICKS);
    }
    // 다른 길의 적과도 교전하므로 마지막 팀원 출전 전에 첫 부대가 전멸할 수 있다.
    // 검증 시점의 생존자만 세지 않고 이 판에 실제로 출전한 종족을 모두 확인한다.
    advance(arena, (size - 2) * TEAM_TURN_TICKS + 7 * TICK_RATE);
    assert.equal(arena.winner, -1);
    for (const team of match.bases) for (const base of team) assert.ok(base.built >= 1);
    for (const base of match.bases[0].slice(0, 2)) assert.equal(base.built, 1);
    const field = match.battle;
    for (let side = 0; side < 2; side++) {
      const races = new Set();
      for (let i = 0; i < field.top; i++) {
        if (field.id[i] && field.side[i] === side) races.add(UNITS[field.type[i]].race);
      }
      for (const event of field.events) {
        if (event.kind === 'die' && event.side === side) races.add(UNITS[event.type].race);
      }
      assert.deepEqual(races, new Set(match.rosters[side]));
    }
  });
}

test('Plan과 trial은 두 사람의 대기 명령을 각자의 사본에서만 계산', () => {
  const arena = new CoopArena(5, players, config);
  const { match } = arena;
  const before = match.save();
  for (const player of [0, 1]) {
    const view = arena.view(player);
    const kind = unit(arena, player);
    const plan = new Plan(view, 0, [{ action: 'build', a: kind, b: 0 }, { action: 'move', a: 0, b: COLS }]);
    assert.equal(plan.gold, START_GOLD - BUILD_COST[0]);
    assert.equal(plan.soon.cells[COLS].kind, kind);
    assert.equal(plan.can('build', kind, 0), false);
    assert.equal(view.command(1, 'hire'), false);
  }
  assert.deepEqual(match.save(), before);
  match.bases[0][1].gold = 200;
  assert.ok(arena.command(1, 'upgrade', 0));
  assert.equal(match.sides[0].gold, START_GOLD);
  assert.equal(match.bases[0][1].upgrades[0], 1);
  arena.step();
  assert.equal(match.battle.arms[0], (2 + UPGRADE_POWER[1]) / 3);
  assert.equal(arena.view(0).upgraded(0, 0), arena.view(1).upgraded(0, 0));
});

for (const leaving of [0, 1]) {
  test((leaving ? '친구' : '주장') + ' 이탈 시 AI 인계, 남은 사람만 폭탄 사용, 모두 이탈하면 패배', () => {
    const arena = new CoopArena(31, players, config);
    const { match } = arena;
    const remaining = 1 - leaving;
    const friend = arena.view(remaining);
    match.sides[0].walls[0] = 0;
    match.battle.events = [];
    assert.equal(arena.view(0).canBomb(0), true);
    assert.equal(arena.view(1).canBomb(0), false);
    assert.equal(arena.command(1, 'bomb'), false);
    assert.ok(arena.command(leaving, 'build', unit(arena, leaving), 0));
    const seat = match.bases[0][leaving];
    assert.ok(arena.forfeit(leaving));
    assert.equal(arena.forfeit(leaving), false);
    assert.equal(arena.command(leaving, 'sell', 0), false);
    assert.equal(match.bots.filter(bot => bot.me === seat).length, 1);
    assert.ok(match.bots.find(bot => bot.me === seat).defend() === false);
    assert.equal(arena.view(leaving).canBomb(0), false);
    assert.equal(friend.canBomb(0), true);
    const pending = new Plan(friend, 0, [{ action: 'bomb' }]);
    assert.equal(pending.bombed, true);
    assert.equal(match.sides[0].bombed, false);
    assert.ok(arena.command(remaining, 'bomb'));
    assert.equal(arena.command(remaining, 'bomb'), false);
    assert.equal(match.sides[0].bombing, true);
    assert.equal(match.bases[0][1].bombing, false);
    advance(arena, 320);
    assert.equal(match.battle.events.filter(e => e.kind === 'bomb' && e.side === 0).length, 1);
    assert.ok(seat.built > 1);
    assert.equal(friend.sides[0].built, 0);
    assert.ok(arena.command(remaining, 'hire'));
    assert.equal(arena.winner, -1);
    assert.ok(arena.forfeit(remaining));
    assert.equal(arena.winner, 1);
    assert.deepEqual(arena.alive, [false, false]);
    const stopped = arena.tick;
    arena.step();
    assert.equal(arena.tick, stopped);
  });
}

test('주장이 사용한 폭탄은 이탈 후에도 다시 사용할 수 없다', () => {
  const arena = new CoopArena(3, players, config);
  arena.match.sides[0].walls[0] = 0;
  assert.ok(arena.command(0, 'bomb'));
  assert.ok(arena.forfeit(0));
  assert.equal(arena.command(1, 'bomb'), false);
  arena.step();
  assert.equal(arena.view(1).canBomb(0), false);
});

test('같은 시드와 명령으로 이탈 후에도 두 브라우저의 계산이 일치', () => {
  const options = { ...config, ally: '', enemies: ['', '', ''] };
  const clients = [0, 1].map(() => new CoopArena(7, players, options));
  for (const arena of clients) {
    for (const player of [0, 1]) assert.ok(arena.command(player, 'build', unit(arena, player), 0));
    advance(arena, FIRST_SPAWN + 3);
    assert.ok(arena.command(1, 'move', 0, COLS));
    assert.ok(arena.forfeit(0));
    advance(arena, 680);
  }
  assert.deepEqual(clients[0].match.save(), clients[1].match.save());
  for (const arena of clients) {
    arena.match.sides[1].guardianHp = 0;
    arena.match.battle.towerHurt[1] = arena.match.sides[1].hp;
    arena.step();
    assert.equal(arena.winner, 0);
    assert.equal(arena.view(1).winner, 0);
    assert.deepEqual(arena.alive, [false, true]);
    assert.equal(arena.command(1, 'hire'), false);
  }
});
