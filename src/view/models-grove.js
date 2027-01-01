import { PLINTH } from './models.js';
import { ARM, LEG_L, LEG_R, RECOIL, ROTOR, STILL, WING_L, WING_R, eyes, grip, person } from './shape.js';

const GROVE_DYE = 0xe6ecdc; // 진영 색을 입힐 바탕. 밝을수록 진영 색이 선명하다.
const GROVE_DYE_DEEP = 0xa4ae9a; // 진영 색의 그늘진 부분

const GROVE_FIRE = 0xff9426;

const GROVE_ICE = 0x8fe4ff;

const GROVE_WIND = 0xd4f8a8;

const GROVE_EARTH = 0x62cf52;
const GROVE_MOSS = 0x7fb14a;
const GROVE_LEAF = 0xa8d95e;
const GROVE_BARK = 0xa57a4f;
const GROVE_BARK_DEEP = 0x7e5a3d;
const GROVE_STONE = 0xbfb8a2;
const GROVE_STONE_DEEP = 0x958e7a;

const GROVE_GOLD = 0xf8cb45;
const GROVE_CREAM = 0xf6ead0;
const GROVE_RUNE = 0xffefb4; // 돌에 새긴 글자와 등불. 네 속성 어느 것으로도 보이지 않는 빛이다
const GROVE_PETAL = 0xff9dbb;
const GROVE_PETAL_PALE = 0xffc6d4;
const GROVE_CAP = 0xf2a45c; // 버섯 갓
const GROVE_DARK = 0x4b3932; // 따뜻한 몸의 눈

// 가운데를 둘러싼 자리 [x, z]. 앞(+z)이 0도이고 turn의 y 각도와 같은 쪽으로 돈다.
const GROVE_AROUND = (degree, radius) => {
  const a = (degree * Math.PI) / 180;
  return [Math.sin(a) * radius, Math.cos(a) * radius];
};

const GROVE_LEGS = (s, gap, w, h, d, color) => {
  s.bind(LEG_L, 0, h, 0).box(-gap, 0, 0.02, w, h + 0.06, d, color);
  s.bind(LEG_R, 0, h, 0).box(gap, 0, 0.02, w, h + 0.06, d, color);
  s.bind(STILL);
};

// 뭉게뭉게 둥근 덩어리. (x, y, z)는 바닥 가운데, size는 지름이다.
export const GROVE_PUFF = (s, x, y, z, size, color, team = 0) => {
  s.prism(6, x, y, z, size * 0.66, size * 0.34, size * 0.66, color, { top: 1.5, team });
  s.prism(6, x, y + size * 0.34, z, size, size * 0.42, size, color, { top: 0.56, team });
};

