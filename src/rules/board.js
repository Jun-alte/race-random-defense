// cells에는 각 건물의 오른쪽 위(앞 열, 위 행) 한 칸에만 건물을 둔다.
// 점유 정보는 여기서 계산한다. 저장, 출전, 판매는 늘 건물 한 채 단위다.
import { BASE_ROWS, BUILD_COST, CELLS, COLS, MINE, ROWS_PER_LANE, UNITS } from './data.js';

export const spanOf = kind => UNITS[kind]?.footprint ?? 1;
export const footprintText = kind => `${spanOf(kind)}×${spanOf(kind)}`;

// 2×2가 두 길에 반씩 걸치면 위쪽 길에 배정한다. 출전 시점은 맨 앞 열 기준이다.
export function buildingLane(cell, kind) {
  const center = Math.floor(cell / COLS) + (spanOf(kind) - 1) / 2;
  return Math.floor(center / ROWS_PER_LANE);
}

const squares = [0, 1, 2, 3].map(n => Array.from({ length: CELLS }, (_, c) => {
  if (c % COLS + n > COLS || Math.floor(c / COLS) + n > BASE_ROWS) return null;
  return Array.from({ length: n * n }, (_, i) => c + Math.floor(i / n) * COLS + i % n);
}));

export function footprintCells(kind, cell) {
  return Number.isInteger(cell) ? squares[spanOf(kind)][cell] ?? null : null;
}

export function occupants(cells) {
  const at = new Int16Array(CELLS).fill(-1);
  cells.forEach((b, c) => {
    if (b) for (const tile of footprintCells(b.kind, c)) at[tile] = c;
  });
  return at;
}

export function fitsAt(at, kind, cell, blocked, from = -1, to = -1) {
  const tiles = footprintCells(kind, cell);
  if (!tiles) return false;
  for (const t of tiles) {
    if (blocked?.has(t) || (at[t] !== -1 && at[t] !== from && at[t] !== to)) return false;
  }
  return true;
}

// 자기 자리 일부를 다시 쓰는 이동과 두 건물의 자리 교환을 모두 검사한 뒤에만 반영한다.
export function moveTargets(cells, at, a, b, blocked) {
  if (a === b || !Number.isInteger(a) || !Number.isInteger(b) || !(at[a] >= 0) || at[b] === undefined) return null;
  const from = at[a];
  const to = at[b] >= 0 && at[b] !== from ? at[b] : b;
  const moving = cells[from].kind, other = cells[to]?.kind;
  if (from === to || moving === MINE || other === MINE || blocked?.has(from)) return null;
  if (!fitsAt(at, moving, to, blocked, from, to)) return null;
  if (other !== undefined) {
    if (!fitsAt(at, other, from, blocked, from, to)) return null;
    const back = footprintCells(other, from);
    if (footprintCells(moving, to).some(t => back.includes(t))) return null;
  }
  return { from, to };
}

// 맞닿은 변이 길어도 한 건물은 한 번만 센다.
export function adjacentBuildings(cells, at, cell, kind) {
  const n = spanOf(kind);
  const neighbors = new Set();
  const add = t => {
    const c = at[t];
    if (c >= 0 && c !== cell && cells[c].kind !== MINE) neighbors.add(c);
  };
  for (let i = 0; i < n; i++) {
    add(cell + i - COLS);
    add(cell + i + n * COLS);
    if (cell % COLS > 0) add(cell + i * COLS - 1);
    if (cell % COLS + n < COLS) add(cell + i * COLS + n);
  }
  return neighbors;
}

// 이전 5행 저장은 큰 건물부터 같은 길의 가까운 빈자리에 놓는다.
// 예전 배치가 새 면적보다 크면 남은 건물은 판매 손실 없이 전액 돌려준다.
export function restoreBoard(base, cols, rows) {
  const old = rows !== BASE_ROWS || cols !== COLS;
  const entries = base.cells.map((building, cell) => ({ building, cell })).filter(entry => entry.building);
  if (old) entries.sort((a, b) => spanOf(b.building.kind) - spanOf(a.building.kind));
  const cells = new Array(CELLS).fill(null);
  const at = occupants(cells);
  const translate = c => Math.floor(c / cols) * (BASE_ROWS / rows) * COLS + c % cols;
  for (const { building: b, cell: c } of entries) {
    let dest = translate(c);
    if (old && b.launchCell != null) {
      b.launchCell = translate(b.launchCell);
      if (rows !== BASE_ROWS && spanOf(b.kind) === 3 && b.launchCell >= COLS) b.launchCell -= COLS;
    }
    const lane = buildingLane(dest);
    if (!fitsAt(at, b.kind, dest) || (old && buildingLane(dest, b.kind) !== lane)) {
      if (!old) throw new Error('잘못된 건물 배치');
      let best = Infinity;
      dest = -1;
      for (let t = 0; t < CELLS; t++) {
        if (!fitsAt(at, b.kind, t)) continue;
        const score = Math.abs(buildingLane(t, b.kind) - lane) * COLS + Math.abs(t % COLS - c % cols);
        if (score < best) { best = score; dest = t; }
      }
      if (dest < 0) {
        base.gold += BUILD_COST[UNITS[b.kind].level];
        base.built = Math.max(0, base.built - 1);
        continue;
      }
    }
    cells[dest] = b;
    for (const t of footprintCells(b.kind, dest)) at[t] = dest;
  }
  base.cells = cells;
}
