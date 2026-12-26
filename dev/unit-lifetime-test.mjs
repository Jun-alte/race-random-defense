import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { CoopArena } from '../src/rules/coop.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { Story } from '../src/story.js';
import {
  FIRST_SPAWN, RACES, RISE_EVERY, RISEN, RISEN_TICKS, SPAWN_EVERY, TEAM_TURN_TICKS, TICK_RATE, UNIT_LIFETIME,
} from '../src/rules/data.js';

const soldier = RACES.kingdom.kinds[0][0];
const advance = (m, until, story) => {
  m.battle.guarded = false;
  while (m.tick < until && m.winner < 0) {
    if (m.battle.events) m.battle.events.length = 0;
    m.step();
    story?.note(m);
  }
  assert.equal(m.tick, until);
};

for (const [mode, make] of [
  ['1대1', () => new Match(42, ['undead', 'kingdom'])],
  ['삼각 전장', () => new TriangleMatch(42, ['undead', 'kingdom', 'dragon'])],
]) {
  test(mode + '에서 출전한 순서대로 45초 후 사망하고 적에게 처치나 부활을 주지 않는다', () => {
    assert.equal(UNIT_LIFETIME, 45 * TICK_RATE);
    const m = make(), b = m.battle, story = new Story(m);
    b.events = [];
    b.fallen[0] = RISE_EVERY - 1;
    assert.ok(m.command(1, 'build', soldier, 0));
    advance(m, FIRST_SPAWN - 1, story);
    assert.equal(m.round, 0);
    advance(m, FIRST_SPAWN + 1, story);
    assert.equal(m.round, 1);
    assert.equal(m.spawnAt, FIRST_SPAWN + SPAWN_EVERY);
    assert.ok(m.command(1, 'sell', 0)); // 두 명만 출전시킨다.
    const end = FIRST_SPAWN + UNIT_LIFETIME;
    assert.deepEqual([...b.expires.slice(0, 2)], [end, end + 1]);
    advance(m, end - 1, story);
    assert.equal(m.round, 3);
    assert.equal(b.counts[1], 2);
    for (const i of [0, 1]) {
      advance(m, end + i, story);
      assert.equal(b.counts[1], 1 - i);
      assert.ok(b.events.some(e => e.kind === 'die' && e.slot === i && e.killerSide === -1));
    }
    assert.ok(story.slain.every(n => n === 0));
    assert.equal(story.lost[1], 2);
    assert.equal(story.sent(m)[1], 2);
    assert.equal(b.fallen[0], RISE_EVERY - 1);
    assert.equal(b.counts[0], 0);
  });

  test(mode + '에서 전투로 처치한 적은 해골병으로 일어나 12초 동안만 남는다', () => {
    const m = make(), b = m.battle;
    b.fallen[0] = RISE_EVERY - 1;
    const i = b.spawn(soldier, 1, 0, 0);
    b.hit(i, RACES.undead.kinds[0][0], 10000, 0, -1, 0, 0);
    advance(m, 1);
    assert.equal(b.counts[0], 1);
    assert.equal(b.type[i], RISEN);
    assert.equal(b.expires[i], 1 + RISEN_TICKS);
    advance(m, 12 * TICK_RATE);
    assert.equal(b.counts[0], 1);
    advance(m, 12 * TICK_RATE + 1);
    assert.equal(b.counts[0], 0);
  });
}

for (const size of [2, 3]) {
  test(size + '대' + size + ' 협동전에서 늦게 출전한 팀원도 자기 출전 시각부터 45초를 받는다', () => {
    const players = [{ race: 'kingdom' }, { race: 'kingdom' }];
    const arena = new CoopArena(42, players, { size, level: 1, enemies: ['plant', 'dragon', 'alien'] });
    const m = arena.match;
    m.bots.length = 0; // 다른 병력 없이 두 사람의 시간차만 본다.
    for (const p of [0, 1]) assert.ok(arena.command(p, 'build', soldier, 0));
    advance(m, FIRST_SPAWN);
    assert.ok(arena.command(0, 'sell', 0));
    const next = FIRST_SPAWN + TEAM_TURN_TICKS;
    advance(m, next);
    assert.ok(arena.command(1, 'sell', 0));
    assert.equal(m.battle.counts[0], 2);
    assert.deepEqual([...m.battle.expires.slice(0, 2)], [FIRST_SPAWN + UNIT_LIFETIME, next + UNIT_LIFETIME]);
    advance(m, FIRST_SPAWN + UNIT_LIFETIME - 1);
    assert.equal(m.battle.counts[0], 2);
    advance(m, FIRST_SPAWN + UNIT_LIFETIME);
    assert.equal(m.battle.counts[0], 1);
    advance(m, next + UNIT_LIFETIME);
    assert.equal(m.battle.counts[0], 0);
  });
}

test('이어하기는 남은 시간을 유지하고 구버전 병력과 재사용한 자리에만 새 수명을 부여한다', () => {
  const m = new Match(1, ['kingdom', 'undead']);
  assert.ok(m.command(0, 'build', soldier, 0));
  advance(m, FIRST_SPAWN);
  assert.ok(m.command(0, 'sell', 0));
  const end = FIRST_SPAWN + UNIT_LIFETIME;
  advance(m, end - 1);
  const save = JSON.parse(JSON.stringify(m.save()));
  const resumed = Match.restore(save);
  advance(resumed, end);
  assert.equal(resumed.battle.counts[0], 0);
  assert.ok(resumed.command(0, 'build', soldier, 0));
  const next = FIRST_SPAWN + 3 * SPAWN_EVERY;
  advance(resumed, next);
  assert.equal(resumed.battle.expires[0], next + UNIT_LIFETIME);
  delete save.battle.tick;
  save.battle.units.expires[0] = 0;
  const legacy = Match.restore(save);
  assert.equal(legacy.battle.expires[0], save.tick + UNIT_LIFETIME);
});
