import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { Battle } from '../src/rules/battle.js';
import { ROWS, TICK_RATE, UNITS, WALL } from '../src/rules/data.js';
import { Scene } from '../src/view/scene.js';
import { Camera } from '../src/view/camera.js';

function crowd(model, siege = false) {
  const match = new Match(178, ['undead', 'machine']);
  const b = match.battle;
  b.guarded = false;
  const type = UNITS.findIndex(unit => unit.model === model);
  for (let side = 0; side < (siege ? 1 : 2); side++) {
    for (let n = 0; n < 30; n++) {
      const x = siege ? WALL - 12 : side ? 9 : -9;
      const i = b.spawn(type, side, x + (side ? 1 : -1) * Math.floor(n / 6), (n % 6 - 2.5) * 0.96);
      b.hp[i] = b.maxHp[i] = 1e5;
    }
  }
  return match;
}

for (const [model, siege] of [['zombie', false], ['bulwark', false], ['zombie', true]]) {
  test(model + (siege ? ' 공성' : ' 밀집 교전') + ' 중 좌우 이동과 몸 방향이 반복해서 뒤집히지 않는다', () => {
    const match = crowd(model, siege);
    const b = match.battle;
    const walls = [0, 1].map(() => Array(ROWS).fill(1e6));
    const scene = new Scene({ begin(){}, end(){}, soil(){}, mark(){}, cube(){}, light(){}, flare(){}, model(){} });
    const camera = new Camera();
    camera.fit(1366, 768);
    const lastY = new Float32Array(b.top);
    const facing = new Float32Array(b.top);
    let samples = 0, reversals = 0, turns = 0, hits = 0;
    for (let tick = 1; tick <= 13 * TICK_RATE; tick++) {
      match.tick = tick;
      b.step(tick, walls);
      scene.draw(match, camera, { ticks: 1, part: 0.5, time: tick / TICK_RATE });
      for (let i = 0; i < b.top; i++) {
        const dy = b.y[i] - b.oldY[i];
        if (tick >= 4 * TICK_RATE) {
          samples++;
          if (dy * lastY[i] < -0.009) reversals++;
          if (Math.abs(scene.facing[i] - facing[i]) > 0.45) turns++;
          if (b.struckAt[i] === tick) hits++;
        }
        lastY[i] = dy;
        facing[i] = scene.facing[i];
      }
    }
    // 실제 공격과 표적 전환은 허용하되, 매 틱 우회 방향을 바꾸는 현상은 막는다.
    assert.ok(hits > b.top);
    assert.ok(reversals < samples * 0.02, '좌우 반전 ' + reversals);
    assert.ok(turns < samples * 0.01, '급회전 ' + turns);
  });
}

test('우회하던 유닛의 저장과 재개, 구버전 불러오기와 빈 슬롯 재사용', () => {
  const b = crowd('zombie').battle;
  for (let tick = 1; tick <= 80; tick++) b.step(tick);
  const data = JSON.parse(JSON.stringify(b.save()));
  const slot = data.units.flank.findIndex(value => Math.abs(value) > 0.1);
  assert.ok(slot >= 0);
  const copy = new Battle();
  copy.guarded = false;
  copy.load(data, type => type, 1, 1);
  for (let tick = 81; tick <= 120; tick++) {
    b.step(tick);
    copy.step(tick);
  }
  assert.deepEqual(copy.save(), b.save());
  copy.load(data, type => type, 1, 1);
  copy.remove(slot);
  assert.equal(copy.spawn(data.units.type[slot], 0, -15, 0), slot);
  assert.equal(copy.flank[slot], 0);
  delete data.units.flank;
  copy.load(data, type => type, 1, 1);
  assert.ok(copy.flank.every(value => value === 0));
});
