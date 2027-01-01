import assert from 'node:assert/strict';
import test from 'node:test';
import { LocalGame } from '../src/game.js';
import { Story } from '../src/story.js';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import {
  BASE_INCOME, CELLS, CHEST_GOLD, COLUMN_DELAY, COLS, FIRST_SPAWN, GOLD_PERIOD,
  MINE_YIELD, MINER_PERIOD, RACES, ROWS, SPAWN_EVERY, START_GOLD, START_WORKERS,
  TEAM_TURN_TICKS, TICK_RATE, UNITS, UNITS_PER_BUILDING, UPGRADE_POWER, WALL_HP,
} from '../src/rules/data.js';

const duos = [['kingdom', 'deep'], ['plant', 'monster']];
const trios = [['machine', 'deep', 'undead'], ['alien', 'plant', 'dragon']];
const snapshot = match => JSON.parse(JSON.stringify(match.save()));
const advance = (match, ticks) => new LocalGame(match).advance(ticks, () => {});
const kind = base => RACES[base.race].kinds[0][0];

// 전투 중에 쓰러진 유닛도 포함해 실제로 출전한 순간을 기록한다.
function recordEntries(match) {
  const entries = [];
  const enter = match.battle.enter.bind(match.battle);
  match.battle.enter = (type, side, row, remaining, power, seat) => {
    const area = enter(type, side, row, remaining, power, seat);
    if (area) entries.push([match.tick, side, seat, UNITS[type].race]);
    return area;
  };
  return entries;
}

for (const rosters of [duos, trios]) {
  const n = rosters[0].length;
  test(n + '대' + n + ' 독립 경제·AI와 한 전장 출전', () => {
    const match = new TeamMatch(97, rosters, 2);
    const game = new LocalGame(match);
    const story = new Story(match);
    const entries = recordEntries(match);
    match.battle.events = [];
    const bases = match.bases.flat();
    assert.equal(match.bots.length, 2 * n - 1);
    assert.equal(new Set(bases.map(base => base.cells)).size, 2 * n);
    assert.equal(new Set(bases.map(base => base.workers)).size, 2 * n);
    for (const base of bases) {
      assert.equal(base.cells.length, CELLS);
      assert.equal(base.gold, START_GOLD);
    }
    assert.equal(game.command('build', kind(bases[1]), 0), false);
    assert.equal(game.command('build', kind(bases[0]), 0), true);
    let frames = 0;
    const step = match.battle.step.bind(match.battle);
    match.battle.step = (...args) => { frames++; step(...args); };
    const ticks = FIRST_SPAWN + (n - 1) * TEAM_TURN_TICKS + 7 * TICK_RATE;
    game.advance(ticks, () => {
      story.note(match);
      match.battle.events.length = 0;
    });
    assert.equal(frames, ticks);
    assert.equal(bases[0].built, 1);
    for (const ai of bases.slice(1)) {
      assert.ok(ai.built > 0, ai.race);
      assert.ok(ai.cells.every(b => !b || UNITS[b.kind].race === ai.race));
    }
    for (let side = 0; side < 2; side++) {
      const races = entries.filter(e => e[1] === side).map(e => e[3]);
      assert.deepEqual(new Set(races), new Set(rosters[side]));
      for (const base of match.bases[side]) {
        assert.equal(base.walls, match.sides[side].walls);
        assert.equal(base.hp, match.sides[side].hp);
      }
    }
    assert.deepEqual(story.sent(match), [0, 1].map(side => entries.filter(e => e[1] === side).length));
  });

  test(n + '대' + n + ' 출전 중 저장 복원 후 명령·전투·AI 동기화', () => {
    const live = new TeamMatch(113, rosters, 1);
    live.command(0, 'build', kind(live.sides[0]), 0);
    advance(live, FIRST_SPAWN + (n - 1) * TEAM_TURN_TICKS + 3);
    const saved = snapshot(live);
    const resumed = TeamMatch.restore(saved);
    assert.ok(resumed instanceof TeamMatch && resumed instanceof Match);
    assert.deepEqual(resumed.save(), live.save());
    assert.deepEqual(resumed.rosters, rosters);
    assert.equal(resumed.round, n);
    assert.equal(resumed.activeSeat, n - 1);
    assert.equal(resumed.spawnAt, FIRST_SPAWN + n * TEAM_TURN_TICKS);
    for (const m of [live, resumed]) {
      assert.ok(m.command(0, 'move', 0, 26));
      assert.ok(m.command(0, 'hire'));
      advance(m, 780);
    }
    assert.deepEqual(resumed.save(), live.save());
    assert.notEqual(resumed.battle, live.battle);
    assert.deepEqual(resumed.battle.raises, [n === 3, false]);
  });

  test(n + '대' + n + '에서 10초마다 양쪽 한 자리씩만 출전하고 한 바퀴 뒤 주장으로 돌아온다', () => {
    const match = new TeamMatch(1, rosters, 0);
    match.bots = [];
    const pairs = [match, ...match.partners];
    for (const pair of pairs) {
      for (const side of [0, 1]) assert.ok(pair.command(side, 'build', kind(pair.sides[side]), 0));
    }
    assert.equal(TEAM_TURN_TICKS, 10 * TICK_RATE);
    assert.equal(match.turnTicks, TEAM_TURN_TICKS);
    assert.equal(match.activeSeat, -1);
    const entries = recordEntries(match);
    const count = UNITS_PER_BUILDING[0];
    for (let i = 0; i <= n; i++) {
      const at = FIRST_SPAWN + i * TEAM_TURN_TICKS, seat = i % n;
      advance(match, at - match.tick - 1);
      assert.equal(match.round, i);
      assert.equal(match.nextSeat, seat);
      assert.equal(match.spawnAt, at);
      assert.equal(entries.length, i * 2 * count);
      for (let p = 0; p < n; p++) {
        assert.equal(match.nextFor(p), at + (p - seat + n) % n * TEAM_TURN_TICKS);
      }
      advance(match, count);
      assert.equal(match.round, i + 1);
      assert.equal(match.activeSeat, seat);
      assert.equal(match.nextFor(seat), at + n * TEAM_TURN_TICKS);
      for (const side of [0, 1]) {
        const wave = entries.slice(i * 2 * count).filter(e => e[1] === side);
        assert.deepEqual(wave, Array.from({ length: count }, (_, j) => [at + j, side, seat, rosters[side][seat]]));
      }
    }
  });

  test(n + '대' + n + '에서 출전을 기다리는 모든 기지도 채굴과 기본 수입을 받는다', () => {
    const match = new TeamMatch(3, rosters, 0);
    match.bots = [];
    const ticks = FIRST_SPAWN + n * TEAM_TURN_TICKS;
    advance(match, ticks);
    const income = START_GOLD + Math.floor(ticks / GOLD_PERIOD) * BASE_INCOME +
      Math.floor(ticks / MINER_PERIOD) * START_WORKERS * MINE_YIELD[0];
    for (const base of match.bases.flat()) assert.equal(base.gold, income);
  });
}

