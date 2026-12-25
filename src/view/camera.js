// 두 기지가 한 화면에 들어오는 카메라. 전장은 화면보다 넓어서, 기지는 그대로 두고 전장만 좌우로 밀어 본다.
// 휠로 확대할 수 있고, 확대한 화면은 끌어서 옮긴다.

import { HALF_DEPTH } from '../rules/data.js';
import { BASE_BACK, BASE_FRONT, BASE_HALF, BASE_HEIGHT, CLIFF, FIELD_HALF } from './layout.js';
import { lookAt, multiply, perspective, projectPoint } from './matrix.js';

const TILT = (50 * Math.PI) / 180; // 내려다보는 각도
const FIELD_OF_VIEW = (26 * Math.PI) / 180;
const MAX_ZOOM = 5;
const ROOF = 4.2; // 건물의 키

export class Camera {
  constructor() {
    this.width = 1;
    this.height = 1;
    this.top = 0; // 화면의 위아래에서 글자와 버튼이 가리는 높이
    this.bottom = 0;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.slide = 0; // 화면의 가운데에 온 전장의 x. 0이면 전장의 한가운데, +면 화면에서 오른쪽을 본다
    this.reach = 0; // 전장을 좌우로 이만큼까지 민다. 창이 아주 넓어서 전장이 다 들어오면 0이다
    this.matrix = new Float32Array(16);
    this.whole = new Float32Array(16); // 확대하지 않았을 때의 행렬
  }

  // 두 기지와 전장의 앞뒤가 다 들어오는 가장 가까운 거리를 찾는다
  fit(width, height, top = 0, bottom = 0) {
    if (!(width > 0 && height > 0)) return; // 숨겨 둔 창이다. 크기가 생기면 다시 맞춘다
    this.width = width;
    this.height = height;
    this.top = top;
    this.bottom = bottom;
    const room = 2 * (1 - (top + bottom) / height); // 글자와 버튼을 뺀 세로 공간
    let near = 20;
    let far = 800;
    for (let i = 0; i < 24; i++) {
      const distance = (near + far) / 2;
      const box = this.frame(distance);
      if (box.right <= 0.985 && box.top - box.bottom <= room) far = distance;
      else near = distance;
    }
    const box = this.frame(far);
    const shift = (bottom - top) / height - (box.top + box.bottom) / 2;
    for (let c = 0; c < 16; c += 4) box.matrix[c + 1] += shift * box.matrix[c + 3];
    this.whole = box.matrix;
    const [end] = projectPoint(box.matrix, FIELD_HALF, 0, HALF_DEPTH); // 보이는 폭이 가장 좁은 앞쪽 끝에서 잰다
    this.reach = Math.max(0, FIELD_HALF * (1 - 1 / end));
    this.compose();
    this.slideTo(this.slide);
  }

  // 이 거리에서 볼 때 전장의 앞쪽 끝부터 맨 뒷줄 건물의 지붕까지가 화면에서 차지하는 범위. right는 기지의 오른쪽 끝이다
  frame(distance) {
    const middle = (HALF_DEPTH + BASE_BACK) / 2;
    const eye = [0, Math.sin(TILT) * distance, middle + Math.cos(TILT) * distance];
    const matrix = multiply(
      perspective(FIELD_OF_VIEW, this.width / this.height, distance / 4, distance * 3),
      lookAt(eye, [0, 0, middle]),
    );
    const [, bottom] = projectPoint(matrix, 0, 0, HALF_DEPTH + 2.2);
    const [, top] = projectPoint(matrix, 0, BASE_HEIGHT + ROOF, BASE_BACK);
    const [right] = projectPoint(matrix, BASE_HALF, BASE_HEIGHT + ROOF, BASE_FRONT);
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
    const high = Math.max(this.top, this.toScreen(0, -HALF_DEPTH).y);
    const low = Math.max(high, Math.min(this.height - this.bottom, this.toScreen(0, HALF_DEPTH).y));
    return [[0, high], [this.width, high], [this.width, low], [0, low]].map(([px, py]) => this.ground(px, py));
  }

  compose() {
    const limit = this.zoom - 1;
    this.panX = Math.min(limit, Math.max(-limit, this.panX));
    this.panY = Math.min(limit, Math.max(-limit, this.panY));
    const { whole, matrix, zoom } = this;
    for (let c = 0; c < 16; c += 4) {
      const w = whole[c + 3];
      matrix[c] = zoom * whole[c] + this.panX * w;
      matrix[c + 1] = zoom * whole[c + 1] + this.panY * w;
      matrix[c + 2] = whole[c + 2];
      matrix[c + 3] = w;
    }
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

  // 언덕 앞의 전장을 가리키는지
  onField(px, py) {
    return this.ground(px, py, BASE_HEIGHT).y > CLIFF;
  }

  // 전장에 있는 것은 민 만큼 옮겨 보인다
  toScreen(x, y, height = 0) {
    const [nx, ny] = projectPoint(this.matrix, x - (y > CLIFF ? this.slide : 0), height, y);
    return { x: ((nx + 1) / 2) * this.width, y: ((1 - ny) / 2) * this.height };
  }
}
