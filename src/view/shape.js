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

const BOW_LIMB = 11;
const BOW_STRING = 12;
const BOW_ARM = 13;
const BOW_HAND = 14;
const BOW_ARROW = 15;
export const SPEAR = 16; // 창과 쥔 손을 앞으로 곧게 찌른다
export const SPEAR_ARM = 17; // 어깨를 고정하고 손까지 뻗는 팔

export const BITE_HEAD = 18;
export const BITE_JAW = 19;
export const BITE_GRAB = 20;

export const MINER_BODY = 21;
export const MINER_GRIP = 22;
export const MINER_SAW = 23;
export const MINER_DRILL = 24;
export const TWIN_EDGE = 25; // 양손 날을 위아래로 엇갈리며 벤다.
export const TWIN_PISTON = 26; // 기계족의 전완에서 날이 튀어나온다.
export const TWIN_CLAW = 27; // 몸 바깥으로 할퀸다.

export const ROTARY_BARREL = 28; // z축 회전과 발사 반동을 함께 받는 총열
export const AUGER = 29; // 접촉할 때 앞으로 파고드는 드릴

export const THROW_ARM = 30;
export const THROW_SPEAR = 31;
export const SLING = 32;
export const SLING_STONE = 33;
export const SPIT_JAW = 34;
export const GUARDIAN_WING = 35; // 큰 날개를 천천히 펼친다.
export const PENNANT = 37; // 기둥에서 멀수록 바람에 더 크게 휘날린다.
export const GUARDIAN_LIMB = 36; // 팔이나 촉수의 뿌리에서 흔들린다.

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
    if (this.carved && Math.min(w, h, d) >= 0.32 && (options?.top ?? 1) > 0.4) {
      return this.cut(x, y, z, w, h, d, color, options);
    }
    return this.prism(4, x, y, z, w, h, d, color, options);
  }

  // 몸통, 장갑, 갑옷 등은 모서리를 짧게 다듬고 윗면 가장자리에 광선을 받는 경사를 낸다.
  cut(x, y, z, w, h, d, color, { top = 1, turn = null, team = 0, glow = false, base = true } = {}) {
    const bevel = Math.min(w, d, h) * 0.18;
    const octagon = (height, width, depth) => {
      const a = width / 2, b = depth / 2, c = Math.min(bevel, a * 0.6, b * 0.6);
      return [[a-c,height,b],[a,height,b-c],[a,height,c-b],[a-c,height,-b],
        [c-a,height,-b],[-a,height,c-b],[-a,height,b-c],[c-a,height,b]];
    };
    const rings = [octagon(0, w, d)];
    if (top > 0) {
      rings.push(octagon(h - bevel, w * top, d * top));
      const inset = Math.min(bevel * 1.43, Math.min(w, d) * top * 0.64);
      rings.push(octagon(h, w * top - inset, d * top - inset));
    } else rings.push([[0,h,0]]);
    return this.hull(x, y, z, rings, color, turn, glow ? 2 : team, base, false);
  }

  // 머리와 근육, 잎사귀는 어긋난 세 단면을 이어 평면마다 다른 방향을 보게 만든다.
  gem(x, y, z, w, h, d, color, { top = 0.55, sides = 6, turn = null, team = 0, glow = false, base = true } = {}) {
    const ring = (height, scale, twist) => Array.from({ length: sides }, (_, i) => {
      const a = (i + 0.5 + twist) * 2 * Math.PI / sides;
      return [Math.sin(a) * w * scale / 2, height, Math.cos(a) * d * scale / 2];
    });
    const rings = [ring(0, 0.56, 0), ring(h * 0.46, 1, 0.25), top > 0 ? ring(h, top, 0) : [[0,h,0]]];
    return this.hull(x, y, z, rings, color, turn, glow ? 2 : team, base, true);
  }

  hull(x, y, z, rings, color, turn, paint, base, facets) {
    for (const ring of rings) for (let i = 0; i < ring.length; i++) {
      const [dx, dy, dz] = turn ? turnPoint(ring[i], turn) : ring[i];
      ring[i] = [x + dx, y + dy, z + dz];
    }
    for (let k = 1; k < rings.length; k++) {
      const low = rings[k - 1], high = rings[k];
      for (let i = 0; i < low.length; i++) {
        const j = (i + 1) % low.length;
        if (high.length === 1) this.face([low[i],low[j],high[0]], color, paint);
        else if (!facets) this.face([low[i],low[j],high[j],high[i]], color, paint);
        else if (k === 1) {
          this.face([low[i],low[j],high[i]], color, paint);
          this.face([low[j],high[j],high[i]], color, paint);
        } else {
          this.face([low[i],low[j],high[j]], color, paint);
          this.face([low[i],high[j],high[i]], color, paint);
        }
      }
    }
    if (rings.at(-1).length > 2) this.face(rings.at(-1), color, paint);
    if (base) this.face(rings[0].reverse(), color, paint);
    return this;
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

// 활과 시위의 접점은 같은 높이와 깊이를 쓴다. joint.z에 활 반쪽의 높이를 넘긴다.
export function drawnBow(s, { span, wood, arm, hand, trim, shaft, feather, spirit = false }) {
  const x = -0.4, y = 1.16;
  s.bind(STILL).box(x, 0.94, 0.57, 0.21, 0.21, 1.13, arm, { base: true });
  s.box(x, 0.94, 1.12, 0.25, 0.24, 0.24, hand);
  s.bind(BOW_ARM).box(0.43, 0.98, 0.445, 0.2, 0.2, 0.89, arm, { base: true });
  s.bind(BOW_HAND).box(0.08, 1.02, 0.89, 0.89, 0.19, 0.2, arm, { base: true });
  s.box(-0.33, 1.045, 0.89, 0.22, 0.23, 0.21, hand, { base: true });
  for (const d of [-1, 1]) {
    const link = (rise, back, z, start, width) => {
      const angle = Math.atan2(-back, d * rise) * 180 / Math.PI;
      s.box(x, y + d * start, z, width, Math.hypot(rise, back), width, wood, { turn: [angle, 0, 0] });
    };
    s.bind(BOW_LIMB, x, y, span);
    link(span * 0.6, 0.09, 1.2, 0, 0.15);
    link(span * 0.4, 0.22, 1.11, span * 0.6, 0.12);
    s.box(x, y + d * span - 0.07, 0.89, 0.15, 0.14, 0.16, trim, { base: true });
    if (spirit) {
      // 뿔 끝은 활과 함께 휘고 두개골은 발사할 때 화살과 함께 사라진다.
      s.prism(5, x, y + d * span * 0.61, 1.11, 0.32, 0.49, 0.3, shaft,
        { top: 0, turn: [d > 0 ? 51 : 129, 0, 0] });
    }
    s.bind(BOW_STRING, x, y, span).box(x, d < 0 ? y - span : y, 0.89, 0.045, span, 0.045, 0xffefd4);
  }
  s.bind(BOW_ARROW, x, y, 0.89).box(x, y - 0.035, 1.46, 0.07, 0.07, 1.14, shaft, { base: true });
  s.box(x, y - 0.035, 1.03, 0.21, 0.07, 0.21, feather);
  if (spirit) {
    s.gem(x, y - 0.24, 1.94, 0.61, 0.55, 0.57, shaft);
    s.box(x, y - 0.29, 2.08, 0.32, 0.19, 0.25, shaft);
    for (const d of [-1, 1]) {
      s.box(x + d * 0.12, y - 0.05, 2.18, 0.16, 0.15, 0.09, trim, { glow: true });
      s.gem(x + d * 0.16, y + 0.05, 1.91, 0.19, 0.49, 0.18, trim, { top: 0, glow: true, turn: [-56, 0, -d * 22] });
    }
  } else {
    s.prism(4, x, y, 1.98, 0.19, 0.24, 0.16, trim, { top: 0, turn: [90, 0, 0], glow: true });
  }
  s.bind(STILL);
}