test('자기 차례 전의 배치 변경은 즉시 반영하고 출전 도중에는 대열을 유지한다', () => {
  const match = new TeamMatch(1, trios, 0);
  match.bots = [];
  const pair = match.partners[0], base = pair.sides[0], last = COLS - UNITS[kind(base)].footprint;
  assert.ok(pair.command(0, 'build', kind(base), 0));
  advance(match, FIRST_SPAWN);
  assert.ok(pair.command(0, 'move', 0, last));
  advance(match, TEAM_TURN_TICKS);
  assert.ok(pair.command(0, 'move', last, 0));
  assert.equal(base.cells[0].launchCell, last);
  advance(match, last * COLUMN_DELAY - 1);
  assert.equal(match.battle.counts[0], 0);
  match.step();
  assert.equal(match.battle.counts[0], 1);
});

test('막혀 있던 출전 대기는 다음 팀원 차례에 섞이지 않는다', () => {
  const match = new TeamMatch(1, trios, 0);
  match.bots = [];
  assert.ok(match.command(0, 'build', kind(match.sides[0]), 0));
  const enter = match.battle.enter;
  match.battle.enter = () => 0;
  advance(match, FIRST_SPAWN + TEAM_TURN_TICKS - 1);
  assert.equal(match.sides[0].cells[0].queue, UNITS_PER_BUILDING[0]);
  match.battle.enter = enter;
  advance(match, TEAM_TURN_TICKS * 2);
  assert.equal(match.battle.counts[0], 0);
  match.step();
  assert.equal(match.battle.counts[0], 1);
});

