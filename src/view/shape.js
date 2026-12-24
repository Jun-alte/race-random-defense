// 로우폴리 모델을 조립하는 도구. 모델 파일을 내려받지 않고 코드로 만든다.
// 앞은 +z, 위는 +y이고 발바닥은 y = 0이다.

// 움직이는 부분의 번호. 움직임은 look.js의 JOINT_GLSL에 있다.
export const STILL = 0;
export const LEG_L = 1; // 걸을 때 앞뒤로 흔들린다
export const LEG_R = 2;
export const ARM = 3; // 근접 공격을 할 때 뒤에서 앞으로 내려친다
export const WING_L = 4; // 날갯짓 (왼쪽은 -x)
export const WING_R = 5;
export const ROTOR = 6; // 세로축으로 계속 돈다 (프로펠러, 누운 톱니)
export const WHEEL = 7; // 걸은 만큼 굴러간다
export const RECOIL = 8; // 쏠 때 뒤로 밀린다
export const SAW = 9; // 가로축(x)으로 계속 돈다 (톱날)
export const SPIN = 10; // 세로축으로 천천히 돈다 (탑의 큰 톱니와 떠 있는 수정)

export const VERTEX_FLOATS = 14; // 위치 3, 법선 3, 색 3, 칠 1, 회전축 3, 관절 1

// 늘 같은 순서로 0~1을 내놓는 난수. 지형과 장식과 잔해가 볼 때마다 같은 모양이 되게 한다.
export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

// 점을 x축, y축, z축 순서로 돌린다. x축으로 90도 돌리면 위(+y)가 앞(+z)을 향한다.
function turnPoint([x, y, z], [ax, ay, az]) {
  const degree = Math.PI / 180;
  let s = Math.sin(ax * degree);
  let c = Math.cos(ax * degree);
  [y, z] = [y * c - z * s, y * s + z * c];
  s = Math.sin(ay * degree);
  c = Math.cos(ay * degree);
  [x, z] = [x * c + z * s, z * c - x * s];
  s = Math.sin(az * degree);
  c = Math.cos(az * degree);
  [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
}

export class Shape {
  constructor() {
    this.vertices = [];
    this.indices = [];
    this.bind(STILL);
  }

  // 이 뒤에 붙이는 조각은 joint를 따라 움직인다. (x, y, z)는 회전축이 지나는 점이다.
  bind(joint, x = 0, y = 0, z = 0) {
    this.joint = [x, y, z, joint];
    return this;
  }

  box(x, y, z, w, h, d, color, options) {
    return this.prism(4, x, y, z, w, h, d, color, options);
  }

  // 각기둥. (x, y, z)는 밑면의 가운데, w·h·d는 가로·높이·앞뒤 길이, color는 0xRRGGBB다.
  // top: 밑면에 견준 윗면의 크기 (0이면 뿔)
  // turn: 밑면 가운데를 축으로 돌리는 각도 [x, y, z] (도)
  // team: 진영 색을 입히는 정도 0~1, glow: 빛을 받지 않고 스스로 빛난다
  // base: 밑면도 그린다. 똑바로 선 조각은 밑면이 보이지 않아서 기본값은 돌려 놓은 조각만이다.
  prism(sides, x, y, z, w, h, d, color, { top = 1, turn = null, team = 0, glow = false, base = turn !== null } = {}) {
    const paint = glow ? 2 : team;
    const reach = 0.5 / Math.cos(Math.PI / sides);
    const at = (px, py, pz) => {
      const p = turn ? turnPoint([px, py, pz], turn) : [px, py, pz];
      return [p[0] + x, p[1] + y, p[2] + z];
    };
    const low = [];
    const high = [];
    for (let k = 0; k < sides; k++) {
      const a = ((k + 0.5) / sides) * 2 * Math.PI;
      const px = Math.sin(a) * reach * w;
      const pz = Math.cos(a) * reach * d;
      low.push(at(px, 0, pz));
      high.push(at(px * top, h, pz * top));
    }
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      this.face(top > 0 ? [low[k], low[n], high[n], high[k]] : [low[k], low[n], high[k]], color, paint);
    }
    if (top > 0) this.face(high, color, paint);
    if (base) this.face(low.reverse(), color, paint);
    return this;
  }

  // 볼록한 면 하나. 바깥에서 볼 때 시계 반대 방향으로 점을 넣는다.
  face(points, color, paint = 0) {
    const [a, b, c] = points;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const size = Math.hypot(...n) || 1;
    const rgb = [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
    const first = this.vertices.length / VERTEX_FLOATS;
    for (const p of points) {
      this.vertices.push(...p, n[0] / size, n[1] / size, n[2] / size, ...rgb, paint, ...this.joint);
    }
    for (let k = 2; k < points.length; k++) this.indices.push(first, first + k - 1, first + k);
  }

  // draw 안에서 붙인 조각을 한 덩어리로 묶어, (x, y, z)를 축으로 돌린다. turn은 prism의 것과 같다.
  tilt(x, y, z, turn, draw) {
    const { vertices } = this;
    let i = vertices.length;
    draw();
    for (; i < vertices.length; i += VERTEX_FLOATS) {
      const p = turnPoint([vertices[i] - x, vertices[i + 1] - y, vertices[i + 2] - z], turn);
      vertices.splice(i, 6, p[0] + x, p[1] + y, p[2] + z, ...turnPoint(vertices.slice(i + 3, i + 6), turn));
    }
    return this;
  }

  finish() {
    let width = 0;
    let height = 0;
    let depth = 0;
    for (let i = 0; i < this.vertices.length; i += VERTEX_FLOATS) {
      width = Math.max(width, 2 * Math.abs(this.vertices[i]));
      height = Math.max(height, this.vertices[i + 1]);
      depth = Math.max(depth, 2 * Math.abs(this.vertices[i + 2]));
    }
    return {
      vertices: new Float32Array(this.vertices),
      indices: new Uint16Array(this.indices),
      width, height, depth,
    };
  }
}

// 두 발로 걷는 유닛의 기본 몸. 키는 2쯤이다. 오른팔은 grip으로 따로 붙인다.
export function person(s, { skin, cloth, legs = skin, arms = skin, wide = 1, head = 0.56, team = 1, leftArm = true }) {
  s.bind(LEG_L, 0, 0.72, 0).box(-0.2 * wide, 0, 0, 0.26 * wide, 0.74, 0.32 * wide, legs);
  s.bind(LEG_R, 0, 0.72, 0).box(0.2 * wide, 0, 0, 0.26 * wide, 0.74, 0.32 * wide, legs);
  s.bind(STILL).box(0, 0.66, 0, 0.72 * wide, 0.7, 0.46 * wide, cloth, { top: 1.15, team });
  if (leftArm) s.box(-0.52 * wide, 0.7, 0.05, 0.22 * wide, 0.62, 0.26 * wide, arms);
  if (head) s.box(0, 1.35, 0.04, head, head * 0.95, head, skin);
  return s;
}

// 휘두르는 오른팔. 이 뒤에 붙이는 무기는 팔을 따라 움직인다. 손은 (0.54 * wide, 0.8, 0.1) 근처다.
export function grip(s, { arms, wide = 1 }) {
  return s.bind(ARM, 0.52 * wide, 1.3, 0).box(0.52 * wide, 0.7, 0.05, 0.22 * wide, 0.62, 0.26 * wide, arms, { base: true });
}

export function eyes(s, y, z, color, { gap = 0.14, size = 0.13, glow = false } = {}) {
  s.box(-gap, y, z, size, size, 0.06, color, { glow });
  return s.box(gap, y, z, size, size, 0.06, color, { glow });
}
