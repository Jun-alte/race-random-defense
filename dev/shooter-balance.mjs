// node dev/shooter-balance.mjs
// 양쪽 2티어 개방, 건설비 280골드. 첫 대열만 보내고 출전 27초 뒤의 생존자 수를 비교한다.
// 경기 승률과는 다르다. 종족과 시작 위치는 같게 맞추고 진영을 바꿔 한 번 더 측정한다.
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { COLS, FIRST_SPAWN, RACES, ROWS_PER_LANE, TICK_RATE, UNITS } from '../src/rules/data.js';

function compareShooters(race, solo) {
  const [basic, special] = RACES[race].kinds;
  const bow = basic.find(k => UNITS[k].shot && UNITS[k].role === '딜러');
  const front = basic.find(k => UNITS[k].role === '탱커') ?? basic[0];
  const assassin = special.find(k => UNITS[k].assassin);
  const match = new Match(31, [race, race]);
  for (const [side, base] of match.sides.entries()) {
    base.gold = 280;
    base.tier = 1;
    for (const lane of [1, 3]) {
      const build = (kind, col) => assert.ok(match.command(side, 'build', kind, lane * ROWS_PER_LANE * COLS + col));
      if (side === solo) {
        for (let col = 0; col < 7; col++) build(bow, col);
      } else {
        build(front, 0);
        build(assassin, 2);
        for (let col = 3; col < (lane === 1 ? 6 : 5); col++) build(bow, col);
      }
    }
    assert.equal(base.gold, 0);
  }
  while (match.tick < FIRST_SPAWN + 12 * TICK_RATE) match.step();
  // 양쪽 건물을 모두 판매해 지원 병력이 도착하지 않게 한다.
  match.sides.forEach((base, side) => base.cells.forEach((b, c) => {
    if (!b) return;
    assert.equal(b.queue, 0);
    assert.ok(match.command(side, 'sell', c));
  }));
  while (match.tick < FIRST_SPAWN + 27 * TICK_RATE && match.winner < 0) match.step();
  return { 종족: RACES[race].name, 사수진영: solo, 사수단독: match.battle.counts[solo], 혼합: match.battle.counts[1 - solo] };
}

const results = Object.keys(RACES).flatMap(race => [0, 1].map(side => compareShooters(race, side)));
console.table(results);
console.log('사수 단독 편성의 생존자가 더 많았던 경우', results.filter(r => r.사수단독 > r.혼합).length, '/', results.length);
