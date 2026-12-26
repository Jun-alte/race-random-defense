// 왕국군 모델. 깃발과 투구 술을 단 장난감 병정이다.
// 언데드의 뼈와 보라, 기계족의 강철과 황동에 섞이지 않게 살색, 나무, 가죽, 흰 천을 바탕으로 쓴다.
// 금은 테두리와 장식에, 은빛은 투구와 날붙이에만 쓴다.

import { PLINTH } from './models.js';
import { ARM, LEG_L, LEG_R, RECOIL, ROTOR, SPEAR, SPEAR_ARM, STILL, WHEEL, WING_L, WING_R, drawnBow, grip, person } from './shape.js';

const KINGDOM_DYE = 0xf6f0e6; // 진영 색을 입힐 바탕. 밝을수록 진영 색이 선명하다.
const KINGDOM_DYE_DEEP = 0xaca294; // 진영 색의 그늘진 부분
const KINGDOM_LINEN = 0xfdf8ea;
const KINGDOM_SKIN = 0xf6c9a0;
const KINGDOM_EYE = 0x47322a;
const KINGDOM_HAIR = 0x9c5a33;
const KINGDOM_BLOND = 0xf1c363;
const KINGDOM_LEATHER = 0xb57646;
const KINGDOM_LEATHER_DEEP = 0x80502f;
const KINGDOM_WOOD = 0xc99257;
const KINGDOM_WOOD_DEEP = 0x966239;
const KINGDOM_GOLD = 0xf9c73f;
const KINGDOM_SILVER = 0xd3dce6;
const KINGDOM_STONE = 0xe6d8b6;
const KINGDOM_STONE_DEEP = 0xbda67b;
const KINGDOM_FLOOR = 0xd8c699;
const KINGDOM_STRAW = 0xf2cf6b;
const KINGDOM_STRAW_DEEP = 0xd8aa49;
const KINGDOM_HORSE = 0xe6b26a;
const KINGDOM_MANE = 0xfff5e0;
const KINGDOM_LION = 0xe8ae58;
const KINGDOM_LIGHT = 0xfff0a0; // 성스러운 빛
const KINGDOM_FIRE = 0xff8b2c;
const KINGDOM_FIRE_CORE = 0xffe07a;
const KINGDOM_IRON = 0x353c4a; // 폭탄의 무쇠

// 조각 겉에 칠한 납작한 무늬(눈, 문장). (x, y, z)는 아래 변의 가운데다.
// side가 0이면 앞(+z)을, 1이나 -1이면 그쪽 옆(x)을 본다.
function KINGDOM_mark(s, x, y, z, w, h, color, side = 0) {
  const at = (right, up) => (side ? [x, y + up, z - right * side] : [x + right, y + up, z]);
  s.face([at(-w / 2, 0), at(w / 2, 0), at(w / 2, h), at(-w / 2, h)], color);
}

// 얼굴이 드러난 머리. y는 턱 밑, z는 머리 가운데다.
// 투구나 모자를 쓰면 tall을 줄여서 머리 모서리가 밖으로 나오지 않게 한다.
function KINGDOM_head(s, y, z, size = 0.6, tall = 0.92) {
  s.box(0, y, z, size, size * tall, size * 0.96, KINGDOM_SKIN);
  for (const d of [-1, 1]) {
    KINGDOM_mark(s, d * size * 0.24, y + size * 0.32, z + size * 0.48 + 0.02, size * 0.24, size * 0.26, KINGDOM_EYE);
  }
}

// 투구 꼭대기에서 솟아 뒤로 넘어가는 술
function KINGDOM_plume(s, y, z, size = 1) {
  s.box(0, y, z, 0.22 * size, 0.42 * size, 0.26 * size, KINGDOM_DYE, { top: 1.35, team: 1, turn: [-16, 0, 0], base: false });
  s.box(0, y + 0.33 * size, z - 0.02 * size, 0.3 * size, 0.78 * size, 0.3 * size, KINGDOM_DYE, {
    top: 0.5, team: 1, turn: [-106, 0, 0],
  });
}

// 건물 받침대. 높은 장식은 동상 뒤쪽(-z)에 두고 앞쪽은 낮게 한다.
function KINGDOM_base(s, level) {
  const top = PLINTH[level];
  s.box(0, 0, 0, 4.3, 0.24, 4.3, KINGDOM_DYE, { team: 1 });
  s.box(0, 0.24, 0, 3.6, top - 0.38, 3.6, KINGDOM_STONE_DEEP, { top: 0.95 });
  s.box(0, top - 0.14, 0, 3.4, 0.14, 3.4, KINGDOM_FLOOR);

  for (const d of [-1, 1]) {
    const x = d * 1.71;
    if (level === 0) {
      // 끝을 깎은 통나무와 나무통
      s.prism(6, x, 0.2, -1.84, 0.48, 1.2, 0.48, KINGDOM_WOOD);
      s.prism(6, x, 1.4, -1.84, 0.48, 0.36, 0.48, KINGDOM_STRAW, { top: 0 });
      s.prism(6, x - d * 0.52, 0.2, -1.86, 0.44, 0.8, 0.44, KINGDOM_WOOD_DEEP);
      s.prism(6, x - d * 0.52, 1, -1.86, 0.44, 0.32, 0.44, KINGDOM_STRAW, { top: 0 });
      s.prism(6, x, 0.2, 1.8, 0.5, 0.46, 0.5, KINGDOM_WOOD, { top: 0.9 });
      s.prism(6, x, 0.36, 1.8, 0.54, 0.12, 0.54, KINGDOM_GOLD);
    } else if (level === 1) {
      // 깃발을 꽂은 돌기둥
      s.prism(6, x, 0.2, -1.76, 0.66, 1.2, 0.66, KINGDOM_STONE, { top: 0.88 });
      s.prism(6, x, 1.38, -1.76, 0.75, 0.24, 0.75, KINGDOM_STONE_DEEP);
      s.box(x, 1.6, -1.76, 0.13, 1.24, 0.13, KINGDOM_WOOD_DEEP);
      s.box(x - d * 0.42, 2.14, -1.76, 0.76, 0.6, 0.1, KINGDOM_DYE, { team: 1 });
      s.prism(6, x, 0.2, 1.8, 0.54, 0.38, 0.54, KINGDOM_STONE);
      s.prism(6, x, 0.56, 1.8, 0.36, 0.24, 0.36, KINGDOM_GOLD, { top: 0.4 });
    } else if (level === 2) {
      // 고깔 지붕을 얹은 탑과 등불
      s.prism(6, x, 0.2, -1.74, 0.7, 1.5, 0.7, KINGDOM_STONE, { top: 0.94 });
      s.prism(6, x, 1.64, -1.74, 0.72, 0.16, 0.72, KINGDOM_GOLD);
      s.prism(6, x, 1.78, -1.74, 0.76, 0.96, 0.76, KINGDOM_DYE, { top: 0, team: 1 });
      s.prism(4, x, 2.52, -1.74, 0.2, 0.42, 0.2, KINGDOM_GOLD, { top: 0 });
      s.prism(6, x, 0.2, 1.78, 0.52, 0.38, 0.52, KINGDOM_STONE, { top: 1.15 });
      s.prism(5, x, 0.56, 1.78, 0.42, 0.46, 0.42, KINGDOM_LIGHT, { top: 0.2, glow: true });
    } else {
      // 금띠를 두른 성탑
      s.prism(6, x, 0.2, -1.74, 0.72, 2.1, 0.72, KINGDOM_STONE, { top: 0.94 });
      s.prism(6, x, 0.24, -1.74, 0.76, 0.24, 0.76, KINGDOM_GOLD);
      s.prism(6, x, 2.2, -1.74, 0.76, 0.2, 0.76, KINGDOM_GOLD);
      s.prism(6, x, 2.38, -1.74, 0.76, 1, 0.76, KINGDOM_DYE, { top: 0, team: 1 });
      s.prism(4, x, 3.12, -1.74, 0.24, 0.5, 0.24, KINGDOM_GOLD, { top: 0 });
      s.prism(6, x, 0.2, 1.78, 0.52, 0.38, 0.52, KINGDOM_GOLD, { top: 1.15 });
      s.prism(5, x, 0.56, 1.78, 0.44, 0.54, 0.44, KINGDOM_FIRE, { top: 0, glow: true });
    }
  }

  if (level < 3) {
    for (let i = 0; i <= level; i++) {
      s.box((i - level / 2) * 0.68, 0.24, 1.96, 0.46, 0.34, 0.36, KINGDOM_GOLD, { top: 0.6 });
    }
    return;
  }
  // 두 탑을 잇는 성벽과 그 위의 큰 왕관
  s.box(0, top - 0.24, 0, 3.54, 0.12, 3.54, KINGDOM_GOLD);
  s.box(0, 0.2, -1.84, 3, 1.66, 0.42, KINGDOM_STONE);
  for (const x of [-1.12, -0.74, 0.74, 1.12]) s.box(x, 1.84, -1.84, 0.24, 0.28, 0.46, KINGDOM_STONE_DEEP);
  s.box(0, 1.84, -1.82, 1.08, 0.3, 0.58, KINGDOM_GOLD);
  for (const x of [-0.42, 0, 0.42]) s.prism(4, x, 2.12, -1.82, 0.36, x ? 0.44 : 0.62, 0.5, KINGDOM_GOLD, { top: 0 });
  s.box(0, 0.24, 1.96, 1.7, 0.3, 0.36, KINGDOM_GOLD);
  for (const x of [-0.64, 0, 0.64]) s.prism(4, x, 0.52, 1.96, 0.42, x ? 0.4 : 0.56, 0.34, KINGDOM_GOLD, { top: 0 });
}

