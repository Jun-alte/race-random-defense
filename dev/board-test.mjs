import test from 'node:test';
import assert from 'node:assert/strict';
import { Plan } from '../src/game.js';
import { Bot, BOT_LEVELS } from '../src/rules/bot.js';
import { Match } from '../src/rules/match.js';
import { TriangleMatch } from '../src/rules/triangle-match.js';
import { buildingLane, footprintCells, occupants } from '../src/rules/board.js';
import { BASE_ROWS, CELLS, COLS, FIRST_SPAWN, RACES, RISEN, ROWS, UNITS, sellValue } from '../src/rules/data.js';
import { cellAt, cellX, cellY } from '../src/view/layout.js';
import { FIELD_UNITS } from '../src/view/legends.js';
import { FIELD_MODEL_SIZE } from '../src/rules/field-size.js';
import { Camera } from '../src/view/camera.js';
import { Scene } from '../src/view/scene.js';

const [soldier, bow, tank] = RACES.undead.kinds[0];
const legend = RACES.undead.kinds[3][0];
function fresh(race = 'undead') {
  const match = new Match(12, [race, 'plant']);
  Object.assign(match.sides[0], { tier: 3, gold: 3000 });
  return match;
}

test('8종족 112종의 면적과 전장 크기, 사수의 출전 수는 역할과 티어에 따른다', () => {
  const units = FIELD_UNITS.filter(u => u.building);
  const archers = units.filter(u => u.level === 0 && u.role === '딜러' && u.shot);
  assert.equal(units.length, 112);
  assert.equal(archers.length, 8);
  for (const unit of units) {
    assert.equal(unit.footprint, unit.level === 3 ? 3 : unit.role === '탱커' ? 2 : 1, unit.name);
    assert.equal(unit.squadSize, archers.includes(unit) ? 3 : [7, 5, 3, 1][unit.level], unit.name);
    if (!unit.level && unit.role === '딜러') assert.ok(unit.size < 0.9);
  }
  for (const n of [1, 2]) {
    const group = span => units.filter(u => u.footprint === span).map(u => u.size);
    assert.ok(Math.max(...group(n)) < Math.min(...group(n + 1)));
  }
  assert.ok(Math.abs(UNITS[bow].atk - 11.5 * 1.135 * 0.615) < 1e-8);
  assert.equal(UNITS[bow].range, 7);
  assert.equal(UNITS[RACES.kingdom.kinds[0][1]].range, 8);
  assert.equal(UNITS[RACES.machine.kinds[0][3]].range, 5.5);
  assert.equal(UNITS[RACES.kingdom.kinds[1][2]].range, 8.5);
});

test('1×1, 2×2, 3×3의 112종이 각자 다른 전장 배율로 출전하고 전투 수치는 유지된다', () => {
  const match = fresh(), camera = new Camera();
  camera.fit(1280, 720);
  const roster = UNITS.filter(u => u.building);
  const sizes = new Map();
  const scene = new Scene({
    begin() {}, end() {}, soil() {}, mark() {}, cube() {}, light() {},
    size: () => ({ width: 1, depth: 1, height: 1 }),
    model(name, x, y, z, angle, size) { sizes.set(name, size); },
  });
  for (const [i, unit] of roster.entries()) {
    const type = UNITS.indexOf(unit);
    const size = FIELD_MODEL_SIZE[unit.model];
    assert.ok(Number.isFinite(size) && size > 0, unit.name);
    assert.deepEqual(FIELD_UNITS[type], { ...unit, size });
    match.battle.spawn(type, 0, (i % 14 - 6.5) * 2, (Math.floor(i / 14) - 3.5) * 2);
  }
  scene.draw(match, camera, { time: 1, part: 1, ticks: 1 });
  assert.deepEqual(FIELD_UNITS[RISEN], UNITS[RISEN]);
  for (const [n, count] of [[1, 83], [2, 21], [3, 8]]) {
    const units = roster.filter(u => u.footprint === n);
    assert.equal(units.length, count);
    for (const u of units) assert.equal(sizes.get(u.model), FIELD_MODEL_SIZE[u.model], u.name);
    assert.equal(new Set(units.map(u => sizes.get(u.model))).size, count);
    if (n === 3) continue;
    const groups = [0, 1, 2].map(level => units.filter(u => u.level === level).map(u => sizes.get(u.model)));
    assert.ok(Math.max(...groups[0]) < Math.min(...groups[1]));
    assert.ok(Math.max(...groups[1]) < Math.min(...groups[2]));
  }
});