// 건물 받침대. 카메라가 +z 쪽 위에서 내려다보므로 높은 장식은 동상 뒤쪽(-z)에 둔다.
// 동상이 설 가운데 3×3은 비워 두고, 장식은 가운데에서 1.5~2.15 떨어진 곳에만 둔다.
// 물려받은 속성의 보석이 앞쪽에 뜨므로, 받침대의 장식에는 네 속성의 빛을 쓰지 않는다.
const GROVE_BASE = (s, level) => {
  const top = PLINTH[level];
  s.box(0, 0, 0, 4.3, 0.24, 4.3, GROVE_DYE, { team: 1 });
  s.box(0, 0.24, 0, 3.7, top - 0.4, 3.7, GROVE_STONE_DEEP, { top: 0.95 });
  s.box(0, top - 0.2, 0, 3.64, 0.16, 3.64, GROVE_MOSS, { top: 0.97 }); // 풀
  s.box(0, top - 0.1, 0, 3.02, 0.1, 3.02, GROVE_STONE);

  const front = 1.82;
  for (const d of [-1, 1]) {
    const x = d * front;
    if (level === 0) {
      // 이끼 낀 선돌과 버섯
      s.box(x, 0.2, -front, 0.56, 1.16, 0.44, GROVE_STONE, { top: 0.8, turn: [0, 0, d * -3] });
      s.box(x + d * 0.06, 1.3, -front, 0.54, 0.16, 0.44, GROVE_MOSS, { top: 0.7 });
      s.prism(5, x, 0.2, front, 0.22, 0.3, 0.22, GROVE_CREAM);
      s.prism(6, x, 0.46, front, 0.54, 0.28, 0.54, GROVE_CAP, { top: 0.36 });
    } else if (level === 1) {
      // 빛나는 글자를 새긴 돌기둥
      s.box(x, 0.2, -front, 0.58, 1.8, 0.5, GROVE_STONE, { top: 0.76 });
      s.box(x, 1.96, -front, 0.5, 0.16, 0.46, GROVE_MOSS, { top: 0.7 });
      s.box(x, 0.86, -1.61, 0.16, 0.76, 0.1, GROVE_RUNE, { glow: true });
      s.prism(5, x, 0.2, front, 0.52, 0.4, 0.52, GROVE_STONE, { top: 0.8 });
      s.prism(5, x, 0.58, front, 0.44, 0.12, 0.44, GROVE_MOSS, { top: 0.7 });
    } else if (level === 2) {
      // 금띠를 두른 돌기둥 위의 진영 색 수정
      s.prism(6, x, 0.2, -front, 0.6, 0.6, 0.6, GROVE_STONE, { top: 0.86 });
      s.prism(6, x, 0.76, -front, 0.62, 0.18, 0.62, GROVE_GOLD);
      s.prism(5, x, 0.92, -front, 0.38, 0.7, 0.38, GROVE_DYE_DEEP, { top: 1.5, team: 1 });
      s.prism(5, x, 1.62, -front, 0.57, 0.9, 0.57, GROVE_DYE, { top: 0, team: 1 });
      s.prism(6, x, 0.2, front, 0.52, 0.36, 0.52, GROVE_STONE, { top: 0.86 });
      s.prism(6, x, 0.54, front, 0.46, 0.14, 0.46, GROVE_GOLD, { top: 0.7 });
    } else {
      // 살아 있는 나무로 엮은 문. 들보 위에 꽃이 피었다.
      s.prism(6, x, 0.2, -front, 0.54, 2.4, 0.54, GROVE_BARK, { top: 0.84 });
      s.box(x, 0.24, -front, 0.6, 0.26, 0.6, GROVE_GOLD);
      s.box(x, 1.5, -front, 0.56, 0.18, 0.56, GROVE_GOLD);
      s.prism(6, d * 1.3, 2.6, -front, 1.4, 0.44, 0.62, GROVE_LEAF, { top: 0.62 });
      s.prism(6, d * 1.6, 2.96, -front, 0.56, 0.34, 0.5, GROVE_PETAL, { top: 0.5 });
      s.prism(6, d * 0.98, 3, -front, 0.46, 0.3, 0.44, GROVE_PETAL_PALE, { top: 0.5 });
      s.prism(6, x, 0.2, front, 0.46, 0.36, 0.46, GROVE_GOLD, { top: 1.18 });
      s.prism(5, x, 0.52, front, 0.38, 0.42, 0.38, GROVE_RUNE, { top: 0.3, glow: true });
    }
  }

  if (level < 3) {
    for (let i = 0; i <= level; i++) {
      s.box((i - level / 2) * 0.68, 0.24, 1.96, 0.46, 0.34, 0.36, GROVE_GOLD, { top: 0.6 });
    }
    return;
  }
  s.box(0, 2.44, -front, 3.4, 0.28, 0.4, GROVE_BARK_DEEP); // 들보
  s.prism(6, 0, 2.64, -front, 1.5, 0.5, 0.64, GROVE_DYE, { top: 0.62, team: 1 });
  s.box(0, 0.24, 1.96, 1.7, 0.3, 0.36, GROVE_GOLD); // 왕관
  for (const x of [-0.64, 0, 0.64]) s.prism(4, x, 0.52, 1.96, 0.42, x ? 0.4 : 0.56, 0.34, GROVE_GOLD, { top: 0 });
};

