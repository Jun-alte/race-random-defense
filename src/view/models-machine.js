// 기계족 모델과 모든 종족이 함께 쓰는 광산

import { ARM, AUGER, ROTARY_BARREL, LEG_L, LEG_R, RECOIL, ROTOR, SAW, STILL, WHEEL, person } from './shape.js';

const MACHINE_LIGHT = 0xd6dde2; // 밝은 강철. 진영 색을 입힐 바탕으로도 쓴다.
const MACHINE_STEEL = 0xa9b4bd;
const MACHINE_DEEP = 0x717d88;
const MACHINE_DARK = 0x3d454e;
const MACHINE_BRASS = 0xdca93a;
const MACHINE_COPPER = 0xcb733f;
const MACHINE_GOLD = 0xf8cb45;
const MACHINE_GLOW = 0x86ecff;
const MACHINE_LAMP = 0xfff2b8;
const MACHINE_WOOD = 0x9c6c41;

const MACHINE_TOPS = [0.7, 0.85, 1, 1.2]; // models.js의 PLINTH와 같다
const MACHINE_RIMS = [MACHINE_COPPER, MACHINE_LIGHT, MACHINE_BRASS, MACHINE_GOLD]; // 레벨마다 받침대 테두리 색
const MACHINE_CLOSED = [0, 0, 0]; // 팔을 쳐들면 밑면이 드러나는 조각에 turn으로 주어 밑면을 막는다

// 톱니바퀴나 톱날. axis는 원판이 보는 방향이고 (x, y, z)는 한가운데다.
// 이는 원판보다 조금 긴 막대를 여러 개 겹쳐서 만든다.
export function machineGear(s, axis, x, y, z, size, thick, color, bars = 4) {
  const long = size * 1.26;
  const wide = size * 0.25;
  const flat = thick * 0.8;
  if (axis === 'x') s.prism(8, x + thick / 2, y, z, size, thick, size, color, { turn: [0, 0, 90] });
  else if (axis === 'y') s.prism(8, x, y - thick / 2, z, size, thick, size, color);
  else s.prism(8, x, y, z - thick / 2, size, thick, size, color, { turn: [90, 0, 0] });
  for (let k = 0; k < bars; k++) {
    const degree = (k * 180) / bars;
    const up = (Math.cos((degree * Math.PI) / 180) * long) / 2;
    const over = (Math.sin((degree * Math.PI) / 180) * long) / 2;
    if (axis === 'x') s.box(x, y - up, z - over, flat, long, wide, color, { turn: [degree, 0, 0] });
    else if (axis === 'y') s.box(x, y - flat / 2, z, long, flat, wide, color, { turn: [0, degree, 0] });
    else s.box(x + over, y - up, z, wide, long, flat, color, { turn: [0, 0, degree] });
  }
  return s;
}

function machineLegs(s, gap, w, h, d, color) {
  s.bind(LEG_L, 0, h, 0).box(-gap, 0, 0.03, w, h + 0.06, d, color);
  s.bind(LEG_R, 0, h, 0).box(gap, 0, 0.03, w, h + 0.06, d, color);
  return s.bind(STILL);
}

