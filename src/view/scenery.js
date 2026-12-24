// 장면에만 쓰는 지형과 요새, 그리고 납작하게 누른 받침대. 규칙과는 상관없다.

import { LANE_WIDTH } from '../rules/data.js';
import { BASE_HEIGHT, CLIFF } from './layout.js';
import { buildModel } from './models.js';
import { Shape, VERTEX_FLOATS } from './shape.js';

const BAY = 6; // 성문 모델 하나의 길이
export const FORT = LANE_WIDTH / BAY; // 성문과 성벽 모델을 길의 너비에 맞추는 배율

const SCENERY_DYE = 0xeae6ee; // 진영 색을 입힐 바탕
const SCENERY_DARK = 0x2b2533; // 문 안의 어둠

// 성문의 비탈진 문. 성벽 자리에서 near만큼 앞에서 high 높이로 시작해, far만큼 앞에서 땅에 닿는다.
// 성벽은 화면에서 옆으로 누워 보이므로, 문이 하늘을 보고 비스듬히 누워야 눈에 띈다. 모델에서 잰 값이라 FORT를 곱해서 쓴다.
export const DOOR = { near: 0.3, far: 1.5, high: 1.6, wide: 2.16 };

// 이름 앞에 'low-'를 붙이면 높이를 이만큼으로 누른 모델이 나온다. 받침대가 높으면 뒷줄 건물을 가린다.
export const LOW = 0.55;

// 늘 같은 순서로 0~1을 내놓는 난수. 지형과 장식이 볼 때마다 같은 자리에 있게 한다.
export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// 앞(+z)으로 내려가는 비탈
function slope(s, x0, x1, z0, z1, high, color) {
  s.face([[x0, high, z0], [x0, 0, z1], [x1, 0, z1], [x1, high, z0]], color);
  s.face([[x1, 0, z1], [x1, 0, z0], [x1, high, z0]], color);
  s.face([[x0, 0, z0], [x0, 0, z1], [x0, high, z0]], color);
}

// 길 하나를 막는 성문. FORT배로 그린다. 앞(+z)이 전장이고, 양 끝에는 성벽 토막이 올라앉을 기단이 있다.
function gate(s, stone, deep) {
  s.box(0, 0, -1.35, BAY, 1.5, 1.5, deep);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) s.box((k * BAY) / 4, 1.5, -1.95, 0.8, 0.45, 0.34, stone);
  const plinth = BAY / 2 - 1.5;
  for (const way of [-1, 1]) s.box(way * (1.5 + plinth / 2), 0, 0, plinth, 0.9, 1.5, deep);
  s.box(0, 0, -0.45, 3, 1.7, 1.5, stone);
  s.box(0, 1.7, -0.45, 3.4, 0.2, 1.9, SCENERY_DYE, { team: 1 }); // 지붕
  s.box(0, 1.9, -0.45, 3.2, 0.7, 1.75, SCENERY_DYE, { team: 1, top: 0.55 });
  slope(s, -1.5, -DOOR.wide / 2, DOOR.near, DOOR.far + 0.25, DOOR.high + 0.32, stone);
  slope(s, DOOR.wide / 2, 1.5, DOOR.near, DOOR.far + 0.25, DOOR.high + 0.32, stone);
  slope(s, -DOOR.wide / 2, DOOR.wide / 2, DOOR.near, DOOR.far, DOOR.high, SCENERY_DARK);
}

// 요새의 양 끝에 서는 둥근 탑
function bastion(s, stone, deep) {
  s.prism(8, 0, 0, -1.5, 3.4, 0.5, 3.4, deep);
  s.prism(8, 0, 0.5, -1.5, 3, 2.5, 3, stone, { top: 0.92 });
  s.prism(8, 0, 3, -1.5, 3.3, 0.34, 3.3, SCENERY_DYE, { team: 1 });
  s.prism(8, 0, 3.34, -1.5, 2.7, 1.3, 2.7, deep, { top: 0.1 });
}

// 종족마다 성문과 탑을 짓는 돌의 밝은 색과 짙은 색
const FORT_STONE = {
  undead: [0xaaa2ba, 0x837a96],
  machine: [0xa9b4bd, 0x717d88],
  kingdom: [0xd8c7a3, 0xa08c6c],
  spirit: [0xc6d2ab, 0x6d9c66],
};