// 골드 상자의 아래쪽
function KINGDOM_chest(s) {
  s.box(0, 0, 0, 1.9, 0.98, 1.25, KINGDOM_WOOD, { top: 1.04 });
  for (const x of [-0.72, 0.72]) s.box(x, 0, 0, 0.2, 1, 1.34, KINGDOM_GOLD, { top: 1.04 });
}

// 창대는 항상 전방(+z)을 향한다. 팔꿈치부터 장갑까지는 손의 이동을 따라간다.
function kingdomLance(s, x, y, shoulder, reach, mounted) {
  const hand = shoulder + 0.42;
  const forward = mounted ? 1.47 : 1.14;
  const back = mounted ? 1.08 : 1.4;
  s.bind(SPEAR_ARM, reach, shoulder, hand);
  s.box(x, y - 0.09, (shoulder + hand) / 2, 0.22, 0.24, hand - shoulder, KINGDOM_LINEN, { base: true });
  s.bind(SPEAR, reach);
  s.box(x, y - 0.15, hand, 0.31, 0.31, 0.35, KINGDOM_LEATHER_DEEP, { base: true });
  s.box(x, y - 0.07, hand + (forward - back) / 2, 0.14, 0.14, forward + back,
    mounted ? KINGDOM_WOOD : KINGDOM_WOOD_DEEP, { base: true });
  const tip = hand + forward;
  if (mounted) s.prism(6, x, y, hand + 0.15, 0.46, 0.33, 0.46, KINGDOM_GOLD, { top: 0.35, turn: [90, 0, 0] });
  s.box(x, y - 0.4, tip - 0.3, 0.085, 0.37, 0.44, KINGDOM_DYE, { team: 1 });
  s.box(x, y - 0.12, tip - 0.04, 0.24, 0.24, 0.15, KINGDOM_GOLD);
  s.prism(4, x, y, tip, 0.31, 0.54, 0.31, KINGDOM_SILVER, { top: 0, turn: [90, 0, 0] });
  s.bind(STILL);
}

// 둥근 관자놀이와 각진 턱이 있는 왕국군 공통 얼굴.
function royalFace(s, y, z, w, h, beard = 0) {
  s.cut(0, y, z, w, h, w * 0.89, KINGDOM_SKIN, { top: 1.03 });
  for (const d of [-1, 1]) {
    s.prism(6, d * w * 0.224, y + h * 0.48, z + w * 0.44, w * 0.172, 0.041, h * 0.237, KINGDOM_EYE, { turn: [90, 0, 0] });
    s.box(d * w * 0.211, y + h * 0.617, z + w * 0.468, w * 0.24, h * 0.087, 0.056, KINGDOM_LEATHER_DEEP, { turn: [0, 0, d * 14] });
  }
  if (beard) s.gem(0, y - h * 0.32, z + w * 0.301, w * 0.924, h * 0.71, w * 0.529, beard, { top: 0.89 });
  s.prism(5, 0, y + h * 0.27, z + w * 0.448, w * 0.201, h * 0.189, w * 0.24, 0xe9a471, { top: 0.57 });
}

