// Node 24에서 node --test dev/arena-test.mjs 로 실행한다. 외부 서버와 통신하지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CELLS } from '../src/rules/data.js';
import { arena } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';

const edition = 42;
const races = ['undead', 'machine', 'kingdom', 'plant', 'monster', 'alien'];
const idFor = index => index.toString(16).padStart(32, '0');
const ticketFor = index => idFor(100 + index);
const hire = seq => ({ seq, action: 'hire', a: 0, b: 0 });

function setup(t) {
  const db = localDB();
  t.after(() => db.close());
  const send = (op, seat = 0, extra = {}) => arena(db, {
    op, edition, id: idFor(1), ticket: ticketFor(seat), race: races[seat], ...extra,
  });
  const rooms = async (v = edition) => (await send('list', 0, { edition: v })).rooms;
  const sql = (query, ...args) => db.prepare(query).bind(...args).all();
  const triple = async () => {
    await send('create', 0, { cap: 3 });
    await send('join', 1);
    return (await send('join', 2)).players;
  };
  return { send, rooms, sql, triple };
}

for (const cap of [2, 3, 4]) {
  test(cap + '인 방은 정원 도달 시 한 번만 출발하고 초과 참가자를 받지 않는다', async t => {
    const { send, rooms } = setup(t);
    const host = await send('create', 0, { cap });
    assert.equal(host.start, null);
    assert.equal(host.player, 0);
    assert.deepEqual(await rooms(), [{ id: idFor(1), cap, races: ['undead'] }]);
    assert.deepEqual(await rooms(edition + 1), []);
    assert.ok((await send('join', 1, { edition: edition + 1 })).error);
    const joins = await Promise.all([1, 2, 3, 4, 5].map(i => send('join', i)));
    const accepted = joins.filter(r => !r.error);
    assert.equal(accepted.length, cap - 1);
    assert.equal(accepted.filter(r => r.start !== null).length, 1);
    const ready = accepted.at(-1);
    assert.equal(ready.players.length, cap);
    assert.equal(new Set(ready.players.map(p => p.n)).size, cap);
    assert.ok(ready.start > ready.now);
    assert.deepEqual(await rooms(), []);
    for (const [index, player] of ready.players.entries()) {
      const seat = races.indexOf(player.race);
      const current = await send('wait', seat);
      assert.equal(current.start, ready.start);
      assert.equal(current.seed, host.seed);
      assert.equal(current.player, index);
      assert.deepEqual(current.players, ready.players);
      assert.ok(!('ticket' in player));
    }
    assert.ok((await send('join', 5)).error);
  });
}

test('비공개 방은 공개 목록에 나타나지 않으며 주소를 통한 참가는 허용된다', async t => {
  const { send, rooms } = setup(t);
  const hidden = await send('create', 0, { cap: 2, privateRoom: true });
  assert.equal(hidden.listed, 0);
  await send('create', 2, { id: idFor(2), cap: 4 });
  assert.deepEqual(await rooms(), [{ id: idFor(2), cap: 4, races: ['kingdom'] }]);
  assert.ok((await send('join', 1)).start);
  assert.ok((await send('sync', 3)).error);
});

test('대기 중 중복 참가, 이탈, 빈 좌석 재사용, 접속 만료', async t => {
  const { send, sql, rooms } = setup(t);
  await send('create', 0, { cap: 3 });
  await send('join', 1);
  const duplicate = await send('join', 1);
  assert.equal(duplicate.players.length, 2);
  assert.equal(duplicate.start, null);
  assert.ok((await send('leave', 0)).left);
  assert.deepEqual((await rooms())[0].races, ['machine']);
  assert.ok((await send('wait', 0)).error);
  const remaining = await send('wait', 1);
  assert.equal(remaining.player, 0);
  await send('join', 2);
  await sql('UPDATE seats SET seen=seen-31000 WHERE ticket=?', ticketFor(2));
  assert.deepEqual((await rooms())[0].races, ['machine']);
  const next = await send('join', 3);
  assert.equal(next.start, null);
  assert.deepEqual(next.players.map(p => p.race), ['machine', 'plant']);
  const match = await send('join', 4);
  assert.ok(match.start);
  assert.deepEqual(match.players.map(p => p.race), ['machine', 'plant', 'monster']);
  assert.ok((await send('wait', 2)).error);
});

test('빈 대기실은 목록에서 사라지고 새로운 방을 계속 만들 수 있다', async t => {
  const { send, rooms, sql } = setup(t);
  await send('create', 0, { cap: 2 });
  await send('leave', 0);
  assert.deepEqual(await rooms(), []);
  const created = await send('create', 0, { cap: 4, id: idFor(2) });
  assert.equal(created.player, 0);
  await sql('UPDATE seats SET seen=seen-31000');
  assert.deepEqual(await rooms(), []);
  await send('create', 1, { cap: 3, id: idFor(3) });
  assert.deepEqual(await rooms(), [{ id: idFor(3), cap: 3, races: ['machine'] }]);
});

