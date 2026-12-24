// 정령족 모델. 불, 얼음, 바람, 땅의 네 속성이 있고 속성마다 빛 색이 다르다.
// 위에서 작게 내려다봐도 구별되도록 덩어리를 굵게 하고, 위에서 보이는 돌판, 잎, 결정에 진영 색을 넓게 입힌다.

import { PLINTH } from './models.js';
import { ARM, LEG_L, LEG_R, RECOIL, ROTOR, STILL, WING_L, WING_R, eyes, grip, person } from './shape.js';

const SPIRIT_DYE = 0xe6ecdc; // 진영 색을 입힐 바탕. 밝을수록 진영 색이 선명하다.
const SPIRIT_DYE_DEEP = 0xa4ae9a; // 진영 색의 그늘진 부분

const SPIRIT_FIRE = 0xff9426;
const SPIRIT_FIRE_HOT = 0xffd84e;
const SPIRIT_FIRE_DEEP = 0xf8762a; // 이보다 붉으면 빨강 진영과 헷갈린다
const SPIRIT_CINDER = 0x836458; // 식은 용암 바위
const SPIRIT_PLUME = 0xffa63e; // 불사조의 깃

const SPIRIT_ICE = 0x8fe4ff;
const SPIRIT_ICE_PALE = 0xbfeaff;
const SPIRIT_ICE_DEEP = 0x62b4e4;
const SPIRIT_ICE_VIVID = 0x56cdf8; // 얼음 보석. 밝은 받침대 앞에 작게 떠 있어서 몸의 얼음보다 진하다
const SPIRIT_ICE_BLUE = 0x2f9ce4;
const SPIRIT_SNOW = 0xecf6fb;

const SPIRIT_WIND = 0xd4f8a8;
const SPIRIT_WIND_DEEP = 0xa9d683;
const SPIRIT_CLOUD = 0xf0f6ea;
const SPIRIT_BOLT = 0xf2ff8c;

const SPIRIT_EARTH = 0x62cf52;
const SPIRIT_MOSS = 0x7fb14a;
const SPIRIT_LEAF = 0xa8d95e;
const SPIRIT_BARK = 0xa57a4f;
const SPIRIT_BARK_DEEP = 0x7e5a3d;
const SPIRIT_STONE = 0xbfb8a2;
const SPIRIT_STONE_DEEP = 0x958e7a;

const SPIRIT_GOLD = 0xf8cb45;
const SPIRIT_CREAM = 0xf6ead0;
const SPIRIT_RUNE = 0xffefb4; // 돌에 새긴 글자와 등불. 네 속성 어느 것으로도 보이지 않는 빛이다
const SPIRIT_PETAL = 0xff9dbb;
const SPIRIT_PETAL_PALE = 0xffc6d4;
const SPIRIT_CAP = 0xf2a45c; // 버섯 갓
const SPIRIT_DARK = 0x4b3932; // 따뜻한 몸의 눈
const SPIRIT_NAVY = 0x33506e; // 차가운 몸의 눈

// 가운데를 둘러싼 자리 [x, z]. 앞(+z)이 0도이고 turn의 y 각도와 같은 쪽으로 돈다.
const SPIRIT_AROUND = (degree, radius) => {
  const a = (degree * Math.PI) / 180;
  return [Math.sin(a) * radius, Math.cos(a) * radius];
};

const SPIRIT_LEGS = (s, gap, w, h, d, color) => {
  s.bind(LEG_L, 0, h, 0).box(-gap, 0, 0.02, w, h + 0.06, d, color);
  s.bind(LEG_R, 0, h, 0).box(gap, 0, 0.02, w, h + 0.06, d, color);
  s.bind(STILL);
};

// 뭉게뭉게 둥근 덩어리. (x, y, z)는 바닥 가운데, size는 지름이다.
const SPIRIT_PUFF = (s, x, y, z, size, color, team = 0) => {
  s.prism(6, x, y, z, size * 0.66, size * 0.34, size * 0.66, color, { top: 1.5, team });
  s.prism(6, x, y + size * 0.34, z, size, size * 0.42, size, color, { top: 0.56, team });
};

// 똑바로 선 결정. 아래가 조금 좁고 위가 뾰족하다.
const SPIRIT_GEM = (s, x, y, z, w, h, low, high) => {
  s.prism(5, x, y, z, w * 0.7, h * 0.55, w * 0.7, low, { top: 1.42, glow: true });
  s.prism(5, x, y + h * 0.55, z, w, h * 0.45, w, high, { top: 0, glow: true });
};

