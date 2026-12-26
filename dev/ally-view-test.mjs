import test from 'node:test';
import assert from 'node:assert/strict';
import { CELLS, RACES, UNITS } from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { TeamMatch } from '../src/rules/team.js';
import { TriangleArena } from '../src/rules/triangle-match.js';
import { Fronts } from '../src/rules/fronts.js';
import { CoopArena } from '../src/rules/coop.js';
import { Scene } from '../src/view/scene.js';
import { Camera } from '../src/view/camera.js';
import { Renderer } from '../src/view/renderer.js';
import { AllyBases, allyLayout } from '../src/view/ally-bases.js';
import { BASE_HEIGHT, cellAt, cellX, cellY } from '../src/view/layout.js';

const rect = { x: 22, y: 128, width: 304, height: 166 };

// 모델이 화면에서 잘리더라도 상대 기지의 내부 상태를 참조하면 실패한다.
function hide(base) {
  for (const key of ['cells', 'upgrades', 'tier', 'workers', 'mineLevel', 'built', 'gold']) {
    Object.defineProperty(base, key, { get() { assert.fail('상대 기지 정보 조회 ' + key); } });
  }
}

function checkViews(match, me = 0) {
  const models = [], ends = [];
  const scene = new Scene({
    begin() {}, end(box) { ends.push(box); }, soil() {}, mark() {}, cube() {}, light() {},
    size() { return { width: 2, height: 2, depth: 2 }; },
    model(name) { models.push(name); },
  });
  const camera = new Camera();
  camera.triangle = !!match.trio;
  camera.field = match.battle.field;
  function draw(where) {
    models.length = 0;
    camera.view = where;
    camera.fit(1280, 720);
    scene.draw(match, camera, { time: 1, ticks: 1, part: 0.5, me });
  }
  const mines = () => models.filter(name => name.startsWith('mine-'));
  draw('home');
  assert.deepEqual(mines(), ['mine-' + match.sides[me].race]);
  scene.absorb(match.trio ?? match);
  const mine = match.coopSeat ?? 0;
  const size = match.rosters?.[0].length ?? 0;
  for (const seat of [mine, -1, size, 0.5, undefined]) scene.drawAlly(match, seat, camera, rect);
  assert.equal(ends.length, 1);
  for (let seat = 0; seat < size; seat++) {
    if (seat === mine) continue;
    const base = match.bases[0][seat];
    const kind = RACES[base.race].kinds[0][seat];
    base.cells[seat] = { kind, queue: 0 };
    const before = JSON.stringify(base);
    models.length = 0;
    scene.drawAlly(match, seat, camera, rect, 0.5);
    assert.deepEqual(mines(), ['mine-' + base.race]);
    assert.ok(models.includes('hall-' + base.race + '-' + base.tier));
    assert.ok(models.includes(UNITS[kind].model));
    assert.equal(ends.at(-1), rect);
    assert.equal(JSON.stringify(base), before, '관전 중 아군 상태가 바뀌었다');
  }
  for (const where of ['battle', 'foe']) {
    draw(where);
    assert.deepEqual(mines(), []);
  }
}

test('1대1 양쪽 시점과 3인 개인전 세 시점에서 내 기지만 표시한다', () => {
  const races = ['dragon', 'deep', 'alien'];
  for (const me of [0, 1]) {
    const match = new Match(1, races.slice(0, 2));
    hide(match.sides[1 - me]);
    checkViews(match, me);
  }
  for (const player of [0, 1, 2]) {
    const arena = new TriangleArena(2, races);
    arena.trio.sides.forEach((base, id) => { if (id !== player) hide(base); });
    checkViews(arena.view(player, (player + 1) % 3).match);
  }
});

test('온라인 개인전의 전선별 통계는 아군 기지로 해석하지 않는다', () => {
  const ui = Object.create(AllyBases.prototype);
  ui.root = { replaceChildren() {} };
  for (const size of [2, 4]) {
    const arena = new Fronts(3, ['machine', 'kingdom', 'deep', 'alien'].slice(0, size));
    const { match, me } = arena.view(size - 1, 0);
    ui.reset(match);
    assert.deepEqual(ui.panels, []);
    hide(match.sides[1 - me]);
    checkViews(match, me);
  }
});

for (const size of [2, 3]) {
  test(size + '대' + size + ' 컴퓨터 팀전과 협동전 두 자리에서 아군만 읽기 전용으로 그린다', () => {
    const friends = ['machine', 'deep', 'kingdom'].slice(0, size);
    const enemies = ['dragon', 'alien', 'monster'].slice(0, size);
    const solo = new TeamMatch(1, [friends, enemies]);
    solo.bases[1].forEach(hide);
    checkViews(solo);
    for (const player of [0, 1]) {
      const arena = new CoopArena(1, friends.slice(0, 2).map(race => ({ race })), {
        size, level: 1, ally: friends[2], enemies,
      });
      arena.match.bases[1].forEach(hide);
      checkViews(arena.view(player));
    }
  });
}

test('관전 창이 오른쪽이나 아래에 있어도 내 배치판의 모든 칸이 보이고 클릭 위치와 일치한다', () => {
  for (const [width, height, top, bottom] of [[1280, 720, 205, 47], [390, 844, 260, 88], [1920, 560, 180, 48]]) {
    for (const count of [0, 1, 2]) {
      const { right, below, rects } = allyLayout(width, height, top, bottom, count);
      assert.equal(rects.length, count);
      for (const box of rects) {
        assert.ok(box.x >= 0 && box.y >= top && box.x + box.width <= width && box.y + box.height <= height - bottom);
        assert.ok(box.x >= width - right || box.y >= height - bottom - below);
      }
      if (count === 2) {
        const [a, b] = rects;
        assert.ok(a.x + a.width <= b.x || a.y + a.height <= b.y);
      }
      const camera = new Camera();
      camera.view = 'home';
      camera.fit(width, height, top, bottom + below, right);
      for (const side of [0, 1]) {
        const mirror = side ? -1 : 1;
        for (let c = 0; c < CELLS; c++) {
          const px = camera.toScreen(mirror * cellX(side, c), cellY(c), BASE_HEIGHT);
          assert.ok(px.x > 0 && px.x < width - right && px.y > top && px.y < height - bottom - below);
          const p = camera.ground(Math.round(px.x), Math.round(px.y), BASE_HEIGHT);
          assert.equal(cellAt(side, mirror * p.x, p.y), c);
        }
      }
    }
  }
});

test('아군 창만 지우고 예외가 나도 그리기 영역을 전체 캔버스로 복구한다', () => {
  const log = [];
  const canvas = { width: 2400, height: 1440, clientWidth: 1200, clientHeight: 720 };
  const gl = { SCISSOR_TEST: 77 };
  for (const op of ['enable', 'disable', 'scissor', 'viewport']) gl[op] = (...args) => log.push([op, ...args]);
  const render = fail => Renderer.prototype.end.call({
    gl, canvas, gather() {}, drawView() { log.push(['draw']); if (fail) throw Error('중단'); },
  }, rect);
  for (const fail of [false, true]) {
    log.length = 0;
    if (fail) assert.throws(() => render(true), /중단/);
    else render(false);
    assert.deepEqual(log, [
      ['enable', 77], ['scissor', 44, 852, 608, 332], ['viewport', 44, 852, 608, 332],
      ['draw'], ['disable', 77], ['viewport', 0, 0, 2400, 1440],
    ]);
  }
});
