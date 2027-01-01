import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../src/rules/match.js';
import { RACES, TICK_RATE, UNITS } from '../src/rules/data.js';
import { buildModel } from '../src/view/models.js';
import { Camera } from '../src/view/camera.js';
import { Scene } from '../src/view/scene.js';
import { MISSILES, drawMissile } from '../src/view/missiles.js';
import { rangedPose } from '../src/view/ranged.js';
import {
  VERTEX_FLOATS, AUGER, ROTARY_BARREL, THROW_ARM, THROW_SPEAR, SLING, SLING_STONE, SPIT_JAW,
} from '../src/view/shape.js';

test('손과 발사체, 회전 무기가 모델의 전용 관절에 연결된다', () => {
  const models = {
    deepUnit1: [THROW_ARM, THROW_SPEAR], plantUnit1: [SLING, SLING_STONE],
    monsterUnit1: [SPIT_JAW], gunner: [ROTARY_BARREL], trooper: [AUGER],
  };
  for (const [model, expected] of Object.entries(models)) {
    const { vertices } = buildModel(model);
    const joints = new Set();
    for (let i = VERTEX_FLOATS - 1; i < vertices.length; i += VERTEX_FLOATS) joints.add(vertices[i]);
    for (const joint of expected) assert.ok(joints.has(joint), model + ' 관절 ' + joint);
  }
});

test('돌, 작살, 산성 침은 장전과 발사를 구분하고 다른 궤적과 모양을 쓴다', () => {
  const shapes = new Set();
  for (const model of ['deepUnit1', 'plantUnit1', 'monsterUnit1']) {
    assert.ok(rangedPose(model, 1, 0.05).pull > 0);
    assert.ok(rangedPose(model, 0, 1).hit < 0);
    assert.equal(rangedPose(model, 0.7, 0.6).hit, 1);
    const parts = [];
    drawMissile(model, (...values) => parts.push(values.slice(0, 6)), 0.5, 1);
    assert.ok(parts.length && parts.flat().every(Number.isFinite));
    shapes.add(JSON.stringify(parts));
  }
  assert.equal(shapes.size, 3);
  assert.ok(MISSILES.plantUnit1.arc > MISSILES.monsterUnit1.arc);
  assert.ok(MISSILES.monsterUnit1.arc > MISSILES.deepUnit1.arc);
});

for (const [race, faction] of Object.entries(RACES)) {
  test(faction.name + '의 기본 근접과 원거리 공격이 전투 상태를 바꾸지 않고 그려진다', () => {
    const close = ['deep', 'dragon'].includes(race) ? 2 : 0;
    for (const index of [close, 1]) {
      const match = new Match(83, [race, 'machine']);
      const b = match.battle;
      b.events = [];
      const type = faction.kinds[0][index], unit = UNITS[type];
      const distance = unit.shot ? unit.range : 2;
      const me = b.spawn(type, 0, -distance / 2, 0);
      const foe = b.spawn(RACES.machine.kinds[0][2], 1, distance / 2, 0);
      b.target[me] = foe;
      b.targetId[me] = b.id[foe];
      b.fillGrid();
      match.tick = 10;
      b.strike(me, foe, match.tick);
      b.settle(match.tick);
      const camera = new Camera();
      camera.fit(1120, 620);
      const pt = camera.toScreen(0, 0, 0);
      camera.zoomAt(5, pt.x, pt.y);
      const valid = (...values) => {
        for (const n of values) if (typeof n === 'number' && !Number.isFinite(n)) assert.fail(unit.model);
      };
      const poses = new Set();
      const renderer = {
        begin() {}, end() {}, soil() {}, size: () => ({ width: 1, depth: 1, height: 1 }),
        mark: valid, light: valid, cube: valid, flare: valid,
        model(name, ...values) {
          valid(...values);
          if (name === unit.model) poses.add(values[7]);
        },
      };
      const scene = new Scene(renderer);
      for (let f = 0; f < 16; f++) {
        if (f) {
          match.tick++;
          b.cool[me]--;
          b.landShots(match.tick);
          b.settle(match.tick);
        }
        const saved = match.save();
        scene.absorb(match);
        scene.draw(match, camera, { time: f / TICK_RATE, part: 0.5, ticks: 1 });
        assert.deepEqual(match.save(), saved);
      }
      assert.ok(poses.size > 1, unit.model);
      assert.ok(b.hp[foe] < b.maxHp[foe]);
    }
  });
}