test('동시 출전 시절 저장을 불러와도 기존 병력은 보존하고 다음 교대는 10초 안에 한다', () => {
  const match = new TeamMatch(18, trios, 0);
  match.bots = [];
  assert.ok(match.command(0, 'build', kind(match.sides[0]), 0));
  advance(match, FIRST_SPAWN + TICK_RATE);
  const old = snapshot(match);
  delete old.round;
  old.spawnAt = FIRST_SPAWN + SPAWN_EVERY;
  const restored = TeamMatch.restore(old);
  assert.equal(restored.round, 1);
  assert.equal(restored.nextSeat, 1);
  assert.deepEqual([...restored.battle.counts], [...match.battle.counts]);
  assert.ok(restored.spawnAt > restored.tick && restored.spawnAt - restored.tick <= TEAM_TURN_TICKS);
  advance(restored, restored.spawnAt - restored.tick);
  assert.equal(restored.round, 2);
  assert.equal(restored.activeSeat, 1);
});

test('기본 수입·광산은 독립, 상자 보상은 획득 팀 전체, 전투 강화는 팀 평균', () => {
  const match = new TeamMatch(3, duos, 1);
  match.bots = [];
  advance(match, GOLD_PERIOD);
  const income = START_GOLD + BASE_INCOME + START_WORKERS * MINE_YIELD[0];
  for (const base of match.bases.flat()) assert.equal(base.gold, income);
  match.sides[0].gold = match.partners[0].sides[1].gold = 200;
  assert.ok(match.command(0, 'upgrade', 0));
  assert.ok(match.partners[0].command(1, 'upgrade', 1));
  match.chest = 2;
  match.chestAt = match.tick + 1;
  match.battle.spawn(kind(match.bases[1][1]), 1, 0, 0);
  const gold = match.bases.flat().map(b => b.gold);
  match.step();
  assert.equal(match.battle.arms[0], (1 + UPGRADE_POWER[1]) / 2);
  assert.equal(match.battle.vigor[1], (1 + UPGRADE_POWER[1]) / 2);
  assert.deepEqual(match.bases.flat().map(b => b.gold - gold.shift()), [0, 0, CHEST_GOLD, CHEST_GOLD]);
});

test('팀당 주장만 폭탄 한 번, 성벽·탑 피해 한 번, 경기 종료 후 정지', () => {
  const match = new TeamMatch(17, trios, 2);
  match.battle.wallHurt[0][0] = WALL_HP;
  match.battle.wallHurt[0][1] = 11;
  match.step();
  assert.equal(match.sides[0].walls.length, ROWS);
  for (const base of match.bases[0]) assert.equal(base.walls[1], WALL_HP - 11);
  for (const pair of match.partners) assert.equal(pair.command(0, 'bomb'), false);
  assert.ok(match.command(0, 'bomb'));
  match.step();
  for (const base of match.bases[0]) assert.equal(base.bombed, true);
  assert.equal(match.command(0, 'bomb'), false);
  match.sides[0].guardianHp = 0;
  match.battle.towerHurt[0] = match.sides[0].hp;
  match.step();
  assert.equal(match.winner, 1);
  const done = snapshot(match);
  match.step();
  assert.deepEqual(snapshot(match), done);
  assert.equal(TeamMatch.restore(done).winner, 1);
});

test('잘못된 팀 구성과 손상된 저장 거부, 기존 1대1 호환', () => {
  const old = new Match(14, ['undead', 'dragon']);
  assert.equal(TeamMatch.restore(old.save()), null);
  assert.deepEqual(Match.restore(old.save()).save(), old.save());
  assert.throws(() => new TeamMatch(7, [duos[0], trios[1]], 1), RangeError);
  const match = new TeamMatch(14, [['plant', 'plant'], ['plant', 'plant']], 0);
  const data = match.save();
  assert.equal(TeamMatch.restore({ ...data, level: 8 }), null);
  assert.equal(TeamMatch.restore({ ...data, round: -1 }), null);
  assert.equal(TeamMatch.restore({ ...data, round: 1.5 }), null);
  assert.equal(TeamMatch.restore({ ...data, partners: [] }), null);
  data.partners[0][1].race = 'machine';
  assert.equal(TeamMatch.restore(data), null);
  assert.equal(match.bases[1][1].race, 'plant');
});

test('첫 출전 전 저장과 팀원 건물 판매는 다른 기지에 영향을 주지 않는다', () => {
  const match = new TeamMatch(18, duos, 0);
  match.step();
  const restored = TeamMatch.restore(snapshot(match));
  assert.deepEqual(restored.save(), match.save());
  const base = restored.bases[0][1], cell = base.cells.findIndex(Boolean);
  const captain = restored.sides[0].gold, before = base.gold;
  assert.ok(restored.partners[0].command(0, 'sell', cell));
  assert.ok(base.gold > before);
  assert.equal(base.cells[cell], null);
  assert.equal(restored.sides[0].gold, captain);
  assert.ok(match.bases[0][1].cells[cell]);
});
