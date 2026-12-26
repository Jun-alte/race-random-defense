// 기지가 보이는 자리. 규칙은 칸 번호만 알고, 칸이 화면 어디에 있는지는 여기서만 정한다.
// 전장(높이 0)의 뒤쪽, 화면에서는 위쪽에 언덕이 있고 두 기지가 그 위에 나란히 놓인다. 언덕은 화면에 붙어 있고 전장은 그 앞에서 좌우로 움직인다.

import { COLS, EDGE, HALF_DEPTH, ROWS } from '../rules/data.js';

export const CLIFF = -HALF_DEPTH - 1.5; // 절벽의 y. 이보다 뒤는 언덕 위다
export const BASE_HEIGHT = 5; // 언덕의 높이

export const CELL_WIDTH = 4.6;
export const CELL_DEPTH = 4.5;
export const BASE_SPLIT = 2; // 가운데에서 0번 열까지
export const BASE_HALF = BASE_SPLIT + COLS * CELL_WIDTH + 0.7; // 가운데에서 기지의 좌우 끝까지. 한 번에 한 진영의 기지를 본다
export const FIELD_HALF = EDGE + 2.5; // 가운데에서 전장의 좌우 끝까지. 화면보다 넓어서, 좌우로 밀어 본다
export const BASE_FRONT = CLIFF - 0.8; // 맨 앞줄의 앞쪽 끝
export const BASE_BACK = BASE_FRONT - ROWS * CELL_DEPTH; // 맨 뒷줄의 뒤쪽 끝

// 광산 마당은 65칸 바깥, 각 기지 뒤쪽 중앙에 있다.
export const YARD_DEPTH = 13;
export const YARD_Z = BASE_BACK - YARD_DEPTH / 2;
export const YARD_X = (BASE_HALF + BASE_SPLIT) / 2;

// 마당 왼쪽 빈터에 별도로 세운다. 진영이 바뀌면 화면 좌표만 반전된다.
export const HALL_X = YARD_X + 24.2;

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
