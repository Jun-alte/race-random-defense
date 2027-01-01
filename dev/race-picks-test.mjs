import test from 'node:test';
import assert from 'node:assert/strict';
import { RACES } from '../src/rules/data.js';
import { canPickRace, PLAYABLE_RACES } from '../src/rules/picks.js';
import { TeamPicker, SOLO_TRIANGLE_MODE } from '../src/view/team-picker.js';
import { Match } from '../src/rules/match.js';
import { CoopArena } from '../src/rules/coop.js';
import { arena } from '../server/arena.mjs';
import { localDB } from './local-db.mjs';

test('용족은 신규 선택만 잠그고 도감과 저장판을 유지한다', () => {
  assert.deepEqual(PLAYABLE_RACES, Object.keys(RACES).filter(id => id !== 'dragon'));
  assert.equal(canPickRace('dragon'), false);
  assert.equal(RACES.dragon.kinds.flat().length, 14);
  const old = new Match(12, ['dragon', 'deep']);
  const saved = old.save();
  assert.equal(Match.restore(saved).sides[0].race, 'dragon');
});

test('개인전과 팀전의 무작위 빈자리는 선택할 수 있는 종족으로만 채운다', () => {
  for (const size of [2, 3, SOLO_TRIANGLE_MODE]) {
    const picker = Object.create(TeamPicker.prototype);
    picker.size = size;
    picker.second = { value: 'dragon' };
    picker.slots = [{value:'dragon'}, {value:''}, {value:''}, {value:''}];
    for (let n = 0; n < 30; n++) {
      const teams = picker.rosters('deep', n % 2 ? 'dragon' : 'kingdom').flat();
      assert.equal(teams[0], 'deep');
      assert.equal(teams.length, size === SOLO_TRIANGLE_MODE ? 3 : size * 2);
      assert.equal(new Set(teams).size, teams.length);
      assert.ok(teams.every(canPickRace));
    }
  }
});

test('협동전의 사람과 AI 자리에 용족을 지정할 수 없다', () => {
  const players = [{race:'deep'}, {race:'machine'}];
  const coop = {size:3,level:1,ally:'',enemies:['','','']};
  assert.throws(() => new CoopArena(5, players, {...coop,ally:'dragon'}), RangeError);
  assert.throws(() => new CoopArena(5, [{race:'dragon'}, players[1]], coop), RangeError);
});

test('대전 서버가 용족의 방 생성과 참가를 거절하고 기존 자리를 보존한다', async t => {
  const db = localDB();
  t.after(() => db.close());
  const request = (op, race, ticket) => arena(db, {id:'a'.repeat(32), edition:32, cap:2, op, race, ticket:ticket.repeat(32)});
  assert.ok((await request('create', 'dragon', '1')).error);
  assert.equal((await request('create', 'deep', '1')).players.length, 1);
  assert.ok((await request('join', 'dragon', '2')).error);
  const room = await request('join', 'kingdom', '2');
  assert.deepEqual(room.players.map(p => p.race), ['deep','kingdom']);
});