test('동일 틱 명령은 전 좌석에서 같은 순서로 보이며 재전송과 커서를 지원한다', async t => {
  const { send, sql, triple } = setup(t);
  const p = await triple();
  // 출발 전 접수한 조작은 1틱에 모인다. 테스트 실행 속도와 무관하게 동시 명령을 재현한다.
  await sql('UPDATE arenas SET start=start+60000');
  await send('sync', 2, { inputs: [hire(1), hire(2)] });
  await send('sync', 0, { inputs: [{ seq: 1, action: 'build', a: 0, b: 5 }] });
  const all = (await send('sync', 1, { inputs: [hire(1)] })).events;
  assert.deepEqual(all.map(e => [e.seat, e.seq, e.tick]), [
    [p[2].n, 1, 1], [p[2].n, 2, 1], [p[0].n, 1, 1], [p[1].n, 1, 1],
  ]);
  assert.ok(all.every((e, i) => i === 0 || e.id > all[i - 1].id));
  const retry = await send('sync', 2, { inputs: [hire(1), { ...hire(2), action: 'tier' }] });
  assert.deepEqual(retry.events, all);
  for (const seat of [0, 1, 2]) {
    assert.deepEqual((await send('sync', seat)).events, all);
    assert.deepEqual((await send('sync', seat, { after: all[1].id })).events, all.slice(2));
  }
  await sql('UPDATE arenas SET start=start-65000');
  const next = await send('sync', 2, { after: all.at(-1).id, inputs: [hire(3)] });
  assert.equal(next.events.length, 1);
  assert.ok(next.events[0].tick > 1);
  assert.ok(next.events[0].tick <= Math.floor(next.elapsed / 50) + 1);
});

test('3인 대전 한 명의 중도 포기는 한 번만 전송되며 남은 두 명은 계속 조작한다', async t => {
  const { send, sql, triple } = setup(t);
  const p = await triple();
  await sql('UPDATE arenas SET start=start-5000');
  await send('sync', 0, { inputs: [hire(1)] });
  await send('leave', 0);
  await send('leave', 0);
  await send('sync', 0, { inputs: [hire(2)], beat: true });
  await send('sync', 1, { inputs: [hire(1)] });
  const events = (await send('sync', 2, { inputs: [hire(1)] })).events;
  assert.deepEqual(events.map(e => [e.seat, e.action]), [
    [p[0].n, 'hire'], [p[0].n, 'exit'], [p[1].n, 'hire'], [p[2].n, 'hire'],
  ]);
  assert.deepEqual((await send('sync', 1)).events, events);
  assert.ok((await send('join', 3)).error);
});

test('3인 대전에서 일시 단절은 복귀하고 만료된 좌석은 퇴장 처리된다', async t => {
  const { send, sql, triple } = setup(t);
  const p = await triple();
  await sql('UPDATE arenas SET start=start-65000');
  await sql('UPDATE seats SET seen=seen-40000 WHERE ticket=?', ticketFor(1));
  assert.deepEqual((await send('sync', 0, { beat: true })).events, []);
  assert.deepEqual((await send('sync', 1, { beat: true })).events, []);
  await sql('UPDATE seats SET seen=seen-56000 WHERE ticket=?', ticketFor(2));
  const gone = await send('sync', 0, { beat: true });
  assert.equal(gone.events.length, 1);
  assert.equal(gone.events[0].seat, p[2].n);
  assert.equal(gone.events[0].action, 'exit');
  await send('sync', 2, { inputs: [hire(1)], beat: true });
  assert.deepEqual((await send('sync', 1, { beat: true })).events, gone.events);
  const left = await send('sync', 1, { after: gone.events[0].id, inputs: [hire(1)] });
  assert.equal(left.events.length, 1);
  assert.equal(left.events[0].seat, p[1].n);
});

test('확장된 배치판의 마지막 칸 명령도 서버가 양쪽에 전달한다', async t => {
  const { send, triple } = setup(t);
  await triple();
  const input = { seq: 1, action: 'build', a: 1, b: CELLS - 1 };
  const { events } = await send('sync', 0, { inputs: [input] });
  assert.equal(events[0].b, CELLS - 1);
  assert.deepEqual((await send('sync', 1)).events, events);
  assert.ok((await send('sync', 0, { inputs: [{ ...input, seq: 2, b: CELLS }] })).error);
});

test('256개를 넘긴 명령도 마지막으로 받은 번호부터 누락 없이 이어진다', async t => {
  const { send, triple } = setup(t);
  await triple();
  let after = 0;
  for (let i = 0; i < 22; i++) {
    const inputs = Array.from({ length: 12 }, (_, j) => hire(i * 12 + j + 1));
    const reply = await send('sync', 0, { after, inputs });
    assert.equal(reply.events.length, 12);
    after = reply.events.at(-1).id;
  }
  const first = await send('sync', 1);
  assert.equal(first.events.length, 256);
  const second = await send('sync', 1, { after: first.events.at(-1).id });
  assert.deepEqual([...first.events, ...second.events].map(e => e.seq), Array.from({ length: 264 }, (_, i) => i + 1));
  assert.deepEqual((await send('sync', 1, { after })).events, []);
});

test('허용하지 않는 인원과 조작은 거절하고 잘못된 묶음은 일부도 반영하지 않는다', async t => {
  const { send, rooms, triple } = setup(t);
  for (const cap of [1, 5, 2.5]) assert.ok((await send('create', 0, { cap })).error);
  assert.deepEqual(await rooms(), []);
  await triple();
  for (const command of [
    hire(0), { ...hire(2), action: 'exit' }, { ...hire(2), a: -1 },
    { ...hire(2), action: 'shift', a: 2 }, { ...hire(2), action: 'shift', b: 1 },
  ]) {
    assert.ok((await send('sync', 0, { inputs: [hire(1), command] })).error);
  }
  assert.ok((await send('sync', 0, { inputs: Array.from({ length: 13 }, (_, i) => hire(i + 1)) })).error);
  assert.deepEqual((await send('sync', 1)).events, []);
});
