// Node 24에서 node --test dev/arena-game-test.mjs 로 실행한다.
// 네트워크만 메모리 SQLite를 쓰는 실제 방 서버로 바꾼다. 대기시간과 폴링은 실제 시계로 진행한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as pause } from 'node:timers/promises';
import { ArenaGame, arenaRequest } from '../src/net/arena.js';
import { Fronts } from '../src/rules/fronts.js';
import { TriangleArena } from '../src/rules/triangle-match.js';
import { RACES } from '../src/rules/data.js';
import { gameServer } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';

const token = () => crypto.randomUUID().replaceAll('-', '');
const save = fronts => fronts.matches.map(match => match.save());

// 서버에서 받은 순서만으로 별도의 시뮬레이션을 재생한다.
function replay({ seed, players }, events) {
  const Arena = players.length === 3 ? TriangleArena : Fronts;
  const fronts = new Arena(seed, players.map(p => p.race));
  let index = 0;
  while (index < events.length) {
    assert.equal(fronts.winner, -1);
    assert.ok(events[index].tick > fronts.tick);
    while (events[index]?.tick === fronts.tick + 1) {
      const { seat, action, a, b } = events[index++];
      const player = players.findIndex(p => p.n === seat);
      if (action === 'exit') assert.ok(fronts.forfeit(player));
      else assert.ok(fronts.command(player, action, a, b));
    }
    fronts.step();
  }
  return fronts;
}

for (const cap of [3, 4]) {
  test(cap + '인 개인전에서 전선 전환, 건설, 방장 퇴장과 최종 승패가 서버 기록과 일치한다', async t => {
    const DB = localDB();
    const server = gameServer('<!doctype html>');
    const games = [];
    const calls = new Set();
    t.mock.method(globalThis, 'fetch', (path, options) => {
      assert.equal(path, '/api/rooms');
      const call = server.fetch(new Request('http://localhost' + path, options), { DB });
      calls.add(call);
      call.finally(() => calls.delete(call));
      return call;
    });
    t.after(async () => {
      games.forEach(game => game.close());
      await Promise.allSettled([...calls]);
      DB.close();
    });

    const id = token();
    const races = cap === 3 ? ['deep', 'machine', 'kingdom'] : ['undead', 'machine', 'alien', 'plant'];
    const keys = races.map(() => ({ id, ticket: token() }));
    const kinds = races.map(race => RACES[race].kinds[0][0]);
    await arenaRequest('create', { ...keys[0], race: races[0], cap });
    assert.deepEqual((await arenaRequest('list')).rooms, [{ id, cap, races: [races[0]] }]);
    for (let i = 1; i < cap; i++) await arenaRequest('join', { ...keys[i], race: races[i] });
    assert.deepEqual((await arenaRequest('list')).rooms, []);
    const rooms = await Promise.all(keys.map(key => arenaRequest('wait', key)));

    // 한 클라이언트에서 서버 시계를 직접 읽거나 다른 인스턴스의 상태를 복사하지 않는다.
    const deadline = performance.now() + 8000;
    const advanceUntil = async (condition, label) => {
      while (!condition()) {
        if (performance.now() >= deadline) assert.fail(label + ' 대기시간 초과');
        for (const game of games) {
          assert.notEqual(game.state, 'broken', label + ' 중 동기화 실패');
          game.advance(4, () => {});
        }
        await pause(16);
      }
    };

    for (const [p, room] of rooms.entries()) {
      assert.equal(room.player, p);
      assert.deepEqual(room.players, rooms[0].players);
      assert.equal(room.start, rooms[0].start);
      const game = new ArenaGame(keys[p], room);
      games.push(game);
      assert.equal(game.fronts.matches.length, cap === 3 ? 1 : 6);
      assert.equal(game.damageTeams().length, cap);
      assert.ok(game.command('build', kinds[p], p));
      assert.ok(game.command('tier'));
      // 조작이 아직 반영되지 않은 상태에서 전선을 바꾼다.
      const enemy = (p + cap - 1) % cap;
      game.select(enemy);
      assert.equal(game.enemy, enemy);
      assert.strictEqual(game.match, game.fronts.view(p, enemy).match);
      assert.equal(game.match.sides[game.me].race, races[p]);
      assert.strictEqual(game.story, game.stories.get(game.match.trio ?? game.match));
    }
    await advanceUntil(() => games.every(g => g.fronts.tick >= 2 && !g.busy), '첫 건설');
    for (const game of games) {
      for (const match of game.fronts.matches) {
        match.players.forEach((p, side) => {
          assert.equal(match.sides[side].cells[p].kind, kinds[p]);
          assert.equal(match.sides[side].tier, 1);
        });
      }
    }

    // 보고 있던 상대가 방장이든 일반 참가자든 기권 시 다른 생존자 전선으로 넘어간다.
    for (let p = 0; p < cap - 2; p++) {
      const remaining = games.slice(p + 1);
      for (const game of remaining) game.select(p);
      games[p].close();
      assert.equal(games[p].command('hire'), false);
      await advanceUntil(() => remaining.every(g => !g.fronts.alive[p]), '기권 전파');
      for (const game of remaining) {
        assert.equal(game.fronts.winner, -1);
        assert.equal(game.done, false);
        assert.ok(game.fronts.alive[game.enemy]);
        assert.notEqual(game.enemy, game.player);
        assert.ok(game.match.players.includes(game.enemy));
        assert.ok(game.match.players.includes(game.player));
      }
    }

    const survivors = games.slice(-2);
    const last = cap - 1;
    const tick = games[last].fronts.tick;
    for (const game of survivors) assert.ok(game.command('move', game.player, game.player + 13));
    await advanceUntil(() => survivors.every(g => g.fronts.tick > tick && !g.busy &&
      g.match.sides.every((side, i) => side.cells[g.match.players[i] + 13])), '생존자 배치 이동');

    // 마지막 기권은 탭을 열어 두고 전송해 두 클라이언트가 같은 종료 틱까지 계산하도록 한다.
    await arenaRequest('leave', keys[last - 1]);
    await advanceUntil(() => survivors.every(g => g.done), '최종 승패');
    const { events } = await arenaRequest('sync', keys[last]);
    assert.deepEqual(events.filter(e => e.action === 'exit').map(e => e.seat),
      rooms[0].players.slice(0, last).map(p => p.n));
    assert.equal(events.length, 2 * cap + 2 + (cap - 1));
    const expected = replay(rooms[0], events);
    assert.equal(expected.winner, last);
    for (const game of survivors) {
      assert.equal(game.fronts.winner, last);
      assert.equal(game.match.players[game.match.winner], last);
      assert.equal(game.after, events.at(-1).id);
      assert.equal(game.fronts.tick, events.at(-1).tick);
      assert.equal(game.pending.length, 0);
      assert.equal(game.command('hire'), false);
      assert.deepEqual(save(game.fronts), save(expected));
    }
  });
}
