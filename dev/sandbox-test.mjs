import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LocalGame, Plan } from '../src/game.js';
import { Bot } from '../src/rules/bot.js';
import { Match } from '../src/rules/match.js';
import {
  COLS, FIRST_SPAWN, MINE_UPGRADES, MINERS_PER_MINE, RACES, START_GOLD, START_WORKERS,
  TIER_COST, UPGRADE_COST, UPGRADES,
} from '../src/rules/data.js';

function duel(sandbox = false) {
  const match = new Match(42, ['undead', 'machine']);
  return new LocalGame(match, new Bot(match, 1), { sandbox });
}

test('샌드박스에서는 내 골드만 무제한이며 건설, 판매, 강화와 출전 후에도 유지된다', () => {
  const game = duel(true);
  const { match } = game;
  const [me, ai] = match.sides;
  const legend = RACES.undead.kinds[3][0];
  const check = (allowed, ...args) => {
    assert.equal(new Plan(match, 0, []).can(...args), allowed, args.join(' '));
    assert.equal(game.command(...args), allowed, args.join(' '));
    assert.equal(me.gold, Infinity);
  };
  assert.equal(ai.gold, START_GOLD);
  check(false, 'build', legend, 0);
  for (const cost of TIER_COST) check(true, 'tier');
  check(false, 'tier');
  check(true, 'build', legend, 0);
  check(false, 'build', legend, COLS + 1);
  check(false, 'build', legend, COLS - 2);
  check(false, 'build', RACES.machine.kinds[0][0], 3);
  check(true, 'sell', COLS + 1);
  for (let c = 0; c + 3 <= COLS; c += 3) check(true, 'build', legend, c);
  for (const i of UPGRADES.keys()) {
    for (const cost of UPGRADE_COST) check(true, 'upgrade', i);
    check(false, 'upgrade', i);
  }
  for (let i = START_WORKERS; i < MINERS_PER_MINE; i++) check(true, 'hire');
  check(false, 'hire');
  for (const cost of MINE_UPGRADES) check(true, 'deepen');
  check(false, 'deepen');
  game.advance(FIRST_SPAWN + 1, () => {});
  assert.equal(me.gold, Infinity);
  assert.ok(Number.isFinite(ai.gold) && ai.built > 0);
  assert.ok(match.battle.counts[0] > 0);
});

test('샌드박스와 별개로 일반 대전과 상대 AI는 초기 골드와 구매 한도를 지킨다', () => {
  const practice = duel(true);
  const regular = duel();
  assert.equal(practice.match.command(1, 'tier'), true);
  assert.equal(practice.match.command(1, 'tier'), false);
  assert.equal(regular.match.sides[0].gold, START_GOLD);
  assert.equal(regular.command('tier'), true);
  assert.equal(regular.match.sides[0].gold, START_GOLD - TIER_COST[0]);
  assert.equal(new Plan(regular.match, 0, []).can('tier'), false);
  assert.equal(regular.command('tier'), false);
  assert.equal(practice.match.sides[0].gold, Infinity);
});
