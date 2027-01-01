// node --test dev/coop-online-test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate as yieldIO } from 'node:timers/promises';
import { ArenaGame, arenaRequest } from '../src/net/arena.js';
import { BUILD_COST, COLS, CRUMBLE_FROM, CRUMBLE_TIME, FIRST_SPAWN, MINER_COST, MINER_PERIOD,
  MINE_UPGRADES, MINE_YIELD, RACES, START_GOLD, START_WORKERS, TEAM_TURN_TICKS, TICK_RATE, sellValue } from '../src/rules/data.js';
import { gameServer } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';

const token = () => crypto.randomUUID().replaceAll('-', '');

// 실제 방 API와 두 클라이언트를 연결한다. SQLite와 접속 유지용 시계만 같은 속도로 앞당긴다.
async function openGame(t, races, coop) {
  const server = gameServer('<!doctype html>');
  const db = localDB();
  const id = token(), keys = races.map(() => ({ id, ticket: token() }));
  const games = [], calls = new Set();
  const epoch = Date.UTC(2026, 0, 1);
  let now = epoch;
  const DB = {
    ...db,
    prepare: sql => db.prepare(sql.replaceAll("julianday('now')", "julianday('" + new Date(now).toISOString() + "')")),
  };
  t.mock.method(performance, 'now', () => now - epoch);
  t.mock.method(crypto, 'getRandomValues', array => array.fill(71));
  t.mock.method(globalThis, 'fetch', (path, options) => {
    assert.equal(path, '/api/rooms');
    const call = server.fetch(new Request('http://localhost' + path, options), { DB });
    calls.add(call);
    call.finally(() => calls.delete(call));
    return call;
  });
  t.after(async () => {
    for (const game of games) game.close();
    await Promise.allSettled([...calls]);
    db.close();
  });

  const host = await arenaRequest('create', { ...keys[0], race: races[0], cap: 2, privateRoom: true, coop });
  assert.deepEqual(host.coop, coop);
  assert.deepEqual((await arenaRequest('list')).rooms, []);
  const guest = await arenaRequest('join', { ...keys[1], race: races[1] });
  assert.deepEqual(guest.coop, coop);
  const rooms = await Promise.all(keys.map(key => arenaRequest('wait', key)));
  for (const [p, room] of rooms.entries()) {
    assert.equal(room.player, p);
    assert.equal(room.seed, guest.seed);
    assert.equal(room.start, guest.start);
    assert.deepEqual(room.coop, coop);
    assert.deepEqual(room.players.map(seat => seat.race), races);
    const game = new ArenaGame(keys[p], room);
    games.push(game);
    assert.deepEqual(game.coop, coop);
    assert.equal(game.me, 0);
    assert.equal(game.match.coopSeat, p);
    assert.deepEqual(game.match.coopAlive, [true, true]);
    const team = game.fronts.match;
    assert.equal(team.level, coop.level);
    assert.equal(team.bases[0].length, coop.size);
    assert.equal(team.bases[1].length, coop.size);
    assert.deepEqual(team.rosters[0].slice(0, 2), races);
    if (coop.ally) assert.equal(team.rosters[0][2], coop.ally);
    for (const [i, race] of coop.enemies.entries()) {
      assert.ok(Object.hasOwn(RACES, team.rosters[1][i]));
      if (race) assert.equal(team.rosters[1][i], race);
    }
    assert.strictEqual(game.match.sides[0], team.bases[0][p]);
    assert.strictEqual(game.match.sides[1], team.bases[1][0]);
    assert.strictEqual(game.match.battle, team.battle);
    assert.notStrictEqual(team.bases[0][0].cells, team.bases[0][1].cells);
  }
  assert.notStrictEqual(games[0].fronts.match.battle, games[1].fronts.match.battle);
  assert.deepEqual(games[0].fronts.match.rosters, games[1].fronts.match.rosters);

  async function advanceTo(tick) {
    // 접속 확인과 직전 쓰기가 끝난 다음 시계를 옮겨 명령의 실제 서버 틱을 보존한다.
    for (let n = 0; calls.size || games.some(g => g.active || g.writing); n++) {
      assert.ok(n < 100, '로컬 API가 요청을 완료하지 못했습니다.');
      await yieldIO();
    }
    // SQLite의 날짜 변환에서 밀리초 아래를 버려도 같은 틱의 한가운데에 해당한다.
    now = guest.start + (tick + 0.5) * 1000 / TICK_RATE;
    const playing = games.filter(g => !g.closed);
    await Promise.all(playing.map(g => g.poll()));
    for (const game of playing) {
      game.advance(tick, () => {});
      assert.equal(game.state, 'play');
      assert.equal(game.busy, 0);
      if (!game.done) assert.equal(game.fronts.tick, tick);
    }
    if (playing.length === 2) {
      assert.equal(games[0].fronts.tick, games[1].fronts.tick);
      assert.equal(games[0].done, games[1].done);
      assert.deepEqual(games[0].fronts.match.save(), games[1].fronts.match.save());
    }
  }

  // 각자의 첫 칸에 다른 병종을 배치하고 한 명은 고용, 다른 한 명은 채굴량을 강화한다.
  const kinds = races.map((race, p) => RACES[race].kinds[0][p]);
  for (const [p, game] of games.entries()) {
    assert.ok(game.command('build', kinds[p], 0));
    assert.ok(game.command(p ? 'deepen' : 'hire'));
  }
  await advanceTo(1);
  const funds = [MINER_COST, MINE_UPGRADES[0]].map(cost => START_GOLD - BUILD_COST[0] - cost);
  for (const game of games) {
    const [a, b] = game.fronts.match.bases[0];
    assert.deepEqual([a.cells[0].kind, b.cells[0].kind], kinds);
    assert.deepEqual([a.workers.length, b.workers.length], [START_WORKERS + 1, START_WORKERS]);
    assert.deepEqual([a.mineLevel, b.mineLevel], [0, 1]);
    assert.deepEqual([a.gold, b.gold], funds);
  }
  await advanceTo(MINER_PERIOD);
  for (const [p, game] of games.entries()) {
    const base = game.match.sides[0];
    assert.equal(base.gold, funds[p] + base.workers.length * MINE_YIELD[p]);
    assert.equal(base.cells[0].kind, kinds[p]);
    assert.equal(base.built, 1);
  }
  await advanceTo(FIRST_SPAWN + TEAM_TURN_TICKS - 1);
  for (const game of games) {
    const { battle, activeSeat, round } = game.match;
    assert.equal(round, 1);
    assert.equal(activeSeat, 0);
    assert.ok(battle.id.some((id, i) => id && battle.side[i] === 0 && battle.type[i] === kinds[0]));
    assert.ok(!battle.id.some((id, i) => id && battle.side[i] === 0 && battle.type[i] === kinds[1]));
  }
  await advanceTo(FIRST_SPAWN + TEAM_TURN_TICKS);
  for (const game of games) {
    const { battle, activeSeat, round } = game.match;
    assert.equal(round, 2);
    assert.equal(activeSeat, 1);
    assert.ok(battle.counts[1] > 0, '상대 AI도 출전해야 합니다.');
    for (const kind of kinds) {
      assert.ok(battle.id.some((id, i) => id && battle.side[i] === 0 && battle.type[i] === kind),
        '두 사람의 병력이 같은 편으로 한 전투에 합류해야 합니다.');
    }
  }
  return { games, keys, rooms, advanceTo };
}

