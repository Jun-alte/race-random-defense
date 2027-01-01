import test from 'node:test';
import assert from 'node:assert/strict';
import { TeamMatch } from '../src/rules/team.js';
import {
  BUILD_COST, CELLS, FIRST_SPAWN, RACES, TEAM_TURN_TICKS, TICK_RATE, UNITS, UNITS_PER_BUILDING,
  SIEGE_RANGE, UNIT_LIFETIME, WALL, WALL_THICK,
} from '../src/rules/data.js';

const [militia, bowman] = RACES.kingdom.kinds[0];
const orc = RACES.monster.kinds[0][2];

function setup(n) {
  const m = new TeamMatch(42, [Array(n).fill('kingdom'), Array(n).fill('kingdom')]);
  m.bots.length = 0;
  m.battle.guarded = false; // 이동만 관찰한다. 성벽은 그대로 두고 자동 사격만 끈다.
  return m;
}

for (const n of [2, 3]) {
  const side = n - 2, ahead = side ? -1 : 1;
  test(n + '대' + n + ' 모든 칸을 채우고 교대해도 각 대열이 자기 성문을 빠져나와 적 성벽 앞까지 간다', () => {
    const m = setup(n), b = m.battle;
    const members = [m, ...m.partners];
    for (const member of members) {
      member.sides[side].gold = CELLS * BUILD_COST[0];
      for (let c = 0; c < CELLS; c++) assert.ok(member.command(side, 'build', militia, c));
    }
    // 마지막 팀원의 이동까지 볼 수 있게 성벽이 먼저 무너지는 것만 막는다.
    m.sides[1 - side].walls.fill(1e6);
    const total = CELLS * UNITS_PER_BUILDING[0];
    const advanceTo = tick => { while (m.tick < tick) m.step(); };
    // 각자 첫 차례에만 출전시킨다. 한 차례에 후열까지 전부 내보낼 수 있어야 한다.
    for (const [seat, member] of members.entries()) {
      advanceTo(FIRST_SPAWN + seat * TEAM_TURN_TICKS + 7 * TICK_RATE);
      assert.equal(b.counts[side], (seat + 1) * total);
      for (let c = 0; c < CELLS; c++) assert.ok(member.command(side, 'sell', c));
    }
    // 각 대열이 같은 시간 동안 행군한 시점까지 누적한다. 첫 대열은 마지막 측정 전에 수명이 끝난다.
    let nearWall = 0;
    for (const seat of members.keys()) {
      const start = FIRST_SPAWN + seat * TEAM_TURN_TICKS;
      advanceTo(start + 28 * TICK_RATE);
      let reached = 0, present = 0, closest = Infinity;
      for (let i = 0; i < b.top; i++) {
        const born = b.expires[i] - UNIT_LIFETIME;
        if (!b.id[i] || born < start || born >= start + TEAM_TURN_TICKS) continue;
        present++;
        const front = ahead * b.x[i];
        assert.ok(front > 0, '중앙선 뒤에 병력이 남았다');
        assert.ok(front <= WALL - WALL_THICK - UNITS[militia].radius + 1e-5, '성벽을 넘어갔다');
        assert.ok(Math.abs(b.y[i]) <= b.field.halfDepth - UNITS[militia].radius + 1e-5);
        // 여러 대열이 성벽 바로 앞에 포개지지 않고, 후열도 공성에 참여할 거리까지 온다.
        closest = Math.min(closest, WALL - front);
        if (front >= WALL - SIEGE_RANGE) reached++;
      }
      assert.equal(present, total);
      assert.ok(closest <= 5, '선두가 성벽 앞에 도착하지 못했다');
      if (!seat) assert.ok(m.sides[1 - side].walls.some(hp => hp < 1e6), '첫 대열이 성벽을 공격하지 못했다');
      assert.ok(reached >= total * 0.75, (seat + 1) + '번째 대열의 75%가 공성 거리까지 오지 못했다');
      nearWall += reached;
    }
    assert.ok(nearWall >= n * total * 0.85, '공성 거리 이내에 도달한 병력 ' + nearWall + '/' + (n * total));
  });

  test(n + '대' + n + ' 아군 장궁병 세 줄 뒤의 민병대가 옆으로 빠져나와 교전한다', () => {
    const b = setup(n).battle;
    for (let row = 0; row < 3; row++) {
      for (let j = 0; j < 8; j++) b.spawn(bowman, side, ahead * (1 - row * 0.94), (j - 3.5) * 0.96);
    }
    const first = b.top;
    for (let row = 0; row < 9; row++) {
      for (let j = 0; j < 8; j++) b.spawn(militia, side, ahead * (-2 - row * 0.94), (j - 3.5) * 0.96);
    }
    const end = b.top;
    for (let j = 0; j < 8; j++) {
      const i = b.spawn(orc, 1 - side, ahead * 6, (j - 3.5) * 0.96);
      b.hp[i] = 1e6;
      b.haste[i] = 0;
      b.cool[i] = 10 * TICK_RATE;
    }
    for (let t = 1; t <= 3 * TICK_RATE; t++) b.step(t);
    assert.ok(b.hitNo.subarray(first, end).filter(hits => hits > 0).length >= 22);
    assert.ok(b.x.subarray(first, end).filter(x => ahead * x > 2).length >= (end - first) * 0.8);
    // 막힌 후열은 앞줄을 관통하지 않고 양옆으로 우회한다.
    const passed = new Set();
    for (let t = 3 * TICK_RATE; t <= 6 * TICK_RATE; t++) {
      if (t > 3 * TICK_RATE) b.step(t);
      for (let i = first; i < end; i++) if (ahead * b.x[i] > 2) passed.add(i);
    }
    assert.equal(passed.size, end - first);
  });
}
