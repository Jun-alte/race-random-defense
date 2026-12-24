// 언데드 모델.
// 위에서 작게 내려다봐도 구별되도록 덩어리를 굵게 하고, 위와 옆에서 보이는 곳에 진영 색을 넓게 입힌다.

import { PLINTH } from './models.js';
import { ARM, LEG_L, LEG_R, RECOIL, STILL, WING_L, WING_R, eyes, grip, person } from './shape.js';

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
function boneSkull(s, y, z, size = 1, { eye = BONE_HOLLOW, glow = false } = {}) {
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

export const UNDEAD_MODELS = {
  // 해골병사: 머리띠를 두르고 칼을 들었다
  skeleton(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_DYE, head: 0 });
    boneSkull(s, 1.36, 0.06);
    s.box(0, 1.75, 0.05, 0.7, 0.14, 0.68, GRAVE_DYE, { team: 1 });
    s.box(0, 1.5, -0.32, 0.2, 0.36, 0.1, GRAVE_DYE, { team: 1 });
    s.box(-0.52, 1.14, 0, 0.46, 0.28, 0.6, GRAVE_DYE, { top: 0.7, team: 1 });
    grip(s, { arms: BONE_LIGHT });
    s.box(0.52, 1.14, 0, 0.46, 0.28, 0.6, GRAVE_DYE, { top: 0.7, team: 1, turn: UNDEAD_CLOSED });
    s.box(0.54, 0.8, 0.18, 0.13, 1.25, 0.26, GRAVE_STEEL, { turn: [42, 0, 0] });
    s.box(0.54, 0.86, 0.24, 0.34, 0.12, 0.42, GRAVE_GOLD, { turn: [42, 0, 0] });
  },

  // 해골궁수: 진영 색 두건과 큰 활
  archer(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_VIOLET, wide: 0.92, head: 0, team: 0, leftArm: false });
    boneSkull(s, 1.36, 0.14, 0.84);
    s.box(0, 1.28, -0.1, 0.96, 0.78, 0.9, GRAVE_DYE, { top: 0.6, team: 1 });
    s.prism(4, 0, 1.8, -0.3, 0.44, 0.56, 0.44, GRAVE_DYE, { top: 0, team: 1, turn: [-70, 0, 0] }); // 뒤로 처진 두건 끝
    s.box(0, 1.04, -0.04, 1.08, 0.34, 0.76, GRAVE_DYE, { top: 0.82, team: 1 });
    s.prism(5, 0.14, 0.62, -0.44, 0.34, 0.76, 0.32, GRAVE_WOOD, { turn: [-6, 0, 18] });
    s.box(-0.1, 1.32, -0.52, 0.24, 0.24, 0.2, BONE_LIGHT, { turn: [-6, 0, 18] }); // 화살 깃
    s.bind(RECOIL);
    s.box(-0.38, 0.94, 0.46, 0.22, 0.22, 0.86, BONE_LIGHT);
    s.box(0.4, 0.94, 0.22, 0.22, 0.22, 0.52, BONE_LIGHT);
    s.box(-0.38, 1.02, 0.96, 0.14, 0.86, 0.16, GRAVE_WOOD, { turn: [-28, 0, 0] });
    s.box(-0.38, 1.08, 0.96, 0.14, 0.86, 0.16, GRAVE_WOOD, { turn: [208, 0, 0] });
    s.box(-0.24, 1.06, 0.62, 0.1, 0.1, 1.2, BONE_SHADE); // 화살
  },

  // 좀비: 두 팔을 앞으로 뻗었다
  zombie(s) {
    person(s, { skin: GRAVE_ROT, cloth: GRAVE_DYE, legs: GRAVE_STONE_DEEP, wide: 1.16, head: 0, leftArm: false });
    s.box(0, 1.36, 0.08, 0.72, 0.62, 0.66, GRAVE_ROT, { turn: [5, 0, -7] });
    s.box(0.06, 1.94, 0.06, 0.56, 0.16, 0.5, GRAVE_PLUM, { top: 0.8, turn: [5, 0, -7] });
    eyes(s, 1.62, 0.44, 0xfff6d0, { gap: 0.17, size: 0.18 });
    s.box(0.02, 1.43, 0.44, 0.36, 0.1, 0.08, BONE_HOLLOW);
    s.box(0, 1.05, -0.06, 1.2, 0.36, 0.66, GRAVE_DYE, { top: 0.84, team: 1 }); // 어깨와 등
    for (const d of [-1, 1]) {
      if (d > 0) s.bind(ARM, 0.52, 1.2, 0);
      s.box(d * 0.52, 1.06, 0.66, 0.28, 0.26, 0.9, GRAVE_ROT, { turn: UNDEAD_CLOSED });
      s.box(d * 0.54, 1, 0.12, 0.42, 0.4, 0.56, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
    }
  },

  // 흡혈박쥐: 몸보다 훨씬 큰 날개
  bat(s) {
    s.prism(6, 0, 0, -0.02, 0.5, 0.72, 0.5, GRAVE_VIOLET, { top: 1.1 });
    s.box(0, 0.56, 0.16, 0.6, 0.5, 0.52, GRAVE_VIOLET, { top: 0.9 });
    eyes(s, 0.74, 0.42, GRAVE_EMBER, { gap: 0.14, size: 0.15, glow: true });
    s.box(0, 0.58, 0.44, 0.24, 0.12, 0.08, BONE_LIGHT); // 송곳니
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.2, 1, 0.1, 0.24, 0.42, 0.16, GRAVE_VIOLET, { top: 0, turn: [0, 0, d * -14] });
      s.bind(d < 0 ? WING_L : WING_R, d * 0.22, 0.6, 0);
      s.box(d * 0.68, 0.56, -0.08, 0.95, 0.1, 0.86, GRAVE_DYE, { team: 1, turn: UNDEAD_CLOSED });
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
    s.box(0, 0.92, 0.68, 0.6, 0.54, 0.6, GRAVE_ASH, { top: 0.9 });
    s.box(0, 0.88, 0.98, 0.38, 0.16, 0.12, BONE_LIGHT); // 이빨
    eyes(s, 1.16, 0.97, GRAVE_EMBER, { gap: 0.15, size: 0.15, glow: true });
    for (const [y, z, h] of [[0.9, -0.36, 0.44], [1.14, -0.1, 0.52], [1.32, 0.16, 0.44]]) {
      s.prism(4, 0, y, z, 0.24, h, 0.24, BONE_LIGHT, { top: 0, turn: [-34, 0, 0] });
    }
    for (const d of [-1, 1]) {
      s.bind(STILL).prism(4, d * 0.28, 1.28, 0.62, 0.18, 0.46, 0.2, GRAVE_ASH, { top: 0, turn: [-20, 0, d * -38] }); // 귀
      if (d > 0) s.bind(ARM, 0.54, 1.12, 0.3);
      s.box(d * 0.56, 0.3, 0.62, 0.26, 0.9, 0.3, GRAVE_ASH, { turn: [-20, 0, 0] });
      for (const x of [-0.12, 0.12]) {
        s.prism(4, d * 0.56 + x, 0.36, 0.68, 0.16, 0.6, 0.16, BONE_LIGHT, { top: 0, turn: [112, 0, 0] });
      }
    }
  },

  // 주술사: 넓게 퍼진 로브, 뾰족한 두건, 초록 빛 지팡이
  warlock(s) {
    s.prism(7, 0, 0, 0, 1.36, 0.16, 1.26, GRAVE_PLUM);
    s.prism(7, 0, 0.14, 0, 1.3, 1.08, 1.2, GRAVE_DYE_DEEP, { top: 0.52, team: 1 });
    s.prism(7, 0, 0.86, 0, 1.24, 0.52, 1.12, GRAVE_DYE, { top: 0.56, team: 1 }); // 어깨 덮개
    boneSkull(s, 1.24, 0.16, 0.84, { eye: GRAVE_FLAME, glow: true });
    s.prism(6, 0, 1.18, -0.06, 1.02, 1.3, 0.98, GRAVE_VIOLET, { top: 0.06, turn: [-12, 0, 0] });
    s.box(-0.54, 0.8, 0.34, 0.34, 0.34, 0.62, GRAVE_VIOLET);
    s.prism(6, -0.54, 0.86, 0.72, 0.28, 0.3, 0.28, GRAVE_FLAME, { top: 0.5, glow: true });
    s.bind(RECOIL).box(0.54, 0.8, 0.34, 0.34, 0.34, 0.62, GRAVE_VIOLET);
    s.prism(5, 0.56, 0, 0.68, 0.16, 1.8, 0.16, GRAVE_WOOD);
    s.prism(4, 0.56, 1.66, 0.68, 0.3, 0.2, 0.3, GRAVE_GOLD, { top: 1.4 });
    s.prism(6, 0.56, 1.84, 0.68, 0.5, 0.52, 0.5, GRAVE_FLAME, { top: 0.5, glow: true });
  },

  // 해골 방패병: 몸 앞을 감싸는 큰 방패
  guard(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_STONE_DEEP, wide: 1.08, head: 0, team: 0 });
    boneSkull(s, 1.36, 0.06);
    s.prism(6, 0, 1.7, 0.02, 1, 0.42, 1, GRAVE_STEEL, { top: 0.72 });
    s.box(0, 1.98, -0.08, 0.22, 0.42, 1, GRAVE_DYE, { top: 0.8, team: 1 }); // 투구 깃
    s.box(0, 0.42, -0.36, 0.94, 0.96, 0.16, GRAVE_DYE, { top: 0.9, team: 1 });
    s.box(-0.08, 0.12, 0.74, 0.8, 1.42, 0.18, GRAVE_DYE, { team: 1 });
    s.box(-0.65, 0.12, 0.55, 0.56, 1.32, 0.18, GRAVE_DYE, { team: 1, turn: [0, -44, 0] });
    s.box(0.49, 0.12, 0.55, 0.56, 1.32, 0.18, GRAVE_DYE, { team: 1, turn: [0, 44, 0] });
    s.box(-0.08, 1.5, 0.74, 0.86, 0.12, 0.26, GRAVE_STEEL);
    s.prism(6, -0.08, 0.86, 0.8, 0.42, 0.12, 0.42, GRAVE_GOLD, { turn: [90, 0, 0] });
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
    s.box(0, 1.36, 0.14, 0.5, 0.5, 0.42, BONE_HOLLOW); // 어두운 얼굴
    s.prism(6, 0, 1.22, -0.1, 0.94, 0.94, 0.9, GRAVE_DYE, { top: 0.22, team: 1, turn: [-8, 0, 0] });
    eyes(s, 1.54, 0.36, GRAVE_FLAME, { gap: 0.12, size: 0.15, glow: true });
    s.box(-0.5, 0.98, 0.26, 0.28, 0.3, 0.66, GRAVE_GHOST);
    s.box(-0.5, 1, 0.64, 0.18, 0.18, 0.2, BONE_LIGHT);
    s.bind(RECOIL).box(0.5, 0.98, 0.26, 0.28, 0.3, 0.66, GRAVE_GHOST);
    s.box(0.5, 0.2, 0.44, 0.13, 2.1, 0.13, GRAVE_WOOD, { turn: [8, 0, 0] });
    s.box(0.5, 2.08, 1.08, 0.12, 0.34, 0.9, GRAVE_STEEL, { turn: [10, 0, 0] });
    s.prism(4, 0.5, 2.14, 1.42, 0.12, 0.66, 0.34, GRAVE_STEEL, { top: 0, turn: [128, 0, 0] });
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
    s.box(0, 1.52, 0.2, 0.54, 0.48, 0.52, GRAVE_ROT);
    s.box(0, 1.84, 0.19, 0.68, 0.24, 0.68, GRAVE_DYE, { top: 0.82, team: 1 }); // 머릿수건
    eyes(s, 1.66, 0.47, 0xfff6d0, { gap: 0.13, size: 0.14 });
    s.box(-0.88, 0.58, 0.1, 0.44, 0.92, 0.5, GRAVE_ROT, { turn: [0, 0, -14] });
    s.box(-0.9, 0.36, 0.34, 0.14, 0.14, 0.6, GRAVE_STEEL);
    s.box(-0.9, 0.42, 0.58, 0.14, 0.42, 0.14, GRAVE_STEEL);
    s.bind(ARM, 0.74, 1.4, 0).box(0.88, 0.58, 0.1, 0.44, 0.92, 0.5, GRAVE_FLESH, { turn: [0, 0, 14] });
    s.box(0.92, 0.6, 0.48, 0.16, 0.18, 0.5, GRAVE_WOOD, { turn: UNDEAD_CLOSED });
    s.box(0.92, 0.5, 1.12, 0.14, 0.7, 0.92, GRAVE_STEEL, { turn: UNDEAD_CLOSED });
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
    s.prism(6, 0, 2.1, -0.14, 0.74, 0.62, 0.74, GRAVE_STONE_DEEP, { top: 0.72 });
    s.box(0, 2.28, 0.2, 0.44, 0.14, 0.12, GRAVE_FLAME, { glow: true });
    for (const d of [-1, 1]) {
      s.bind(STILL).box(d * 0.48, 0.78, 0.04, 0.2, 0.7, 0.36, GRAVE_STONE_DEEP); // 다리
      s.prism(4, d * 0.3, 2.42, -0.14, 0.26, 0.76, 0.26, BONE_LIGHT, { top: 0, turn: [0, 0, d * -42] }); // 뿔
      if (d > 0) s.bind(ARM, 0.58, 2, -0.2);
      s.box(d * 0.6, 1.34, -0.1, 0.26, 0.62, 0.3, GRAVE_STONE_DEEP, { turn: UNDEAD_CLOSED });
      s.box(d * 0.6, 1.84, -0.2, 0.56, 0.38, 0.68, GRAVE_DYE, { top: 0.68, team: 1, turn: UNDEAD_CLOSED });
    }
    s.box(0.62, 1.4, 0.04, 0.16, 2, 0.4, GRAVE_STEEL, { top: 0.8, turn: [46, 0, 0] });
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

  // 해골 광부: 노란 안전모와 곡괭이
  minerBone(s) {
    person(s, { skin: BONE_LIGHT, cloth: GRAVE_DYE, legs: GRAVE_VIOLET, head: 0 });
    s.box(0, 1.36, 0.06, 0.6, 0.48, 0.58, BONE_LIGHT);
    eyes(s, 1.5, 0.36, BONE_HOLLOW, { gap: 0.15, size: 0.18 });
    s.prism(6, 0, 1.74, 0.08, 0.96, 0.14, 1, GRAVE_GOLD);
    s.prism(6, 0, 1.86, 0.02, 0.78, 0.32, 0.78, GRAVE_GOLD, { top: 0.6 });
    s.box(0, 1.88, 0.4, 0.26, 0.22, 0.16, 0xfff4b8, { glow: true });
    s.prism(5, 0, 0.68, -0.46, 0.78, 0.64, 0.56, GRAVE_DYE, { top: 0.72, team: 1 }); // 자루
    s.box(0, 1.2, -0.44, 0.34, 0.18, 0.28, GRAVE_GOLD, { top: 0.6 });
    grip(s, { arms: BONE_LIGHT }).box(0.54, 0.76, 0.14, 0.14, 1.3, 0.14, GRAVE_WOOD, { turn: [36, 0, 0] });
    s.box(0.54, 1.66, 0.8, 0.16, 0.22, 0.56, GRAVE_STEEL, { turn: [36, 0, 0] });
    s.prism(4, 0.54, 1.58, 1.1, 0.16, 0.46, 0.22, GRAVE_STEEL, { top: 0, turn: [138, 0, 0] });
    s.prism(4, 0.54, 1.92, 0.62, 0.16, 0.46, 0.22, GRAVE_STEEL, { top: 0, turn: [-66, 0, 0] });
  },

  undead0: (s) => graveBase(s, 0),
  undead1: (s) => graveBase(s, 1),
  undead2: (s) => graveBase(s, 2),
  undead3: (s) => graveBase(s, 3),

  // 성벽 한 토막. 양쪽 진영이 돌려 쓸 수 있게 앞뒤(x) 모양이 같다.
  wallUndead(s) {
    s.box(0, 0, 0, 1.16, 0.34, 4.2, GRAVE_STONE_DEEP);
    s.box(0, 0.3, -1.38, 0.96, 1.2, 1.36, GRAVE_STONE, { top: 0.94 });
    s.box(0, 0.3, 0, 1, 1.36, 1.4, 0xb8b0c6, { top: 0.94 });
    s.box(0, 0.3, 1.38, 0.96, 1.14, 1.36, GRAVE_STONE, { top: 0.94 });
    s.box(0, 0.72, 0, 1.08, 0.44, 4.08, GRAVE_DYE, { team: 1 });
    for (const [z, h] of [[-1.72, 1.1], [-1.02, 0.86], [1.02, 0.86], [1.72, 1.1]]) {
      s.prism(5, 0, 1.38, z, 0.46, h, 0.46, BONE_LIGHT, { top: 0 });
    }
    s.box(0, 1.6, 0, 0.72, 0.62, 0.7, BONE_LIGHT, { top: 0.8 }); // 해골
    for (const d of [-1, 1]) {
      for (const z of [-0.17, 0.17]) s.box(d * 0.34, 1.72, z, 0.1, 0.2, 0.2, GRAVE_FLAME, { glow: true });
    }
  },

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
