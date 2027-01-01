// 기지가 보이는 자리. 규칙은 칸 번호만 알고, 칸이 화면 어디에 있는지는 여기서만 정한다.
// 전장(높이 0)의 뒤쪽, 화면에서는 위쪽에 언덕이 있고 두 기지가 그 위에 나란히 놓인다. 언덕은 화면에 붙어 있고 전장은 그 앞에서 좌우로 움직인다.

import { BASE_ROWS, COLS, EDGE, HALF_DEPTH, ROWS_PER_LANE } from '../rules/data.js';

export const CLIFF = -HALF_DEPTH - 1.5; // 절벽의 y. 이보다 뒤는 언덕 위다
export const BASE_HEIGHT = 5; // 언덕의 높이

export const CELL_WIDTH = 3.75;
export const CELL_DEPTH = 3.4;
export const BASE_SPLIT = 2; // 가운데에서 0번 열까지
export const BASE_HALF = BASE_SPLIT + COLS * CELL_WIDTH + 0.7; // 가운데에서 기지의 좌우 끝까지. 한 번에 한 진영의 기지를 본다
export const FIELD_HALF = EDGE + 2.5; // 가운데에서 전장의 좌우 끝까지. 화면보다 넓어서, 좌우로 밀어 본다
export const BASE_FRONT = CLIFF - 0.8; // 맨 앞줄의 앞쪽 끝
export const BASE_BACK = BASE_FRONT - BASE_ROWS * CELL_DEPTH; // 맨 뒷줄의 뒤쪽 끝

// 광산 마당은 배치판 바깥, 각 기지 뒤쪽 중앙에 있다.
export const YARD_DEPTH = 13;
export const YARD_Z = BASE_BACK - YARD_DEPTH / 2;
export const YARD_X = (BASE_HALF + BASE_SPLIT) / 2;

// 마당 왼쪽 빈터에 별도로 세운다. 진영이 바뀌면 화면 좌표만 반전된다.
export const HALL_X = YARD_X + 24.2;

export function cellX(side, cell, span = 1) {
  const away = BASE_SPLIT + ((cell % COLS) + span / 2) * CELL_WIDTH;
  return side === 0 ? -away : away;
}

// 0번 줄이 맨 뒤다. 전장의 길도 같은 순서라, 기지의 위아래가 전장의 위아래와 맞는다.
export function cellY(cell, span = 1) {
  return BASE_BACK + (Math.floor(cell / COLS) + span / 2) * CELL_DEPTH;
}

export const baseLaneY = lane => cellY(lane * ROWS_PER_LANE * COLS, ROWS_PER_LANE);

// 포인터와 가장 가까운 중심에 맞추고, 가장자리에서도 건물 전체가 판 안에 있게 한다.
export function cellAt(side, x, y, span = 1) {
  const col = ((side === 0 ? -x : x) - BASE_SPLIT) / CELL_WIDTH;
  const row = (y - BASE_BACK) / CELL_DEPTH;
  if (col < 0 || col >= COLS || row < 0 || row >= BASE_ROWS) return -1;
  const snap = (value, limit) => Math.max(0, Math.min(limit - span, Math.round(value - span / 2)));
  return snap(row, BASE_ROWS) * COLS + snap(col, COLS);
}
