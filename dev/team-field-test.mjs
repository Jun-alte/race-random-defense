import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import { CoopArena } from '../src/rules/coop.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { Camera } from '../src/view/camera.js';
import { DUEL_FIELD, EDGE, HALF_DEPTH, RACES, ROWS, TICK_RATE, WALL } from '../src/rules/data.js';

const soldier = RACES.kingdom.kinds[0][0];
const create = n => new TeamMatch(55, [Array(n).fill('kingdom'), Array(n).fill('plant')]);

for (const size of [2, 3]) {
  test(size + '대' + size + '의 모든 길에서 팀원별 출전 위치가 다르고 성문 안에 들어간다', () => {
    const match = create(size), { battle } = match, { field } = battle;
    const coop = new CoopArena(55, [{race:'kingdom'}, {race:'plant'}],
      {size, level: 1, ally:'deep', enemies:['undead','machine','alien']});
    assert.equal(field, coop.match.battle.field);
    assert.equal(field.halfDepth, HALF_DEPTH * (size === 2 ? 1.5 : 2));
    assert.equal(field.gateHalf, 2.9 * field.scale);
    assert.equal(match.save().edge, EDGE);
    for (let row = 0; row < ROWS; row++) {
      const positions = new Set();
      for (const member of [match, ...match.partners]) {
        assert.ok(battle.enter(soldier, 0, row, 7, undefined, member.seat));
        const y = battle.y[battle.top - 1];
        assert.equal(field.rowAt(y), row);
        assert.ok(Math.abs(y - field.laneY(row)) < field.gateHalf);
        positions.add(y);
      }
      assert.equal(positions.size, size);
    }
  });

  test(size + '대' + size + '의 바깥 길에서 표적, 사격, 상자와 복원이 같은 좌표를 사용한다', () => {
    const match = create(size), b = match.battle;
    b.walls = match.sides.map(s => s.walls);
    for (const row of [0, ROWS - 1]) {
      const y = b.field.laneY(row);
      assert.ok(Math.abs(y) > HALF_DEPTH);
      const i = b.spawn(soldier, 0, WALL - 3, y);
      b.fillGrid();
      assert.equal(b.nearestEnemy(1, WALL, y, 10), i);
      b.guardWalls(TICK_RATE);
      assert.ok(b.shots.some(s => s.target === i && s.fromWall && s.y0 === y));
      b.crack(1, WALL, y, 17);
      assert.equal(b.wallHurt[1][row], 17);
      b.spawn(soldier, 0, 0, y);
      match.chestAt = match.tick;
      match.chest = row;
      match.offerChest();
      assert.equal(match.chest, -1);
    }
    const snapshot = JSON.parse(JSON.stringify(match.save()));
    const restored = TeamMatch.restore(snapshot);
    assert.deepEqual(restored.save(), match.save());
    snapshot.halfDepth = HALF_DEPTH;
    snapshot.battle.units.y = snapshot.battle.units.y.map(y => y / b.field.scale);
    assert.deepEqual(TeamMatch.restore(snapshot).battle.y, b.y);
  });

  test(size + '대' + size + ' 화면에 다섯 길이 보이고 기지 배치 화면 크기는 그대로다', () => {
    const camera = new Camera(), ordinary = new Camera();
    camera.field = create(size).battle.field;
    for (const [width,height] of [[1280,720],[1920,1080],[890,670]]) {
      camera.view = 'battle';
      camera.fit(width,height,114,46);
      assert.ok(camera.toScreen(0, -camera.field.halfDepth).y >= 114);
      assert.ok(camera.toScreen(0, camera.field.halfDepth).y <= height - 46);
      camera.view = ordinary.view = 'home';
      for(const c of [camera,ordinary]) c.fit(width,height,210,46);
      assert.deepEqual(camera.matrix, ordinary.matrix);
    }
  });
}

test('팀전과 1대1, 3인 개인전은 판마다 전장 규격을 따로 쓴다', () => {
  const duel = new Match(1,['kingdom','plant']), duo = create(2);
  const trio = new TriangleMatch(2,['plant','machine','undead']), big = create(3);
  assert.equal(duel.battle.field, DUEL_FIELD);
  assert.equal(trio.battle.field, DUEL_FIELD);
  assert.equal(duo.battle.field.scale, 1.5);
  assert.equal(big.battle.field.scale, 2);
});
