import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { RACES, UNITS, FIRST_SPAWN, TICK_RATE } from '../src/rules/data.js';
import { Bot, BOT_LEVELS } from '../src/rules/bot.js';
import { CARD_KEYS } from '../src/view/hud.js';

for (const [race, { kinds }] of Object.entries(RACES)) {
  test(race + ' 고유 마법사 해금·구매·3인 출전·판매', () => {
    const roster = kinds.flat();
    const all = roster.filter(k => UNITS[k].caster);
    assert.equal(all.length, 1);
    const [caster] = all;
    assert.equal(UNITS[caster].caster, race);
    assert.equal(UNITS[caster].level, 2);
    assert.equal(UNITS[caster].role, '딜러');
    assert.equal(roster[Object.keys(CARD_KEYS).indexOf('Minus')], caster);
    assert.equal(roster[Object.keys(CARD_KEYS).indexOf('Equal')], kinds[3][0]);
    const match = new Match(24, [race, 'kingdom']);
    const me = match.sides[0];
    me.gold = 490;
    assert.equal(match.command(0, 'build', caster, 0), false);
    assert.ok(match.command(0, 'tier'));
    assert.equal(match.command(0, 'build', caster, 0), false);
    assert.ok(match.command(0, 'tier'));
    assert.equal(me.gold, 190);
    assert.ok(match.command(0, 'build', caster, 0));
    assert.equal(me.gold, 0);
    while (match.tick < FIRST_SPAWN + 2 * TICK_RATE) match.step();
    assert.equal(match.battle.counts[0], 3);
    for (let i = 0; i < 3; i++) assert.equal(match.battle.type[i], caster);
    const before = me.gold;
    assert.ok(match.command(0, 'sell', 0));
    assert.equal(me.gold - before, 114);
    assert.equal(match.battle.counts[0], 3);
  });
}

test('AI가 한 길에 출전한 대규모 지상 병력에 첫 3티어 마법사로 대응한다', () => {
  const match = new Match(145, ['undead', 'machine']);
  match.sides[0].gold = 600;
  for (let i = 0; i < 6; i++) assert.ok(match.command(0, 'build', RACES.undead.kinds[0][0], i));
  while (match.tick < FIRST_SPAWN + 5 * TICK_RATE) match.step();
  const bot = new Bot(match, 1, BOT_LEVELS[2]);
  bot.me.gold = 5000;
  for (let i = 0; i < 120 && bot.me.built < 26; i++) bot.act();
  assert.ok(bot.me.cells.some(b => b && UNITS[b.kind].caster === 'machine'));
});