test('1×1, 2×2, 3×3의 모든 모서리와 양 진영 중심 좌표를 검사한다', () => {
  assert.equal(CELLS, 160);
  for (const kind of [soldier, tank, legend]) {
    const n = UNITS[kind].footprint;
    for (let c = 0; c < CELLS; c++) {
      const fits = c % COLS + n <= COLS && Math.floor(c / COLS) + n <= BASE_ROWS;
      const tiles = footprintCells(kind, c);
      assert.equal(Boolean(tiles), fits);
      if (!fits) continue;
      assert.equal(new Set(tiles).size, n * n);
      for (const side of [0, 1]) assert.equal(cellAt(side, cellX(side, c, n), cellY(c, n), n), c);
    }
  }
});

test('전설은 9칸을 지키며 한 채로만 출전하고 어느 칸에서든 한 번만 환급한다', () => {
  const match = fresh(), base = match.sides[0];
  const corner = (BASE_ROWS - 3) * COLS + COLS - 3;
  for (const c of [corner + 1, corner + COLS, -1, CELLS, 0.5]) {
    assert.equal(match.command(0, 'build', legend, c), false);
  }
  assert.ok(match.command(0, 'build', legend, corner));
  for (const tile of footprintCells(legend, corner)) {
    assert.equal(match.command(0, 'build', bow, tile), false);
    assert.equal(new Plan(match, 0, []).can('sell', tile), true);
  }
  assert.equal(base.gold, 2600);
  assert.equal(base.built, 1);
  assert.equal(match.command(0, 'shift', 1), false);
  assert.equal(buildingLane(corner, legend), ROWS - 1);
  match.muster(0);
  match.release(0, 200);
  assert.equal(match.battle.counts[0], 1);
  const gold = base.gold;
  assert.ok(match.command(0, 'sell', CELLS - 1));
  assert.equal(match.command(0, 'sell', corner), false);
  assert.equal(base.gold, gold + sellValue(legend));
  assert.equal(base.built, 0);
  assert.equal(match.battle.counts[0], 1);
});

test('겹치는 이동은 자기 칸만 허용하고 맞교환은 두 건물 모두 들어갈 때만 처리한다', () => {
  const m = fresh(), { cells } = m.sides[0];
  assert.ok(m.command(0, 'build', tank, 0));
  assert.ok(m.command(0, 'move', COLS + 1, 1));
  assert.ok(m.command(0, 'build', soldier, 4));
  assert.ok(m.command(0, 'build', bow, COLS + 5));
  const before = m.save();
  assert.equal(m.command(0, 'move', 1, 4), false);
  assert.equal(m.command(0, 'move', 4, COLS + 2), false);
  assert.deepEqual(m.save(), before);
  assert.ok(m.command(0, 'sell', COLS + 5));
  assert.ok(m.command(0, 'move', 4, COLS + 2));
  assert.equal(cells[4].kind, tank);
  assert.equal(cells[1].kind, soldier);
  assert.ok(m.command(0, 'shift', 0));
  assert.equal(occupants(cells)[COLS + 4], 3);
  assert.equal(cells[0].kind, soldier);
});

test('온라인 건설과 이동이 확정되기 전에는 이전·이후 면적 전체가 잠긴다', () => {
  const m = fresh();
  const queued = new Plan(m, 0, [{ action: 'build', a: legend, b: 0 }]);
  assert.equal(queued.cells.size, 9);
  assert.equal(queued.can('build', tank, 2 * COLS + 2), false);
  assert.ok(queued.can('build', bow, 3));
  assert.equal(m.sides[0].built, 0);
  assert.ok(m.command(0, 'build', legend, 0));
  const moved = new Plan(m, 0, [{ action: 'move', a: 0, b: 5 }]);
  assert.equal(moved.cells.size, 18);
  assert.equal(moved.can('build', tank, 2 * COLS + 4), false);
  assert.equal(moved.can('sell', COLS + 1), false);
});

