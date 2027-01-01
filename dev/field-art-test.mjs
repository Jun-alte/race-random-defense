import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { ROWS, UNITS, teamField } from '../src/rules/data.js';
import { starshipDuel } from '../src/starship-duel.js';
import { drawShipRail } from '../src/view/starship.js';
import { TRI_X } from '../src/rules/triangle-map.js';
import { FIELD_HALF } from '../src/view/layout.js';
import { BASTION_MODELS } from '../src/view/bastion.js';
import { buildScenery } from '../src/view/scenery.js';
import { PENNANT, VERTEX_FLOATS } from '../src/view/shape.js';
import { Scene } from '../src/view/scene.js';
import { Camera } from '../src/view/camera.js';

test('전장 장식의 삼각형은 유효한 꼭짓점을 사용하며 군기의 천만 움직인다', () => {
  for (const name of [...BASTION_MODELS.keys(), 'ship-rail']) {
    const { vertices, indices } = buildScenery(name);
    assert.equal(indices.length % 3, 0);
    assert.equal(vertices.length % VERTEX_FLOATS, 0);
    assert.ok(vertices.every(Number.isFinite), name);
    assert.ok(indices.length > 0 && indices.every(i => i >= 0 && i < vertices.length / VERTEX_FLOATS), name);
    const flag = vertices.filter((v, i) => i % VERTEX_FLOATS === 13 && v === PENNANT);
    assert.equal(flag.length > 0, name === 'war-standard');
    assert.ok(flag.length < vertices.length / VERTEX_FLOATS);
  }
});

test('함선과 숲을 전환해도 기지와 시뮬레이션은 그대로이고 난간은 전투 구역 밖에 있다', () => {
  const camera = new Camera();
  const game = starshipDuel(1);
  assert.ok(game.sandbox);
  assert.equal(game.match.sides[0].gold,Infinity);
  assert.ok(Number.isFinite(game.match.sides[1].gold));
  assert.deepEqual(game.match.sides.map(s=>s.race),['machine','undead']);
  const b = game.match.battle;
  const models = new Set();
  for (let i=0;i<b.top;i++) if (b.id[i]) models.add(UNITS[b.type[i]].model);
  for (const model of ['drone','bulwark','titan','gunner','golem','archer']) assert.ok(models.has(model));
  const before = game.match.save();
  const submitted = new Set();
  const scene = new Scene({begin(){},end(){},mark(){},cube(){},flare(){},soil(){},light(){},
    model(name){ submitted.add(name); }});
  let board;
  for (const deck of [true,false]) {
    camera.deck = deck;
    camera.view = 'home';
    camera.fit(1280,800,120,50);
    board ??= camera.matrix.slice();
    assert.deepEqual(camera.matrix,board);
    camera.view = 'battle';
    camera.fit(1280,800,120,50);
    submitted.clear();
    scene.draw(game.match,camera,{time:1,part:1,ticks:1});
    assert.equal(submitted.has('ship-rail'), deck);
    assert.equal(submitted.has('evergreens'), !deck);
    assert.ok(submitted.has('titan'));
  }
  assert.deepEqual(game.match.save(),before);
  game.advance(25,()=>{});
  assert.ok(b.struckAt.some(t=>t>before.tick));
});

test('모든 전장 규격의 난간이 중앙 이동과 좌우 반전에 맞춰 바깥에 그려진다', () => {
  for (const [members,triangle] of [[1,false],[2,false],[3,false],[1,true]]) {
    const camera = new Camera();
    camera.triangle = triangle;
    camera.field = teamField(members);
    camera.fit(1280,800,120,50);
    const width = triangle ? TRI_X : FIELD_HALF, depth = camera.field.halfDepth;
    assert.ok(camera.toScreen(0,-depth).y > 120);
    assert.ok(camera.toScreen(0,depth).y < 750);
    for (const mirrored of [true,false]) {
      camera.slideTo(camera.reach);
      const edges = [];
      drawShipRail({model(name,x,y,z,angle,scale) {
        assert.equal(name,'ship-rail');
        assert.ok(Math.abs(x)===width || Math.abs(z)===depth);
        assert.ok(scale>0 && Number.isFinite(angle));
        assert.ok(camera.unitVisible(mirrored ? -x : x,z));
        edges.push(z);
      }},camera,depth,mirrored,0);
      assert.ok(edges.includes(-depth) && edges.includes(depth));
    }
  }
});

test('탑을 지키는 수정 기둥과 성문 화로는 각각 수호자와 성벽을 잃었을 때 사라진다', () => {
  const match = new Match(3, ['undead', 'kingdom']);
  const models = [];
  const camera = new Camera();
  camera.fit(1280,720);
  camera.unitVisible = () => true;
  const scene = new Scene({
    begin(){}, end(){}, soil(){}, mark(){}, cube(){}, light(){}, flare(){},
    model(name,x,y,z,angle,size,side) { models.push({name,x,z,side}); },
  });
  const draw = (time, me) => {
    models.length = 0;
    scene.draw(match, camera, { time, part:1, ticks:1, me });
    return models.filter(m=>m.name==='tower-ward').map(m=>m.side);
  };
  const fires = () => models.filter(m=>m.name==='gate-fire').length;
  assert.deepEqual(draw(1,0),[0,1]);
  assert.equal(fires(), 4*ROWS);
  match.sides[0].guardianHp = 0;
  match.sides[1].walls[2] = 0;
  assert.deepEqual(draw(2,1),[1]);
  assert.equal(fires(), 4*ROWS - 2);
});