test('협동전에서 친구의 일괄 이동과 개별 조작이 두 화면에 한 번씩 같은 순서로 적용된다', async t => {
  const { games: [host, guest], keys, rooms, advanceTo } = await openGame(t, ['deep', 'machine'],
    { size: 2, level: 2, ally: '', enemies: ['undead', 'machine'] });
  const start = guest.fronts.tick;
  const friend = guest.match.sides[0], first = friend.cells[0].kind;
  const added = RACES.machine.kinds[0][0], gold = friend.gold;
  assert.ok(guest.command('build', added, COLS + 2));
  assert.ok(guest.command('shift', 1));
  await advanceTo(start + 4);
  assert.equal(friend.cells[0], null);
  assert.equal(friend.cells[1].kind, first);
  assert.equal(friend.cells[1].launchCell, 0);
  assert.equal(friend.cells[COLS + 3].kind, added);
  assert.equal(host.match.sides[0].cells[0].kind, RACES.deep.kinds[0][0]);
  assert.ok(guest.command('shift', 0));
  await advanceTo(start + 8);
  assert.equal(friend.cells[0].kind, first);
  assert.equal(friend.cells[COLS + 2].kind, added);
  assert.ok(guest.command('move', COLS + 2, COLS));
  assert.ok(guest.command('sell', COLS));
  await advanceTo(start + 12);
  assert.equal(friend.built, 1);
  assert.equal(friend.gold, gold - BUILD_COST[0] + sellValue(added));
  const { events } = await arenaRequest('sync', keys[0]);
  assert.deepEqual(events.filter(e => e.action === 'shift').map(e => [e.seat, e.a, e.b]), [
    [rooms[1].players[1].n, 1, 0], [rooms[1].players[1].n, 0, 0],
  ]);
});

