// 언데드 모델.
// 위에서 작게 내려다봐도 구별되도록 덩어리를 굵게 하고, 위와 옆에서 보이는 곳에 진영 색을 넓게 입힌다.

import { PLINTH } from './models.js';
import { ARM, BITE_HEAD, BITE_JAW, BITE_GRAB, LEG_L, LEG_R, RECOIL, STILL, WING_L, WING_R, drawnBow, eyes, grip, person } from './shape.js';

const BONE_LIGHT = 0xf2e9d3;
const BONE_SHADE = 0xd9cba8;
const BONE_HOLLOW = 0x43364f; // 눈구멍처럼 어두운 곳
const GRAVE_DYE = 0xe6e1ee; // 진영 색을 입힐 바탕. 밝을수록 진영 색이 선명하다.
const GRAVE_DYE_DEEP = 0x9a90ab; // 진영 색의 그늘진 부분
const GRAVE_VIOLET = 0x8a68b5;
const GRAVE_PLUM = 0x8a4a74;
const GRAVE_HAIR = 0x4d3c5c;
const GRAVE_STONE = 0xaaa2ba;
const GRAVE_STONE_DEEP = 0x837a96;
const GRAVE_STEEL = 0xc8d1da;
const GRAVE_WOOD = 0x9a6c4b;
const GRAVE_GOLD = 0xf4c24c;
const GRAVE_FLAME = 0x86f562;
const GRAVE_EMBER = 0xff5a4a; // 붉게 빛나는 눈
const GRAVE_ROT = 0x9fca7d;
const GRAVE_FLESH = 0xe8b0a2;
const GRAVE_FLESH_DEEP = 0xc98f86;
const GRAVE_PALE = 0xf6e8ea;
const GRAVE_ASH = 0xb9cbd0;
const GRAVE_GHOST = 0xd8def6;

// 팔이나 날개처럼 돌아가서 밑면이 보이는 조각에는 turn으로 이것을 주어 밑면을 막는다
const UNDEAD_CLOSED = [0, 0, 0];

// 해골 머리. y는 턱 밑, z는 머리 가운데다.
export function boneSkull(s, y, z, size = 1, { eye = BONE_HOLLOW, glow = false } = {}) {
  s.box(0, y, z + 0.05 * size, 0.42 * size, 0.2 * size, 0.44 * size, BONE_SHADE); // 턱
  s.box(0, y + 0.16 * size, z, 0.68 * size, 0.48 * size, 0.64 * size, BONE_LIGHT, { top: 0.82 });
  return eyes(s, y + 0.21 * size, z + 0.31 * size, eye, { gap: 0.15 * size, size: 0.17 * size, glow });
}

// 건물 받침대. 카메라가 +z 쪽 위에서 내려다보므로 높은 장식은 동상 뒤쪽(-z)에 둔다.
function graveBase(s, level) {
  const top = PLINTH[level];
  s.box(0, 0, 0, 4.3, 0.24, 4.3, GRAVE_DYE, { team: 1 });
  s.box(0, 0.24, 0, 3.6, top - 0.38, 3.6, GRAVE_STONE_DEEP, { top: 0.95 });
  s.box(0, top - 0.14, 0, 3.4, 0.14, 3.4, GRAVE_STONE);

  for (const d of [-1, 1]) {
    const x = d * 1.76;
    if (level === 0) {
      s.box(x, 0.2, -1.8, 0.72, 1.3, 0.32, 0xc3bccd, { top: 0.84, turn: [-4, 0, d * 5] }); // 묘비
      s.prism(5, x, 0.2, 1.8, 0.34, 0.36, 0.34, BONE_LIGHT); // 초
      s.prism(4, x, 0.56, 1.8, 0.2, 0.32, 0.2, GRAVE_FLAME, { top: 0, glow: true });
    } else if (level === 1) {
      // 안쪽으로 휜 뼈 가시
      s.prism(5, x, 0.15, -1.78, 0.54, 1.25, 0.54, BONE_SHADE, { top: 0.72, turn: [5, 0, d * 5] });
      s.prism(5, x - d * 0.1, 1.36, -1.68, 0.4, 1.05, 0.4, BONE_LIGHT, { top: 0, turn: [16, 0, d * 20] });
      s.prism(4, x, 0.15, 1.8, 0.4, 0.78, 0.4, BONE_LIGHT, { top: 0, turn: [-8, 0, d * 12] });
    } else if (level === 2) {
      // 초록 불기둥
      s.prism(6, x, 0.2, -1.76, 0.62, 1.5, 0.62, GRAVE_STONE, { top: 0.8 });
      s.prism(6, x, 1.66, -1.76, 0.6, 0.24, 0.6, BONE_LIGHT, { top: 1.25 });
      s.prism(5, x, 1.88, -1.76, 0.58, 0.95, 0.58, GRAVE_FLAME, { top: 0, glow: true });
      s.prism(6, x, 0.2, 1.78, 0.5, 0.36, 0.5, BONE_LIGHT, { top: 1.2 });
      s.prism(5, x, 0.54, 1.78, 0.44, 0.52, 0.44, GRAVE_FLAME, { top: 0, glow: true });
    } else {
      // 해골 문의 기둥
      s.box(x, 0.2, -1.8, 0.62, 2.5, 0.62, BONE_LIGHT, { top: 0.88 });
      s.box(x, 0.24, -1.8, 0.68, 0.3, 0.68, GRAVE_GOLD);
      s.box(x, 1.5, -1.8, 0.66, 0.22, 0.66, GRAVE_GOLD);
      s.prism(4, x, 3, -1.8, 0.5, 0.75, 0.5, GRAVE_FLAME, { top: 0, glow: true });
      s.prism(4, d * 0.62, 3.1, -1.8, 0.34, 1, 0.34, GRAVE_GOLD, { top: 0, turn: [0, 0, d * -42] }); // 뿔
      s.prism(6, x, 0.2, 1.78, 0.5, 0.36, 0.5, GRAVE_GOLD, { top: 1.2 });
      s.prism(5, x, 0.54, 1.78, 0.44, 0.52, 0.44, GRAVE_FLAME, { top: 0, glow: true });
    }
  }

  if (level < 3) {
    for (let i = 0; i <= level; i++) {
      s.box((i - level / 2) * 0.68, 0.24, 1.96, 0.46, 0.34, 0.36, GRAVE_GOLD, { top: 0.6 });
    }
    return;
  }
  s.box(0, 2.66, -1.8, 4.1, 0.36, 0.56, GRAVE_GOLD);
  boneSkull(s, 2.62, -1.64, 1.5, { eye: GRAVE_FLAME, glow: true });
  s.box(0, 0.24, 1.96, 1.7, 0.3, 0.36, GRAVE_GOLD); // 왕관
  for (const x of [-0.64, 0, 0.64]) s.prism(4, x, 0.52, 1.96, 0.42, x ? 0.4 : 0.56, 0.34, GRAVE_GOLD, { top: 0 });
}