export const KINGDOM_MODELS = {
  // 민병대: 맨머리에 두건을 젖혀 쓰고 쇠스랑과 둥근 나무 방패를 들었다
  militia(s) {
    person(s, { skin: KINGDOM_SKIN, cloth: KINGDOM_DYE, legs: KINGDOM_LEATHER, head: 0, leftArm: false });
    royalFace(s, 1.338, 0.091, 0.849, 0.692, KINGDOM_HAIR);
    s.gem(0, 1.85, 0, 1.028, 0.466, 1.031, KINGDOM_HAIR);
    for (const d of [-1, 1]) s.prism(5, d * 0.267, 2.038, 0.291, 0.396, 0.354, 0.387, KINGDOM_HAIR, { top: 0, turn: [160, 0, d * 32] });
    s.box(0, 1.5, -0.26, 0.839, 0.57, 0.28, KINGDOM_HAIR);
    s.prism(6, 0, 1.02, -0.04, 1.16, 0.4, 1, KINGDOM_DYE, { top: 0.7, team: 1 }); // 어깨에 두른 천
    s.box(0, 1.24, -0.4, 0.66, 0.36, 0.4, KINGDOM_DYE, { top: 0.8, team: 1 }); // 젖힌 두건
    s.box(0, 0.4, 0, 0.92, 0.32, 0.66, KINGDOM_DYE, { top: 0.86, team: 1 }); // 윗옷 자락
    s.box(0, 0.7, 0, 0.82, 0.13, 0.56, KINGDOM_LEATHER_DEEP); // 허리띠
    s.box(-0.46, 0.84, 0.26, 0.22, 0.22, 0.52, KINGDOM_SKIN);
    s.prism(8, -0.52, 0.94, 0.48, 1.2, 0.14, 1.2, KINGDOM_WOOD, { turn: [90, -38, 0] }); // 방패
    s.prism(8, -0.59, 0.94, 0.565, 0.92, 0.08, 0.92, KINGDOM_DYE, { team: 1, turn: [90, -38, 0], base: false });
    s.prism(6, -0.625, 0.94, 0.615, 0.438, 0.16, 0.438, KINGDOM_GOLD, { top: 0.6, turn: [90, -38, 0], base: false });
    s.box(0.53, 0.92, 0.04, 0.42, 0.46, 0.5, KINGDOM_DYE, { top: 0.86, team: 1, base: true }); // 소매
    s.bind(SPEAR_ARM, 0.62, 0.04, 0.44).box(0.54, 0.96, 0.24, 0.2, 0.22, 0.4, KINGDOM_SKIN, { base: true });
    s.bind(SPEAR, 0.62).box(0.54, 0.91, 0.44, 0.28, 0.3, 0.28, KINGDOM_LEATHER, { base: true });
    s.box(0.54, 1, 0.12, 0.12, 0.12, 1.8, KINGDOM_WOOD_DEEP, { base: true }); // 쇠스랑
    s.box(0.54, 0.99, 1.02, 0.64, 0.14, 0.13, KINGDOM_SILVER, { base: true });
    for (const x of [-0.26, 0, 0.26]) {
      s.box(0.54 + x, 1.06, 1.07, 0.12, 0.44, 0.12, KINGDOM_SILVER, { top: 0.2, turn: [90, 0, 0] });
    }
    s.bind(STILL);
  },

  // 장궁병: 깃 달린 뾰족 모자, 키보다 큰 활
  bowman(s) {
    person(s, { skin: KINGDOM_SKIN, cloth: KINGDOM_LEATHER, legs: KINGDOM_LINEN, wide: 0.92, head: 0, team: 0, leftArm: false });
    royalFace(s, 1.295, 0.108, 0.807, 0.609);
    s.box(0, 1.38, -0.24, 0.818, 0.553, 0.32, KINGDOM_BLOND);
    s.prism(3, 0, 1.782, 0.04, 0.743, 0.174, 0.938, 0x236e59, { team: 0.16, turn: [0, 180, 0], base: false }); // 앞이 뾰족한 챙
    s.gem(0, 1.834, -0.039, 1.153, 0.631, 1.086, 0x28875f, { top: 0.16, turn: [-32, 0, 0] });
    s.gem(-0.31, 1.334, 0.033, 0.374, 0.682, 0.543, KINGDOM_BLOND);
    s.gem(0.318, 1.862, -0.19, 0.251, 1.166, 0.489, 0xe53332, { top: 0, turn: [-48, 0, -15] });
    s.box(0.3, 1.8, -0.04, 0.12, 1.05, 0.28, KINGDOM_LINEN, { top: 0.5, turn: [-50, 0, -12], base: false }); // 깃
    s.box(0, 1.02, -0.04, 1.06, 0.32, 0.78, KINGDOM_DYE, { top: 0.78, team: 1 }); // 어깨 망토
    s.box(0, 0.44, -0.48, 0.96, 0.76, 0.12, KINGDOM_DYE, { top: 0.84, team: 1, turn: [14, 0, 0], base: false });
    s.prism(5, 0.18, 0.66, -0.54, 0.34, 0.72, 0.3, KINGDOM_WOOD, { turn: [-4, 0, -16], base: false }); // 화살통
    s.box(0.38, 1.34, -0.58, 0.24, 0.24, 0.2, KINGDOM_LINEN, { turn: [-4, 0, -16], base: false });
    drawnBow(s, {
      span: 1.089, arm: KINGDOM_LINEN, hand: KINGDOM_SKIN, wood: KINGDOM_WOOD_DEEP,
      trim: KINGDOM_GOLD, shaft: KINGDOM_WOOD, feather: 0xe62c1f,
    });
  },

  // 창병: 앞뒤로 긴 투구와 작은 깃발이 달린 창
  pikeman(s) {
    const steel = 0xc8cada, shade = 0x787b91, white = 0xe7e6f1, blue = 0x1644db;
    const navy = 0x122775, black = 0x15152a, gold = 0xffba28;
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? LEG_L : LEG_R, 0, 0.71, 0);
      s.cut(d * 0.32, 0, 0.067, 0.39, 0.29, 0.52, shade, { top: 0.57, turn: [0, d * 13, 0] });
      s.box(d * 0.32, 0.177, 0, 0.25, 0.53, 0.29, black, { turn: [0, 0, d * 15] });
      s.prism(6, d * 0.293, 0.399, 0, 0.4, 0.27, 0.46, steel, { top: 0.82, turn: [0, 0, d * 17] });
    }
    s.bind(STILL);
    s.gem(0, 0.74, 0, 0.91, 0.76, 0.69, blue, { top: 0.8 });
    s.prism(6, 0, 0.489, 0, 1.08, 0.38, 0.8, navy, { top: 0.69 });
    s.prism(4, 0, 0.814, 0.345, 0.49, 0.548, 0.14, blue, { top: 0.04, turn: [163, 0, 0] });
    s.cut(0, 0.804, 0, 0.865, 0.155, 0.73, 0x713e2c);
    s.box(0, 0.773, 0.383, 0.29, 0.204, 0.085, gold);
    s.box(0, 0.811, 0.434, 0.17, 0.127, 0.046, 0x814129);
    for (const d of [-1, 1]) {
      s.cut(d * 0.516, 1.083, -0.02, 0.486, 0.35, 0.69, shade, { top: 0.74 });
      s.gem(d * 0.496, 1.226, 0, 0.611, 0.33, 0.75, steel, { top: 0.59 });
    }
    // 두 볼가리개 사이로 검게 이어진 T자 눈구멍.
    s.cut(0, 1.351, 0.03, 0.851, 0.713, 0.806, black, { top: 1.07 });
    s.prism(8, 0, 1.37, -0.06, 0.93, 0.536, 0.78, shade, { top: 1.04 });
    for (const d of [-1, 1]) {
      s.cut(d * 0.225, 1.39, 0.335, 0.368, 0.355, 0.356, steel, { top: 1.05, turn: [0, d * 14, 0] });
      s.cut(d * 0.392, 1.422, 0.013, 0.195, 0.584, 0.556, steel);
      s.box(d * 0.183, 1.717, 0.451, 0.392, 0.184, 0.091, 0x0e0e1a, { turn: [0, d * 13, d * 11] });
    }
    s.prism(8, 0, 1.899, 0.044, 1.05, 0.151, 1.023, steel, { top: 0.96 });
    s.prism(8, 0, 2.04, 0.044, 1.008, 0.398, 0.982, white, { top: 0.112 });
    // 푸른 볏은 뒤쪽으로 크게 휘어 끝이 위로 살짝 말린다.
    s.gem(0, 2.311, -0.043, 0.377, 0.539, 0.526, navy, { top: 0.87, turn: [-45, 0, 0] });
    s.gem(0, 2.623, -0.241, 0.462, 0.848, 0.465, blue, { top: 0.748, turn: [-88, 0, 0] });
    s.prism(6, 0, 2.642, -0.548, 0.489, 0.184, 0.505, KINGDOM_DYE, { team: 1, turn: [-88, 0, 0] });
    s.gem(0, 2.659, -0.897, 0.384, 0.744, 0.439, 0x1c3bc0, { top: 0.55, turn: [-154, 0, 0] });
    s.prism(5, 0, 2.081, -1.167, 0.263, 0.444, 0.242, navy, { top: 0.09, turn: [-63, 0, 0] });
    // 연꼴 방패의 테와 정면을 각각 같은 윤곽으로 만든다.
    s.box(-0.579, 0.92, 0.229, 0.289, 0.308, 0.61, black);
    s.tilt(-0.701, 0.919, 0.472, [0, -26, 0], () => {
      const outline = [[0, -0.751], [0.504, -0.11], [0.542, 0.394], [0, 0.741], [-0.542, 0.394], [-0.504, -0.11]];
      const layer = (f, z) => outline.map(([x, y]) => [x * f - 0.701, 0.919 + y * f, z]);
      const back = layer(1, 0.359), front = layer(1, 0.559), field = layer(0.79, 0.612);
      s.face([...back].reverse(), shade);
      for (let i = 0; i < 6; i++) {
        const j = (i + 1) % 6;
        s.face([back[i], back[j], front[j], front[i]], shade);
        s.face([front[i], front[j], field[j], field[i]], i % 2 ? white : steel);
      }
      s.face(field, blue, 0.16);
      s.prism(4, -0.701, 0.974, 0.612, 0.35, 0.153, 0.35, gold, { top: 0, turn: [90, 0, 45] });
    });
    // 창자루와 손은 같은 중심으로 기울어진 뒤 전방으로 찌른다.
    s.bind(SPEAR_ARM, 0.91, 0, 0.42);
    s.box(0.607, 0.944, 0.185, 0.249, 0.293, 0.486, black, { base: true });
    s.bind(SPEAR, 0.91, 1.1, 0.42);
    s.tilt(0.631, 1.1, 0.42, [19, 0, 0], () => {
      s.prism(6, 0.631, 0.154, 0.42, 0.139, 2.072, 0.141, KINGDOM_WOOD_DEEP, { base: true });
      s.cut(0.631, 0.947, 0.42, 0.333, 0.331, 0.353, shade);
      s.prism(6, 0.631, 2.166, 0.42, 0.282, 0.156, 0.282, gold);
      s.prism(4, 0.631, 2.298, 0.42, 0.154, 0.244, 0.154, shade, { top: 2.48 });
      s.prism(4, 0.631, 2.542, 0.42, 0.381, 0.491, 0.381, white, { top: 0 });
      s.box(0.695, 1.903, 0.41, 0.123, 0.331, 0.553, KINGDOM_DYE, { team: 1, turn: [0, 0, -8] });
      s.prism(4, 0.739, 2.036, 0.239, 0.099, 0.579, 0.345, KINGDOM_DYE, { top: 0, team: 1, turn: [-121, 0, 0] });
    });
    s.bind(STILL);
  },

  // 사냥매: 뒤로 젖힌 긴 날개와 부채꼴 꼬리
  falcon(s) {
    s.box(0, 0.2, -0.08, 0.5, 0.46, 1, KINGDOM_LEATHER, { top: 0.8 });
    s.box(0, 0.12, 0.16, 0.44, 0.34, 0.6, KINGDOM_LINEN);
    s.cut(0, 0.408, 0.513, 0.646, 0.617, 0.624, KINGDOM_LINEN, { top: 0.74 });
    s.gem(0, 0.211, 0.291, 0.631, 0.516, 0.755, KINGDOM_LINEN);
    for (const d of [-1, 1]) s.box(d * 0.171, 0.733, 0.787, 0.183, 0.108, 0.086, KINGDOM_EYE, { turn: [0, d * 16, d * 24] });
    s.prism(4, 0, 0.693, 0.721, 0.306, 0.497, 0.342, KINGDOM_GOLD, { top: 0, turn: [112, 0, 0], base: false }); // 부리
    s.prism(3, 0, 0.36, -0.84, 0.48, 0.1, 0.56, KINGDOM_DYE, { team: 1, turn: [0, 180, 0] }); // 꼬리
    s.box(0, 0.35, -1.16, 0.82, 0.12, 0.16, KINGDOM_LINEN);
    for (const d of [-1, 1]) {
      KINGDOM_mark(s.bind(STILL), d * 0.294, 0.66, 0.6, 0.17, 0.17, KINGDOM_EYE, d);
      s.box(d * 0.15, 0, 0.02, 0.14, 0.2, 0.28, KINGDOM_GOLD); // 발톱
      s.bind(d < 0 ? WING_L : WING_R, d * 0.2, 0.56, 0.1);
      for (let i = 0; i < 3; i++) s.prism(5, d * (1.037 + 0.228 * i), 0.583, 0.061, 0.332, 0.947 - 0.07 * i, 0.15, i % 2 ? KINGDOM_MANE : 0xa95e2f, { top: 0.06, turn: [-90, -d * 39, 0] });
      s.box(d * 0.66, 0.54, 0.04, 0.94, 0.1, 0.72, KINGDOM_DYE, { team: 1, base: true });
      s.box(d * 0.66, 0.53, 0.42, 0.98, 0.14, 0.15, KINGDOM_LEATHER, { base: true });
      s.box(d * 1.42, 0.54, -0.1, 0.8, 0.1, 0.56, KINGDOM_DYE, { team: 1, turn: [0, d * 28, 0] });
      s.box(d * 1.575, 0.53, 0.19, 0.82, 0.14, 0.15, KINGDOM_LEATHER, { turn: [0, d * 28, 0] });
      s.prism(3, d * 1.84, 0.55, -0.36, 0.24, 0.08, 0.52, KINGDOM_LINEN, { turn: [0, d * -50, 0] }); // 깃
      s.prism(3, d * 0.46, 0.55, -0.42, 0.26, 0.08, 0.36, KINGDOM_LINEN, { base: true });
      s.prism(3, d * 0.92, 0.55, -0.42, 0.26, 0.08, 0.36, KINGDOM_LINEN, { base: true });
    }
  },

  // 검사: 넓은 어깨 갑옷, 몸만큼 큰 칼, 긴 투구 술
  swordsman(s) {
    person(s, { skin: KINGDOM_SKIN, cloth: KINGDOM_DYE, legs: KINGDOM_LEATHER, arms: KINGDOM_LINEN, wide: 1.08, head: 0 });
    s.cut(0, 1.356, 0.063, 0.895, 0.797, 0.897, 0x212848);
    s.prism(8, 0, 1.906, 0.06, 1.077, 0.389, 1.026, KINGDOM_SILVER, { top: 0.716 });
    s.cut(0, 1.342, 0.244, 0.834, 0.339, 0.641, KINGDOM_SILVER);
    s.cut(0, 1.524, 0.518, 0.146, 0.595, 0.131, KINGDOM_GOLD);
    for (const d of [-1, 1]) {
      s.cut(d * 0.403, 1.41, 0.081, 0.153, 0.618, 0.608, KINGDOM_SILVER);
      s.box(d * 0.172, 1.74, 0.527, 0.228, 0.072, 0.047, KINGDOM_LIGHT, { glow: true, turn: [0, 0, d * 13] });
    }
    s.gem(0, 2.144, 0.204, 0.385, 0.719, 0.654, 0xe64149, { turn: [-39, 0, 0] });
    s.prism(6, 0, 2.492, -0.166, 0.351, 0.843, 0.493, 0xb9223a, { top: 0.06, turn: [-115, 0, 0] });
    s.box(0, 0.44, 0, 0.92, 0.32, 0.66, KINGDOM_DYE, { top: 0.86, team: 1 });
    s.box(0, 0.72, 0, 0.84, 0.14, 0.56, KINGDOM_GOLD); // 허리띠
    s.prism(6, -0.64, 1, 0, 0.72, 0.12, 0.86, KINGDOM_GOLD);
    s.prism(6, -0.64, 1.1, 0, 0.68, 0.4, 0.8, KINGDOM_DYE, { top: 0.6, team: 1 });
    grip(s, { arms: KINGDOM_LINEN, wide: 1.08 });
    s.prism(6, 0.64, 1, 0, 0.72, 0.12, 0.86, KINGDOM_GOLD, { base: true });
    s.prism(6, 0.64, 1.1, 0, 0.68, 0.4, 0.8, KINGDOM_DYE, { top: 0.6, team: 1 });
    s.box(0.58, 0.58, 0.02, 0.14, 0.4, 0.16, KINGDOM_LEATHER_DEEP, { turn: [42, 0, 0] });
    s.cut(0.58, 0.86, 0.27, 0.198, 1.521, 0.441, KINGDOM_SILVER, { top: 0.79, turn: [42, 0, 0] });
    s.prism(4, 0.58, 1.949, 1.25, 0.146, 0.423, 0.36, KINGDOM_LINEN, { top: 0, turn: [42, 0, 0] }); // 큰 칼
    s.box(0.58, 0.86, 0.27, 0.2, 0.16, 0.78, KINGDOM_GOLD, { turn: [42, 0, 0] });
  },

  // 사제: 흰 옷, 높은 관, 빛나는 지팡이
  priest(s) {
    s.prism(7, 0, 0, 0, 1.3, 0.16, 1.2, KINGDOM_GOLD);
    s.prism(7, 0, 0.14, 0, 1.24, 1.14, 1.14, KINGDOM_LINEN, { top: 0.56 });
    s.prism(7, 0, 0.8, -0.02, 1.34, 0.56, 1.2, KINGDOM_DYE, { top: 0.52, team: 1 }); // 어깨 망토
    s.box(0, 0.18, -0.68, 1.06, 0.92, 0.16, KINGDOM_DYE, { top: 0.84, team: 1, turn: [12, 0, 0], base: false });
    s.box(0, 0.22, 0.53, 0.34, 0.68, 0.12, KINGDOM_DYE, { team: 1, turn: [-12, 0, 0], base: false }); // 앞에 늘어뜨린 띠
    royalFace(s, 1.271, 0.106, 0.735, 0.616, KINGDOM_MANE);
    s.box(0, 1.34, -0.18, 0.58, 0.36, 0.18, KINGDOM_MANE);
    s.box(0, 1.781, 0.05, 0.866, 0.176, 0.836, KINGDOM_GOLD);
    s.box(0, 1.931, 0.05, 0.772, 0.348, 0.723, KINGDOM_DYE, { top: 1.06, team: 1 }); // 관
    s.prism(4, 0, 2.264, 0.05, 0.826, 0.547, 0.77, KINGDOM_DYE, { top: 0, team: 1 });
    KINGDOM_mark(s, 0, 1.959, 0.46, 0.149, 0.373, KINGDOM_GOLD);
    KINGDOM_mark(s, 0, 2.063, 0.461, 0.41, 0.115, KINGDOM_GOLD);
    s.box(-0.54, 0.8, 0.32, 0.32, 0.34, 0.62, KINGDOM_LINEN);
    s.box(-0.54, 1.1, 0.6, 0.42, 0.12, 0.48, KINGDOM_LEATHER_DEEP); // 책
    s.box(-0.54, 1.18, 0.6, 0.36, 0.1, 0.4, KINGDOM_LINEN);
    s.bind(RECOIL).box(0.54, 0.8, 0.32, 0.32, 0.34, 0.62, KINGDOM_LINEN);
    s.prism(5, 0.58, 0, 0.66, 0.15, 1.84, 0.15, KINGDOM_WOOD_DEEP);
    s.prism(4, 0.58, 1.7, 0.66, 0.26, 0.2, 0.26, KINGDOM_GOLD, { top: 1.7 });
    s.prism(6, 0.58, 1.88, 0.66, 0.36, 0.2, 0.36, KINGDOM_LIGHT, { top: 1.5, glow: true });
    for (const d of [-1, 1]) s.prism(5, 0.58 + d * 0.133, 1.776, 0.691, 0.183, 0.668, 0.175, KINGDOM_GOLD, { top: 0.17, turn: [0, 0, -d * 27] });
    s.prism(6, 0.58, 2.08, 0.66, 0.54, 0.32, 0.54, KINGDOM_LIGHT, { top: 0.3, glow: true });
  },

  // 석궁병: 넓은 챙 투구, 등에 진 방패, 커다란 석궁
  crossbow(s) {
    person(s, { skin: KINGDOM_SKIN, cloth: KINGDOM_LEATHER, legs: KINGDOM_LEATHER_DEEP, team: 0, head: 0, leftArm: false });
    royalFace(s, 1.249, 0.091, 0.782, 0.646, 0x5b3223);
    s.prism(8, 0, 1.786, 0.05, 1.452, 0.16, 1.399, KINGDOM_DYE, { top: 0.92, team: 1 });
    s.cut(0, 1.87, 0.054, 0.988, 0.448, 0.968, 0x8192a8, { top: 0.571 });
    s.prism(4, 0, 2.159, 0.04, 0.22, 0.298, 0.791, KINGDOM_GOLD, { top: 0.444 });
    s.box(0, 0.28, -0.5, 1.1, 1.26, 0.18, KINGDOM_DYE, { team: 1 }); // 등에 진 방패
    s.box(0, 0.28, -0.6, 0.2, 1.28, 0.12, KINGDOM_GOLD);
    s.box(0, 0.84, -0.6, 1.12, 0.2, 0.12, KINGDOM_GOLD);
    s.box(0, 0.44, 0, 0.88, 0.32, 0.62, KINGDOM_DYE, { top: 0.88, team: 1 }); // 윗옷 자락
    s.bind(RECOIL);
    s.box(-0.34, 0.92, 0.42, 0.22, 0.22, 0.9, KINGDOM_SKIN, { turn: [0, 22, 0], base: false });
    s.box(0.42, 0.92, 0.2, 0.22, 0.22, 0.56, KINGDOM_SKIN);
    s.cut(0.06, 0.953, 0.66, 0.376, 0.316, 1.59, KINGDOM_WOOD); // 석궁
    s.box(0.06, 0.94, 1.38, 0.36, 0.36, 0.14, KINGDOM_GOLD);
    s.box(0.06, 1.24, 0.82, 0.13, 0.13, 1.2, KINGDOM_LINEN);
    s.prism(4, 0.06, 1.3, 1.4, 0.24, 0.34, 0.24, KINGDOM_SILVER, { top: 0, turn: [90, 0, 0] });
    for (const d of [-1, 1]) {
      s.gem(0.06 + d * 0.854, 0.95, 0.929, 0.291, 0.324, 0.362, KINGDOM_GOLD);
      s.box(0.06 + d * 0.46, 1.02, 1.12, 0.98, 0.2, 0.24, KINGDOM_WOOD_DEEP, { turn: [0, d * 24, 0], base: false });
      s.box(0.06 + d * 0.44, 1.12, 0.72, 0.96, 0.08, 0.08, KINGDOM_LINEN, { turn: [0, d * -27, 0], base: false }); // 시위
    }
  },

  // 기병: 갈기가 흰 밝은 말, 앞으로 겨눈 긴 창
  cavalry(s) {
    for (const [joint, x, z] of [[LEG_L, -0.23, 0.6], [LEG_R, 0.23, 0.6], [LEG_R, -0.23, -0.7], [LEG_L, 0.23, -0.7]]) {
      s.bind(joint, 0, 0.9, z).box(x, 0.2, z, 0.24, 0.72, 0.28, KINGDOM_HORSE);
      s.box(x, 0, z + 0.03, 0.3, 0.26, 0.36, KINGDOM_MANE);
    }
    s.bind(STILL).box(0, 0.78, -0.05, 0.66, 0.6, 1.74, KINGDOM_HORSE, { top: 0.88 });
    s.box(0, 1.14, 0.62, 0.4, 0.9, 0.5, KINGDOM_HORSE, { top: 0.86, turn: [34, 0, 0], base: false });
    s.box(0, 1.64, 1.26, 0.4, 0.42, 0.84, KINGDOM_HORSE, { top: 0.86 });
    s.box(0, 1.6, 1.62, 0.36, 0.34, 0.22, KINGDOM_MANE);
    s.box(0, 1.28, 0.36, 0.18, 0.92, 0.28, KINGDOM_MANE, { turn: [34, 0, 0], base: false }); // 갈기
    s.box(0, 1.22, -0.86, 0.22, 0.9, 0.28, KINGDOM_MANE, { top: 0.6, turn: [-150, 0, 0] }); // 꼬리
    s.box(0, 0.46, -0.2, 0.96, 0.12, 1.24, KINGDOM_GOLD);
    s.box(0, 0.56, -0.2, 0.92, 0.88, 1.2, KINGDOM_DYE, { top: 0.82, team: 1 }); // 안장 천
    for (const d of [-1, 1]) {
      KINGDOM_mark(s, d * 0.2, 1.82, 1.24, 0.18, 0.17, KINGDOM_EYE, d);
      s.prism(4, d * 0.13, 2.02, 0.98, 0.16, 0.26, 0.16, KINGDOM_HORSE, { top: 0 });
      s.box(d * 0.48, 0.8, 0.06, 0.2, 0.66, 0.32, KINGDOM_LEATHER_DEEP); // 다리
    }

    s.box(0, 1.36, -0.22, 0.64, 0.66, 0.46, KINGDOM_DYE, { top: 1.14, team: 1 });
    royalFace(s, 1.961, -0.157, 0.726, 0.549);
    s.prism(6, 0, 2.407, -0.17, 0.883, 0.341, 0.897, KINGDOM_SILVER, { top: 0.6 });
    KINGDOM_plume(s, 2.629, -0.2, 1.017);
    s.gem(0, 1.481, 1.477, 0.56, 0.577, 0.68, KINGDOM_HORSE, { top: 0.6 });
    for (const d of [-1, 1]) {
      s.gem(d * 0.417, 1.766, -0.238, 0.521, 0.496, 0.617, KINGDOM_SILVER);
      s.prism(5, d * 0.226, 1.673, 1.371, 0.12, 0.338, 0.167, KINGDOM_GOLD, { turn: [-14, 0, 0] });
      s.gem(d * 0.182, 1.232, 0.428, 0.336, 0.963, 0.49, KINGDOM_MANE, { top: 0.04, turn: [30, 0, 0] });
    }
    s.box(-0.58, 1.26, -0.06, 0.16, 0.72, 0.66, KINGDOM_DYE, { team: 1 }); // 방패
    s.prism(4, -0.58, 1.27, -0.06, 0.16, 0.36, 0.66, KINGDOM_DYE, { top: 0, team: 1, turn: [180, 0, 0], base: false });
    KINGDOM_mark(s, -0.68, 1.26, -0.06, 0.16, 0.66, KINGDOM_GOLD, -1);
    KINGDOM_mark(s, -0.685, 1.58, -0.06, 0.52, 0.16, KINGDOM_GOLD, -1);
    s.box(0.52, 1.66, -0.2, 0.46, 0.42, 0.6, KINGDOM_DYE, { top: 0.7, team: 1, base: true });
    kingdomLance(s, 0.61, 1.64, -0.2, 0.8, true);
  },

  // 마법사: 챙 넓은 뾰족 모자, 흰 수염, 손 위에서 도는 불덩이
  mage(s) {
    s.prism(7, 0, 0, 0, 1.3, 0.16, 1.2, KINGDOM_GOLD);
    s.prism(7, 0, 0.14, 0, 1.24, 1.04, 1.14, KINGDOM_DYE_DEEP, { top: 0.58, team: 1 });
    s.prism(7, 0, 0.88, -0.02, 1.2, 0.36, 1.08, KINGDOM_LINEN, { top: 0.68 }); // 털 깃
    royalFace(s, 1.142, 0.153, 0.78, 0.596, KINGDOM_MANE);
    s.gem(0, 1.358, 0.431, 0.693, 0.858, 0.457, KINGDOM_MANE, { top: 0.061, turn: [156, 0, 0] });
    for (const d of [-1, 1]) s.prism(5, d * 0.144, 1.278, 0.521, 0.272, 0.629, 0.207, KINGDOM_LINEN, { top: 0.06, turn: [156, 0, d * 27] }); // 수염
    s.prism(8, 0, 1.645, 0.05, 1.718, 0.133, 1.59, 0x3a2792, { top: 0.92, team: 0.15 }); // 모자
    s.prism(6, 0, 1.68, 0, 0.88, 0.2, 0.86, KINGDOM_GOLD);
    s.prism(6, 0, 1.86, 0, 0.949, 0.54, 0.931, 0x4631a8, { top: 0.56, turn: [-8, 0, 0], base: false });
    s.prism(6, 0, 2.36, -0.07, 0.51, 0.778, 0.55, 0x503db7, { top: 0, turn: [-56, 0, 0] });
    s.box(-0.54, 0.76, 0.26, 0.34, 0.36, 0.66, KINGDOM_DYE, { team: 1 });
    s.box(-0.54, 0.84, 0.6, 0.2, 0.2, 0.18, KINGDOM_SKIN);
    s.bind(RECOIL).box(0.54, 0.76, 0.3, 0.34, 0.36, 0.7, KINGDOM_DYE, { team: 1 });
    s.box(0.54, 0.86, 0.68, 0.22, 0.22, 0.22, KINGDOM_SKIN);
    s.gem(0, 1.664, 0.532, 0.309, 0.426, 0.178, KINGDOM_FIRE_CORE, { top: 0.107, glow: true });
    s.bind(ROTOR, 0.56, 0, 0.86); // 불덩이
    s.prism(6, 0.56, 1.24, 0.86, 0.3, 0.28, 0.3, KINGDOM_FIRE, { top: 2.1, glow: true, base: true });
    s.prism(6, 0.56, 1.52, 0.86, 0.63, 0.62, 0.63, KINGDOM_FIRE, { top: 0, glow: true });
    s.box(0.56, 1.36, 0.86, 0.68, 0.2, 0.22, KINGDOM_FIRE_CORE, { glow: true, base: true });
    s.box(0.56, 1.36, 0.86, 0.22, 0.2, 0.68, KINGDOM_FIRE_CORE, { glow: true, base: true });
  },

  // 투석기: 축에 걸린 긴 팔이 넘어가며 돌을 던진다
  catapult(s) {
    for (const z of [-0.76, 0.76]) {
      for (const d of [-1, 1]) {
        s.bind(WHEEL, 0, 0.46, z).prism(8, d * 0.7 + 0.09, 0.46, z, 0.92, 0.18, 0.92, KINGDOM_WOOD_DEEP, { turn: [0, 0, 90] });
        KINGDOM_mark(s, d * 0.8, 0.12, z, 0.18, 0.68, KINGDOM_STRAW, d); // 바큇살
        KINGDOM_mark(s, d * 0.8, 0.37, z, 0.68, 0.18, KINGDOM_STRAW, d);
      }
    }
    s.bind(STILL).box(0, 0.42, 0, 0.9, 0.14, 2.2, KINGDOM_WOOD);
    s.box(0, 0.4, -1.12, 1.2, 0.3, 0.22, KINGDOM_WOOD_DEEP);
    for (const d of [-1, 1]) {
      s.box(d * 0.5, 0.42, 0, 0.2, 0.58, 2.36, KINGDOM_DYE, { team: 1 }); // 진영 색을 칠한 옆판
      s.box(d * 0.42, 0.8, 0, 0.18, 0.72, 0.56, KINGDOM_WOOD, { top: 0.5 });
    }
    s.box(0, 1.28, 0, 1.24, 0.18, 0.18, KINGDOM_GOLD); // 축
    s.box(0, 0.5, 1.12, 1.36, 0.96, 0.16, KINGDOM_DYE, { team: 1, turn: [-24, 0, 0], base: false }); // 앞 가림판
    s.box(0, 0.74, 1.09, 0.4, 0.4, 0.12, KINGDOM_GOLD, { turn: [-24, 0, 0], base: false });
    s.box(-0.5, 0.98, -1.02, 0.12, 1.4, 0.12, KINGDOM_WOOD_DEEP);
    s.box(-0.5, 1.8, -1.42, 0.1, 0.56, 0.8, KINGDOM_DYE, { team: 1 }); // 깃발
    s.prism(5, 0.16, 0.54, -0.74, 0.46, 0.34, 0.46, KINGDOM_STONE, { top: 0.6 }); // 쌓아 둔 돌
    s.bind(ARM, 0, 1.36, 0).box(0, 0.86, -0.14, 0.2, 2.06, 0.22, KINGDOM_WOOD, { top: 0.75, turn: [16, 0, 0], base: false });
    s.box(0, 0.64, -0.2, 0.6, 0.46, 0.52, KINGDOM_LEATHER_DEEP, { turn: [16, 0, 0] }); // 추
    s.prism(6, 0, 2.62, 0.3, 0.44, 0.22, 0.44, KINGDOM_LEATHER, { top: 1.3, turn: [-74, 0, 0] });
    s.prism(6, 0, 2.67, 0.16, 0.5, 0.34, 0.5, KINGDOM_STONE, { top: 0.6, turn: [-74, 0, 0], base: false }); // 던질 돌
  },

  // 성기사: 커다란 망토, 등 뒤의 황금 태양, 빛나는 망치
  paladin(s) {
    person(s, { skin: KINGDOM_SKIN, cloth: KINGDOM_LINEN, legs: KINGDOM_LINEN, arms: KINGDOM_LINEN, wide: 1.2, team: 0, head: 0 });
    s.cut(0, 1.376, 0.083, 0.884, 0.712, 0.868, 0x242447);
    for (const d of [-1, 1]) {
      s.cut(d * 0.246, 1.34, 0.349, 0.382, 0.317, 0.424, KINGDOM_LINEN, { turn: [0, d * 15, 0] });
      s.box(d * 0.186, 1.696, 0.51, 0.28, 0.068, 0.042, KINGDOM_LIGHT, { glow: true });
      s.gem(d * 0.467, 1.791, -0.14, 0.281, 0.872, 0.536, KINGDOM_GOLD, { top: 0.061, turn: [-33, 0, -d * 33] });
    }
    s.cut(0, 1.542, 0.559, 0.133, 0.513, 0.145, KINGDOM_GOLD);
    s.prism(8, 0, 1.803, 0.06, 1.012, 0.187, 1.031, KINGDOM_GOLD);
    s.prism(8, 0, 1.978, 0.05, 0.956, 0.352, 0.942, KINGDOM_LINEN, { top: 0.5 });
    s.box(0, 1.42, -0.18, 0.72, 0.38, 0.34, KINGDOM_LINEN);
    s.box(0, 0.38, 0, 1.12, 0.46, 0.84, KINGDOM_DYE, { top: 0.84, team: 1 }); // 허리 아래 천
    s.box(0, 0.3, 0.42, 0.5, 0.96, 0.12, KINGDOM_LINEN); // 앞자락
    KINGDOM_mark(s, 0, 0.44, 0.5, 0.16, 0.7, KINGDOM_GOLD);
    KINGDOM_mark(s, 0, 0.78, 0.505, 0.44, 0.16, KINGDOM_GOLD);
    s.box(0, 0.06, -0.98, 2.1, 0.22, 0.26, KINGDOM_GOLD, { turn: [20, 0, 0], base: false });
    s.box(0, 0.26, -0.91, 2.04, 1.34, 0.2, KINGDOM_DYE, { top: 0.6, team: 1, turn: [20, 0, 0], base: false }); // 망토
    s.prism(8, 0, 1.7, -0.36, 1.16, 0.1, 1.16, KINGDOM_DYE, { turn: [46, 0, 0], team: 1 }); // 태양. 둘레는 진영 색이다
    s.prism(8, 0, 1.76, -0.3, 0.7, 0.08, 0.7, KINGDOM_LIGHT, { turn: [46, 0, 0], glow: true, base: false });
    for (const [x, y, z, a, b] of [[0, 2.09, -0.72, -44, 0], [0.42, 1.95, -0.59, -27, -59], [-0.42, 1.95, -0.59, -27, 59]]) {
      s.prism(4, x, y, z, 0.32, 0.5, 0.2, KINGDOM_GOLD, { top: 0, turn: [a, 0, b], base: false }); // 햇살
    }
    for (const d of [-1, 1]) {
      s.bind(STILL).box(d * 0.92, 0.16, -0.52, 0.2, 1.2, 0.94, KINGDOM_DYE, { top: 0.74, team: 1, turn: [10, 0, d * 14], base: false });
      s.box(d * 0.44, 1.8, -0.02, 0.13, 0.66, 0.44, KINGDOM_LINEN, { top: 0.6, turn: [-30, 0, d * -26], base: false }); // 투구 날개
      if (d > 0) grip(s, { arms: KINGDOM_LINEN, wide: 1.2 });
      s.prism(6, d * 0.72, 1, 0, 0.84, 0.14, 0.96, KINGDOM_GOLD, { base: true });
      s.prism(6, d * 0.72, 1.12, 0, 0.78, 0.44, 0.9, KINGDOM_DYE, { top: 0.55, team: 1 }); // 어깨 갑옷
    }
    s.box(0.64, 0.46, 0.12, 0.15, 1.6, 0.15, KINGDOM_LEATHER_DEEP, { turn: [32, 0, 0] });
    // 망치. 떼로 모이면 위에서 망치부터 보이므로 진영 색을 입히고, 빛은 가운데 띠에만 둔다.
    s.cut(0.64, 1.78, 0.94, 0.62, 0.56, 1.24, KINGDOM_DYE, { team: 1, turn: [32, 0, 0] });
    s.box(0.64, 1.78, 0.94, 0.62, 0.6, 0.24, KINGDOM_LIGHT, { glow: true, turn: [32, 0, 0] });
    s.box(0.64, 1.53, 1.33, 0.62, 0.62, 0.09, KINGDOM_GOLD, { turn: [32, 0, 0] });
    s.box(0.64, 2, 0.55, 0.62, 0.62, 0.09, KINGDOM_GOLD, { turn: [32, 0, 0] });
  },

  // 그리핀 기사: 사자 몸, 독수리 머리와 날개, 등에 탄 기사
  gryphon(s) {
    s.box(0, 0.5, -0.34, 0.74, 0.64, 1.5, KINGDOM_LION, { top: 0.86 });
    s.box(0, 0.44, 0.46, 0.84, 0.88, 0.68, KINGDOM_LINEN, { top: 0.78 });
    s.box(0, 1.06, 0.66, 0.54, 0.7, 0.56, KINGDOM_LINEN, { top: 0.9, turn: [26, 0, 0], base: false });
    s.box(0, 1.52, 1.1, 0.58, 0.52, 0.72, KINGDOM_LINEN, { top: 0.84 });
    s.prism(4, 0, 1.74, 1.33, 0.36, 0.58, 0.38, KINGDOM_GOLD, { top: 0, turn: [116, 0, 0], base: false }); // 부리
    s.box(0, 0.82, -1.02, 0.17, 0.86, 0.17, KINGDOM_LION, { turn: [-112, 0, 0], base: false }); // 꼬리
    s.prism(4, 0, 0.54, -1.72, 0.36, 0.52, 0.36, KINGDOM_HAIR, { top: 0, turn: [-100, 0, 0] });
    for (const d of [-1, 1]) {
      KINGDOM_mark(s.bind(STILL), d * 0.28, 1.76, 1.22, 0.22, 0.2, KINGDOM_EYE, d);
      s.prism(4, d * 0.18, 1.98, 0.96, 0.18, 0.4, 0.18, KINGDOM_LION, { top: 0, turn: [-34, 0, d * -10], base: false }); // 귀
      s.box(d * 0.28, 0, 0.6, 0.26, 0.52, 0.34, KINGDOM_GOLD); // 앞발
      s.box(d * 0.32, 0, -0.8, 0.3, 0.6, 0.48, KINGDOM_LION);
      s.box(d * 0.42, 0.78, -0.16, 0.2, 0.52, 0.32, KINGDOM_LEATHER_DEEP); // 기사의 다리
      s.bind(d < 0 ? WING_L : WING_R, d * 0.36, 1.1, 0.1);
      s.box(d * 0.98, 1.06, -0.04, 1.24, 0.12, 1.12, KINGDOM_DYE, { team: 1, base: true });
      s.box(d * 0.98, 1.05, 0.55, 1.28, 0.18, 0.2, KINGDOM_LINEN, { base: true });
      s.box(d * 1.88, 1.06, -0.18, 0.8, 0.12, 0.86, KINGDOM_DYE, { team: 1, turn: [0, d * 22, 0] });
      s.box(d * 2.06, 1.05, 0.27, 0.86, 0.18, 0.18, KINGDOM_LINEN, { turn: [0, d * 22, 0] });
      for (const [x, z, a] of [[0.62, -0.72, 0], [1.14, -0.72, 0], [1.72, -0.68, -16], [2.28, -0.46, -52]]) {
        s.prism(3, d * x, 1.075, z, 0.3, 0.09, 0.5, KINGDOM_LINEN, { turn: [0, d * a, 0] }); // 깃. 날개보다 얇아야 겹친 면이 깜빡이지 않는다
      }
    }

    s.bind(STILL).box(0, 1.1, -0.36, 0.62, 0.68, 0.46, KINGDOM_DYE, { top: 1.12, team: 1 });
    KINGDOM_head(s, 1.76, -0.28, 0.46, 0.64);
    s.prism(6, 0, 2.04, -0.3, 0.66, 0.28, 0.68, KINGDOM_GOLD, { top: 0.6 });
    KINGDOM_plume(s, 2.24, -0.32, 0.85);
    s.box(0, 0.98, -0.86, 0.86, 0.82, 0.14, KINGDOM_DYE, { top: 0.72, team: 1, turn: [22, 0, 0], base: false }); // 망토
    s.bind(STILL).box(0.42, 1.39, -0.32, 0.34, 0.35, 0.42, KINGDOM_LINEN);
    kingdomLance(s, 0.51, 1.49, -0.32, 0.74, true);
  },

  // 유닛이 벌어 온 금화. 세워 놓고 돌린다.
  coin(s) {
    s.prism(10, 0, 0.55, -0.1, 1.1, 0.2, 1.1, KINGDOM_GOLD, { turn: [90, 0, 0], glow: true });
    for (const z of [-0.13, 0.1]) s.prism(10, 0, 0.55, z, 0.74, 0.03, 0.74, KINGDOM_STRAW_DEEP, { turn: [90, 0, 0], glow: true });
  },

  // 골드 상자. 잠겨 있을 때와 열렸을 때
  chest(s) {
    KINGDOM_chest(s);
    s.prism(8, 0.97, 0.98, 0, 1.25, 1.94, 1.25, KINGDOM_WOOD, { turn: [0, 0, 90] });
    for (const x of [-0.72, 0.72]) s.prism(8, x + 0.1, 0.98, 0, 1.36, 0.2, 1.36, KINGDOM_GOLD, { turn: [0, 0, 90] });
    s.box(0, 0.62, 0.68, 0.46, 0.5, 0.16, KINGDOM_GOLD, { glow: true });
    s.box(0, 0.72, 0.77, 0.12, 0.2, 0.04, KINGDOM_EYE);
  },
  chestOpen(s) {
    KINGDOM_chest(s);
    s.prism(8, 0, 0.82, 0, 1.6, 0.4, 1.05, KINGDOM_GOLD, { top: 0.55, glow: true });
    for (const [x, z, turn] of [[-0.45, 0.2, 20], [0.35, 0.3, -30], [0.05, -0.15, 70]]) {
      s.prism(8, x, 1.05, z, 0.46, 0.1, 0.46, KINGDOM_STRAW_DEEP, { turn: [24, turn, 12], glow: true });
    }
    s.box(0, 0.92, -0.62, 1.94, 1.05, 0.32, KINGDOM_WOOD_DEEP, { turn: [-24, 0, 0] });
    for (const x of [-0.72, 0.72]) s.box(x, 0.92, -0.6, 0.2, 1.08, 0.38, KINGDOM_GOLD, { turn: [-24, 0, 0] });
  },

  // 폭탄. 쓸 수 있는 진영의 탑 위에 떠 있다. 심지의 불꽃은 장면이 그린다
  bomb(s) {
    s.prism(10, 0, 0, 0, 0.8, 0.45, 0.8, KINGDOM_IRON, { top: 1.75, base: true });
    s.prism(10, 0, 0.45, 0, 1.4, 0.5, 1.4, KINGDOM_IRON);
    s.prism(10, 0, 0.95, 0, 1.4, 0.4, 1.4, KINGDOM_IRON, { top: 0.55 });
    s.prism(8, 0, 1.33, 0, 0.5, 0.2, 0.5, KINGDOM_SILVER);
    s.prism(6, 0, 0.5, 0, 1.5, 0.3, 1.5, KINGDOM_DYE, { team: 1 });
    s.box(0.1, 1.42, 0, 0.12, 0.4, 0.12, KINGDOM_STRAW, { turn: [0, 0, -50] });
  },

  kingdom0: (s) => KINGDOM_base(s, 0),
  kingdom1: (s) => KINGDOM_base(s, 1),
  kingdom2: (s) => KINGDOM_base(s, 2),
  kingdom3: (s) => KINGDOM_base(s, 3),

  // 깃발. 어느 쪽에서 봐도 보이게 큰 깃발과 세모 깃발을 직각으로 단다.
  banner(s) {
    s.prism(6, 0, 0, 0, 0.9, 0.3, 0.9, KINGDOM_STONE_DEEP, { top: 0.8 });
    s.prism(5, 0, 0.2, 0, 0.19, 3.6, 0.19, KINGDOM_WOOD_DEEP);
    s.prism(4, 0, 3.72, 0, 0.3, 0.46, 0.3, KINGDOM_GOLD, { top: 0 });
    for (const [x, a] of [[0.5, -12], [1.31, 14]]) {
      s.box(x, 2.3, 0, 0.88, 1.24, 0.1, KINGDOM_DYE, { team: 1, turn: [0, a, 0] });
      s.box(x, 2.76, 0, 0.88, 0.32, 0.14, KINGDOM_LINEN, { turn: [0, a, 0] });
    }
    s.prism(3, 0.06, 1.66, 0.52, 0.46, 0.12, 0.86, KINGDOM_DYE, { team: 1, turn: [0, 180, 90] });
  },

  haystack(s) {
    s.prism(8, 0, 0, 0, 1.9, 0.72, 1.7, KINGDOM_STRAW, { top: 0.88 });
    s.prism(8, 0, 0.7, 0, 1.66, 0.62, 1.48, KINGDOM_STRAW, { top: 0.36 });
    s.prism(8, 0, 0.34, 0, 1.92, 0.12, 1.72, KINGDOM_STRAW_DEEP);
    s.box(1.12, 0, 0.44, 0.8, 0.5, 0.56, KINGDOM_STRAW_DEEP, { turn: [0, 24, 0], base: false });
    s.box(1.12, 0, 0.44, 0.16, 0.53, 0.6, KINGDOM_LEATHER_DEEP, { turn: [0, 24, 0], base: false });
    s.box(-0.3, 0.8, 0.5, 0.12, 1.5, 0.12, KINGDOM_WOOD_DEEP, { turn: [-18, 0, 14] }); // 꽂아 둔 쇠스랑 자루
  },
};