// 건물 받침대. 유닛 동상이 설 가운데 3×3은 비워 두고, 모서리 장식은 가운데에서 1.5~2.15 떨어진 곳에만 둔다.
function machineBase(s, level) {
  const top = MACHINE_TOPS[level];
  s.box(0, 0, 0, 4.3, 0.24, 4.3, MACHINE_LIGHT, { team: 1 });
  s.box(0, 0.24, 0, 3.75, top - 0.4, 3.75, MACHINE_DEEP, { top: 0.94 });
  s.box(0, top - 0.2, 0, 3.66, 0.16, 3.66, MACHINE_RIMS[level], { top: 0.97 });
  s.box(0, top - 0.1, 0, 3.02, 0.1, 3.02, MACHINE_STEEL);

  const front = 1.82; // 동상을 가리지 않게 앞쪽 장식은 낮다
  for (const x of [-front, front]) {
    if (level === 0) {
      // 파이프
      s.prism(6, x, 0.24, -front, 0.4, 1, 0.4, MACHINE_COPPER);
      s.prism(6, x, 1.24, -front, 0.54, 0.2, 0.54, MACHINE_BRASS);
      s.prism(6, x, 0.24, front, 0.4, 0.34, 0.4, MACHINE_COPPER);
      s.prism(6, x, 0.58, front, 0.54, 0.16, 0.54, MACHINE_BRASS);
    } else if (level === 1) {
      // 굴뚝
      s.prism(6, x, 0.24, -front, 0.54, 1.7, 0.54, MACHINE_COPPER, { top: 0.8 });
      s.prism(6, x, 1.94, -front, 0.54, 0.24, 0.54, MACHINE_DARK);
      s.prism(6, x, 0.24, front, 0.5, 0.4, 0.5, MACHINE_BRASS);
      s.prism(6, x, 0.64, front, 0.34, 0.24, 0.34, MACHINE_GLOW, { glow: true, top: 0.7 });
    } else if (level === 2) {
      // 도는 톱니와 전등
      s.prism(6, x, 0.24, -front, 0.5, 1.7, 0.5, MACHINE_STEEL, { top: 0.8 });
      s.prism(6, x, 2.14, -front, 0.32, 0.36, 0.32, MACHINE_GLOW, { glow: true, top: 0.6 });
      s.prism(6, x, 0.24, front, 0.4, 0.4, 0.4, MACHINE_STEEL);
      s.prism(6, x, 0.8, front, 0.3, 0.24, 0.3, MACHINE_GLOW, { glow: true, top: 0.7 });
      machineGear(s.bind(ROTOR, x, 0, -front), 'y', x, 2.04, -front, 0.49, 0.2, MACHINE_BRASS, 3);
      machineGear(s.bind(ROTOR, x, 0, front), 'y', x, 0.72, front, 0.49, 0.2, MACHINE_BRASS, 3);
      s.bind(STILL);
    } else {
      // 금 장식 안테나 탑
      s.box(x, 0.24, -front, 0.58, 2, 0.58, MACHINE_LIGHT, { top: 0.6, team: 1 });
      s.box(x, 0.24, -front, 0.64, 0.5, 0.64, MACHINE_GOLD);
      s.box(x, 1.4, -front, 0.56, 0.2, 0.56, MACHINE_GOLD);
      s.box(x, 2.24, -front, 0.52, 0.2, 0.52, MACHINE_GOLD);
      s.prism(6, x, 2.44, -front, 0.34, 0.6, 0.34, MACHINE_GLOW, { glow: true, top: 0.2 });
      s.prism(6, x, 0.24, front, 0.54, 0.5, 0.54, MACHINE_GOLD, { top: 0.8 });
      s.prism(6, x, 0.74, front, 0.34, 0.3, 0.34, MACHINE_GLOW, { glow: true, top: 0.6 });
    }
  }
  if (level === 0) s.prism(6, front, 0.9, -front, 0.28, 2 * front, 0.28, MACHINE_COPPER, { turn: [0, 0, 90] });

  // 앞면의 레벨 표시
  if (level === 3) {
    s.box(0, 0.24, 2, 1.5, 0.26, 0.24, MACHINE_GOLD);
    s.box(-0.56, 0.5, 2, 0.38, 0.38, 0.24, MACHINE_GOLD, { top: 0.1 });
    s.box(0, 0.5, 2, 0.46, 0.56, 0.24, MACHINE_GOLD, { top: 0.1 });
    s.box(0.56, 0.5, 2, 0.38, 0.38, 0.24, MACHINE_GOLD, { top: 0.1 });
    s.box(0, 0.3, 2.1, 0.24, 0.16, 0.1, MACHINE_GLOW, { glow: true });
  } else {
    for (let k = 0; k <= level; k++) s.box((k - level / 2) * 0.62, 0.24, 2, 0.42, 0.34, 0.22, MACHINE_GOLD, { top: 0.8 });
  }
}

// 검은 관절, 황동 핀, 두꺼운 주황색 외장과 푸른 단안 렌즈.
const RIG_BLACK = 0x19212a;
const RIG_GREY = 0x465563;
const RIG_ORANGE = 0xe66b24;
const RIG_BRONZE = 0xa74a20;
const RIG_EYE = 0x36defd;

function rigBoots(s, gap, height, heavy = false) {
  for (const d of [-1, 1]) {
    const x = d * gap, w = heavy ? 0.44 : 0.34;
    s.bind(d < 0 ? LEG_L : LEG_R, x, height, 0);
    s.cut(x * 1.17, 0, 0.13, w * 1.22, 0.23, 0.63, RIG_BLACK, { top: 0.84, turn: [0, d * 13, 0] });
    s.cut(x * 1.15, 0.13, 0.03, w, height * 0.79, 0.37, RIG_GREY, { turn: [-21, 0, d * 9] });
    s.cut(x, height * 0.57, -0.09, w * 1.25, height * 0.58, 0.52, RIG_BRONZE, { turn: [21, 0, 0] });
    if (heavy) {
      // 외측 무릎 축과 발등의 서로 맞물리는 장갑판.
      s.prism(8,x+d*w*0.4,height*0.7,0.03,0.36,0.16,0.36,RIG_BLACK,{turn:[0,0,-90*d]});
      s.prism(8,x+d*w*0.71,height*0.7,0.03,0.21,0.06,0.21,MACHINE_STEEL,{turn:[0,0,-90*d]});
      s.cut(x*1.16,0.13,0.26,w*1.19,0.18,0.49,RIG_ORANGE,{top:0.81});
    }
  }
  s.bind(STILL);
}

function rigLens(s, y, z, r) {
  s.prism(8, 0, y, z, r * 1.65, 0.14, r * 1.65, RIG_BLACK, { turn: [90, 0, 0] });
  s.prism(8, 0, y, z + 0.13, r * 1.21, 0.07, r * 1.21, RIG_GREY, { turn: [90, 0, 0] });
  s.gem(0, y, z + 0.17, r, 0.14, r, RIG_EYE, { turn: [90, 0, 0], glow: true, top: 0.64 });
}

