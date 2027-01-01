import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Bot, BOT_LEVELS } from '../src/rules/bot.js';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { TEAM_TURN_TICKS, RACES, START_GOLD, START_WORKERS, FIRST_SPAWN, SPAWN_EVERY, MINERS_PER_MINE, UNITS, TICK_RATE } from '../src/rules/data.js';

for (const race of Object.keys(RACES)) {
  test(race + ' 어려움 AI가 같은 자원으로 첫 출전과 조기 채굴, 강화, 재시작을 수행한다', () => {
    const m = new Match(118,[race,race]);
    const bot = new Bot(m,1,BOT_LEVELS[2]);
    const side = m.sides[1];
    assert.equal(side.gold, START_GOLD);
    assert.equal(side.workers.length, START_WORKERS);
    // 매 조작을 기본 Match 규칙에 재생하고 자원과 병력의 일치를 확인한다.
    const copy = new Match(118,[race,race]);
    const command = m.command.bind(m);
    m.command = (...args) => {
      const worked = command(...args);
      assert.equal(copy.command(...args),worked);
      return worked;
    };
    while (m.tick < 100*TICK_RATE) {
      bot.step();
      m.step();
      copy.step();
      if (m.tick === FIRST_SPAWN) assert.ok(side.built >= 2);
      if (m.tick === FIRST_SPAWN+SPAWN_EVERY) assert.equal(side.workers.length,MINERS_PER_MINE);
    }
    assert.ok(side.mineLevel >= 2);
    assert.deepEqual(copy.save(),m.save());
    const restored = Match.restore(m.save());
    const resumed = new Bot(restored,1,BOT_LEVELS[2]);
    // 1단계 두 종류에 400골드가 필요하다. 재개한 뒤에도 같은 비용으로 두 강화를 마쳐야 한다.
    while (m.tick < 240*TICK_RATE && m.winner < 0) {
      bot.step();
      resumed.step();
      m.step();
      copy.step();
      restored.step();
    }
    assert.ok(side.upgrades.every(level => level >= 1));
    assert.deepEqual(copy.save(),m.save());
    assert.deepEqual(restored.save(),m.save());
  });
}

// 같은 종족·자원과 다른 적 배치로 시작한다. 소환 전에는 건물의 종류와 위치 모두
// AI의 결정에 영향을 주지 않고, 출전 뒤부터 실제로 보이는 병력에 맞춰 대응한다.
for (const mode of ['1대1', '1대1대1', '2대2', '3대3']) {
  test(mode + ' AI는 적 배치를 미리 읽지 않고 실제 출전한 공중 부대와 사수에 대응한다', () => {
    const lineup = (flying, deployed) => {
      const teamSize = mode === '2대2' ? 2 : mode === '3대3' ? 3 : 0;
      const triangle = mode === '1대1대1';
      const m = teamSize
        ? new TeamMatch(331, [Array(teamSize).fill('undead'), Array(teamSize).fill('machine')])
        : triangle ? new TriangleMatch(331, ['undead', 'machine', 'undead']) : new Match(331, ['undead', 'machine']);
      if (teamSize) m.bots.length = 0;
      // 팀전에서는 마지막 차례의 적군, 삼각 전장에서는 세 번째 진영만 병력을 낸다.
      const enemy = teamSize ? m.partners.at(-1) : m;
      const side = triangle ? 2 : 0;
      enemy.sides[side].gold = 4000;
      for (let i = 0; i < 16; i++) {
        assert.ok(enemy.command(side, 'build', RACES.undead.kinds[0][flying ? 3 : 1], i + (flying ? 26 : 0)));
      }
      const first = FIRST_SPAWN + Math.max(0, teamSize - 1) * TEAM_TURN_TICKS;
      const until = deployed ? first + 7 * TICK_RATE : first - 1;
      while (m.tick < until) m.step();
      assert.equal(m.battle.counts[side] > 0, deployed);
      // 2대2는 팀원 AI도, 3대3은 다른 좌석을 상대하는 주장 AI도 한 전장을 읽는다.
      const bot = new Bot(teamSize === 2 ? m.partners[0] : m, 1, BOT_LEVELS[2]);
      bot.me.gold = 4000;
      for (let i = 0; i < 100 && bot.me.built < 25; i++) bot.act();
      assert.equal(bot.me.built, 25);
      return bot.me.cells.map(b => b?.kind);
    };
    assert.deepEqual(lineup(true, false), lineup(false, false));
    const air = lineup(true, true), ground = lineup(false, true);
    assert.ok(air.filter(i => UNITS[i]?.shot).length > ground.filter(i => UNITS[i]?.shot).length);
    assert.ok(air.filter(i => UNITS[i]?.trait?.blink).length < ground.filter(i => UNITS[i]?.trait?.blink).length);
  });
}
