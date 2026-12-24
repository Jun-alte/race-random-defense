// 두 기지와 전장이 한 화면에 들어오는 고정 카메라. 휠로 확대하고 끌어서 옮겨 볼 수 있다.

import { HALF_DEPTH } from '../rules/data.js';
import { BASE_BACK, BASE_HEIGHT, HALF_WIDTH } from './layout.js';
import { lookAt, multiply, perspective, projectPoint } from './matrix.js';

const TILT = (50 * Math.PI) / 180; // 내려다보는 각도
const FIELD_OF_VIEW = (26 * Math.PI) / 180;
const MAX_ZOOM = 5;
const ROOF = 4.2; // 건물의 키

export class Camera {
  constructor() {
    this.width = 1;
    this.height = 1;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.matrix = new Float32Array(16);
    this.whole = new Float32Array(16); // 확대하지 않았을 때의 행렬
  }

  // 두 기지와 전장이 다 들어오는 가장 가까운 거리를 찾는다
  fit(width, height, top = 0, bottom = 0) {
    this.width = width;
    this.height = height;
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
    this.compose();
  }

  // 이 거리에서 볼 때 전장의 앞쪽 끝부터 맨 뒷줄 건물의 지붕까지가 화면에서 차지하는 범위
  frame(distance) {
    const middle = (HALF_DEPTH + BASE_BACK) / 2;
    const eye = [0, Math.sin(TILT) * distance, middle + Math.cos(TILT) * distance];
    const matrix = multiply(
      perspective(FIELD_OF_VIEW, this.width / this.height, distance / 4, distance * 3),
      lookAt(eye, [0, 0, middle]),
    );
    const front = projectPoint(matrix, HALF_WIDTH, 0, HALF_DEPTH + 2.2);
    const back = projectPoint(matrix, HALF_WIDTH, BASE_HEIGHT + ROOF, BASE_BACK);
    return { matrix, right: Math.max(front[0], back[0]), top: back[1], bottom: front[1] };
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

  pan(dx, dy) {
    this.panX += (dx / this.width) * 2;
    this.panY -= (dy / this.height) * 2;
    this.compose();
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
    return { x: (b * f - c * e) / det, y: (c * d - a * f) / det };
  }

  toScreen(x, y, height = 0) {
    const [nx, ny] = projectPoint(this.matrix, x, height, y);
    return { x: ((nx + 1) / 2) * this.width, y: ((1 - ny) / 2) * this.height };
  }
}
