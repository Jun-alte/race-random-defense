import assert from 'node:assert/strict';
import test from 'node:test';
import { Battle } from '../src/rules/battle.js';
import { TriangleBattle } from '../src/rules/triangle-battle.js';
import { UNITS, RACES, TICK_RATE, teamField, WALL, TOWER } from '../src/rules/data.js';
import { Scene } from '../src/view/scene.js';
import { Camera } from '../src/view/camera.js';
import { Match } from '../src/rules/match.js';

const kind = name => UNITS.findIndex(u => u.name === name);
const hidden = kind('망령 자객'), sky = kind('사냥매'), bow = kind('장궁병');
const modes = [
  ['개인전', () => new Battle()], ['팀전', () => new Battle(teamField(3))],
  ['삼각 전장', () => new TriangleBattle()],
];

for (const [name, make] of modes) {
  test(name + ' • 은신 암살자는 아군에게 보이고 적은 탐지 범위 안에서만 표적으로 고른다', () => {
    const b = make();
    const t = b.spawn(hidden, 1, 0, 0);
    const archer = b.spawn(bow, 0, -3, 0);
    const detect = b.spawn(sky, 0, -10.1, 0);
    b.fillGrid();
    assert.equal(b.isHidden(t, 1), false);
    assert.equal(b.nearestEnemy(0, -3, 0, 9), -1);
    b.x[detect] = -10;
    b.fillGrid();
    assert.equal(b.nearestEnemy(0, -3, 0, 9), t);
    if (b instanceof TriangleBattle) {
      assert.ok(b.isHidden(t, 2));
      assert.equal(b.nearestEnemy(2, 0, 0, 1), -1);
    }
    b.remove(detect);
    b.target[archer] = t;
    b.targetId[archer] = b.id[t];
    b.fillGrid();
    b.act(archer, 1);
    assert.equal(b.target[archer], -1);
    assert.equal(b.shots.length, 0);
    b.remove(t);
    assert.equal(b.spawn(bow, 1, 0, 0), t);
    assert.equal(b.isHidden(t, 0), false);
  });

  test(name + ' • 공격 후 3초 뒤 재은신하고 저장과 재개에도 남은 시간이 유지된다', () => {
    const b = make();
    const a = b.spawn(hidden, 0, 0, 0), t = b.spawn(kind('민병대'), 1, 1, 0);
    b.beginTick(7);
    b.fillGrid();
    b.strike(a, t, 7);
    b.settle(7);
    assert.equal(b.isHidden(a, 1), false);
    const restored = make();
    restored.load(b.save(), id => id, 1, 1);
    for (const duel of [b, restored]) {
      duel.beginTick(7 + 3 * TICK_RATE - 1);
      duel.fillGrid();
      assert.equal(duel.isHidden(a, 1), false);
      duel.beginTick(7 + 3 * TICK_RATE);
      duel.fillGrid();
      assert.equal(duel.isHidden(a, 1), true);
      duel.strikeWall(a, duel.tick);
      duel.settle(duel.tick);
      assert.equal(duel.isHidden(a, 1), false);
    }
  });

  test(name + ' • 은신은 직접 조준을 막고 범위 피해는 막지 않는다', () => {
    const b = make();
    const a = b.spawn(hidden, 1, 1, 0), r = b.spawn(bow, 0, -1, 0);
    b.fillGrid();
    b.strike(r, a, 1);
    assert.equal(b.shots.length, 0);
    b.burst(1, 1, 0, kind('포자버섯'), 50, -1, 0, 0);
    assert.ok(b.hurt[a] > 0);
  });

  test(name + ' • 요격기는 지상 표적과 건물을 건너뛰고 착지한 표적을 놓친다', () => {
    const b = make(), type = kind('요격기');
    const i = b.spawn(type, 0, 0, 0);
    const ground = b.spawn(bow, 1, 1, 0);
    const t = b.spawn(kind('비룡'), 1, 5, 0);
    b.fillGrid();
    b.strike(i, ground, 1);
    b.strikeWall(i, 1);
    b.strikeTower(i, 1);
    assert.equal(b.shots.length, 0);
    b.act(i, 40);
    assert.equal(b.target[i], t);
    assert.equal(b.shots.length, 1);
    b.land(t, 41);
    b.landShots(100);
    assert.equal(b.hurt[t], 0);
    b.act(i, 101);
    assert.equal(b.target[i], -1);
    assert.ok(!b.hurt[ground]);
    assert.equal(b.wallHurt.flat().some(Boolean), false);
    assert.equal(b.towerHurt.some(Boolean), false);
  });
}

