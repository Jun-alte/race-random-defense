// 기지가 보이는 자리. 규칙은 칸 번호만 알고, 칸이 화면 어디에 있는지는 여기서만 정한다.
// 전장(높이 0)의 뒤쪽, 화면에서는 위쪽에 언덕이 있고 두 기지가 그 위에 나란히 놓인다.

import { COLS, HALF_DEPTH, ROWS, WALL } from '../rules/data.js';

export const HALF_WIDTH = WALL + 7.5; // 가운데에서 화면에 보이는 좌우 끝까지
export const CLIFF = -HALF_DEPTH - 1.5; // 절벽의 y. 이보다 뒤는 언덕 위다
export const BASE_HEIGHT = 5; // 언덕의 높이

export const CELL_WIDTH = 4.6;
export const CELL_DEPTH = 4.5;
export const BASE_SPLIT = 2; // 가운데에서 0번 열까지
export const BASE_FRONT = CLIFF - 0.8; // 맨 앞줄의 앞쪽 끝
export const BASE_BACK = BASE_FRONT - ROWS * CELL_DEPTH; // 맨 뒷줄의 뒤쪽 끝

export function cellX(side, cell) {
  const away = BASE_SPLIT + ((cell % COLS) + 0.5) * CELL_WIDTH;
  return side === 0 ? -away : away;
}

// 0번 줄이 맨 뒤다. 전장의 길도 같은 순서라, 기지의 위아래가 전장의 위아래와 맞는다.
export function cellY(cell) {
  return BASE_BACK + (Math.floor(cell / COLS) + 0.5) * CELL_DEPTH;
}

// 언덕 위 (x, y)에 있는 side 진영의 칸. 기지 밖이면 -1
export function cellAt(side, x, y) {
  const col = Math.floor(((side === 0 ? -x : x) - BASE_SPLIT) / CELL_WIDTH);
  const row = Math.floor((y - BASE_BACK) / CELL_DEPTH);
  return col >= 0 && col < COLS && row >= 0 && row < ROWS ? row * COLS + col : -1;
}
