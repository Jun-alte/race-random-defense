// 협동 설정은 방에 귀속된다. 참가자는 자기 자리의 종족만 선택한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arena } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';

const id='c'.repeat(32);
const edition=37;
const coop={size:3,level:2,ally:'alien',enemies:['undead','machine','']};
function setup(t) {
  const db=localDB();
  t.after(()=>db.close());
  return (op,player=0,props={})=>arena(db,{
    id,edition,op,
    ...(player==null?{}:{ticket:String(player+1).repeat(32),race:['deep','kingdom','plant'][player]}),
    ...props,
  });
}
test('친구 협동전은 기본 비공개이고 링크 확인은 참가 인원에 포함되지 않는다',async t=>{
  const send=setup(t);
  const host=await send('create',0,{cap:2,coop});
  assert.equal(host.listed,0);
  assert.equal(host.start,null);
  assert.deepEqual(host.coop,coop);
  assert.deepEqual((await send('list',null)).rooms,[]);
  assert.deepEqual(await send('info',null),{cap:2,races:['deep'],coop});
  assert.ok((await send('info',null,{edition:12})).error);
  assert.equal((await send('wait')).players.length,1);
  const joined=await send('join',1,{cap:4,coop:{...coop,level:0}});
  const ready=await send('wait');
  assert.equal(joined.start,ready.start);
  assert.ok(ready.start>0);
  assert.equal(ready.seed,joined.seed);
  assert.deepEqual(joined.coop,coop);
  assert.deepEqual(ready.coop,coop);
  assert.equal(joined.player,1);
  assert.ok((await send('info',null)).error);
  assert.ok((await send('join',2)).error);
});
test('공개 협동전은 두 사람만 받고 퇴장한 방장의 빈 방에 들어갈 수 없다',async t=>{
  const send=setup(t);
  const duo={size:2,level:0,ally:'',enemies:['','']};
  await send('create',0,{cap:2,privateRoom:false,coop:duo});
  assert.deepEqual((await send('list',null)).rooms,[{id,cap:2,races:['deep'],coop:duo}]);
  await send('leave');
  assert.ok((await send('info',null)).error);
  assert.ok((await send('join',1)).error);
});
test('AI 인원, 난이도, 종족, 실제 좌석 수가 맞아야 방을 생성한다',async t=>{
  const send=setup(t);
  for (const partial of [{size:4},{level:3},{level:'1'},{enemies:['deep']},
      {enemies:['alien','bad','']},{ally:'spirit'},{ally:'dragon'},{enemies:['','dragon','']},{size:2,enemies:['','']}]){
    assert.ok((await send('create',0,{cap:2,coop:{...coop,...partial}})).error);
  }
  for (const cap of [1,3,4]) assert.ok((await send('create',0,{cap,coop})).error);
  assert.deepEqual((await send('list',null)).rooms,[]);
  await send('create',0,{cap:3});
  assert.deepEqual(await send('info',null),{cap:3,races:['deep']});
  assert.equal((await send('join',1,{coop})).coop,undefined);
});