export const GROVE_MODELS = {
  // 새싹병. 짧은 마디 다리, 나뭇잎 망토, 두 개의 떡잎.
  plantUnit0(s) {
    const bark = 0x995331, dark = 0x66351d;
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? LEG_L : LEG_R, 0, 0.69, 0);
      s.cut(0.33 * d, 0, 0.11, 0.36, 0.24, 0.5, bark, { top: 0.66 });
      s.prism(5, 0.32 * d, 0.14, 0.02, 0.21, 0.33, 0.23, dark, { turn: [28, 0, 0] });
      s.prism(5, 0.32 * d, 0.38, 0.18, 0.23, 0.41, 0.25, bark, { turn: [-32, 0, 25 * d] });
    }
    s.bind(STILL);
    s.gem(0, 0.52, 0, 0.71, 0.72, 0.58, dark);
    for (let i = 0; i < 7; i++) {
      const angle = i * 360 / 7;
      s.gem(0, 1.1, -0.04, 0.42, i === 3 || i === 4 ? 0.98 : 0.73, 0.21,
        i % 2 ? 0x84bb14 : 0x569c20, { turn: [131, angle, 0], top: 0.03, sides: 4 });
    }
    for (const d of [-1, 1]) {
      s.gem(0, 0.98, 0.29, 0.35, 0.79, 0.28, 0x39881b, { turn: [-40, 0, -d * 72], top: 0.08 });
      s.gem(0.2 * d, 1.08, -0.12, 0.48, 0.89, 0.25, 0x54a121, { turn: [-125, 0, -38 * d], top: 0.04 });
    }
    s.gem(0, 0.88, 0.44, 0.27, 0.29, 0.21, 0xffcf12);
    s.prism(6, 0, 0.84, 0, 0.56, 0.09, 0.58, GROVE_DYE, { team: 0.9 });
    s.gem(0, 1.1, 0.14, 1.01, 0.86, 0.88, 0xb76d39, { top: 0.64, sides: 7 });
    for (const d of [-1, 1]) {
      s.prism(4, 0.38 * d, 1.39, 0.02, 0.33, 0.33, 0.27, bark, { top: 0, turn: [-22, 0, -d * 59] });
      s.gem(0.22 * d, 1.33, 0.505, 0.29, 0.35, 0.15, dark);
      s.gem(0.22 * d, 1.39, 0.578, 0.18, 0.23, 0.08, 0xffd70a, { glow: true });
    }
    s.gem(-0.26, 1.7, 0.04, 0.24, 0.43, 0.21, 0x81c617, { turn: [16, 0, 33], top: 0.03 });
    s.prism(5, 0, 1.81, 0.01, 0.23, 0.4, 0.22, bark, { top: 0.6, turn: [-18, 0, 13] });
    for (const d of [-1, 1]) {
      s.gem(-0.07, 2.12, -0.08, 0.66, 1.05, 0.75, d < 0 ? 0xa8d812 : 0x90cb15,
        { turn: [d * 10, 0, d < 0 ? 72 : -59], top: 0.04, sides: 5 });
      s.bind(d < 0 ? STILL : ARM, 0.39, 1.07, 0.02);
      s.prism(5, d * 0.3, 1.06, 0, 0.25, 0.48, 0.26, dark, { turn: [31, 0, -119 * d] });
      const palm = d < 0 ? 0.6 : 0.74;
      s.gem(d * 0.69, palm, 0.37, 0.77, 0.67, 0.88, bark, { top: 0.58 });
      for (const a of [-1,0,1]) {
        s.gem(d*0.69+a*0.18, palm+0.24, 0.62, 0.25, a ? 0.42 : 0.55, 0.3, a ? 0x93c712 : 0xffcc19, { top: 0, turn: [66, a*24, 0] });
      }
      s.bind(STILL);
    }
  },

  // 세계수. 가지뿔과 금빛 열매가 달린 수관, 이끼 수염, 뿌리 주먹.
  plantUnit9(s) {
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? LEG_L : LEG_R, 0, 0.61, 0);
      s.cut(d * 0.35, 0, 0, 0.64, 0.71, 0.67, 0x69381f, { top: 0.74 });
      s.gem(d * 0.43, 0, 0.33, 0.61, 0.31, 0.83, 0x934c20);
    }
    s.bind(STILL);
    s.cut(0, 0.39, 0, 1.29, 1.67, 0.98, 0x844326, { top: 1.13 });
    for (const d of [-1, 1]) {
      s.gem(d * 0.29, 1.17, 0.52, 0.37, 0.22, 0.18, 0xffce36, { glow: true });
      s.prism(5, d * 0.04, 1.39, 0.56, 0.25, 0.72, 0.27, 0xb76e31, { top: 0.39, turn: [0, 0, -d * 62] });
      s.prism(5, d * 0.38, 1.66, -0.21, 0.43, 1.32, 0.43, 0x724021, { top: 0.29, turn: [-8, 0, -d * 37] });
      s.gem(d * 0.71, 1.71, -0.14, 1.29, 0.88, 1.36, 0x34874b);
      s.gem(d * 0.83, 2.12, -0.03, 0.99, 0.55, 0.87, 0x79bc2c);
      s.gem(d * 0.8, 1.91, 0.55, 0.27, 0.32, 0.25, GROVE_GOLD);
    }
    for (const d of [-1, 0, 1]) s.gem(d * 0.24, 1.08, 0.51, 0.37, d ? 0.52 : 0.82, 0.32, d ? 0x568728 : 0x83ac32, { turn: [162, 0, d * 13], top: 0.04 });
    s.gem(0, 1.84, -0.14, 1.69, 1.01, 1.46, 0x62a928);
    s.gem(0, 2.38, -0.12, 1.26, 0.53, 1.13, 0xa3cf2a);
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? STILL : ARM, 0.6, 1.34, 0);
      s.gem(d * 0.9, 0.8, 0, 0.8, 0.85, 0.77, 0x9b5826);
      s.cut(d * 1.02, 0.4, 0.33, 0.76, 0.74, 0.86, 0x61351e);
      s.prism(6, d * 1.02, 0.96, 0.25, 0.82, 0.2, 0.81, GROVE_DYE, { team: 0.78, base: true });
      s.gem(d * 1.13, 1.12, 0.2, 0.34, 0.61, 0.28, 0x87b52b, { top: 0.06, turn: [12, 0, -d * 36] });
    }
  },

  plant0: (s) => GROVE_BASE(s, 0),
  plant1: (s) => GROVE_BASE(s, 1),
  plant2: (s) => GROVE_BASE(s, 2),
  plant3: (s) => GROVE_BASE(s, 3),

  mushroom(s) {
    for (const [x, z, size] of [[0, -0.1, 1], [0.64, 0.3, 0.6], [-0.56, 0.36, 0.46]]) {
      s.prism(6, x, 0, z, 0.4 * size, 0.72 * size, 0.4 * size, GROVE_CREAM, { top: 0.8 });
      s.prism(7, x, 0.6 * size, z, 1.2 * size, 0.5 * size, 1.2 * size, GROVE_CAP, { top: 0.42 });
    }
    for (const a of [20, 110, 200, 290]) {
      const [x, z] = GROVE_AROUND(a, 0.41);
      s.prism(5, x, 0.82, z - 0.1, 0.24, 0.09, 0.24, GROVE_CREAM, { turn: [55, a, 0] });
    }
  },

  flower(s) {
    for (const [x, z, h, color] of [[-0.3, 0.04, 0.9, GROVE_PETAL], [0.36, 0.26, 0.62, GROVE_CREAM], [0.2, -0.4, 0.74, 0xffc05c]]) {
      s.box(x, 0, z, 0.1, h, 0.1, GROVE_MOSS);
      for (const a of [0, 60, 120]) s.box(x, h - 0.04, z, 0.62, 0.1, 0.2, color, { turn: [0, a, 8] });
      s.prism(5, x, h + 0.02, z, 0.24, 0.14, 0.24, GROVE_GOLD, { top: 0.7 });
    }
    for (const a of [30, 110, 200, 290]) {
      const [x, z] = GROVE_AROUND(a, 0.12);
      s.prism(4, x, 0.05, z, 0.24, 0.62, 0.12, GROVE_LEAF, { top: 0, turn: [48, a, 0] });
    }
  },

  // 꽃나무. 언덕 가장자리에 서서 숲과 식물족의 땅을 나눈다.
  blossom(s) {
    s.prism(6, 0, 0, 0, 0.62, 0.3, 0.62, GROVE_BARK_DEEP, { top: 0.7 });
    s.prism(6, 0, 0.2, 0, 0.44, 1.7, 0.44, GROVE_BARK, { top: 0.7 });
    s.prism(5, 0.08, 1.2, 0.04, 0.26, 1.1, 0.26, GROVE_BARK, { top: 0.6, turn: [6, 0, -42] });
    GROVE_PUFF(s, -0.3, 1.6, -0.1, 1.9, GROVE_PETAL);
    GROVE_PUFF(s, 0.86, 1.75, 0.14, 1.3, GROVE_PETAL_PALE);
    GROVE_PUFF(s, -0.1, 2.55, -0.16, 1.3, GROVE_PETAL_PALE);
    for (const [x, z] of [[0.9, 0.7], [-0.8, 0.8], [0.3, 1.1]]) s.prism(5, x, 0, z, 0.24, 0.06, 0.24, GROVE_PETAL_PALE); // 떨어진 꽃잎
  },

};
