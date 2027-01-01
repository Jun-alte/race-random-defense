// 배치 화면은 한 진영의 기지를, 전투 화면은 다섯 길을 세로로 맞춘다.
// 휠로 확대할 수 있고, 확대한 화면은 끌어서 옮긴다.

import { DUEL_FIELD, HALF_DEPTH } from '../rules/data.js';
import { BASE_BACK, BASE_FRONT, BASE_HALF, BASE_HEIGHT, BASE_SPLIT, FIELD_HALF, YARD_DEPTH } from './layout.js';
import { TRI_X, TRI_BASES } from '../rules/triangle-map.js';
import { lookAt, multiply, perspective, projectPoint } from './matrix.js';

const TILT = (50 * Math.PI) / 180; // 내려다보는 각도
const FIELD_OF_VIEW = (26 * Math.PI) / 180;
const MAX_ZOOM = 5;
const ROOF = 4.2; // 건물의 키

export class Camera {
  constructor() {
    this.view = 'battle';
    this.deck = true;
    this.triangle = false;
    this.field = DUEL_FIELD;
    this.width = 1;
    this.height = 1;
    this.top = 0; // 화면의 위아래에서 글자와 버튼이 가리는 높이
    this.bottom = 0;
    this.right = 0; // 팀원의 배치판을 위해 비운 오른쪽 폭
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.slide = 0; // 화면의 가운데에 온 전장의 x. 0이면 전장의 한가운데, +면 화면에서 오른쪽을 본다
    this.reach = 0; // 전장을 좌우로 이만큼까지 민다. 창이 아주 넓어서 전장이 다 들어오면 0이다
    this.matrix = new Float32Array(16);
    this.unitPlanes = new Float64Array(12); // 좌우·상하 절두면을 지면에 투영한 반평면
    this.whole = new Float32Array(16); // 확대하지 않았을 때의 행렬
  }

  // 현재 화면의 앞뒤가 다 들어오는 가장 가까운 거리를 찾는다
  fit(width, height, top = 0, bottom = 0, right = 0) {
    if (!(width > 0 && height > 0)) return; // 숨겨 둔 창이다. 크기가 생기면 다시 맞춘다
    this.width = width;
    this.height = height;
    this.top = top;
    this.bottom = bottom;
    this.right = right;
    const inset = right / width;
    const room = 2 * (1 - (top + bottom) / height); // 글자와 버튼을 뺀 세로 공간
    let near = 20;
    let far = 800;
    for (let i = 0; i < 24; i++) {
      const distance = (near + far) / 2;
      const box = this.frame(distance);
      if (box.right <= 0.985 * (1 - inset) && box.top - box.bottom <= room) far = distance;
      else near = distance;
    }
    const box = this.frame(far);
    const shift = (bottom - top) / height - (box.top + box.bottom) / 2;
    // 화면 좌표 자체를 옮겨 포인터 역변환, 광산, 티어 버튼까지 같은 위치를 가리킨다.
    for (let c = 0; c < 16; c += 4) {
      box.matrix[c] -= inset * box.matrix[c + 3];
      box.matrix[c + 1] += shift * box.matrix[c + 3];
    }
    this.whole = box.matrix;
    const [end] = projectPoint(box.matrix, FIELD_HALF, 0, this.field.halfDepth); // 보이는 폭이 가장 좁은 앞쪽 끝에서 잰다
    this.reach = this.view !== 'battle' || this.triangle ? 0 : Math.max(0, FIELD_HALF * (1 - 1 / end));
    this.compose();
    this.slideTo(this.slide);
  }

  // 진영을 뒤집어 보더라도 내 기지는 항상 왼쪽이다.
  frame(distance) {
    const base = this.view === 'home';
    const middle = base ? (BASE_BACK - YARD_DEPTH + BASE_FRONT) / 2 : 0;
    const x = base ? -(BASE_HALF + BASE_SPLIT) / 2 : 0;
    const y = base ? BASE_HEIGHT : 0;
    const eye = [x, y + Math.sin(TILT) * distance, middle + Math.cos(TILT) * distance];
    const matrix = multiply(
      perspective(FIELD_OF_VIEW, this.width / this.height, distance / 4, distance * 3),
      lookAt(eye, [x, y, middle]),
    );
    // 갑판 위쪽에는 행성의 지평선, 아래쪽에는 난간까지 담는다.
    const orbit = !base && this.deck;
    if (!base && this.triangle) {
      // 위쪽 진영의 탑과 폭탄까지 화면 안에 넣는다. 줌한 뒤에는 좌우와 상하를 함께 이동한다.
      const [, top] = orbit ? projectPoint(matrix, 0, 0, -HALF_DEPTH-14) : projectPoint(matrix, 0, 12, TRI_BASES[0].y);
      const [, bottom] = projectPoint(matrix, 0, 0, HALF_DEPTH + (orbit ? 3.1 : 1.5));
      const [right] = projectPoint(matrix, TRI_X+(orbit ? 2.6 : 0), 2, HALF_DEPTH);
      return { matrix, right, top, bottom };
    }
    const front = base ? BASE_FRONT + 2 : this.field.halfDepth + (orbit ? 3.1 : 2.2);
    const [, bottom] = projectPoint(matrix, x, y, front);
    const [, top] = orbit ? projectPoint(matrix, x, 0, -this.field.halfDepth - 14*this.field.scale)
      : projectPoint(matrix, x, y + ROOF, base ? BASE_BACK - YARD_DEPTH : -this.field.halfDepth);
    const [right] = projectPoint(matrix, x + (base ? (BASE_HALF - BASE_SPLIT) / 2 + 2 : 10), y + ROOF, front);
    return { matrix, right, top, bottom };
  }