test('공중전 전용은 공성 보조 피해도 주지 않고 탑은 은신한 적을 직접 조준하지 않는다', () => {
  const b = new Battle();
  const i = b.spawn(kind('뼈수리'), 0, WALL - 2, 0);
  const j = b.spawn(sky, 1, WALL - 1, 0);
  b.fillGrid();
  b.strike(i,j,1);
  b.landShots(100);
  assert.ok(b.hurt[j] > 0);
  assert.equal(b.wallHurt.flat().some(Boolean), false);
  const c = new Battle();
  c.spawn(hidden, 1, -WALL-3, 0);
  c.fillGrid();
  c.guardTowers(UNITS[TOWER].period);
  assert.equal(c.shots.length, 0);
});

test('모든 종족이 탐지기와 공중전 전용, 지상·공중 겸용을 하나씩 갖는다', () => {
  for (const [race, { kinds }] of Object.entries(RACES)) {
    const roster = kinds.flat().map(i => UNITS[i]);
    assert.equal(roster.length, 14);
    assert.equal(roster.filter(u => u.assassin && u.stealthDelay === 60).length, 1);
    const detectors = roster.filter(u => u.detection === 10 && u.flying);
    assert.equal(detectors.length, 1);
    if (race !== 'dragon') assert.equal(detectors[0].level, 0);
    for (const airOnly of [true,false]) {
      const list = kinds[airOnly ? 1 : 2].filter(k => UNITS[k].airWing && UNITS[k].airOnly === airOnly);
      assert.equal(list.length,1);
      for (const foe of [sky, bow]) {
        const b = new Battle();
        const i = b.spawn(list[0], 0, 0, 0), t = b.spawn(foe, 1, 4, 0);
        b.fillGrid();
        b.strike(i, t, 1);
        b.landShots(100);
        assert.equal(b.hurt[t] > 0, !airOnly || foe === sky, UNITS[list[0]].name);
      }
    }
  }
});

test('전투 화면에서 내 암살자는 보이고 상대 암살자는 탐지 전까지 숨는다', () => {
  const match = new Match(7, ['kingdom','undead']), b = match.battle;
  const models = [];
  const scene = new Scene({ begin(){},end(){},soil(){},mark(){},cube(){},light(){},
    size: () => ({width:1,depth:1,height:1}), model(name,...values){models.push([name,values.at(-1)]);} });
  const camera = new Camera();
  camera.fit(1280,720);
  b.spawn(hidden, 1, 0, 0);
  b.spawn(kind('왕실 자객'), 0, -2, 0);
  const draw = time => {
    models.length=0;
    b.fillGrid();
    scene.draw(match,camera,{time,part:1,ticks:1,look:{inspect:camera.toScreen(0,0,0.5)}});
  };
  draw(1);
  assert.ok(models.some(([id,cloaked])=>id==='kingdomAssassin' && cloaked));
  assert.ok(!models.some(([id])=>id==='undeadAssassin'));
  assert.equal(scene.hoveredEnemy, -1);
  b.spawn(sky, 0, -5, 0);
  draw(2);
  assert.ok(models.some(([id])=>id==='undeadAssassin'));
  assert.equal(scene.hoveredEnemy, hidden);
  scene.draw(match,camera,{time:3,part:1,ticks:1});
  assert.equal(scene.hoveredEnemy, -1);
});
