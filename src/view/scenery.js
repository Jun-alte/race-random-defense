// 장면에만 쓰는 지형, 그리고 납작하게 누른 받침대. 규칙과는 상관없다.

import { buildFort } from './fort.js';
import { BASTION_MODELS } from './bastion.js';
import { shipRail } from './starship.js';
import { BASE_BACK, BASE_HALF, BASE_HEIGHT, CLIFF, YARD_DEPTH, YARD_X, YARD_Z } from './layout.js';
import { buildModel } from './models.js';
import { VERTEX_FLOATS, seededRandom } from './shape.js';

// 이름 앞에 'low-'를 붙이면 높이를 이만큼으로 누른 모델이 나온다. 받침대가 높으면 뒷줄 건물을 가린다.
export const LOW = 0.55;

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

// 'low-모델'은 누른 모델, 성벽과 탑의 이름은 fort.js에 있고, 나머지는 유닛과 건물의 모델이다
export function buildScenery(name) {
  if (name === 'ship-rail') return shipRail();
  const fixture = BASTION_MODELS.get(name);
  if (fixture) return fixture();
  return name.startsWith('low-') ? press(buildModel(name.slice(4)), LOW) : buildFort(name) ?? buildModel(name);
}

export const FLAT_POINTS = 18; // 땅의 꼭짓점 가운데 앞에서부터 이만큼은 평평한 전장과 언덕 위, 나머지는 절벽이다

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
  const flat = (y, z0, z1, paint = 0, width = 260) => {
    triangle([-width, y, z1], [width, y, z1], [width, y, z0], paint);
    triangle([-width, y, z1], [width, y, z0], [-width, y, z0], paint);
  };
  flat(0, -900, 900, 0, 1200); // 가로로 긴 창과 팀전에서도 함선 바깥의 우주까지 덮는다.
  flat(0, CLIFF, 260, -3); // 기지 절벽 아래의 풀밭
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
  // 배치 칸과 광산 작업로는 비워 두고 가장자리에만 작은 풀숲을 더한다.
  // 바위와 별도 난수를 써서 절벽을 수정해도 풀숲이 이동하지 않는다.
  const meadow = seededRandom(917);
  function tuft(x, z) {
    const y = BASE_HEIGHT - 0.015;
    const height = 0.26 + meadow() * 0.33;
    for (let i = -1; i <= 1; i++) {
      const root = x + i * 0.11;
      const tip = [root + i * 0.24 + meadow() * 0.09, y + height * (i ? 0.74 : 1), z - 0.12 + meadow() * 0.32];
      triangle([root - 0.105, y, z], [root + 0.105, y, z + 0.04], tip, i === 0 ? -2 : -1);
    }
    if (meadow() > 0.31) return;
    // 작은 들꽃. 밝은 돌과 같은 따뜻한 크림색으로 잎 끝에 핀다.
    const center = [x, y + height + 0.02, z + 0.03];
    const turn = meadow() * Math.PI;
    const edge = (angle) => [x + 0.21 * Math.cos(angle), center[1] + 0.055, center[2] + 0.21 * Math.sin(angle)];
    for (let j = 0; j < 5; j++) {
      const a = turn + j * Math.PI * 0.4;
      triangle(center, edge(a + 0.88), edge(a), 1.36);
    }
  }
  for (const sign of [-1, 1]) {
    // 절벽 끝과 양옆, 광산 뒤의 빈 잔디 띠
    for (let x = 2; x < BASE_HALF; x += 2.5 + meadow() * 4) {
      tuft(sign * x, CLIFF - 0.38 + meadow() * 0.34);
      if (meadow() < 0.5) tuft(sign * (x + 0.62), CLIFF - 0.22);
    }
    for (let z = BASE_BACK + 0.8; z < CLIFF - 1; z += 2.4 + meadow() * 3) {
      tuft(sign * (BASE_HALF + meadow() * 0.6), z);
      tuft(sign * (0.75 + meadow() * 0.48), z - 0.56);
    }
    for (let x = 3; x < BASE_HALF; x += 2 + meadow() * 3) {
      tuft(sign * x, BASE_BACK - YARD_DEPTH - 0.6 - meadow());
      if (Math.abs(x - YARD_X) > 20) tuft(sign * x, YARD_Z + (meadow() - 0.5) * 6);
    }
  }
  return new Float32Array(data);
}