// 모델을 위아래로 누른다. 꼭짓점의 짜임새는 shape.js에 있다.
function press(model, k) {
  const { vertices } = model;
  for (let i = 0; i < vertices.length; i += VERTEX_FLOATS) {
    vertices[i + 1] *= k;
    vertices[i + 4] /= k;
    const size = Math.hypot(vertices[i + 3], vertices[i + 4], vertices[i + 5]);
    for (let n = 3; n < 6; n++) vertices[i + n] /= size;
    vertices[i + 11] *= k; // 회전축의 높이
  }
  return { ...model, height: model.height * k };
}

// 'gate-종족', 'bastion-종족', 'low-모델'이 아니면 유닛과 건물의 모델이다
export function buildScenery(name) {
  const [kind, rest] = name.split('-');
  if (kind === 'low') return press(buildModel(rest), LOW);
  if (kind !== 'gate' && kind !== 'bastion') return buildModel(name);
  const shape = new Shape();
  (kind === 'gate' ? gate : bastion)(shape, ...FORT_STONE[rest]);
  return shape.finish();
}

export const FLAT_POINTS = 12; // 땅의 꼭짓점 가운데 앞에서부터 이만큼은 평평한 전장과 언덕 위, 나머지는 절벽이다

// 땅 전체: 아래쪽 전장(높이 0), 위쪽 언덕(높이 BASE_HEIGHT), 그 사이의 절벽.
// 꼭짓점 하나는 실수 7개다: 위치 3, 법선 3, 칠 1. 칠이 0이면 바닥, +면 바위의 밝기,
// -1이면 절벽 위로 드리운 흙, -2면 볕이 드는 언덕 끝이다.
export function buildTerrain() {
  const data = [];
  const random = seededRandom(11);
  const triangle = (a, b, c, paint) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const size = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) data.push(...p, n[0] / size, n[1] / size, n[2] / size, paint);
  };
  const flat = (y, z0, z1) => {
    triangle([-260, y, z1], [260, y, z1], [260, y, z0], 0);
    triangle([-260, y, z1], [260, y, z0], [-260, y, z0], 0);
  };
  flat(0, CLIFF, 260);
  flat(BASE_HEIGHT, -260, CLIFF);

  // 절벽은 저마다 앞뒤로 어긋난 바위 기둥이다. 기둥마다 왼쪽 모서리와 오른쪽 모서리의 점을 위아래로 늘어놓는다.
  const edges = [];
  for (let x = -150; x < 150;) {
    const bulge = random(); // 앞으로 튀어나온 정도
    const tone = 0.88 + random() * 0.24;
    const wide = 1.3 + random() * 2.3;
    for (const side of [x, x + wide]) {
      const at = (y, z) => [side + (random() - 0.5) * 0.5, y, CLIFF + z];
      const lip = 0.3 + bulge * 0.3;
      const [px] = at(0, 0);
      const drop = BASE_HEIGHT - 0.45 - random() * 0.3;
      edges.push({ tone, points: [
        at(-0.2, 0.45 + bulge * 0.95), at(BASE_HEIGHT * (0.25 + random() * 0.15), 0.35 + bulge * 0.9),
        at(BASE_HEIGHT * (0.55 + random() * 0.12), 0.2 + bulge * 0.6), [px, drop, lip + CLIFF - 0.06],
        [px, BASE_HEIGHT, lip + CLIFF], [px, BASE_HEIGHT, CLIFF],
      ] });
    }
    x += wide + 0.35;
  }
  for (let k = 1; k < edges.length; k++) {
    const [left, right] = [edges[k - 1].points, edges[k].points];
    for (let j = 1; j < left.length; j++) {
      // 바위 세 단(맨 윗단은 드리운 흙의 그늘), 드리운 흙, 언덕 끝
      const paint = () => [0, 1, 1, 0.8, -1, -2][j] * (j < 4 ? edges[k].tone + (random() - 0.5) * 0.1 : 1);
      const [a, b, c, d] = [left[j - 1], right[j - 1], right[j], left[j]];
      if (random() < 0.5) {
        triangle(a, b, c, paint());
        triangle(a, c, d, paint());
      } else {
        triangle(a, b, d, paint());
        triangle(b, c, d, paint());
      }
    }
  }
  return new Float32Array(data);
}
