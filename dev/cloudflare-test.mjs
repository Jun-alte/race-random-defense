import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../server/cloudflare.mjs';
import { localDB } from './local-db.mjs';

test('독립 배포용 Worker는 같은 출처의 두 사용자에게 방 생성·목록·시작을 제공한다', async t => {
  const DB = localDB();
  t.after(() => DB.close());
  const base = 'https://defense.example';
  const id = 'a'.repeat(32);
  const room = async (op, user, origin = base) => worker.fetch(new Request(base + '/api/rooms', {
    method:'POST', headers:{'Content-Type':'application/json', Origin:origin},
    body:JSON.stringify({op, edition:44, id, ticket:user.repeat(32), cap:2, race:'deep'}),
  }), { DB });
  assert.equal((await room('create','b','https://elsewhere.example')).status, 403);
  assert.equal((await (await room('create','b')).json()).player, 0);
  assert.equal((await (await room('list','c')).json()).rooms[0].id, id);
  assert.equal((await (await room('join','c')).json()).players.length, 2);
  assert.equal((await worker.fetch(new Request(base+'/server/arena.mjs'), {DB})).status, 404);
});