// 유닛 전용 두개골. 광산과 지형의 장식은 원래 작은 해골을 쓴다.
function graveMask(s, y, z, size, light) {
  const front = z + 0.37 * size;
  s.cut(0, y, z + 0.07 * size, 0.52 * size, 0.27 * size, 0.54 * size, BONE_SHADE);
  s.cut(0, y + 0.16 * size, z, 0.86 * size, 0.61 * size, 0.75 * size, BONE_LIGHT, { top: 0.91 });
  for (const d of [-1, 1]) {
    s.prism(6, d * 0.195 * size, y + 0.4 * size, front, 0.285 * size, 0.051 * size, 0.283 * size, 0x281c40, { turn: [90, 0, 0] });
    s.prism(5, d * 0.195 * size, y + 0.4 * size, front + 0.05 * size, 0.134 * size, 0.032 * size, 0.136 * size, light, { turn: [90, 0, 0], glow: true });
    s.box(d * 0.088 * size, y, front - 0.028 * size, 0.037 * size, 0.137 * size, 0.033 * size, BONE_HOLLOW);
  }
  s.prism(4, 0, y + 0.166 * size, front, 0.115 * size, 0.14 * size, 0.058 * size, BONE_HOLLOW, { top: 0 });
}

export const UNDEAD_MODELS = {
  // 해골병사: 뼈 손잡이와 쇠사슬 끝에 매단 혼불 철퇴
  skeleton(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_DYE, head: 0 });
    graveMask(s, 1.32, 0.06, 1.06, 0xffd641);
    s.box(0, 1.903, 0.05, 0.94, 0.155, 0.89, GRAVE_DYE, { team: 1 });
    s.box(0, 1.5, -0.32, 0.2, 0.36, 0.1, GRAVE_DYE, { team: 1 });
    s.box(-0.52, 1.14, 0, 0.46, 0.28, 0.6, GRAVE_DYE, { top: 0.7, team: 1 });
    for (const d of [-1, 1]) {
      s.prism(4, d * 0.38, 1.993, -0.17, 0.184, 0.54, 0.28, GRAVE_VIOLET, { top: 0, turn: [-98, 0, -d * 24] });
      s.prism(6, d * 0.21, 0.63, 0, 0.41, 0.19, 0.55, GRAVE_HAIR);
    }
    s.gem(0, 0.99, 0.29, 0.27, 0.39, 0.21, GRAVE_GOLD);
    grip(s, { arms: BONE_LIGHT });
    s.box(0.52, 1.14, 0, 0.46, 0.28, 0.6, GRAVE_DYE, { top: 0.7, team: 1, turn: UNDEAD_CLOSED });
    s.prism(6, 0.56, 0.64, 0.01, 0.18, 0.91, 0.18, BONE_SHADE, { turn: [41, 0, 0] });
    for (let k = 0; k < 4; k++) {
      s.cut(0.56, 1.26 + k * 0.05, 0.58 + 0.14 * k, 0.16, 0.14, 0.24, k % 2 ? GRAVE_HAIR : GRAVE_GOLD, { turn: [0, 0, k * 90] });
    }
    s.gem(0.56, 1.16, 1.29, 0.77, 0.71, 0.72, BONE_HOLLOW, { sides: 8 });
    s.prism(7, 0.56, 1.43, 1.29, 0.76, 0.13, 0.75, GRAVE_GOLD);
    for (const d of [-1, 1]) {
      s.prism(5, 0.56 + d * 0.23, 1.52, 1.29, 0.22, 0.36, 0.21, BONE_LIGHT, { turn: [0, 0, -d * 78], top: 0 });
    }
    s.gem(0.56, 1.66, 1.29, 0.46, 0.56, 0.42, 0x54ffb3, { top: 0, glow: true, turn: [-30, 0, 0] });
  },

  // 해골궁수: 진영 색 두건과 큰 활
  archer(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_VIOLET, wide: 0.92, head: 0, team: 0, leftArm: false });
    graveMask(s, 1.31, 0.194, 0.97, 0x88ffb8);
    s.cut(0, 1.299, -0.164, 1.111, 0.91, 1.05, 0x542074, { top: 0.84 });
    s.gem(0, 1.882, 0.048, 1.116, 0.441, 0.997, 0x953bd3, { top: 0.38 });
    for (const d of [-1, 1]) {
      s.cut(d * 0.47, 1.304, 0.094, 0.225, 0.727, 0.582, 0x7526a3, { top: 0.57 });
      s.prism(5, d * 0.253, 1.14, -0.354, 0.111, 0.641, 0.132, BONE_SHADE, { turn: [-26, 0, -d * 19] });
    }
    s.prism(4, 0, 1.8, -0.3, 0.64, 0.78, 0.58, 0x7526a3, { top: 0, turn: [-70, 0, 0] }); // 뒤로 처진 두건 끝
    s.box(0, 1.04, -0.04, 1.08, 0.34, 0.76, GRAVE_DYE, { top: 0.82, team: 1 });
    s.prism(5, 0.14, 0.62, -0.44, 0.34, 0.76, 0.32, GRAVE_WOOD, { turn: [-6, 0, 18] });
    s.box(-0.1, 1.32, -0.52, 0.24, 0.24, 0.2, BONE_LIGHT, { turn: [-6, 0, 18] }); // 화살 깃
    drawnBow(s, {
      span: 0.93, arm: BONE_LIGHT, hand: BONE_SHADE, wood: BONE_SHADE, spirit: true,
      trim: 0x79ffbd, shaft: BONE_LIGHT, feather: GRAVE_VIOLET,
    });
  },

  // 좀비는 양손으로 붙잡고 턱을 닫은 뒤 고개를 비틀며 당긴다.
  zombie(s) {
    const skin = 0x87d7a6, shade = 0x62ad85, plum = 0x83224e, cloth = 0x531934, hair = 0x232544;
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? LEG_L : LEG_R, 0, 0.72, -0.1);
      s.prism(6, d * 0.47, 0, 0.07, 0.38, 0.19, 0.55, skin, { top: 0.76, turn: [0, d * 15, 0] });
      s.prism(5, d * 0.47, 0.11, -0.05, 0.23, 0.35, 0.24, shade, { turn: [24, 0, d * 15] });
      s.gem(d * 0.38, 0.31, 0.09, 0.31, 0.45, 0.31, skin, { sides: 4, turn: [-32, 0, d * 18] });
      s.prism(5, d * 0.31, 0.44, 0, 0.42, 0.35, 0.49, cloth, { turn: [-16, 0, d * 24] });
    }
    s.bind(STILL);
    s.gem(0, 0.56, -0.1, 0.89, 0.87, 0.7, cloth, { top: 0.94, turn: [18, 0, 0] });
    s.prism(7, 0, 0.76, -0.05, 0.85, 0.15, 0.66, 0x9b562d);
    s.prism(6, 0, 0.78, 0.26, 0.21, 0.13, 0.08, 0xe0a755);
    for (const d of [-1, 0, 1]) {
      s.prism(4, d * 0.225, 0.78, 0.15, 0.34, d ? 0.31 : 0.42, 0.29, plum, { top: 0, turn: [147, 0, d * 15] });
    }
    s.gem(0, 1.03, -0.07, 1.25, 0.54, 0.78, plum, { top: 0.62 });
    s.prism(6, 0, 1.17, -0.38, 0.63, 0.18, 0.16, GRAVE_DYE, { team: 1 });
    // 머리와 아래턱은 따로 돌아가므로 입 안은 목 쪽에 깊게 심는다.
    s.bind(BITE_HEAD, 0, 1.31, 0.02);
    s.cut(0, 1.48, 0.26, 1.05, 0.79, 0.88, skin, { top: 0.94 });
    s.prism(6, 0, 1.29, 0.26, 0.57, 0.38, 0.47, shade);
    s.box(0, 1.25, 0.52, 0.41, 0.37, 0.15, 0x32182e, { base: true });
    for (const d of [-1, 1]) {
      s.prism(5, d * 0.4, 1.71, 0.14, 0.37, 0.47, 0.29, skin, { top: 0.34, turn: [-30, 0, -d * 63] });
      s.prism(4, d * 0.51, 1.73, 0.24, 0.19, 0.31, 0.12, 0xbb8272, { top: 0, turn: [-25, 0, -d * 65] });
      s.gem(d * 0.32, 1.47, 0.51, 0.43, 0.31, 0.37, skin);
      s.prism(7, d * 0.253, 1.86, 0.626, 0.405, 0.115, 0.38, 0x152325, { turn: [81, 0, 0] });
      s.prism(7, d * 0.253, 1.875, 0.737, 0.205, 0.049, 0.217, 0xffef48, { turn: [81, 0, 0], glow: true });
      s.prism(4, d * 0.057, 1.62, 0.695, 0.072, 0.155, 0.066, 0x1e2727, { top: 0.08, turn: [0, 0, d * 16] });
      s.gem(d * 0.35, 2.09, 0.09, 0.4, 0.51, 0.57, hair, { top: 0.04, turn: [-58, 0, -d * 36] });
    }
    s.prism(6, 0, 1.48, 0.67, 0.52, 0.15, 0.25, skin, { top: 0.8 });
    s.prism(6, 0.136, 1.317, 0.754, 0.159, 0.215, 0.165, 0xffe9b3, { top: 1.09, turn: [-14, 0, 4] });
    s.gem(-0.03, 2.024, 0.035, 0.99, 0.39, 0.9, hair);
    s.prism(4, -0.07, 2.24, 0.44, 0.34, 0.77, 0.32, 0x34355c, { top: 0, turn: [-63, 0, 16] });
    s.prism(4, -0.36, 2.17, 0.25, 0.34, 0.67, 0.38, 0x2c3055, { top: 0, turn: [-79, 0, 17] });
    s.prism(4, -0.41, 2.23, 0.25, 0.32, 0.46, 0.47, hair, { top: 0, turn: [175, 0, -16] });
    s.bind(BITE_JAW, 0, 1.57, 0.23);
    s.cut(0, 1.075, 0.669, 0.56, 0.146, 0.4, skin, { top: 1.1 });
    s.box(0, 1.193, 0.611, 0.417, 0.048, 0.33, 0x4b1739);
    for (const d of [-1, 1]) s.prism(5, d * 0.245, 1.15, 0.637, 0.145, 0.58, 0.157, shade, { turn: [-42, 0, 0] });
    s.prism(6, -0.125, 1.196, 0.754, 0.128, 0.155, 0.14, 0xffebbf, { top: 0.71, turn: [9, 0, -8] });
    for (const d of [-1, 1]) {
      s.bind(BITE_GRAB, d * 0.52, 1.2, 0);
      s.gem(d * 0.7, 0.83, 0.22, 0.31, 0.55, 0.34, shade, { sides: 4, top: 0.88, turn: [-23, 0, d * 21] });
      s.prism(6, d * 0.591, 1.04, 0.04, 0.47, 0.39, 0.62, plum, { top: 0.7, turn: [0, 0, d * 13] });
      s.prism(4, d * 0.58, 1.29, 0.22, 0.32, 0.39, 0.26, 0xa3305b, { top: 0, turn: [161, 0, d * 13] });
      const elevation = d > 0 ? 0.28 : 0;
      s.prism(6, d * 0.7, 0.937, 0.18, 0.285, 0.57, 0.26, skin, { top: 0.75, turn: [d > 0 ? 60 : 90, 0, 0] });
      s.gem(d * 0.724, 0.79 + elevation, 0.72, 0.474, 0.35, 0.39, skin, { sides: 4 });
      for (const digit of [-1, 0, 1]) {
        const x = d * (0.724 + digit * 0.166);
        const y = 0.985 + elevation - digit * 0.046;
        const length = digit ? 0.31 : 0.39;
        s.prism(4, x, y, 0.755, 0.143, length, 0.155, skin, { turn: [92, d * digit * 21, 0] });
        s.prism(4, x + d * digit * 0.107, y, 0.723 + length, 0.147, digit ? 0.145 : 0.21, 0.14, skin, { top: 0.79, turn: [162, 0, 0] });
      }
    }
    s.bind(STILL);
  },

  // 흡혈박쥐: 몸보다 훨씬 큰 날개
  bat(s) {
    s.prism(6, 0, 0, -0.02, 0.5, 0.72, 0.5, GRAVE_VIOLET, { top: 1.1 });
    s.cut(0, 0.45, 0.14, 0.827, 0.688, 0.739, 0x412661);
    s.gem(0, 0.566, 0.51, 0.351, 0.223, 0.184, 0xe35178);
    for (const d of [-1, 1]) s.prism(5, d * 0.155, 0.644, 0.477, 0.136, 0.247, 0.139, BONE_LIGHT, { top: 0, turn: [161, 0, 0] });
    eyes(s, 0.787, 0.526, 0xff522a, { gap: 0.194, size: 0.177, glow: true });
    s.box(0, 0.58, 0.44, 0.24, 0.12, 0.08, BONE_LIGHT); // 송곳니
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.2, 1, 0.1, 0.4, 0.51, 0.33, 0x6c297f, { top: 0, turn: [0, 0, d * -14] });
      s.bind(d < 0 ? WING_L : WING_R, d * 0.22, 0.6, 0);
      s.gem(d * 0.76, 0.517, -0.04, 1.37, 0.189, 1.368, 0xab2f6e, { top: 0.5 });
      for (const fan of [0.49, 0.967, 1.33]) s.prism(4, d * 0.59, 0.639, 0.349, 0.106, 0.993, 0.114, 0x351736, { top: 0.22, turn: [-92, -d * (fan - 0.59) * 57, 0] });
      s.box(d * 0.95, 0.58, 0.38, 1.5, 0.14, 0.16, GRAVE_PLUM, { turn: UNDEAD_CLOSED });
      s.prism(3, d * 1.36, 0.56, -0.02, 0.46, 0.1, 0.5, GRAVE_DYE, { team: 1, turn: [0, d * -90, 0] });
      s.prism(3, d * 0.44, 0.56, -0.6, 0.27, 0.1, 0.36, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
      s.prism(3, d * 0.92, 0.56, -0.6, 0.27, 0.1, 0.36, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
    }
  },

  // 구울: 등이 굽었고 손톱이 길다
  ghoul(s) {
    s.bind(LEG_L, 0, 0.62, -0.16).box(-0.27, 0, -0.14, 0.3, 0.66, 0.38, GRAVE_ASH);
    s.bind(LEG_R, 0, 0.62, -0.16).box(0.27, 0, -0.14, 0.3, 0.66, 0.38, GRAVE_ASH);
    s.bind(STILL).box(0, 0.48, -0.34, 0.8, 1.02, 0.62, GRAVE_DYE, { top: 1.16, turn: [50, 0, 0], team: 1 });
    s.cut(0, 0.867, 0.641, 0.841, 0.705, 0.821, 0x9aadc9);
    s.cut(0, 0.797, 0.959, 0.56, 0.3, 0.266, 0x331936);
    for (const x of [-0.199, 0, 0.199]) s.prism(4, x, 1.087, 1.071, 0.113, 0.222, 0.111, BONE_LIGHT, { top: 0, turn: [164, 0, 0] });
    s.box(0, 0.88, 0.98, 0.38, 0.16, 0.12, BONE_LIGHT); // 이빨
    eyes(s, 1.178, 1.06, GRAVE_EMBER, { gap: 0.21, size: 0.174, glow: true });
    for (const [y, z, h] of [[0.9, -0.36, 0.44], [1.14, -0.1, 0.52], [1.32, 0.16, 0.44]]) {
      s.prism(4, 0, y, z, 0.345, h * 1.29, 0.374, BONE_LIGHT, { top: 0, turn: [-34, 0, 0] });
    }
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.28, 1.28, 0.62, 0.18, 0.46, 0.2, GRAVE_ASH, { top: 0, turn: [-20, 0, d * -38] }); // 귀
      if (d > 0) s.bind(ARM, 0.54, 1.12, 0.3);
      s.box(d * 0.56, 0.3, 0.62, 0.26, 0.9, 0.3, GRAVE_ASH, { turn: [-20, 0, 0] });
      s.gem(d * 0.56, 0.215, 0.694, 0.51, 0.49, 0.584, 0x77749f);
      for (const x of [-0.174, 0, 0.174]) {
        s.prism(4, d * 0.56 + x, 0.36, 0.68, 0.173, 0.721, 0.223, BONE_LIGHT, { top: 0, turn: [112, 0, 0] });
      }
    }
  },

  // 주술사: 넓게 퍼진 로브, 뾰족한 두건, 초록 빛 지팡이
  warlock(s) {
    s.prism(7, 0, 0, 0, 1.36, 0.16, 1.26, GRAVE_PLUM);
    s.prism(7, 0, 0.14, 0, 1.3, 1.08, 1.2, GRAVE_DYE_DEEP, { top: 0.52, team: 1 });
    s.prism(7, 0, 0.86, 0, 1.24, 0.52, 1.12, GRAVE_DYE, { top: 0.56, team: 1 }); // 어깨 덮개
    graveMask(s, 1.22, 0.224, 0.97, GRAVE_FLAME);
    s.prism(6, 0, 1.18, -0.06, 1.214, 1.43, 1.26, 0x553171, { top: 0.06, turn: [-12, 0, 0] });
    s.box(-0.54, 0.8, 0.34, 0.34, 0.34, 0.62, GRAVE_VIOLET);
    s.prism(6, -0.54, 0.86, 0.72, 0.28, 0.3, 0.28, GRAVE_FLAME, { top: 0.5, glow: true });
    s.bind(RECOIL).box(0.54, 0.8, 0.34, 0.34, 0.34, 0.62, GRAVE_VIOLET);
    s.prism(5, 0.56, 0, 0.68, 0.16, 1.8, 0.16, GRAVE_WOOD);
    s.prism(4, 0.56, 1.66, 0.68, 0.3, 0.2, 0.3, GRAVE_GOLD, { top: 1.4 });
    s.gem(0.56, 1.813, 0.68, 0.548, 0.692, 0.548, GRAVE_FLAME, { top: 0.04, glow: true });
    for (const d of [-1, 1]) s.prism(5, 0.56 + d * 0.139, 1.798, 0.644, 0.233, 0.58, 0.237, BONE_SHADE, { top: 0, turn: [0, 0, -d * 27] });
  },

  // 해골 방패병: 몸 앞을 감싸는 큰 방패
  guard(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_STONE_DEEP, wide: 1.08, head: 0, team: 0 });
    graveMask(s, 1.376, 0.084, 1.065, GRAVE_EMBER);
    s.cut(0, 1.94, 0.029, 1.084, 0.381, 1.081, GRAVE_STEEL, { top: 0.67 });
    s.box(0, 2.206, -0.08, 0.26, 0.42, 1.1, GRAVE_DYE, { top: 0.8, team: 1 }); // 투구 깃
    s.box(0, 0.42, -0.36, 0.94, 0.96, 0.16, GRAVE_DYE, { top: 0.9, team: 1 });
    s.box(-0.08, 0.12, 0.74, 0.8, 1.42, 0.18, GRAVE_DYE, { team: 1 });
    s.box(-0.65, 0.12, 0.55, 0.56, 1.32, 0.18, GRAVE_DYE, { team: 1, turn: [0, -44, 0] });
    s.box(0.49, 0.12, 0.55, 0.56, 1.32, 0.18, GRAVE_DYE, { team: 1, turn: [0, 44, 0] });
    s.box(-0.08, 1.5, 0.74, 0.86, 0.12, 0.26, GRAVE_STEEL);
    s.prism(6, -0.08, 0.86, 0.8, 0.42, 0.12, 0.42, GRAVE_GOLD, { turn: [90, 0, 0] });
    s.cut(-0.08, 0.191, 0.833, 0.755, 1.244, 0.12, 0x472950);
    for (const d of [-1, 1]) {
      s.prism(4, -0.08 + d * 0.31, 0.24, 0.919, 0.11, 1.152, 0.159, GRAVE_STEEL, { top: 0.7 });
      s.prism(4, -0.08, 0.857, 0.991, 0.196, 0.467, 0.24, GRAVE_FLAME, { top: 0, turn: [d > 0 ? 0 : 180, 0, 0], glow: true });
    }
    grip(s, { arms: BONE_LIGHT, wide: 1.08 });
    s.box(0.6, 1.14, 0, 0.44, 0.28, 0.56, GRAVE_STEEL, { top: 0.7, turn: UNDEAD_CLOSED });
    s.box(0.6, 0.35, 0.02, 0.13, 1.9, 0.13, GRAVE_WOOD, { turn: [12, 0, 0] });
    s.prism(4, 0.6, 2.16, 0.4, 0.28, 0.5, 0.18, GRAVE_STEEL, { top: 0, turn: [12, 0, 0] });
  },

  // 망령: 다리 없이 떠서 큰 낫을 든다
  wraith(s) {
    s.prism(6, 0, 0.04, -0.42, 0.16, 0.55, 0.16, GRAVE_GHOST, { top: 2.8, turn: [28, 0, 0] });
    s.prism(6, 0, 0.44, -0.18, 0.44, 0.58, 0.42, GRAVE_GHOST, { top: 2 });
    s.prism(6, 0, 0.92, -0.14, 1, 0.5, 0.88, GRAVE_DYE, { top: 0.74, team: 1 });
    s.cut(0, 1.298, 0.19, 0.75, 0.644, 0.641, 0x140e28);
    s.gem(0, 1.149, -0.118, 1.365, 1.212, 1.181, 0x5e2887, { top: 0.18 });
    for (const d of [-1, 1]) {
      s.prism(5, d * 0.426, 1.329, 0.016, 0.342, 1.123, 0.399, 0x73efd8, { top: 0, turn: [-137, 0, -d * 22], glow: true });
      s.gem(d * 0.412, 1.326, 0.142, 0.291, 0.839, 0.532, 0x5e2887, { top: 0.33 });
    } // 어두운 얼굴
    s.prism(6, 0, 1.22, -0.1, 0.94, 0.94, 0.9, GRAVE_DYE, { top: 0.22, team: 1, turn: [-8, 0, 0] });
    eyes(s, 1.577, 0.519, 0x70ffce, { gap: 0.176, size: 0.173, glow: true });
    s.box(-0.5, 0.98, 0.26, 0.28, 0.3, 0.66, GRAVE_GHOST);
    s.box(-0.5, 1, 0.64, 0.18, 0.18, 0.2, BONE_LIGHT);
    s.bind(RECOIL).box(0.5, 0.98, 0.26, 0.28, 0.3, 0.66, GRAVE_GHOST);
    s.box(0.5, 0.2, 0.44, 0.13, 2.1, 0.13, GRAVE_WOOD, { turn: [8, 0, 0] });
    s.box(0.5, 2.08, 1.08, 0.12, 0.34, 0.9, GRAVE_STEEL, { turn: [10, 0, 0] });
    s.prism(4, 0.5, 2.14, 1.42, 0.17, 0.823, 0.427, 0x91ffea, { top: 0, turn: [128, 0, 0] });
  },

  // 누더기 골렘: 뚱뚱한 몸에 앞치마, 식칼과 갈고리
  golem(s) {
    s.bind(LEG_L, 0, 0.6, 0).box(-0.36, 0, 0, 0.48, 0.66, 0.54, GRAVE_FLESH_DEEP);
    s.bind(LEG_R, 0, 0.6, 0).box(0.36, 0, 0, 0.48, 0.66, 0.54, GRAVE_FLESH_DEEP);
    s.bind(STILL).prism(8, 0, 0.4, 0, 1.4, 0.62, 1.32, GRAVE_FLESH, { top: 1.06 });
    s.prism(8, 0, 1, 0, 1.54, 0.62, 1.46, GRAVE_DYE, { top: 0.6, team: 1 }); // 웃옷
    s.box(0, 0.42, 0.7, 1.02, 0.62, 0.2, BONE_LIGHT); // 앞치마
    s.box(0, 1, 0.72, 0.8, 0.52, 0.2, BONE_LIGHT, { top: 0.85, turn: [-25, 0, 0] });
    for (const d of [-1, 1]) s.box(d * 0.36, 1.32, -0.02, 0.18, 0.36, 1.12, BONE_LIGHT, { top: 0.8 }); // 어깨끈
    s.cut(0, 1.418, 0.293, 0.82, 0.685, 0.767, 0x95b989);
    s.cut(0, 1.451, 0.633, 0.526, 0.166, 0.197, 0x603242);
    for (const d of [-1, 0, 1]) s.box(d * 0.138, 1.431, 0.741, 0.051, 0.229, 0.041, BONE_SHADE, { turn: [0, 0, d * 21] });
    s.box(0, 1.988, 0.24, 0.957, 0.33, 0.941, GRAVE_DYE, { top: 0.82, team: 1 }); // 머릿수건
    eyes(s, 1.754, 0.686, 0xfff6d0, { gap: 0.192, size: 0.158 });
    s.box(-0.88, 0.58, 0.1, 0.44, 0.92, 0.5, GRAVE_ROT, { turn: [0, 0, -14] });
    s.box(-0.9, 0.36, 0.34, 0.14, 0.14, 0.6, GRAVE_STEEL);
    s.box(-0.9, 0.42, 0.58, 0.14, 0.42, 0.14, GRAVE_STEEL);
    s.bind(ARM, 0.74, 1.4, 0).box(0.88, 0.58, 0.1, 0.44, 0.92, 0.5, GRAVE_FLESH, { turn: [0, 0, 14] });
    s.box(0.92, 0.6, 0.48, 0.16, 0.18, 0.5, GRAVE_WOOD, { turn: UNDEAD_CLOSED });
    s.cut(0.92, 0.48, 1.12, 0.184, 0.747, 0.996, GRAVE_STEEL);
    s.box(0.92, 0.45, 1.12, 0.205, 0.123, 1.026, BONE_LIGHT);
    s.prism(6, 1.014, 1.075, 1.421, 0.138, 0.041, 0.136, BONE_HOLLOW, { turn: [0, 0, -90] });
  },

  // 흡혈귀: 길게 퍼진 망토와 높은 깃
  vampire(s) {
    person(s, {
      skin: GRAVE_PALE, cloth: GRAVE_PLUM, legs: GRAVE_HAIR, arms: GRAVE_PLUM, wide: 0.94, team: 0,
    });
    s.box(0, 1.8, 0, 0.66, 0.22, 0.74, GRAVE_HAIR, { top: 0.88 });
    s.box(0, 1.44, -0.27, 0.62, 0.4, 0.16, GRAVE_HAIR);
    s.box(0, 1.68, 0.3, 0.1, 0.16, 0.08, GRAVE_HAIR, { top: 2.2 }); // 이마로 내려온 머리
    eyes(s, 1.5, 0.33, GRAVE_EMBER, { gap: 0.14, size: 0.14, glow: true });
    s.box(0, 0.06, -0.72, 1.6, 1.4, 0.18, GRAVE_DYE, { top: 0.58, team: 1, turn: [16, 0, 0] });
    for (const d of [-1, 1]) {
      s.box(d * 0.72, 0.14, -0.42, 0.16, 1.24, 0.76, GRAVE_DYE, { top: 0.78, team: 1, turn: [8, 0, d * 13] });
      s.box(d * 0.36, 1.26, -0.14, 0.14, 0.52, 0.56, GRAVE_DYE, { team: 1, turn: [0, 0, d * -18] });
    }
    s.box(0, 1.26, -0.4, 0.72, 0.56, 0.14, GRAVE_DYE, { team: 1, turn: [-14, 0, 0] });
    grip(s, { arms: GRAVE_PLUM, wide: 0.94 });
    s.box(0.51, 0.78, 0.18, 0.1, 1.5, 0.15, 0xe9eef2, { turn: [54, 0, 0] });
    s.box(0.51, 0.8, 0.22, 0.28, 0.12, 0.3, GRAVE_GOLD, { turn: [54, 0, 0] });
  },

  // 죽음의 기사: 마갑을 두른 해골 말을 탔다
  knight(s) {
    for (const [joint, x, z] of [[LEG_L, -0.27, 0.62], [LEG_R, 0.27, 0.62], [LEG_R, -0.27, -0.7], [LEG_L, 0.27, -0.7]]) {
      s.bind(joint, 0, 0.88, z).box(x, 0.14, z, 0.28, 0.76, 0.3, BONE_LIGHT);
      s.box(x, 0, z + 0.03, 0.34, 0.2, 0.38, GRAVE_HAIR); // 발굽
    }
    s.bind(STILL).box(0, 0.52, -0.04, 1.02, 0.42, 1.84, GRAVE_DYE, { top: 0.94, team: 1 });
    s.box(0, 0.9, -0.04, 0.9, 0.52, 1.86, GRAVE_DYE, { top: 0.84, team: 1 });
    s.box(0, 1.1, 0.68, 0.48, 0.9, 0.54, GRAVE_DYE, { team: 1, turn: [36, 0, 0] }); // 목
    s.box(0, 1.6, 1.3, 0.46, 0.46, 0.84, BONE_LIGHT, { top: 0.84 });
    for (const d of [-1, 1]) s.box(d * 0.22, 1.8, 1.24, 0.1, 0.16, 0.2, GRAVE_FLAME, { glow: true });
    for (const [y, z] of [[1.94, 0.98], [1.66, 0.72], [1.38, 0.5]]) {
      s.prism(4, 0, y, z, 0.26, 0.56, 0.32, GRAVE_FLAME, { top: 0, turn: [-40, 0, 0], glow: true }); // 갈기
    }
    s.prism(4, 0, 1.2, -0.9, 0.3, 0.9, 0.3, GRAVE_FLAME, { top: 0, turn: [-124, 0, 0], glow: true }); // 꼬리

    s.box(0, 1.36, -0.2, 0.76, 0.78, 0.56, GRAVE_STONE_DEEP, { top: 1.16 });
    s.box(0, 1.06, -0.92, 1.08, 1.16, 0.18, GRAVE_DYE, { top: 0.68, team: 1, turn: [22, 0, 0] }); // 망토
    s.cut(0, 2.04, -0.137, 0.934, 0.765, 0.91, 0x3f325a, { top: 0.82 });
    s.box(0, 2.327, 0.311, 0.704, 0.131, 0.081, GRAVE_FLAME, { glow: true });
    s.prism(5, 0, 2.174, 0.357, 0.21, 0.604, 0.176, GRAVE_STEEL, { top: 0.62 });
    s.gem(0, 2.579, -0.22, 0.61, 0.813, 0.6, 0x84ffc9, { glow: true, top: 0, turn: [-58, 0, 0] });
    for (const d of [-1, 1]) {
      s.bind(STILL).box(d * 0.48, 0.78, 0.04, 0.2, 0.7, 0.36, GRAVE_STONE_DEEP); // 다리
      s.prism(4, d * 0.3, 2.42, -0.14, 0.329, 0.87, 0.314, BONE_LIGHT, { top: 0, turn: [0, 0, d * -42] }); // 뿔
      if (d > 0) s.bind(ARM, 0.58, 2, -0.2);
      s.box(d * 0.6, 1.34, -0.1, 0.26, 0.62, 0.3, GRAVE_STONE_DEEP, { turn: UNDEAD_CLOSED });
      s.box(d * 0.6, 1.84, -0.2, 0.56, 0.38, 0.68, GRAVE_DYE, { top: 0.68, team: 1, turn: UNDEAD_CLOSED });
    }
    s.box(0.62, 1.4, 0.04, 0.21, 2.16, 0.496, GRAVE_STEEL, { top: 0.8, turn: [46, 0, 0] });
    s.box(0.62, 1.48, 0.12, 0.3, 0.16, 0.8, GRAVE_GOLD, { turn: [46, 0, 0] });
  },

  // 뼈용: 진영 색 날개막을 펼쳤다
  dragon(s) {
    s.box(0, 0.42, -0.1, 0.74, 0.62, 1.4, BONE_SHADE, { top: 0.8 });
    for (const z of [-0.6, -0.1, 0.4]) s.box(0, 0.36, z, 0.86, 0.72, 0.22, BONE_LIGHT, { top: 0.84 }); // 갈비뼈
    for (const z of [-0.85, -0.35, 0.15]) s.prism(4, 0, 1, z, 0.28, 0.44, 0.34, GRAVE_DYE, { top: 0, team: 1 }); // 등 가시
    s.box(0, 0.72, 0.5, 0.4, 0.86, 0.42, BONE_LIGHT, { top: 0.85, turn: [46, 0, 0] });
    s.box(0, 1.24, 1.02, 0.36, 0.5, 0.38, BONE_SHADE, { turn: [64, 0, 0] });
    s.box(0, 1.24, 1.8, 0.6, 0.4, 0.98, BONE_LIGHT, { top: 0.74 });
    s.box(0, 1.06, 1.72, 0.44, 0.16, 0.8, BONE_SHADE, { turn: [10, 0, 0] });
    s.box(0, 1.18, 2.08, 0.3, 0.1, 0.3, GRAVE_FLAME, { glow: true }); // 입 안의 불
    s.box(0, 0.62, -1.08, 0.44, 0.36, 0.8, BONE_SHADE, { top: 0.8 });
    s.box(0, 0.66, -1.7, 0.32, 0.28, 0.7, BONE_LIGHT, { top: 0.8 });
    s.prism(4, 0, 0.8, -1.98, 0.42, 0.6, 0.42, GRAVE_DYE, { top: 0, team: 1, turn: [-90, 0, 0] });
    for (const d of [-1, 1]) {
      s.bind(STILL).box(d * 0.24, 1.44, 1.68, 0.12, 0.17, 0.22, GRAVE_FLAME, { glow: true });
      s.prism(4, d * 0.22, 1.56, 1.42, 0.22, 0.74, 0.22, BONE_LIGHT, { top: 0, turn: [-58, 0, d * -10] }); // 뿔
      s.box(d * 0.36, 0, -0.32, 0.26, 0.54, 0.36, BONE_SHADE);
      s.box(d * 0.36, 0, -0.2, 0.34, 0.14, 0.52, BONE_LIGHT);
      s.bind(d < 0 ? WING_L : WING_R, d * 0.34, 1.02, 0.1);
      s.box(d * 0.98, 1, -0.12, 1.3, 0.1, 1.24, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
      s.box(d * 1.9, 1, 0.06, 0.62, 0.1, 0.88, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
      s.prism(3, d * 0.72, 1, -0.86, 0.36, 0.1, 0.46, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
      s.prism(3, d * 1.32, 1, -0.86, 0.36, 0.1, 0.46, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
      s.box(d * 1.28, 0.98, 0.56, 1.96, 0.2, 0.2, BONE_LIGHT, { turn: UNDEAD_CLOSED });
      s.box(d * 1.62, 1.04, -0.06, 0.15, 0.12, 1.3, BONE_LIGHT);
      s.prism(4, d * 2.2, 1.06, 0.5, 0.24, 0.6, 0.24, BONE_LIGHT, { top: 0, turn: [28, 0, d * -58] });
    }
  },

  undead0: (s) => graveBase(s, 0),
  undead1: (s) => graveBase(s, 1),
  undead2: (s) => graveBase(s, 2),
  undead3: (s) => graveBase(s, 3),

  deadTree(s) {
    const bark = 0x9b8397;
    s.prism(6, 0, 0, 0, 1, 0.3, 1, bark, { top: 0.7 });
    s.prism(6, 0, 0.2, 0, 0.66, 1.8, 0.66, bark, { top: 0.68 });
    s.prism(5, 0, 1.86, 0, 0.44, 1.5, 0.44, bark, { top: 0.55, turn: [8, 0, 14] });
    s.prism(4, -0.36, 3.2, 0.2, 0.24, 0.9, 0.24, bark, { top: 0.2, turn: [-10, 0, -12] });
    s.prism(4, 0.06, 1.5, 0.02, 0.34, 1.6, 0.34, bark, { top: 0.4, turn: [10, 0, -52] });
    s.prism(4, 1.1, 2.4, 0.22, 0.18, 0.9, 0.18, bark, { top: 0.2, turn: [0, 0, -8] });
    s.prism(4, -0.12, 2, 0, 0.3, 1.3, 0.3, bark, { top: 0.35, turn: [-30, 0, 50] });
    s.prism(4, -0.26, 2.7, 0.14, 0.2, 1, 0.2, bark, { top: 0.2, turn: [46, 0, 6] });
  },

  tomb(s) {
    s.box(0, 0, 0.1, 1.16, 0.18, 0.86, GRAVE_STONE_DEEP);
    s.box(0, 0.14, 0, 0.84, 0.74, 0.3, 0xc3bccd);
    s.prism(8, 0, 0.86, -0.15, 0.84, 0.3, 0.84, 0xc3bccd, { turn: [90, 0, 0] });
    s.box(0, 0.5, 0.16, 0.14, 0.52, 0.08, GRAVE_STONE_DEEP);
    s.box(0, 0.72, 0.16, 0.42, 0.14, 0.08, GRAVE_STONE_DEEP);
    s.prism(4, -0.42, 0.14, 0.36, 0.26, 0.34, 0.26, 0x93bf6a, { top: 0 });
    s.prism(4, 0.42, 0.14, 0.32, 0.22, 0.28, 0.22, 0x93bf6a, { top: 0 });
  },

  pine(s) {
    s.prism(6, 0, 0, 0, 0.54, 1, 0.54, GRAVE_WOOD);
    s.prism(7, 0, 0.7, 0, 2.5, 1.7, 2.5, 0x6fb04e, { top: 0.36 });
    s.prism(7, 0, 1.9, 0, 2, 1.5, 2, 0x80c25a, { top: 0.32 });
    s.prism(7, 0, 3, 0, 1.4, 1.5, 1.4, 0x95d268, { top: 0 });
  },

  rock(s) {
    s.prism(6, 0, 0, 0, 1.6, 0.95, 1.4, 0xb4aeb6, { top: 0.55, turn: [0, 24, 0] });
    s.prism(5, 0.72, 0, 0.46, 0.8, 0.5, 0.74, 0xa19ba6, { top: 0.6 });
    s.prism(5, -0.7, 0, 0.4, 0.5, 0.3, 0.5, 0xc4bfc6, { top: 0.6 });
  },
};