function rigShoulder(s, x, y, size) {
  s.cut(x, y, -0.02, size, 0.53, size * 1.14, RIG_ORANGE, { turn: [0, 0, -Math.sign(x) * 23], top: 0.87 });
  s.prism(6, x * 1.15, y + 0.25, size * 0.51, 0.16, 0.09, 0.16, RIG_BRONZE, { turn: [90, 0, 0], top: 0.8 });
}

export const MACHINE_MODELS = {
  // 톱니병: 통 모양 몸, 등에 단 톱니, 전완 드릴
  trooper(s) {
    rigBoots(s, 0.31, 0.54);
    s.prism(8, 0, 0.4, 0, 0.9, 0.84, 0.82, RIG_GREY, { top: 1.08, team: 0.14 });
    s.prism(8, 0, 0.7, 0, 1, 0.14, 0.92, MACHINE_BRASS); // 통을 두른 테
    s.prism(8, 0, 1.22, 0, 1.06, 0.16, 0.98, RIG_ORANGE, { top: 0.8, team: 0.14 });
    s.prism(8, 0, 1.34, 0.02, 0.66, 0.44, 0.62, RIG_ORANGE, { top: 0.7 });
    rigLens(s, 1.53, 0.28, 0.228);
    s.cut(0, 1.7, -0.03, 0.78, 0.24, 0.86, RIG_ORANGE, { top: 0.79 });
    machineGear(s, 'z', 0, 1.18, -0.52, 1.32, 0.19, RIG_BRONZE, 6);
    for (const x of [-0.62, 0.62]) {
      s.bind(STILL);
      s.box(x, 0.48, 0.06, 0.26, 0.62, 0.32, RIG_GREY, { turn: MACHINE_CLOSED });
      rigShoulder(s, x, 1, 0.49);
    }
    // 전완의 실린더에서 나선형 굴착기가 튀어나온다.
    s.prism(8, 0.64, 0.88, 0.14, 0.86, 0.69, 0.86, RIG_ORANGE, { turn: [90, 0, 0] });
    s.prism(8, 0.64, 0.88, 0.71, 0.87, 0.14, 0.87, RIG_BLACK, { turn: [90, 0, 0] });
    s.bind(AUGER, 0.64, 0.88, 0);
    s.prism(8, 0.64, 0.88, 0.43, 0.59, 0.54, 0.59, MACHINE_STEEL, { turn: [90, 0, 0] });
    s.prism(7, 0.64, 0.88, 0.84, 0.78, 1.12, 0.78, RIG_GREY, { top: 0, turn: [90, 0, 0] });
    for (let k = 0; k < 12; k++) {
      const a = k * 0.98, r = 0.37 - k * 0.026;
      s.box(0.64 + r * Math.cos(a), 0.88 + r * Math.sin(a) - 0.06, 0.89 + k * 0.083,
        0.13, 0.15 + r * 0.68, 0.16, k % 3 ? MACHINE_STEEL : MACHINE_GOLD, { turn: [17, 0, a * 180 / Math.PI] });
    }
  },

  // 볼트 사수. 회전하는 황동 삼연장 리벳총과 장전 벨트.
  gunner(s) {
    rigBoots(s, 0.39, 0.72);
    s.cut(0, 0.61, -0.08, 0.84, 0.63, 0.73, RIG_BLACK, { top: 1.18 });
    s.cut(0, 0.93, 0, 0.93, 0.49, 0.82, RIG_ORANGE, { top: 1.15 });
    s.cut(0, 0.76, -0.51, 0.66, 0.89, 0.37, RIG_BRONZE);
    s.cut(0, 1.34, 0.02, 0.73, 0.61, 0.76, RIG_BLACK);
    s.cut(0, 1.63, -0.05, 0.83, 0.53, 0.91, RIG_ORANGE, { top: 0.77, turn: [9, 0, 0] });
    s.box(0,2.14,0.016,0.18,0.036,0.48,RIG_GREY,{turn:[9,0,0]});
    for (const d of [-1, 1]) {
      s.cut(d * 0.35, 1.44, 0.12, 0.12, 0.43, 0.61, RIG_ORANGE, { turn: [-11, 0, 0] });
      s.cut(d * 0.62, 0.91, -0.03, 0.43, 0.61, 0.6, RIG_BLACK);
      rigShoulder(s, d * 0.64, 1.2, 0.62);
      // 견갑의 23도 경사에 맞춘 진영 띠. 위와 옆에서 모두 보인다.
      s.box(d * 0.842, 1.678, -0.02, 0.25, 0.04, 0.48, MACHINE_LIGHT, { turn: [0, 0, -d * 23], team: 1 });
      s.cut(d * 0.67, 0.79, 0.32, 0.45, 0.43, 0.57, RIG_ORANGE, { turn: [0, -d * 29, 0] });
    }
    rigLens(s, 1.67, 0.35, 0.24);
    s.bind(RECOIL);
    for (const d of [-1, 1]) {
      s.cut(d * 0.41, 0.84, 0.67, 0.4, 0.35, 0.48, RIG_GREY, { turn: [0, -d * 35, 0] });
      s.cut(d * 0.29, 0.9, 0.83, 0.29, 0.34, 0.35, RIG_ORANGE);
      s.prism(6, d * 0.39, 1.07, 0.83, 0.16, 0.09, 0.16, MACHINE_STEEL, { turn: [0, 0, -90 * d] });
    }
    s.cut(0, 0.76, 0.83, 0.93, 0.71, 0.79, RIG_BRONZE);
    for (const d of [-1, 1]) {
      s.prism(8, 0.39 * d, 1.07, 0.79, 0.64, 0.52, 0.64, RIG_BLACK, { turn: [0, 0, -90 * d] });
      for (let i = 0; i < 4; i++) s.prism(5, d * (0.53 + i * 0.11), 1.24 - i * 0.055, 0.92,
        0.12, 0.28, 0.13, MACHINE_GOLD, { turn: [0, 0, -d * 21] });
    }
    s.bind(ROTARY_BARREL, 0, 1.12, 0);
    for (const z of [0.97, 1.67]) {
      s.prism(10, 0, 1.12, z, 0.97, 0.18, 0.97, RIG_ORANGE, { turn: [90, 0, 0] });
      s.prism(10, 0, 1.12, z + 0.14, 0.94, 0.07, 0.94, RIG_GREY, { turn: [90, 0, 0] });
    }
    for (let i = 0; i < 3; i++) {
      const a = 2 * Math.PI * i / 3, x = 0.26 * Math.cos(a), y = 1.12 + 0.26 * Math.sin(a);
      s.prism(7, x, y, 1.09, 0.36, 0.97, 0.36, RIG_BLACK, { turn: [90, 0, 0] });
      s.prism(7, x, y, 1.98, 0.37, 0.16, 0.37, MACHINE_BRASS, { turn: [90, 0, 0] });
      s.prism(7, x, y, 2.13, 0.23, 0.03, 0.23, 0xff6a17, { glow: true, turn: [90, 0, 0] });
    }
  },

  // 방패 로봇: 땅딸막한 몸을 가리는 큰 방패
  bulwark(s) {
    rigBoots(s, 0.39, 0.42, true);
    s.box(0, 0.32, -0.1, 1.06, 0.74, 0.78, RIG_GREY);
    s.box(0, 1.04, -0.1, 1.3, 0.2, 0.96, RIG_ORANGE, { top: 0.82, team: 0.14 });
    s.cut(0, 1.21, -0.07, 0.94, 0.5, 0.76, RIG_BLACK);
    s.cut(0, 1.61, -0.11, 1.1, 0.29, 0.92, RIG_ORANGE, { top: 0.72 });
    for (const d of [-1,0,1]) s.box(0.11*d,1.894,-0.16,0.064,0.015,0.29,RIG_GREY);
    rigLens(s, 1.51, 0.29, 0.22);
    s.box(-0.62, 0.52, 0.16, 0.24, 0.3, 0.6, RIG_GREY);
    s.cut(0, 0.1, 0.6, 0.93, 1.3, 0.23, RIG_BLACK);
    for (let i=0; i<3; i++) s.cut(0,0.17+i*0.39,0.69,0.87,0.37,0.19,i===2 ? MACHINE_DEEP : RIG_GREY);
    for (const d of [-1, 1]) {
      s.cut(d * 0.57, 0.45, 0.6, 0.23, 1.1, 0.22, RIG_ORANGE);
      s.box(d * 0.58, 0.71, 0.72, 0.11, 0.61, 0.05, RIG_EYE, { glow: true });
    }
    s.box(-0.62, 0.14, 0.49, 0.5, 1.2, 0.18, RIG_GREY, { turn: [0, -28, 0], team: 0.14 });
    s.box(0.62, 0.14, 0.49, 0.5, 1.2, 0.18, RIG_GREY, { turn: [0, 28, 0], team: 0.14 });
    s.box(0, 1.36, 0.6, 0.92, 0.12, 0.24, MACHINE_STEEL);
    s.box(0,1.11,0.79,0.68,0.071,0.04,RIG_EYE,{glow:true});
    for (const d of [-1,1]) rigShoulder(s,0.62*d,0.91,0.55);
    s.bind(ARM, 0.7, 1, 0);
    s.box(0.72, 0.5, 0, 0.24, 0.56, 0.3, RIG_GREY, { turn: MACHINE_CLOSED });
    s.box(0.72, 0.3, 0.05, 0.38, 0.34, 0.46, MACHINE_BRASS, { turn: MACHINE_CLOSED });
  },

  // 정찰 드론. 덕트와 모터는 고정하고 안쪽 날개만 회전시킨다.
  drone(s) {
    s.prism(6, 0, 0, 0, 0.42, 0.24, 0.5, RIG_BLACK, { top: 1.5 });
    s.prism(6, 0, 0.24, 0, 0.74, 0.42, 0.86, RIG_ORANGE, { top: 0.72, team: 0.14 });
    rigLens(s, 0.42, 0.29, 0.21);
    s.cut(0, 0.64, 0, 0.56, 0.14, 0.65, RIG_BLACK);
    s.box(0, 0.78, 0, 0.41, 0.07, 0.14, RIG_EYE, { glow: true });
    s.box(0, 0.784, 0, 0.14, 0.07, 0.41, RIG_EYE, { glow: true });
    s.box(0,0.35,-0.04,1.86,0.17,0.22,RIG_GREY);
    s.prism(6,-0.14,0.6,-0.18,0.047,0.66,0.047,RIG_BLACK,{turn:[-14,0,0]});
    for (const x of [-0.86,0.86]) {
      s.bind(STILL).prism(12,x,0.38,0,1.03,0.17,1.03,RIG_ORANGE,{top:1.04});
      s.prism(12,x,0.54,0,0.93,0.028,0.93,RIG_BLACK);
      s.prism(8,x,0.568,0,0.21,0.14,0.21,MACHINE_STEEL,{top:0.68});
      s.bind(ROTOR,x,0,0);
      for (let i=0;i<3;i++) s.box(x,0.579,0,0.85,0.038,0.095,MACHINE_DEEP,{turn:[0,i*60,0]});
    }
    s.bind(RECOIL).box(0, 0.04, 0.42, 0.18, 0.18, 0.56, RIG_GREY);
  },

  // 톱날 로봇: 두 팔이 둥근 톱날
  sawbot(s) {
    rigBoots(s, 0.28, 0.56);
    s.box(0, 0.5, -0.12, 0.78, 0.78, 0.62, RIG_ORANGE, { top: 1.12, turn: [14, 0, 0], team: 0.14 });
    s.box(0, 1.24, 0.16, 0.5, 0.38, 0.54, RIG_GREY, { top: 0.8 });
    rigLens(s, 1.41, 0.39, 0.21);
    for (const x of [-0.42, 0.42]) {
      s.prism(4, x, 1.05, -0.22, 0.27, 0.94, 0.42, RIG_BRONZE, { turn: [-48, 0, 0], top: 0.04 });
      s.cut(x, 0.73, 0.12, 0.34, 0.44, 0.68, RIG_BLACK);
    }
    s.box(0, 1.6, 0.08, 0.16, 0.22, 0.5, RIG_ORANGE, { top: 0.7, team: 0.14 });
    s.prism(6, 0, 0.72, -0.44, 0.5, 0.6, 0.4, RIG_BRONZE);
    s.box(-0.5, 0.7, 0.36, 0.22, 0.26, 0.9, RIG_ORANGE, { team: 0.14 });
    s.box(0.5, 0.7, 0.36, 0.22, 0.26, 0.9, RIG_ORANGE, { team: 0.14 });
    s.bind(SAW, 0, 0.83, 0.76);
    machineGear(s, 'x', -0.66, 0.83, 0.76, 0.9, 0.12, MACHINE_STEEL, 6);
    machineGear(s, 'x', 0.66, 0.83, 0.76, 0.9, 0.12, MACHINE_STEEL, 6);
    for (const d of [-1, 1]) s.prism(6, d * 0.7, 0.83, 0.76, 0.36, 0.09, 0.36, RIG_ORANGE, { turn: [0, 0, -90 * d] });
  },

  // 박격포차: 바퀴 넷, 비스듬히 선 굵은 포신
  mortar(s) {
    s.box(0, 0.32, -0.02, 0.78, 0.32, 1.36, RIG_ORANGE, { team: 0.14 });
    s.box(0, 0.64, 0.5, 0.7, 0.2, 0.3, RIG_ORANGE, { top: 0.8, team: 0.14 });
    rigLens(s, 0.55, 0.64, 0.19);
    for (const d of [-1, 1]) s.cut(d * 0.46, 0.53, -0.06, 0.36, 0.51, 0.96, RIG_ORANGE, { top: 0.74 });
    for (const x of [-0.24, 0, 0.24]) s.box(x, 0.62, -0.58, 0.2, 0.42, 0.2, RIG_BRONZE, { top: 0.4 });
    for (const z of [-0.42, 0.42]) {
      s.bind(WHEEL, 0, 0.3, z);
      for (const x of [-0.5, 0.5]) {
        s.prism(8, x + 0.11, 0.3, z, 0.6, 0.22, 0.6, RIG_BLACK, { turn: [0, 0, 90] });
        s.box(x, 0.18, z, 0.28, 0.24, 0.24, MACHINE_BRASS);
      }
    }
    s.bind(RECOIL);
    s.prism(8, 0, 0.5, -0.24, 0.52, 1.16, 0.52, RIG_GREY, { turn: [36, 0, 0], top: 1.12, team: 0.14 });
    s.prism(8, 0, 1.28, 0.33, 0.81, 0.26, 0.81, RIG_ORANGE, { turn: [36, 0, 0] });
    s.prism(8, 0, 1.49, 0.48, 0.5, 0.03, 0.5, RIG_BLACK, { turn: [36, 0, 0] });
    s.prism(8, 0, 1, 0.12, 0.64, 0.15, 0.64, MACHINE_BRASS, { turn: [36, 0, 0] });
  },

  // 증기 보행병: 등에 진 구리 보일러와 굴뚝, 큰 주먹
  walker(s) {
    rigBoots(s, 0.37, 0.7, true);
    s.box(0, 0.62, 0.04, 0.96, 0.78, 0.64, RIG_ORANGE, { top: 1.14, team: 0.14 });
    s.box(0, 1.38, 0.2, 0.48, 0.34, 0.46, RIG_GREY, { top: 0.85 });
    rigLens(s, 1.54, 0.39, 0.27);
    s.cut(0, 1.65, 0.14, 0.77, 0.21, 0.82, RIG_ORANGE, { top: 0.68 });
    s.prism(8, 0, 0.66, -0.56, 0.84, 0.96, 0.7, RIG_BRONZE);
    s.prism(8, 0, 1.6, -0.56, 0.9, 0.12, 0.76, MACHINE_BRASS, { top: 0.7 });
    for (const d of [-1, 1]) {
      s.prism(6, d * 0.29, 1.66, -0.57, 0.32, 0.68, 0.32, RIG_BLACK, { top: 1.3 });
      s.prism(6, d * 0.29, 2.17, -0.57, 0.49, 0.11, 0.49, RIG_ORANGE);
    }
    for (const [joint, x] of [[STILL, -0.72], [ARM, 0.72]]) {
      s.bind(joint, x, 1.24, 0);
      s.box(x, 0.56, 0.06, 0.3, 0.6, 0.34, RIG_GREY, { turn: MACHINE_CLOSED });
      s.cut(x, 0.29, 0.22, 0.59, 0.54, 0.74, RIG_BLACK);
      rigShoulder(s, x, 1.05, 0.64);
    }
  },

  // 전격 로봇: 종 모양 몸, 머리 위로 솟은 전기 코일
  tesla(s) {
    rigBoots(s, 0.3, 0.44);
    s.prism(8, 0, 0.26, 0, 1.16, 0.98, 1.06, RIG_ORANGE, { top: 0.64, team: 0.14 });
    s.prism(8, 0, 1.2, 0.02, 0.6, 0.46, 0.58, RIG_GREY, { top: 0.84 });
    rigLens(s, 1.4, 0.28, 0.208);
    s.prism(8, 0, 0.52, 0, 1.15, 0.18, 1.14, RIG_BLACK);
    s.prism(8, 0, 0.6, 0, 1.17, 0.06, 1.17, RIG_EYE, { glow: true });
    s.prism(6, 0, 1.62, 0.02, 0.24, 0.68, 0.24, RIG_BRONZE);
    s.prism(6, 0, 1.74, 0.02, 0.87, 0.14, 0.87, RIG_BRONZE);
    s.prism(6, 0, 2.02, 0.02, 0.65, 0.14, 0.65, RIG_BRONZE);
    s.gem(0, 2.22, 0.02, 0.62, 0.51, 0.62, RIG_EYE, { glow: true, top: 0.4 });
    for (const x of [-0.56, 0.56]) {
      s.bind(STILL).prism(6, x, 0.94, 0, 0.5, 0.42, 0.58, RIG_ORANGE, { top: 0.7, team: 0.14 });
      s.bind(RECOIL).box(x, 0.84, 0.36, 0.22, 0.22, 0.66, RIG_GREY);
      s.box(x, 0.81, 0.74, 0.28, 0.28, 0.18, RIG_EYE, { glow: true });
    }
  },

  // 전차
  tank(s) {
    for (const x of [-0.46, 0.46]) {
      s.bind(STILL).box(x, 0, 0, 0.3, 0.46, 1.56, RIG_BLACK, { top: 0.9 });
      s.box(x, 0.44, 0, 0.4, 0.12, 1.62, RIG_ORANGE, { team: 0.14 });
      for (const z of [-0.5, 0, 0.5]) {
        s.bind(WHEEL, 0, 0.21, z);
        s.prism(6, x + Math.sign(x) * 0.12 + 0.07, 0.21, z, 0.36, 0.14, 0.36, RIG_GREY, { turn: [0, 0, 90] });
      }
    }
    s.bind(STILL).box(0, 0.24, 0, 0.66, 0.4, 1.46, RIG_GREY);
    s.box(0, 0.62, 0.4, 0.62, 0.12, 0.6, RIG_ORANGE, { top: 0.8, team: 0.14 });
    s.box(-0.16, 0.42, 0.74, 0.16, 0.14, 0.08, MACHINE_LAMP, { glow: true });
    s.box(0.16, 0.42, 0.74, 0.16, 0.14, 0.08, MACHINE_LAMP, { glow: true });
    s.cut(0, 0.62, -0.14, 1.13, 0.57, 1.13, RIG_ORANGE, { top: 0.68 });
    for (const d of [-1, 1]) s.cut(0.59 * d, 0.37, -0.06, 0.25, 0.37, 1.59, RIG_BRONZE);
    rigLens(s, 1.18, 0.02, 0.19);
    s.prism(6, 0.14, 1.06, -0.24, 0.36, 0.14, 0.36, MACHINE_BRASS);
    s.prism(6, -0.2, 0.62, -0.74, 0.2, 0.38, 0.2, RIG_BRONZE);
    s.prism(6, 0.2, 0.62, -0.74, 0.2, 0.38, 0.2, RIG_BRONZE);
    s.bind(RECOIL);
    s.prism(6, 0, 0.84, 0.16, 0.29, 1.27, 0.29, RIG_BLACK, { turn: [90, 0, 0] });
    s.prism(6, 0, 0.84, 1.18, 0.43, 0.36, 0.43, RIG_ORANGE, { turn: [90, 0, 0] });
    s.prism(6, 0, 0.84, 1.53, 0.29, 0.04, 0.29, RIG_BLACK, { turn: [90, 0, 0] });
  },

  // 강철 거인: 넓은 어깨와 큰 강철 주먹
  giant(s) {
    machineLegs(s, 0.28, 0.42, 0.56, 0.52, MACHINE_DEEP);
    s.box(0, 0.5, 0, 0.84, 0.24, 0.56, MACHINE_STEEL);
    s.box(0, 0.72, 0, 0.84, 0.74, 0.6, MACHINE_LIGHT, { top: 1.5, team: 1 });
    s.prism(6, 0, 1.12, 0.36, 0.4, 0.14, 0.4, MACHINE_GLOW, { turn: [90, 0, 0], glow: true, top: 0.8 });
    s.box(0, 1.42, 0.14, 0.42, 0.34, 0.44, MACHINE_STEEL, { top: 0.85 });
    s.box(0, 1.5, 0.35, 0.32, 0.13, 0.08, MACHINE_GLOW, { glow: true });
    s.prism(6, -0.24, 1.1, -0.42, 0.24, 0.72, 0.24, MACHINE_COPPER, { turn: [-14, 0, 0] });
    s.prism(6, 0.24, 1.1, -0.42, 0.24, 0.72, 0.24, MACHINE_COPPER, { turn: [-14, 0, 0] });
    for (const [joint, x] of [[STILL, -0.82], [ARM, 0.82]]) {
      s.bind(joint, x, 1.3, 0);
      s.box(x, 0.66, 0.04, 0.34, 0.6, 0.38, MACHINE_DEEP, { turn: MACHINE_CLOSED });
      s.box(x * 1.03, 0.22, 0.1, 0.6, 0.52, 0.66, MACHINE_LIGHT, { top: 0.9, turn: MACHINE_CLOSED });
      s.prism(6, x * 0.96, 1.18, 0, 0.7, 0.44, 0.84, MACHINE_LIGHT, { top: 0.66, team: 1, turn: MACHINE_CLOSED });
    }
  },

  // 타이탄. 발사 높이는 ranged.js와 맞춘다. 흉부 발진기와 양팔의 방열통은 반동을 받는다.
  titan(s) {
    rigBoots(s, 0.39, 0.84, true);
    s.cut(0,0.72,0,1.04,0.37,0.73,RIG_GREY,{top:0.75});
    s.prism(10,0,0.94,0,0.97,0.19,0.78,RIG_BLACK);
    s.cut(0,1.02,-0.04,1.02,0.87,0.87,RIG_BLACK,{top:1.32});
    s.cut(0,1.57,0,1.36,0.42,1.05,RIG_ORANGE,{top:0.79});
    s.cut(0,1.84,0.14,0.74,0.39,0.63,RIG_BLACK,{top:0.81});
    s.cut(0,2.13,0.07,0.81,0.22,0.86,RIG_ORANGE,{top:0.68});
    for (const d of [-1,1]) s.cut(0.13*d,2.33,0.03,0.082,0.05,0.38,RIG_GREY);
    rigLens(s,2.02,0.42,0.18);
    const ahead = [90,0,0];
    for (const d of [-1,1]) {
      const x = d*0.91;
      s.bind(STILL).prism(10,x,1.62,-0.57,0.81,1.03,0.81,RIG_GREY,{turn:ahead});
      s.cut(x,1.52,-0.08,0.89,0.61,1.03,RIG_ORANGE,{top:0.79,turn:[0,0,-d*13]});
      s.cut(x,1.57,0.36,0.79,0.37,0.23,RIG_BRONZE,{top:0.85});
      s.box(x*1.14,2.085,-0.06,0.19,0.058,0.72,MACHINE_LIGHT,{turn:[0,0,-d*13],team:0.91});
      s.cut(d*0.73,2.156,-0.07,0.25,0.062,0.61,RIG_BLACK,{turn:[0,0,-d*13]});
      for (let i=-1;i<=1;i++) s.box(d*0.73,2.205,-0.07+i*0.144,0.21,0.022,0.061,MACHINE_DEEP,{turn:[0,0,-d*13]});
      s.prism(10,d*1.31,1.66,0,0.55,0.10,0.55,RIG_BLACK,{turn:[0,0,-d*90]});
      s.prism(10,d*1.40,1.66,0,0.36,0.065,0.36,MACHINE_DEEP,{turn:[0,0,-d*90],top:0.81});
      s.prism(8,d*1.46,1.66,0,0.14,0.025,0.14,RIG_EYE,{turn:[0,0,-d*90],glow:true});
      for (let i=-1;i<2;i++) s.box(x*0.94+i*0.13,1.58,-0.57,0.064,0.33,0.08,RIG_BLACK);
      s.prism(8,x,0.98,0.04,0.39,0.56,0.41,MACHINE_DEEP);
      s.prism(10,x,1.08,-0.14,0.61,0.70,0.61,RIG_BLACK,{turn:ahead});
      s.bind(RECOIL);
      s.prism(10,x,1.08,0.26,0.72,0.67,0.72,RIG_ORANGE,{turn:ahead,top:0.84});
      for (const z of [0.27,0.76]) s.prism(10,x,1.08,z,0.76,0.105,0.76,RIG_GREY,{turn:ahead});
      s.prism(10,x,1.08,0.87,0.53,0.27,0.53,RIG_BLACK,{turn:ahead});
      s.prism(10,x,1.08,1.13,0.34,0.066,0.34,RIG_EYE,{turn:ahead,glow:true});
    }
    for (const [z,w,c] of [[0.28,0.96,RIG_GREY],[0.44,0.85,RIG_BLACK],[0.58,0.68,MACHINE_DEEP],
      [0.67,0.54,RIG_EYE],[0.72,0.36,0xd0fbff]]) {
      s.prism(12,0,1.38,z,w,0.18,w,c,{turn:ahead,glow:z>=0.67,top:0.91});
    }
  },

  // 비행 전함: 길쭉한 선체, 옆 프로펠러, 아래로 뻗은 대포
  airship(s) {
    s.box(0, 0, 0, 0.44, 0.52, 1.1, MACHINE_WOOD);
    s.box(0, 0.22, 0.55, 0.32, 0.16, 0.08, MACHINE_LAMP, { glow: true });
    s.prism(8, 0, 0.82, -0.46, 0.84, 0.92, 0.74, MACHINE_LIGHT, { turn: [90, 0, 0], team: 1 });
    s.prism(8, 0, 0.82, 0.46, 0.84, 0.56, 0.74, MACHINE_LIGHT, { turn: [90, 0, 0], top: 0.34, team: 1 });
    s.prism(8, 0, 0.82, -0.46, 0.84, 0.6, 0.74, MACHINE_LIGHT, { turn: [-90, 0, 0], top: 0.3, team: 1 });
    s.prism(8, 0, 0.82, 0.36, 0.92, 0.14, 0.82, MACHINE_GOLD, { turn: [90, 0, 0] });
    s.prism(8, 0, 0.82, -0.5, 0.92, 0.14, 0.82, MACHINE_GOLD, { turn: [90, 0, 0] });
    s.prism(6, 0, 0.82, 0.98, 0.28, 0.16, 0.26, MACHINE_GOLD, { turn: [90, 0, 0], top: 0.4 });
    s.box(0, 0.9, -0.94, 0.12, 0.52, 0.36, MACHINE_BRASS, { top: 0.7 });
    s.box(0, 0.78, -0.94, 0.94, 0.12, 0.34, MACHINE_LIGHT, { team: 1 });
    for (const x of [-0.62, 0.62]) {
      s.bind(STILL).box(x * 0.8, 0.74, -0.06, 0.36, 0.12, 0.2, MACHINE_STEEL);
      s.prism(6, x, 0.64, -0.06, 0.28, 0.34, 0.28, MACHINE_BRASS);
      s.bind(ROTOR, x, 0, -0.06);
      s.box(x, 0.98, -0.06, 0.76, 0.08, 0.18, MACHINE_LIGHT);
      s.box(x, 0.98, -0.06, 0.18, 0.08, 0.76, MACHINE_LIGHT);
      s.bind(RECOIL).prism(6, x * 0.45, 0.24, 0.1, 0.2, 0.76, 0.2, MACHINE_STEEL, { turn: [97, 0, 0] });
    }
  },

  machine0: (s) => machineBase(s, 0),
  machine1: (s) => machineBase(s, 1),
  machine2: (s) => machineBase(s, 2),
  machine3: (s) => machineBase(s, 3),

  // 고철 더미
  scrap(s) {
    s.prism(7, 0, 0, 0, 1.9, 0.36, 1.6, 0x94705a, { top: 0.62 });
    machineGear(s, 'z', 0.34, 0.54, -0.12, 0.84, 0.2, MACHINE_BRASS);
    s.box(-0.42, 0.34, 0.2, 0.86, 0.14, 0.62, MACHINE_STEEL, { turn: [14, 20, 24] });
    s.prism(6, -0.42, 0.2, -0.3, 0.3, 0.96, 0.3, MACHINE_COPPER, { turn: [-24, 0, 38] });
    s.box(0.5, 0.22, 0.42, 0.46, 0.42, 0.46, MACHINE_LIGHT, { turn: [0, 32, 12] });
  },
};