test('두 변에 걸친 기계족 이웃도 한 번만 세고 최대 연결은 네 채다', () => {
  const m = fresh('machine');
  const [large, small] = RACES.machine.kinds[0];
  const c = 2 * COLS + 3;
  for (const t of [c, c + 2]) assert.ok(m.command(0, 'build', large, t));
  assert.equal(m.neighbors(0, c), 1);
  for (const t of [c - COLS, c - COLS + 1, c - 1, c + COLS - 1]) assert.ok(m.command(0, 'build', small, t));
  assert.equal(m.neighbors(0, c), 4);
  assert.equal(m.power(0, c).atk, 1.4);
});

test('삼각 전장에서 이동 중 저장한 탱커도 첫 대열은 원래 길로, 다음에는 새 길로 출전한다', () => {
  const m = new TriangleMatch(9, ['undead', 'deep', 'dragon']);
  assert.ok(m.command(0, 'build', tank, 0));
  while (m.tick < FIRST_SPAWN) m.step();
  assert.ok(m.command(0, 'move', 0, 8 * COLS));
  const restored = TriangleMatch.restore(JSON.parse(JSON.stringify(m.save())));
  for (let i = 0; i < 8; i++) restored.step();
  assert.equal(restored.battle.counts[0], 7);
  assert.deepEqual([...restored.battle.lane.slice(0, 7)], Array(7).fill(0));
  restored.muster(0);
  restored.release(0, 0);
  assert.equal(restored.battle.lane[7], 4);
});

test('이전 65칸 저장을 옮기고 초과 건물은 전액 환급하며 새 저장의 겹침은 거절한다', () => {
  const data = fresh().save();
  delete data.baseRows;
  data.cols = 13;
  for (const side of data.sides) side.cells = Array(65).fill(null);
  const base = data.sides[0];
  base.cells[0] = { kind: tank, queue: 2, launchCell: 0 };
  base.cells[1] = { kind: bow, queue: 7, launchCell: 1 };
  base.cells[64] = { kind: legend, queue: 1, launchCell: 64 };
  base.built = 3;
  const restored = Match.restore(data);
  const { cells } = restored.sides[0];
  assert.equal(occupants(cells).filter(c => c >= 0).length, 14);
  assert.equal(cells.find(b => b?.kind === bow).queue, UNITS[bow].squadSize);
  assert.equal(buildingLane(cells.find(b => b?.kind === legend).launchCell, legend), 4);
  const bad = restored.save();
  bad.sides[0].cells[1] = { kind: bow, queue: 0 };
  assert.equal(Match.restore(bad), null);
  base.cells.fill({ kind: legend, queue: 0 });
  base.built = 65;
  const full = Match.restore(data).sides[0];
  assert.ok(full.built > 0 && full.built <= 15);
  assert.equal(full.gold + full.built * 400, base.gold + 65 * 400);
});

test('공간이 가득 찬 AI 기지는 한 칸을 비워 고급 병력을 보충한다', () => {
  const m = fresh('kingdom'), base = m.sides[0];
  const bot = new Bot(m, 0, { ...BOT_LEVELS[2], mines: 0, arms: 0 });
  base.gold = 6000;
  for (let c = 0; c < CELLS; c++) assert.ok(m.command(0, 'build', RACES.kingdom.kinds[0][1], c));
  assert.ok(bot.act());
  assert.equal(base.built, CELLS - 1);
  assert.ok(bot.act());
  assert.equal(base.built, CELLS);
  assert.ok(base.cells.some(b => UNITS[b.kind].caster));
});

test('8종족의 모든 AI가 겹치지 않게 배치하고 상위 등급까지 구매한다', () => {
  for (const race in RACES) for (const options of BOT_LEVELS) {
    const m = fresh(race), base = m.sides[0], bot = new Bot(m, 0, options);
    base.gold = 18000;
    base.tier = 0;
    for (let i = 0; i < 105; i++) bot.act();
    const tiles = base.cells.reduce((sum, b) => sum + (b ? UNITS[b.kind].footprint ** 2 : 0), 0);
    assert.equal(occupants(base.cells).filter(c => c >= 0).length, tiles);
    assert.ok(base.cells.some(b => b && UNITS[b.kind].level === 3), race + options.name);
  }
});
