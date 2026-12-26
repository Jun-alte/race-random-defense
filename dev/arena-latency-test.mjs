// Node 24, 저장소 루트에서 node dev/arena-latency-test.mjs
// 이전 arena.js를 따로 보관했다면 node dev/arena-latency-test.mjs ../arena-before.js
// 가상 시계에서 두 클라이언트를 실행한다. 외부 통신, 그래픽 및 기기의 연산 시간은 측정하지 않는다.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setImmediate as flush } from 'node:timers/promises';
import { RACES, TICK_RATE } from '../src/rules/data.js';
import { Random } from '../src/rules/random.js';

const arenaURL = new URL('../src/net/arena.js', import.meta.url);
async function loadClient(file) {
  if (!file) return import(arenaURL);
  // 별도로 저장한 소스의 상대 경로도 같은 게임 규칙을 가리킨다.
  const source = (await readFile(file, 'utf8')).replace(/from (['"])(\.\.?\/.*?)\1/g,
    (_, quote, path) => 'from ' + JSON.stringify(new URL(path, arenaURL).href));
  return import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
}

const FPS = 60;
const START = 1800;
const COUNT = 120;
const PLAYERS = [{ n: 12, race: 'undead' }, { n: 37, race: 'machine' }];
const TICK_MS = 1000 / TICK_RATE;
const round = ms => Math.round(ms * 10) / 10;
const keys = PLAYERS.map((_, p) => ({ id: 'a'.repeat(32), ticket: String(p + 1).repeat(32) }));

function stats(samples) {
  const list = [...samples].sort((a, b) => a - b);
  const mid = list.length / 2;
  return {
    samples: list.length,
    medianMs: round((list[mid - 1] + list[mid]) / 2),
    p95Ms: round(list[Math.ceil(list.length * 0.95) - 1]),
  };
}

async function measure(ArenaGame) {
  const timers = [];
  let now = 0;
  function schedule(fn, delay = 0, ...args) {
    const task = { at: now + Math.max(0, delay), fn: () => fn(...args) };
    timers.push(task);
    return task;
  }

  // 요청은 보낸 순서와 무관하게 서버에 도착할 때 처리한다. 응답도 따로 예약하므로
  // 쓰기가 앞선 읽기보다 먼저 도착할 수 있다. seq 중복 방지와 after는 방 서버와 같다.
  const jitter = PLAYERS.map((_, p) => new Random(920 + p));
  const events = [];
  const sent = PLAYERS.map(() => []);
  const replies = PLAYERS.map(() => 0);
  const requests = PLAYERS.map(() => 0);
  let overtakes = 0;
  let maxGap = 0;
  const local = [];
  const remote = [];
  const fetch = (url, options) => new Promise(resolve => {
    assert.equal(url, '/api/rooms');
    const data = JSON.parse(options.body);
    const player = keys.findIndex(k => k.ticket === data.ticket);
    assert.ok(player >= 0);
    const reply = packet => resolve({ ok: true, json: async () => packet });
    if (data.op === 'leave') return reply({ left: true });
    assert.equal(data.op, 'sync');
    const request = ++requests[player];
    const delay = () => 50 + jitter[player].int(17) - 8;
    const up = delay(), down = delay();
    schedule(() => {
      const elapsed = Math.floor(now - START);
      const tick = Math.max(1, Math.floor(elapsed / TICK_MS) + 1);
      const seat = PLAYERS[player].n;
      for (const input of data.inputs ?? []) {
        if (events.some(e => e.seat === seat && e.seq === input.seq)) continue;
        events.push({ ...input, seat, id: events.length + 1, tick });
      }
      const result = { elapsed, events: structuredClone(events.slice(data.after ?? 0, (data.after ?? 0) + 256)) };
      schedule(() => {
        if (request < replies[player]) overtakes++;
        replies[player] = Math.max(replies[player], request);
        reply(result);
      }, down);
    }, up);
  });

  // 브라우저 시간과 타이머만 교체한다. Promise 처리는 각 작업 종료 후 실제 큐에서 진행한다.
  const epoch = 1800000000000;
  const originals = { fetch: globalThis.fetch, performance: globalThis.performance, setTimeout, clearTimeout };
  const dateNow = Date.now;
  Object.assign(globalThis, {
    fetch, performance: { now: () => now }, setTimeout: schedule,
    clearTimeout: task => { if (task) task.cancelled = true; },
  });
  Date.now = () => epoch + Math.floor(now);
  const clients = [];
  try {
    let finish = 0;
    for (const [player, { race }] of PLAYERS.entries()) {
      const game = new ArenaGame(keys[player], {
        player, players: PLAYERS, seed: 20261226, now: epoch, start: epoch + START, cap: PLAYERS.length,
      });
      const state = { game, seen: 0 };
      clients.push(state);
      const apply = game.fronts.command.bind(game.fronts);
      // 로컬 예약이나 미리보기는 빼고 실제 틱에 서버가 배정한 명령이 적용될 때만 센다.
      game.fronts.command = (p, action, a, b) => {
        const e = events[state.seen++];
        assert.ok(e, '서버에 없는 명령');
        assert.deepEqual([PLAYERS[p].n, action, a, b, game.fronts.tick + 1], [e.seat, e.action, e.a, e.b, e.tick]);
        assert.ok(apply(p, action, a, b), '실제로 적용되지 않은 명령');
        (p === player ? local : remote).push(now - sent[p][e.seq - 1]);
        return true;
      };

      // main.js의 60fps frame → pass(seconds, MAX_STEPS)와 동일한 시간 부채 처리.
      let prior = 0, lastTick = null, debt = 0, frame = 0;
      const draw = () => {
        const seconds = Math.min(0.25, Math.max(0, (now - prior) / 1000));
        prior = now;
        debt += seconds * TICK_RATE;
        const want = Math.min(8, Math.floor(debt));
        const made = game.advance(want, () => {
          if (lastTick !== null) maxGap = Math.max(maxGap, now - lastTick);
          lastTick = now;
        });
        debt = made < want ? 0 : Math.max(0, debt - made) % 1;
        assert.notEqual(game.state, 'broken', '서버 이벤트와 재생 순서 불일치');
        schedule(draw, ++frame * 1000 / FPS - now);
      };
      draw();

      // 처음에는 1티어 건물을 짓고 이후 두 빈칸 사이를 오간다. 지터와 무관한 고정 시드를 쓴다.
      const actions = new Random(431 + player);
      let when = START + 1300 + player * 187;
      for (let i = 0; i < COUNT; i++) {
        schedule(() => {
          sent[player].push(now);
          const accepted = i === 0 ? game.command('build', RACES[race].kinds[0][0], 0)
            : game.command('move', 1 - (i % 2), i % 2);
          assert.ok(accepted);
        }, when);
        finish = Math.max(finish, when + 1700);
        when += 560 + actions.int(311);
      }
    }

    let steps = 0;
    while (timers.length) {
      timers.sort((a, b) => a.at - b.at);
      const task = timers.shift();
      if (task.at > finish) break;
      if (task.cancelled) continue;
      assert.ok(++steps < 100000, '타이머 무한 반복');
      now = task.at;
      task.fn();
      await flush();
    }
    assert.equal(events.length, PLAYERS.length * COUNT);
    for (const { game, seen } of clients) {
      assert.equal(seen, events.length);
      assert.equal(game.busy, 0);
    }
    return {
      local: stats(local), remote: stats(remote), maxTickGapMs: round(maxGap),
      requests: requests.reduce((a, b) => a + b), reorderedResponses: overtakes,
    };
  } finally {
    for (const { game } of clients) game.close();
    Object.assign(globalThis, originals);
    Date.now = dateNow;
  }
}

console.log('가상 2인전 · 60fps · 편도 50±8ms · 1인당 명령 ' + COUNT + '회');
for (const file of [...process.argv.slice(2), null]) {
  const { ArenaGame } = await loadClient(file);
  console.log(file ?? 'src/net/arena.js', await measure(ArenaGame));
}