// 건물 받침대. 카메라가 +z 쪽 위에서 내려다보므로 높은 장식은 동상 뒤쪽(-z)에 둔다.
// 동상이 설 가운데 3×3은 비워 두고, 장식은 가운데에서 1.5~2.15 떨어진 곳에만 둔다.
// 물려받은 속성의 보석이 앞쪽에 뜨므로, 받침대의 장식에는 네 속성의 빛을 쓰지 않는다.
const SPIRIT_BASE = (s, level) => {
  const top = PLINTH[level];
  s.box(0, 0, 0, 4.3, 0.24, 4.3, SPIRIT_DYE, { team: 1 });
  s.box(0, 0.24, 0, 3.7, top - 0.4, 3.7, SPIRIT_STONE_DEEP, { top: 0.95 });
  s.box(0, top - 0.2, 0, 3.64, 0.16, 3.64, SPIRIT_MOSS, { top: 0.97 }); // 풀
  s.box(0, top - 0.1, 0, 3.02, 0.1, 3.02, SPIRIT_STONE);

  const front = 1.82;
  for (const d of [-1, 1]) {
    const x = d * front;
    if (level === 0) {
      // 이끼 낀 선돌과 버섯
      s.box(x, 0.2, -front, 0.56, 1.16, 0.44, SPIRIT_STONE, { top: 0.8, turn: [0, 0, d * -3] });
      s.box(x + d * 0.06, 1.3, -front, 0.54, 0.16, 0.44, SPIRIT_MOSS, { top: 0.7 });
      s.prism(5, x, 0.2, front, 0.22, 0.3, 0.22, SPIRIT_CREAM);
      s.prism(6, x, 0.46, front, 0.54, 0.28, 0.54, SPIRIT_CAP, { top: 0.36 });
    } else if (level === 1) {
      // 빛나는 글자를 새긴 돌기둥
      s.box(x, 0.2, -front, 0.58, 1.8, 0.5, SPIRIT_STONE, { top: 0.76 });
      s.box(x, 1.96, -front, 0.5, 0.16, 0.46, SPIRIT_MOSS, { top: 0.7 });
      s.box(x, 0.86, -1.61, 0.16, 0.76, 0.1, SPIRIT_RUNE, { glow: true });
      s.prism(5, x, 0.2, front, 0.52, 0.4, 0.52, SPIRIT_STONE, { top: 0.8 });
      s.prism(5, x, 0.58, front, 0.44, 0.12, 0.44, SPIRIT_MOSS, { top: 0.7 });
    } else if (level === 2) {
      // 금띠를 두른 돌기둥 위의 진영 색 수정
      s.prism(6, x, 0.2, -front, 0.6, 0.6, 0.6, SPIRIT_STONE, { top: 0.86 });
      s.prism(6, x, 0.76, -front, 0.62, 0.18, 0.62, SPIRIT_GOLD);
      s.prism(5, x, 0.92, -front, 0.38, 0.7, 0.38, SPIRIT_DYE_DEEP, { top: 1.5, team: 1 });
      s.prism(5, x, 1.62, -front, 0.57, 0.9, 0.57, SPIRIT_DYE, { top: 0, team: 1 });
      s.prism(6, x, 0.2, front, 0.52, 0.36, 0.52, SPIRIT_STONE, { top: 0.86 });
      s.prism(6, x, 0.54, front, 0.46, 0.14, 0.46, SPIRIT_GOLD, { top: 0.7 });
    } else {
      // 살아 있는 나무로 엮은 문. 들보 위에 꽃이 피었다.
      s.prism(6, x, 0.2, -front, 0.54, 2.4, 0.54, SPIRIT_BARK, { top: 0.84 });
      s.box(x, 0.24, -front, 0.6, 0.26, 0.6, SPIRIT_GOLD);
      s.box(x, 1.5, -front, 0.56, 0.18, 0.56, SPIRIT_GOLD);
      s.prism(6, d * 1.3, 2.6, -front, 1.4, 0.44, 0.62, SPIRIT_LEAF, { top: 0.62 });
      s.prism(6, d * 1.6, 2.96, -front, 0.56, 0.34, 0.5, SPIRIT_PETAL, { top: 0.5 });
      s.prism(6, d * 0.98, 3, -front, 0.46, 0.3, 0.44, SPIRIT_PETAL_PALE, { top: 0.5 });
      s.prism(6, x, 0.2, front, 0.46, 0.36, 0.46, SPIRIT_GOLD, { top: 1.18 });
      s.prism(5, x, 0.52, front, 0.38, 0.42, 0.38, SPIRIT_RUNE, { top: 0.3, glow: true });
    }
  }

  if (level < 3) {
    for (let i = 0; i <= level; i++) {
      s.box((i - level / 2) * 0.68, 0.24, 1.96, 0.46, 0.34, 0.36, SPIRIT_GOLD, { top: 0.6 });
    }
    return;
  }
  s.box(0, 2.44, -front, 3.4, 0.28, 0.4, SPIRIT_BARK_DEEP); // 들보
  s.prism(6, 0, 2.64, -front, 1.5, 0.5, 0.64, SPIRIT_DYE, { top: 0.62, team: 1 });
  s.box(0, 0.24, 1.96, 1.7, 0.3, 0.36, SPIRIT_GOLD); // 왕관
  for (const x of [-0.64, 0, 0.64]) s.prism(4, x, 0.52, 1.96, 0.42, x ? 0.4 : 0.56, 0.34, SPIRIT_GOLD, { top: 0 });
};