test('2대2 협동전에서 두 종족의 배치와 경제는 독립적이며 전투와 승패는 일치한다', async t => {
  const { games, keys, advanceTo } = await openGame(t, ['deep', 'machine'],
    { size: 2, level: 2, ally: '', enemies: ['undead', 'machine'] });
  // 20초 간격으로 접속을 유지한다. 체력과 피해량을 조작하지 않고 실제 결말까지 계산한다.
  const limit = CRUMBLE_FROM + CRUMBLE_TIME + 2;
  while (!games[0].done) {
    const current = games[0].fronts.tick;
    assert.ok(current < limit, '두 탑이 무너질 시각까지 승패가 결정되지 않았습니다.');
    await advanceTo(Math.min(limit, current + 20 * TICK_RATE));
  }
  const winner = games[0].fronts.match.winner;
  assert.ok(winner === 0 || winner === 1);
  assert.deepEqual(games[0].damageTeams(), games[1].damageTeams());
  assert.equal(games[0].damageTeams().length, 2);
  assert.ok(games[0].damageTeams().every(team =>
    Object.values(team.damage).some(hit => hit.units > 0 || hit.structures > 0)));
  const { events } = await arenaRequest('sync', keys[0]);
  assert.equal(events.length, 4);
  for (const game of games) {
    assert.equal(game.match.winner, winner);
    assert.equal(game.fronts.match.winner, winner);
    assert.equal(game.after, events.at(-1).id);
    assert.equal(game.pending.length, 0);
    assert.equal(game.command('hire'), false);
  }
});

test('3대3 협동전에서 같은 종족의 두 기지를 구분하고 퇴장한 방장의 기지만 AI가 이어받는다', async t => {
  const { games: [host, guest], keys, rooms, advanceTo } = await openGame(t, ['alien', 'alien'],
    { size: 3, level: 1, ally: 'plant', enemies: ['monster', '', 'kingdom'] });
  const team = guest.fronts.match;
  const [departing, remaining, ally] = team.bases[0];
  assert.ok(ally.built > 0);
  assert.equal(departing.built, 1);
  const before = team.tick;
  host.close();
  assert.equal(host.command('hire'), false);
  await advanceTo(before + 2);
  assert.equal(guest.done, false);
  assert.deepEqual(guest.match.coopAlive, [false, true]);
  assert.equal(team.winner, -1);
  assert.ok(guest.command('move', 0, 1));
  await advanceTo(before + 15 * TICK_RATE);
  assert.equal(guest.done, false);
  assert.equal(team.winner, -1);
  assert.ok(departing.built > 1, '퇴장한 방장의 기지는 AI가 직접 건설합니다.');
  assert.equal(remaining.built, 1);
  assert.equal(remaining.cells[0], null);
  assert.equal(remaining.cells[1]?.kind, RACES.alien.kinds[0][1]);
  assert.strictEqual(guest.match.sides[0], remaining);
  const { events } = await arenaRequest('sync', keys[1]);
  assert.equal(events.length, 6);
  assert.deepEqual(events.slice(4).map(e => [e.seat, e.action]), [
    [rooms[0].players[0].n, 'exit'], [rooms[0].players[1].n, 'move'],
  ]);
  assert.equal(guest.after, events.at(-1).id);
});

test('3대3 협동전에서 무작위 아군·적군은 양쪽에 동일하며 참가자 퇴장 후 방장은 계속 조작한다', async t => {
  const { games: [host, guest], advanceTo } = await openGame(t, ['undead', 'machine'],
    { size: 3, level: 0, ally: '', enemies: ['', '', ''] });
  const team = host.fronts.match;
  assert.equal(new Set(team.rosters.flat()).size, 6);
  const before = team.tick;
  guest.close();
  await advanceTo(before + 2);
  assert.deepEqual(host.match.coopAlive, [true, false]);
  assert.ok(host.command('move', 0, 1));
  await advanceTo(before + 15 * TICK_RATE);
  assert.equal(host.done, false);
  assert.equal(team.winner, -1);
  assert.equal(team.bases[0][0].built, 1);
  assert.equal(host.match.sides[0].cells[1]?.kind, RACES.undead.kinds[0][0]);
  assert.ok(team.bases[0][1].built > 1, '퇴장한 참가자의 기지도 AI가 이어받습니다.');
});