  zoomAt(factor, px, py) {
    const nx = (px / this.width) * 2 - 1;
    const ny = 1 - (py / this.height) * 2;
    const x = (nx - this.panX) / this.zoom;
    const y = (ny - this.panY) / this.zoom;
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, this.zoom * factor));
    this.panX = nx - x * this.zoom;
    this.panY = ny - y * this.zoom;
    this.compose();
  }

  // 확대한 화면을 픽셀만큼 옮긴다. 확대하지 않았으면 움직이지 않는다
  pan(dx, dy) {
    this.panX += (dx / this.width) * 2;
    this.panY -= (dy / this.height) * 2;
    this.compose();
  }

  slideTo(x) {
    this.slide = Math.min(this.reach, Math.max(-this.reach, x));
  }

  // 전장을 잡고 끈다. 잡은 땅이 포인터를 따라온다. 전장의 끝까지 밀었으면 남은 만큼 확대한 화면이 따라온다
  drag(fromX, fromY, toX, toY) {
    const from = this.slide;
    const want = this.ground(fromX, toY).x - this.ground(toX, toY).x;
    this.slideTo(from + want);
    const rest = want ? 1 - (this.slide - from) / want : 0;
    this.pan((toX - fromX) * rest, toY - fromY);
  }

  // 화면을 픽셀만큼 옆으로 옮겨 본다. +면 오른쪽이다
  nudge(dx) {
    const { y } = this.toScreen(0, 0);
    this.drag(this.width / 2 + dx, y, this.width / 2, y);
  }

  // 전장의 x가 화면의 가운데에 오게 한다
  center(x) {
    this.nudge(this.toScreen(x, 0).x - this.width / 2);
  }

  // 글자와 버튼에 가리지 않고 보이는 전장의 네 귀퉁이. 왼쪽 위부터 시계 방향이다
  corners() {
    const high = Math.max(this.top, this.toScreen(0, -this.field.halfDepth).y);
    const low = Math.max(high, Math.min(this.height - this.bottom, this.toScreen(0, this.field.halfDepth).y));
    return [[0, high], [this.width, high], [this.width, low], [0, low]].map(([px, py]) => this.ground(px, py));
  }

  compose() {
    const limit = this.zoom - 1;
    const minX = -limit * (1 - 2 * this.right / this.width);
    this.panX = Math.min(limit, Math.max(minX, this.panX));
    this.panY = Math.min(limit, Math.max(-limit, this.panY));
    const { whole, matrix, zoom } = this;
    for (let c = 0; c < 16; c += 4) {
      const w = whole[c + 3];
      matrix[c] = zoom * whole[c] + this.panX * w;
      matrix[c + 1] = zoom * whole[c + 1] + this.panY * w;
      matrix[c + 2] = whole[c + 2];
      matrix[c + 3] = w;
    }
    // 화면의 네 경계 w ± x, w ± y에 유닛의 무기, 공중 높이, 햇빛 그림자까지 여유를 둔다.
    // 카메라가 이동할 때마다 행렬을 만들지 않도록 slide는 판정 시에 따로 뺀다.
    for (let k = 0; k < 4; k++) {
      const axis = k >> 1;
      const sign = k % 2 ? -1 : 1;
      const a = matrix[3] + sign * matrix[axis];
      const b = matrix[7] + sign * matrix[4 + axis];
      const c = matrix[11] + sign * matrix[8 + axis];
      this.unitPlanes[3 * k] = a;
      this.unitPlanes[3 * k + 1] = c;
      this.unitPlanes[3 * k + 2] = matrix[15] + sign * matrix[12 + axis] + 11 * Math.hypot(a, b, c);
    }
  }

  // x는 화면에서 보는 진영에 맞춰 이미 좌우 반전한 좌표다.
  unitVisible(x, z) {
    const planes = this.unitPlanes;
    const at = x - this.slide;
    for (let i = 0; i < 12; i += 3) {
      if (planes[i] * at + planes[i + 1] * z + planes[i + 2] < 0) return false;
    }
    return true;
  }

  // 화면 위치가 가리키는 바닥. 높이를 알고 있으므로 식 두 개를 푼다. 언덕 위를 찾을 때는 BASE_HEIGHT를 넘긴다.
  ground(px, py, height = 0) {
    const m = this.matrix;
    const nx = (px / this.width) * 2 - 1;
    const ny = 1 - (py / this.height) * 2;
    const w = m[15] + height * m[7];
    const a = m[0] - nx * m[3];
    const b = m[8] - nx * m[11];
    const c = m[12] + height * m[4] - nx * w;
    const d = m[1] - ny * m[3];
    const e = m[9] - ny * m[11];
    const f = m[13] + height * m[5] - ny * w;
    const det = a * e - b * d;
    return { x: (b * f - c * e) / det + (height ? 0 : this.slide), y: (c * d - a * f) / det };
  }

  // 전장에 있는 것은 민 만큼 옮겨 보인다
  toScreen(x, y, height = 0) {
    const [nx, ny] = projectPoint(this.matrix, x - this.slide, height, y);
    return { x: ((nx + 1) / 2) * this.width, y: ((1 - ny) / 2) * this.height };
  }
}