export const SPIRIT_MODELS = {
  // 불씨: 돌그릇에 담긴 작은 불꽃. 팔다리가 짧다.
  ember(s) {
    SPIRIT_LEGS(s, 0.24, 0.3, 0.3, 0.36, SPIRIT_CINDER);
    s.prism(8, 0, 0.22, 0, 0.84, 0.42, 0.84, SPIRIT_DYE_DEEP, { top: 1.55, team: 1 });
    s.prism(8, 0, 0.6, 0, 1.42, 0.2, 1.42, SPIRIT_DYE, { top: 0.9, team: 1 });
    s.prism(7, 0, 0.72, 0, 0.78, 0.4, 0.78, SPIRIT_FIRE_HOT, { top: 0.97, glow: true });
    s.prism(7, 0, 1.1, 0, 0.8, 0.4, 0.8, SPIRIT_FIRE, { top: 0.56, glow: true });
    s.prism(5, 0, 1.42, -0.04, 0.46, 0.54, 0.46, SPIRIT_FIRE_DEEP, { top: 0, turn: [-12, 0, 10], glow: true });
    eyes(s, 0.9, 0.4, SPIRIT_DARK, { gap: 0.16, size: 0.17 });
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.28, 1.18, -0.08, 0.3, 0.46, 0.3, SPIRIT_FIRE_HOT, { top: 0, turn: [-8, 0, d * -20], glow: true });
      if (d > 0) s.bind(ARM, 0.64, 0.64, 0);
      s.box(d * 0.7, 0.38, 0.2, 0.24, 0.24, 0.5, SPIRIT_CINDER, { base: true });
      s.prism(6, d * 0.7, 0.36, 0.52, 0.36, 0.34, 0.36, SPIRIT_FIRE, { top: 0.5, glow: true, base: true });
    }
  },

  // 눈송이: 눈송이 모양 갓을 쓰고 고드름을 쏜다
  frostling(s) {
    SPIRIT_LEGS(s, 0.2, 0.28, 0.36, 0.34, SPIRIT_ICE_DEEP);
    s.prism(7, 0, 0.3, 0, 0.7, 0.36, 0.66, SPIRIT_SNOW, { top: 1.22 });
    s.prism(7, 0, 0.6, 0, 0.98, 0.36, 0.92, SPIRIT_DYE, { top: 0.7, team: 1 }); // 목도리
    s.prism(7, 0, 0.92, 0.04, 0.72, 0.5, 0.7, SPIRIT_SNOW, { top: 0.9 });
    eyes(s, 1.06, 0.385, SPIRIT_NAVY, { gap: 0.15, size: 0.16 });
    // 위에서 봐도 눈이 보이도록 갓을 뒤로 물려 씌운다
    for (const a of [0, 60, 120]) {
      s.box(0, 1.42, -0.12, 1.44, 0.13, 0.28, SPIRIT_DYE, { turn: [0, a, -6], team: 1 });
      s.box(0, 1.44, -0.12, 0.92, 0.14, 0.2, SPIRIT_ICE, { turn: [0, a + 30, -6], glow: true });
    }
    s.prism(6, 0, 1.34, -0.12, 0.46, 0.5, 0.46, SPIRIT_ICE, { top: 0.3, glow: true });
    s.box(-0.46, 0.6, 0.2, 0.2, 0.2, 0.46, SPIRIT_SNOW);
    s.bind(RECOIL).box(0.46, 0.6, 0.22, 0.22, 0.22, 0.5, SPIRIT_SNOW);
    s.prism(5, 0.46, 0.71, 0.36, 0.3, 0.96, 0.3, SPIRIT_ICE, { top: 0, turn: [90, 0, 0], glow: true }); // 고드름
  },

  // 돌멩이: 등딱지처럼 돌판을 얹은 땅딸막한 바위
  pebble(s) {
    SPIRIT_LEGS(s, 0.28, 0.36, 0.22, 0.42, SPIRIT_STONE_DEEP);
    s.prism(7, 0, 0.16, 0, 0.94, 0.46, 0.88, SPIRIT_STONE, { top: 1.13 });
    s.prism(7, 0, 0.6, -0.03, 1.2, 0.4, 1.12, SPIRIT_DYE, { top: 0.66, team: 1 });
    s.prism(5, -0.18, 0.88, -0.16, 0.5, 0.36, 0.46, SPIRIT_STONE, { top: 0.6, turn: [-10, 0, 12] }); // 등에 솟은 바위
    s.prism(5, 0.2, 0.9, 0.02, 0.44, 0.18, 0.42, SPIRIT_MOSS, { top: 0.7 });
    eyes(s, 0.37, 0.485, SPIRIT_EARTH, { gap: 0.17, size: 0.15, glow: true });
    for (const d of [-1, 1]) {
      if (d > 0) s.bind(ARM, 0.6, 0.68, 0);
      s.prism(6, d * 0.64, 0.48, 0, 0.42, 0.28, 0.48, SPIRIT_DYE_DEEP, { top: 0.7, team: 1, base: true });
      s.prism(6, d * 0.72, 0.1, 0.14, 0.44, 0.44, 0.48, SPIRIT_STONE_DEEP, { top: 0.86, base: true });
    }
  },

  // 산들바람: 나뭇잎 날개 네 장과 소용돌이 꼬리
  breeze(s) {
    s.prism(6, 0, 0.04, -0.3, 0.12, 0.36, 0.12, SPIRIT_WIND, { top: 2.4, turn: [35, 0, 0], glow: true });
    s.prism(6, 0, 0.27, -0.08, 0.28, 0.28, 0.28, SPIRIT_WIND_DEEP, { top: 1.5 });
    s.prism(6, 0, 0.5, -0.02, 0.5, 0.24, 0.46, SPIRIT_DYE, { top: 0.8, team: 1 });
    s.prism(7, 0, 0.7, 0.06, 0.44, 0.36, 0.44, SPIRIT_WIND, { top: 0.86, glow: true });
    eyes(s, 0.81, 0.275, SPIRIT_DARK, { gap: 0.1, size: 0.12 });
    s.prism(5, 0, 1.02, 0, 0.36, 0.42, 0.36, SPIRIT_WIND_DEEP, { top: 0, turn: [-46, 0, 0] }); // 바람에 날리는 머리
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? WING_L : WING_R, d * 0.16, 0.6, 0);
      s.prism(6, d * 0.7, 0.585, 0.18, 0.94, 0.08, 0.56, SPIRIT_DYE, { turn: [0, d * -16, 0], team: 1 });
      s.prism(6, d * 0.52, 0.55, -0.32, 0.68, 0.08, 0.42, SPIRIT_WIND, { turn: [0, d * 34, 0] });
      s.box(d * 0.68, 0.62, 0.175, 0.82, 0.07, 0.08, SPIRIT_WIND, { turn: [0, d * -16, 0], glow: true });
      s.bind(ROTOR, 0, 0, -0.08).box(d * 0.2, 0.28, -0.08 + d * 0.14, 0.11, 0.07, 0.5, SPIRIT_WIND, { glow: true }); // 맴도는 바람
    }
  },

  // 불꽃 정령: 머리 위의 큰 불꽃과 두 손의 불덩이
  flameling(s) {
    SPIRIT_LEGS(s, 0.22, 0.3, 0.46, 0.36, SPIRIT_CINDER);
    s.prism(7, 0, 0.36, 0, 1.14, 0.6, 1.04, SPIRIT_DYE_DEEP, { top: 0.58, team: 1 });
    s.prism(7, 0, 0.9, 0, 0.62, 0.28, 0.54, SPIRIT_FIRE, { glow: true });
    s.prism(7, 0, 1.1, 0, 1.4, 0.32, 1.14, SPIRIT_DYE, { top: 0.54, team: 1 }); // 어깨 돌판
    s.prism(7, 0, 1.36, 0.04, 0.54, 0.36, 0.52, SPIRIT_FIRE_HOT, { top: 1.14, glow: true });
    eyes(s, 1.47, 0.325, SPIRIT_DARK, { gap: 0.14, size: 0.15 });
    s.prism(7, 0, 1.7, 0, 0.74, 0.42, 0.72, SPIRIT_FIRE, { top: 0.6, glow: true });
    s.prism(5, 0, 2.06, -0.04, 0.48, 0.58, 0.48, SPIRIT_FIRE_DEEP, { top: 0, turn: [-12, 0, 0], glow: true });
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.28, 1.76, -0.06, 0.32, 0.56, 0.32, SPIRIT_FIRE_HOT, { top: 0, turn: [-8, 0, d * -26], glow: true });
      if (d > 0) s.bind(ARM, 0.58, 1.2, 0);
      s.box(d * 0.6, 0.92, 0.28, 0.28, 0.26, 0.7, SPIRIT_DYE_DEEP, { team: 1, base: true }); // 소매
      s.prism(6, d * 0.62, 0.84, 0.74, 0.28, 0.2, 0.28, SPIRIT_FIRE_HOT, { top: 1.74, glow: true, base: true });
      s.prism(6, d * 0.62, 1.02, 0.74, 0.486, 0.48, 0.486, SPIRIT_FIRE, { top: 0, glow: true });
    }
  },

  // 서리 늑대: 등에 고드름이 돋은 네발짐승. 물 때 머리를 내민다.
  icewolf(s) {
    for (const [joint, x, z] of [[LEG_L, -0.27, 0.42], [LEG_R, 0.27, 0.42], [LEG_R, -0.27, -0.56], [LEG_L, 0.27, -0.56]]) {
      s.bind(joint, 0, 0.6, z).box(x, 0, z, 0.26, 0.66, 0.3, SPIRIT_SNOW);
    }
    s.bind(STILL).box(0, 0.46, -0.1, 0.7, 0.5, 1.36, SPIRIT_SNOW, { top: 0.9 });
    s.box(0, 0.42, 0.3, 0.84, 0.58, 0.6, SPIRIT_ICE_PALE, { top: 0.9 }); // 가슴털
    s.box(0, 0.68, -0.16, 1.04, 0.4, 1.16, SPIRIT_DYE, { top: 0.74, team: 1 }); // 등 덮개
    for (const [z, h] of [[0.2, 0.5], [-0.14, 0.68], [-0.48, 0.52]]) {
      s.prism(4, 0, 1.02, z, 0.3, h, 0.3, SPIRIT_ICE, { top: 0, turn: [-26, 0, 0], glow: true });
    }
    s.box(0, 0.8, -0.68, 0.28, 0.46, 0.28, SPIRIT_SNOW, { top: 1.25, turn: [-78, 0, 0] }); // 꼬리
    s.prism(4, 0, 0.89, -1.1, 0.36, 0.38, 0.36, SPIRIT_ICE, { top: 0, turn: [-82, 0, 0], glow: true });

    s.bind(RECOIL).box(0, 0.74, 0.34, 0.68, 0.56, 0.56, SPIRIT_DYE, { top: 0.88, turn: [42, 0, 0], team: 1 }); // 목
    s.box(0, 0.98, 0.84, 0.6, 0.46, 0.52, SPIRIT_SNOW, { top: 0.9 });
    s.box(0, 1.38, 0.84, 0.48, 0.12, 0.47, SPIRIT_DYE, { top: 0.8, team: 1 }); // 이마 돌판
    s.box(0, 1, 1.2, 0.34, 0.26, 0.36, SPIRIT_SNOW, { top: 0.88 });
    s.box(0, 1.18, 1.36, 0.16, 0.1, 0.08, SPIRIT_NAVY); // 코
    eyes(s, 1.2, 1.09, SPIRIT_NAVY, { gap: 0.18, size: 0.14 });
    for (const d of [-1, 1]) s.prism(4, d * 0.22, 1.4, 0.72, 0.22, 0.38, 0.18, SPIRIT_ICE_DEEP, { top: 0, turn: [-10, 0, d * -12] }); // 귀
  },

  // 묘목 전사: 머리에 큰 떡잎 두 장, 앞에 나뭇잎 방패, 손에 가지 방망이
  treeling(s) {
    SPIRIT_LEGS(s, 0.22, 0.34, 0.4, 0.4, SPIRIT_BARK_DEEP);
    s.prism(6, 0, 0.36, 0, 0.86, 1.1, 0.8, SPIRIT_BARK, { top: 0.86 });
    s.prism(6, 0, 1.42, 0, 0.82, 0.12, 0.76, SPIRIT_CREAM, { top: 0.92 }); // 나무 단면
    eyes(s, 1.06, 0.37, SPIRIT_EARTH, { gap: 0.16, size: 0.17, glow: true });
    // 방망이를 치켜들어도 닿지 않게 떡잎을 높이 단다
    s.prism(5, 0, 1.5, 0, 0.18, 0.5, 0.18, SPIRIT_LEAF);
    s.prism(6, -0.55, 2.1, 0.06, 1.04, 0.1, 0.76, SPIRIT_DYE, { turn: [0, 8, -18], team: 1 });
    s.prism(6, 0.5, 2.12, -0.06, 0.92, 0.1, 0.66, SPIRIT_DYE, { turn: [0, 8, 18], team: 1 });
    s.box(-0.46, 0.66, 0.3, 0.24, 0.26, 0.66, SPIRIT_BARK);
    s.prism(6, -0.4, 0.74, 0.58, 1.24, 0.16, 0.94, SPIRIT_DYE_DEEP, { top: 0.84, turn: [90, 0, 90], team: 1 }); // 나뭇잎 방패
    s.box(-0.4, 0.3, 0.72, 0.1, 0.9, 0.08, SPIRIT_LEAF);
    s.bind(ARM, 0.46, 1.14, 0).box(0.5, 0.56, 0.06, 0.24, 0.64, 0.28, SPIRIT_BARK, { base: true });
    s.prism(5, 0.52, 0.58, 0.14, 0.2, 1, 0.2, SPIRIT_BARK_DEEP, { top: 2, turn: [50, 0, 0] });
    s.prism(4, 0.52, 1.02, 0.68, 0.26, 0.4, 0.14, SPIRIT_LEAF, { top: 0, turn: [-10, 0, -34] });
  },

  // 용암 거인: 갈라진 바위 사이로 용암 빛이 새고, 등에 작은 화산이 있다
  lavagolem(s) {
    SPIRIT_LEGS(s, 0.34, 0.46, 0.48, 0.54, SPIRIT_CINDER);
    s.box(0, 0.5, 0, 1, 0.94, 0.66, SPIRIT_FIRE, { top: 1.16, glow: true }); // 속에 찬 용암
    s.box(0, 1.26, 0.5, 0.5, 0.38, 0.46, SPIRIT_CINDER, { top: 0.86 });
    eyes(s, 1.38, 0.72, SPIRIT_FIRE_HOT, { gap: 0.13, size: 0.14, glow: true });
    s.prism(6, 0, 1.3, -0.3, 0.72, 0.52, 0.64, SPIRIT_CINDER, { top: 0.66 });
    s.prism(6, 0, 1.78, -0.3, 0.4, 0.08, 0.36, SPIRIT_FIRE_HOT, { glow: true });
    s.prism(5, 0, 1.84, -0.3, 0.3, 0.44, 0.3, SPIRIT_FIRE, { top: 0, glow: true });
    for (const d of [-1, 1]) {
      s.bind(STILL).box(d * 0.38, 0.4, 0, 0.6, 0.36, 0.84, SPIRIT_CINDER);
      s.box(d * 0.46, 0.92, 0.02, 0.74, 0.4, 0.94, SPIRIT_CINDER, { top: 1.06 });
      s.box(d * 0.5, 1.28, -0.06, 0.8, 0.36, 1.08, SPIRIT_DYE, { top: 0.74, team: 1 }); // 등 돌판
      if (d > 0) s.bind(ARM, 0.88, 1.28, 0);
      s.prism(6, d * 0.94, 1.1, 0, 0.68, 0.46, 0.82, SPIRIT_DYE, { top: 0.66, team: 1, base: true });
      s.box(d * 0.96, 0.7, 0.04, 0.32, 0.46, 0.36, SPIRIT_FIRE, { glow: true, base: true });
      s.box(d, 0.18, 0.12, 0.6, 0.6, 0.66, SPIRIT_CINDER, { top: 0.86, base: true });
      s.box(d, 0.42, 0.12, 0.62, 0.09, 0.68, SPIRIT_FIRE, { glow: true, base: true }); // 주먹의 금
    }
  },

  // 얼음 수정: 떠 있는 큰 결정을 진영 색 결정이 꽃잎처럼 감싸고, 작은 결정이 돈다
  crystal(s) {
    s.prism(6, 0, 0.14, 0, 0.14, 0.74, 0.14, SPIRIT_ICE_DEEP, { top: 5.2 });
    s.prism(6, 0, 0.86, 0, 0.72, 0.66, 0.72, SPIRIT_ICE_PALE, { top: 1.13 });
    s.prism(6, 0, 1.5, 0, 0.84, 0.96, 0.84, SPIRIT_SNOW, { top: 0 });
    s.prism(4, 0, 1.2, 0.36, 0.3, 0.12, 0.3, SPIRIT_ICE, { turn: [90, 0, 45], glow: true }); // 빛줄기가 나가는 눈
    for (const a of [36, 108, 180, 252, 324]) {
      const [x, z] = SPIRIT_AROUND(a, 0.3);
      s.prism(4, x, 0.5, z, 0.62, 1.2, 0.28, SPIRIT_DYE, { top: 0, turn: [50, a, 0], team: 1 });
    }
    for (const a of [72, 144, 216, 288]) {
      const [x, z] = SPIRIT_AROUND(a, 0.3);
      s.prism(4, x, 0.62, z, 0.34, 0.86, 0.2, SPIRIT_ICE, { top: 0, turn: [26, a, 0], glow: true });
    }
    s.bind(ROTOR);
    for (const a of [0, 120, 240]) {
      const [x, z] = SPIRIT_AROUND(a, 0.92);
      s.prism(4, x, 1.5, z, 0.08, 0.2, 0.08, SPIRIT_ICE_DEEP, { top: 3.2 });
      s.prism(4, x, 1.68, z, 0.28, 0.34, 0.28, SPIRIT_ICE, { top: 0, glow: true });
    }
  },

  // 폭풍 정령: 구름 몸을 번개 두 줄기가 감싸고 돈다
  storm(s) {
    s.prism(6, 0, 0, -0.12, 0.14, 0.38, 0.14, SPIRIT_WIND_DEEP, { top: 3.2 });
    s.prism(7, 0, 0.34, -0.06, 0.46, 0.34, 0.46, SPIRIT_CLOUD, { top: 1.8 });
    s.prism(7, 0, 0.64, 0, 0.96, 0.3, 0.88, SPIRIT_DYE_DEEP, { top: 1.34, team: 1 });
    s.prism(7, 0, 0.92, 0, 1.34, 0.38, 1.22, SPIRIT_DYE, { top: 0.6, team: 1 });
    s.prism(7, 0, 1.2, 0.1, 0.6, 0.44, 0.56, SPIRIT_CLOUD, { top: 1.06 });
    s.box(0, 1.32, 0.37, 0.48, 0.2, 0.08, SPIRIT_NAVY);
    eyes(s, 1.355, 0.4, SPIRIT_BOLT, { gap: 0.12, size: 0.13, glow: true });
    SPIRIT_PUFF(s, 0, 1.52, -0.02, 0.76, SPIRIT_CLOUD);
    for (const d of [-1, 1]) {
      SPIRIT_PUFF(s.bind(STILL), d * 0.66, 0.7, -0.04, 0.74, SPIRIT_DYE, 1);
      s.bind(RECOIL).prism(6, d * 0.56, 0.62, 0.48, 0.38, 0.36, 0.38, SPIRIT_CLOUD, { top: 0.8 });
    }
    // 위에서 봐도 번개로 보이게, 안팎으로 꺾이고 사이가 끊어져 있다. 이어진 고리로 만들면 바닥 표시처럼 보인다.
    s.bind(ROTOR);
    const bend = (k) => SPIRIT_AROUND(k * 36, k % 2 ? 1.3 : 0.94);
    for (const k of [0, 1, 2, 5, 6, 7]) {
      const [x0, z0] = bend(k);
      const [x1, z1] = bend(k + 1);
      const yaw = (Math.atan2(x1 - x0, z1 - z0) * 180) / Math.PI;
      const length = Math.hypot(x1 - x0, z1 - z0) + 0.1;
      s.box((x0 + x1) / 2, 0.92, (z0 + z1) / 2, 0.14, 0.1, length, SPIRIT_BOLT, { turn: [0, yaw, 0], glow: true });
    }
  },

  // 불사조: 진영 색 큰 날개, 불꽃 깃, 긴 불꽃 꼬리
  phoenix(s) {
    s.prism(6, 0, 0.56, -0.5, 0.24, 0.58, 0.24, SPIRIT_FIRE_DEEP, { top: 2, turn: [90, 0, 0] });
    s.prism(6, 0, 0.56, 0.04, 0.5, 0.42, 0.5, SPIRIT_PLUME, { top: 0.7, turn: [90, 0, 0] });
    s.box(0, 0.6, 0.28, 0.3, 0.44, 0.3, SPIRIT_PLUME, { top: 0.88, turn: [38, 0, 0] });
    s.prism(6, 0, 0.86, 0.6, 0.38, 0.32, 0.42, SPIRIT_GOLD, { top: 0.84 });
    s.prism(4, 0, 1, 0.76, 0.17, 0.34, 0.17, SPIRIT_FIRE_DEEP, { top: 0, turn: [102, 0, 0] }); // 부리
    eyes(s, 1.01, 0.8, SPIRIT_DARK, { gap: 0.11, size: 0.11 });
    s.prism(4, 0, 1.11, 0.56, 0.17, 0.53, 0.15, SPIRIT_FIRE, { top: 0, turn: [-48, 0, 0], glow: true }); // 볏
    s.prism(4, 0, 0.56, -0.44, 0.3, 0.85, 0.14, SPIRIT_FIRE, { top: 0.8, turn: [-93, 0, 0], glow: true }); // 꼬리
    s.prism(4, 0, 0.52, -1.24, 0.29, 0.5, 0.13, SPIRIT_FIRE_HOT, { top: 0, turn: [-96, 0, 0], glow: true });
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.1, 1.09, 0.56, 0.15, 0.42, 0.14, SPIRIT_FIRE_HOT, { top: 0, turn: [-40, 0, d * -26], glow: true });
      s.prism(4, d * 0.085, 0.54, -0.42, 0.22, 0.93, 0.12, SPIRIT_FIRE_DEEP, { top: 0.8, turn: [-92, d * -20, 0], glow: true });
      s.prism(4, d * 0.39, 0.52, -1.26, 0.25, 0.44, 0.11, SPIRIT_FIRE, { top: 0, turn: [-94, d * -20, 0], glow: true });
      s.box(d * 0.14, 0.05, -0.03, 0.11, 0.36, 0.13, SPIRIT_BARK); // 발
      s.box(d * 0.14, 0, 0.05, 0.19, 0.09, 0.3, SPIRIT_BARK);
      s.bind(d < 0 ? WING_L : WING_R, d * 0.19, 0.66, 0.08);
      s.box(d * 0.6, 0.63, 0.05, 0.86, 0.09, 0.8, SPIRIT_DYE, { team: 1, base: true });
      s.box(d * 1.18, 0.655, 0.13, 0.46, 0.09, 0.6, SPIRIT_DYE, { team: 1, base: true });
      s.box(d * 0.8, 0.615, 0.47, 1.24, 0.15, 0.11, SPIRIT_GOLD, { base: true });
      for (const x of [0.33, 0.61, 0.89]) {
        s.prism(3, d * x, 0.625, -0.45, 0.16, 0.08, 0.32, x === 0.61 ? SPIRIT_FIRE_HOT : SPIRIT_FIRE, { glow: true, base: true });
      }
      s.prism(3, d * 1.18, 0.635, -0.24, 0.26, 0.08, 0.28, SPIRIT_FIRE_HOT, { glow: true, base: true });
      s.prism(3, d * 1.5, 0.635, 0.14, 0.3, 0.08, 0.26, SPIRIT_FIRE, { turn: [0, d * -90, 0], glow: true });
    }
  },

  // 고대 나무: 걸어 다니는 큰 나무. 가지 팔로 내려친다.
  ancient(s) {
    for (const [joint, x] of [[LEG_L, -0.34], [LEG_R, 0.34]]) {
      s.bind(joint, 0, 0.54, 0).box(x, 0, 0, 0.48, 0.6, 0.56, SPIRIT_BARK_DEEP);
      s.box(x, 0, 0.3, 0.6, 0.18, 0.44, SPIRIT_BARK); // 뿌리 발
    }
    s.bind(STILL).prism(7, 0, 0.44, 0, 1.06, 1.3, 0.96, SPIRIT_BARK, { top: 0.84 });
    s.box(0, 1.25, 0.39, 0.8, 0.12, 0.2, SPIRIT_BARK_DEEP); // 눈썹
    eyes(s, 1.02, 0.445, SPIRIT_EARTH, { gap: 0.2, size: 0.2, glow: true });
    s.box(0, 0.58, 0.46, 0.34, 0.4, 0.16, SPIRIT_MOSS, { top: 1.7 }); // 이끼 수염
    // 잎은 여러 덩어리로 나누고 진영 색과 풀빛을 번갈아 두른다. 하나로 둥글게 만들면 버섯처럼 보인다.
    SPIRIT_PUFF(s, 0, 1.82, -0.18, 1.1, SPIRIT_DYE, 1);
    for (let k = 0; k < 6; k++) {
      const [x, z] = SPIRIT_AROUND(k * 60, 0.62);
      const size = k ? 0.92 : 0.6; // 앞쪽 덩어리는 얼굴을 가리지 않게 작다
      const team = k % 2;
      s.prism(6, x * 1.3, 1.6, z - 0.18, size, size * 0.56, size, team ? SPIRIT_DYE : SPIRIT_LEAF, { top: 0.52, team });
      if (!team) s.box(x * 1.45, 1.6 + size * 0.5, z * 1.1 - 0.18, 0.17, 0.14, 0.17, SPIRIT_PETAL); // 꽃
    }
    s.box(-0.34, 2.3, -0.3, 0.16, 0.64, 0.16, SPIRIT_BARK_DEEP, { top: 0.5, turn: [-12, 0, 34] }); // 잎 사이로 나온 가지
    s.box(0.3, 2.3, -0.3, 0.16, 0.54, 0.16, SPIRIT_BARK_DEEP, { top: 0.5, turn: [-12, 0, -30] });
    for (const d of [-1, 1]) {
      if (d > 0) s.bind(ARM, 0.46, 1.3, 0);
      s.box(d * 0.42, 1.2, 0, 0.32, 0.72, 0.36, SPIRIT_BARK, { turn: [0, 0, d * -110] });
      s.box(d * 1.06, 1.08, -0.06, 0.38, 0.86, 0.4, SPIRIT_BARK_DEEP, { top: 1.1, turn: [130, 0, 0] });
      s.prism(6, d * 1.06, 0.2, 0.62, 0.58, 0.54, 0.58, SPIRIT_BARK, { top: 0.84, base: true });
      s.prism(6, d * 1.04, 1, -0.06, 0.66, 0.34, 0.66, SPIRIT_DYE, { top: 0.6, team: 1, base: true });
    }
  },

  // 잎 광부: 새싹이 돋은 안전모와 곡괭이
  minerLeaf(s) {
    person(s, { skin: SPIRIT_LEAF, cloth: SPIRIT_DYE, legs: SPIRIT_BARK, head: 0.54 });
    eyes(s, 1.48, 0.31, SPIRIT_DARK, { gap: 0.14, size: 0.16 });
    s.prism(8, 0, 1.79, 0.04, 0.96, 0.1, 0.9, SPIRIT_DYE, { team: 1 }); // 안전모 챙
    s.prism(8, 0, 1.87, 0.02, 0.64, 0.26, 0.64, SPIRIT_GOLD, { top: 0.6 });
    s.box(0, 1.88, 0.32, 0.22, 0.2, 0.16, 0xfff4b8, { glow: true });
    s.box(0, 1.2, 0, 1.24, 0.2, 0.5, SPIRIT_DYE, { top: 0.8, team: 1 }); // 어깨
    s.prism(5, 0, 0.68, -0.46, 0.78, 0.64, 0.56, SPIRIT_DYE, { top: 0.72, team: 1 }); // 자루
    for (const d of [-1, 1]) s.prism(6, d * 0.24, 2.14, -0.02, 0.44, 0.08, 0.3, SPIRIT_LEAF, { turn: [0, 0, d * 18] });
    grip(s, { arms: SPIRIT_LEAF }).box(0.54, 0.76, 0.14, 0.14, 1.3, 0.14, SPIRIT_BARK, { turn: [36, 0, 0] });
    s.box(0.54, 1.66, 0.8, 0.16, 0.22, 0.56, SPIRIT_STONE_DEEP, { turn: [36, 0, 0] });
    s.prism(4, 0.54, 1.58, 1.1, 0.16, 0.46, 0.22, SPIRIT_STONE_DEEP, { top: 0, turn: [138, 0, 0] });
    s.prism(4, 0.54, 1.92, 0.62, 0.16, 0.46, 0.22, SPIRIT_STONE_DEEP, { top: 0, turn: [-66, 0, 0] });
  },

  spirit0: (s) => SPIRIT_BASE(s, 0),
  spirit1: (s) => SPIRIT_BASE(s, 1),
  spirit2: (s) => SPIRIT_BASE(s, 2),
  spirit3: (s) => SPIRIT_BASE(s, 3),

  // 성벽 한 토막. 양쪽 진영이 돌려 쓸 수 있게 앞뒤(x) 모양이 같다.
  wallSpirit(s) {
    s.box(0, 0, 0, 1.14, 0.36, 4.2, SPIRIT_STONE_DEEP);
    s.box(0, 0.32, 0, 1, 1.42, 1.52, SPIRIT_STONE, { top: 0.94 });
    s.box(0, 1.7, 0, 1.04, 0.18, 1.5, SPIRIT_MOSS, { top: 0.88 });
    for (const z of [-1.4, 1.4]) {
      s.box(0, 0.32, z, 0.94, 1.2, 1.36, SPIRIT_STONE, { top: 0.94 });
      s.box(0, 1.46, z, 1.08, 0.22, 1.38, SPIRIT_DYE, { top: 0.88, team: 1 });
    }
    s.box(0, 0.66, 0, 1.1, 0.46, 4.1, SPIRIT_DYE, { team: 1 });
    // 멀리서도 결정으로 보이도록 서로 닿기 직전까지 키운다
    SPIRIT_GEM(s, 0, 1.6, -1.5, 0.78, 1.3, SPIRIT_FIRE_DEEP, SPIRIT_FIRE);
    SPIRIT_GEM(s, 0, 1.82, -0.46, 0.7, 1.16, SPIRIT_ICE_DEEP, SPIRIT_ICE);
    SPIRIT_GEM(s, 0, 1.82, 0.46, 0.7, 1.16, SPIRIT_WIND_DEEP, SPIRIT_WIND);
    SPIRIT_GEM(s, 0, 1.6, 1.5, 0.78, 1.3, SPIRIT_MOSS, SPIRIT_EARTH);
  },

  mushroom(s) {
    for (const [x, z, size] of [[0, -0.1, 1], [0.64, 0.3, 0.6], [-0.56, 0.36, 0.46]]) {
      s.prism(6, x, 0, z, 0.4 * size, 0.72 * size, 0.4 * size, SPIRIT_CREAM, { top: 0.8 });
      s.prism(7, x, 0.6 * size, z, 1.2 * size, 0.5 * size, 1.2 * size, SPIRIT_CAP, { top: 0.42 });
    }
    for (const a of [20, 110, 200, 290]) {
      const [x, z] = SPIRIT_AROUND(a, 0.41);
      s.prism(5, x, 0.82, z - 0.1, 0.24, 0.09, 0.24, SPIRIT_CREAM, { turn: [55, a, 0] });
    }
  },

  flower(s) {
    for (const [x, z, h, color] of [[-0.3, 0.04, 0.9, SPIRIT_PETAL], [0.36, 0.26, 0.62, SPIRIT_CREAM], [0.2, -0.4, 0.74, 0xffc05c]]) {
      s.box(x, 0, z, 0.1, h, 0.1, SPIRIT_MOSS);
      for (const a of [0, 60, 120]) s.box(x, h - 0.04, z, 0.62, 0.1, 0.2, color, { turn: [0, a, 8] });
      s.prism(5, x, h + 0.02, z, 0.24, 0.14, 0.24, SPIRIT_GOLD, { top: 0.7 });
    }
    for (const a of [30, 110, 200, 290]) {
      const [x, z] = SPIRIT_AROUND(a, 0.12);
      s.prism(4, x, 0.05, z, 0.24, 0.62, 0.12, SPIRIT_LEAF, { top: 0, turn: [48, a, 0] });
    }
  },

  // 꽃나무. 언덕 가장자리에 서서 숲과 정령족의 땅을 나눈다.
  blossom(s) {
    s.prism(6, 0, 0, 0, 0.62, 0.3, 0.62, SPIRIT_BARK_DEEP, { top: 0.7 });
    s.prism(6, 0, 0.2, 0, 0.44, 1.7, 0.44, SPIRIT_BARK, { top: 0.7 });
    s.prism(5, 0.08, 1.2, 0.04, 0.26, 1.1, 0.26, SPIRIT_BARK, { top: 0.6, turn: [6, 0, -42] });
    SPIRIT_PUFF(s, -0.3, 1.6, -0.1, 1.9, SPIRIT_PETAL);
    SPIRIT_PUFF(s, 0.86, 1.75, 0.14, 1.3, SPIRIT_PETAL_PALE);
    SPIRIT_PUFF(s, -0.1, 2.55, -0.16, 1.3, SPIRIT_PETAL_PALE);
    for (const [x, z] of [[0.9, 0.7], [-0.8, 0.8], [0.3, 1.1]]) s.prism(5, x, 0, z, 0.24, 0.06, 0.24, SPIRIT_PETAL_PALE); // 떨어진 꽃잎
  },

  // 건물 앞쪽에 떠서 물려받은 속성을 알려 주는 보석. 화면에서는 10픽셀쯤이므로 색뿐 아니라 윤곽도 서로 뚜렷이 다르다.
  // 불: 끝이 뾰족한 불꽃
  gemFire(s) {
    s.prism(7, 0, 0, 0, 0.5, 0.24, 0.5, SPIRIT_FIRE_HOT, { top: 1.9, glow: true });
    s.prism(7, 0, 0.24, 0, 0.95, 0.26, 0.95, SPIRIT_FIRE, { top: 0.86, glow: true });
    s.prism(7, 0, 0.5, 0, 0.82, 0.86, 0.82, SPIRIT_FIRE_DEEP, { top: 0, glow: true });
    s.prism(4, 0, 0.16, 0.36, 0.4, 0.76, 0.3, SPIRIT_FIRE_HOT, { top: 0, turn: [-14, 0, 0], glow: true }); // 속불꽃
  },
  // 얼음: 위아래가 뾰족하고 끝에 눈이 앉은 수정. 모서리가 앞을 보아야 마름모로 보인다.
  gemIce(s) {
    const turn = [0, 45, 0];
    s.prism(4, 0, 0, 0, 0.07, 0.66, 0.07, SPIRIT_ICE_BLUE, { top: 9.6, turn, glow: true });
    s.prism(4, 0, 0.66, 0, 0.67, 0.74, 0.67, SPIRIT_ICE_VIVID, { top: 0, turn, glow: true });
    s.prism(4, 0, 1.1, 0, 0.3, 0.33, 0.3, SPIRIT_SNOW, { top: 0, turn, glow: true });
  },
  // 바람: 가운데가 빈 고리
  gemWind(s) {
    s.prism(6, 0, 0.3, 0, 0.36, 0.34, 0.36, SPIRIT_CLOUD, { top: 0.6, glow: true });
    s.bind(ROTOR);
    for (let k = 0; k < 6; k++) {
      const [x, z] = SPIRIT_AROUND(k * 60, 0.5);
      const odd = k % 2; // 이웃한 조각의 윗면이 겹쳐 깜빡이지 않게 높이를 조금 달리한다
      const color = odd ? SPIRIT_CLOUD : SPIRIT_WIND;
      s.box(x, 0.34 + odd * 0.02, z, 0.2, 0.18, 0.66, color, { turn: [0, k * 60 + 90, 0], glow: true });
    }
  },
  // 땅: 풀이 덮인 네모난 흙덩이
  gemEarth(s) {
    s.prism(4, 0, 0, 0, 0.44, 0.16, 0.44, SPIRIT_BARK_DEEP, { top: 1.8 });
    s.box(0, 0.14, 0, 0.8, 0.52, 0.8, SPIRIT_BARK);
    s.box(0, 0.64, 0, 0.88, 0.14, 0.88, SPIRIT_MOSS);
    s.box(0, 0.76, 0, 0.5, 0.3, 0.5, SPIRIT_EARTH, { top: 0.6, glow: true });
  },
};
