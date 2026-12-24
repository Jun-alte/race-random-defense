// 기계족 모델과 두 종족이 함께 쓰는 광산

import { ARM, LEG_L, LEG_R, RECOIL, ROTOR, SAW, STILL, WHEEL, person } from './shape.js';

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
const MACHINE_ROCK = 0x9d9286;
const MACHINE_ROCK_LIGHT = 0xb3a899;

const MACHINE_TOPS = [0.7, 0.85, 1, 1.2]; // models.js의 PLINTH와 같다
const MACHINE_RIMS = [MACHINE_COPPER, MACHINE_LIGHT, MACHINE_BRASS, MACHINE_GOLD]; // 레벨마다 받침대 테두리 색
const MACHINE_CLOSED = [0, 0, 0]; // 팔을 쳐들면 밑면이 드러나는 조각에 turn으로 주어 밑면을 막는다

// 톱니바퀴나 톱날. axis는 원판이 보는 방향이고 (x, y, z)는 한가운데다.
// 이는 원판보다 조금 긴 막대를 여러 개 겹쳐서 만든다.
function machineGear(s, axis, x, y, z, size, thick, color, bars = 4) {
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

export const MACHINE_MODELS = {
  // 톱니병: 통 모양 몸, 등에 단 톱니, 망치
  trooper(s) {
    machineLegs(s, 0.24, 0.32, 0.46, 0.42, MACHINE_DEEP);
    s.prism(8, 0, 0.4, 0, 0.9, 0.84, 0.82, MACHINE_LIGHT, { top: 1.08, team: 1 });
    s.prism(8, 0, 0.7, 0, 1, 0.14, 0.92, MACHINE_BRASS); // 통을 두른 테
    s.prism(8, 0, 1.22, 0, 1.06, 0.16, 0.98, MACHINE_LIGHT, { top: 0.8, team: 1 });
    s.prism(8, 0, 1.34, 0.02, 0.66, 0.44, 0.62, MACHINE_LIGHT, { top: 0.7 });
    s.box(0, 1.44, 0.29, 0.44, 0.16, 0.1, MACHINE_GLOW, { glow: true });
    machineGear(s, 'z', 0, 0.95, -0.5, 0.8, 0.2, MACHINE_BRASS);
    for (const [joint, x] of [[STILL, -0.62], [ARM, 0.62]]) {
      s.bind(joint, x, 1.16, 0);
      s.box(x, 0.48, 0.06, 0.26, 0.62, 0.32, MACHINE_STEEL, { turn: MACHINE_CLOSED });
      s.prism(6, x, 1, 0, 0.48, 0.32, 0.58, MACHINE_LIGHT, { top: 0.7, team: 1, turn: MACHINE_CLOSED });
    }
    s.box(0.62, 0.54, 0.14, 0.14, 1, 0.14, MACHINE_WOOD, { turn: [52, 0, 0] });
    s.box(0.62, 1.03, 0.77, 0.38, 0.4, 0.7, MACHINE_STEEL, { turn: [52, 0, 0] });
  },

  // 볼트 사수: 석궁처럼 활대를 단 큰 볼트 총
  gunner(s) {
    person(s, { skin: MACHINE_LIGHT, cloth: MACHINE_LIGHT, legs: MACHINE_DEEP, head: 0, leftArm: false });
    s.prism(6, 0, 1.34, 0, 0.6, 0.48, 0.6, MACHINE_STEEL, { top: 0.9 });
    s.prism(6, 0, 1.6, 0.24, 0.32, 0.16, 0.32, MACHINE_GLOW, { turn: [90, 0, 0], glow: true });
    s.prism(6, 0, 1.8, -0.02, 0.84, 0.2, 0.84, MACHINE_LIGHT, { top: 0.5, team: 1 });
    s.prism(6, 0, 0.7, -0.42, 0.56, 0.78, 0.44, MACHINE_BRASS);
    s.bind(RECOIL);
    s.box(-0.42, 0.94, 0.3, 0.22, 0.22, 0.62, MACHINE_STEEL);
    s.box(0.46, 0.94, 0.2, 0.22, 0.22, 0.46, MACHINE_STEEL);
    s.box(0.1, 0.86, 0.68, 0.34, 0.36, 1.1, MACHINE_STEEL);
    s.box(0.1, 1.22, 0.56, 0.24, 0.16, 0.7, MACHINE_LIGHT, { team: 1 });
    s.box(0.1, 0.94, 1.36, 0.2, 0.2, 0.34, MACHINE_BRASS);
    s.box(-0.24, 0.96, 1.06, 0.72, 0.16, 0.18, MACHINE_COPPER, { turn: [0, -22, 0] });
    s.box(0.44, 0.96, 1.06, 0.72, 0.16, 0.18, MACHINE_COPPER, { turn: [0, 22, 0] });
  },

  // 방패 로봇: 땅딸막한 몸을 가리는 큰 방패
  bulwark(s) {
    machineLegs(s, 0.34, 0.42, 0.34, 0.48, MACHINE_DEEP);
    s.box(0, 0.32, -0.1, 1.06, 0.74, 0.78, MACHINE_STEEL);
    s.box(0, 1.04, -0.1, 1.3, 0.2, 0.96, MACHINE_LIGHT, { top: 0.82, team: 1 });
    s.prism(6, 0, 1.24, -0.1, 0.6, 0.28, 0.56, MACHINE_LIGHT, { top: 0.65 });
    s.box(0, 1.28, 0.16, 0.38, 0.14, 0.1, MACHINE_GLOW, { glow: true });
    s.box(-0.62, 0.52, 0.16, 0.24, 0.3, 0.6, MACHINE_STEEL);
    s.box(0, 0.1, 0.6, 0.84, 1.3, 0.18, MACHINE_LIGHT, { team: 1 });
    s.box(-0.62, 0.14, 0.49, 0.5, 1.2, 0.18, MACHINE_STEEL, { turn: [0, -28, 0], team: 1 });
    s.box(0.62, 0.14, 0.49, 0.5, 1.2, 0.18, MACHINE_STEEL, { turn: [0, 28, 0], team: 1 });
    s.box(0, 1.36, 0.6, 0.92, 0.12, 0.24, MACHINE_BRASS);
    s.prism(6, 0, 0.78, 0.66, 0.42, 0.16, 0.42, MACHINE_BRASS, { turn: [90, 0, 0], top: 0.7 });
    s.bind(ARM, 0.7, 1, 0);
    s.box(0.72, 0.5, 0, 0.24, 0.56, 0.3, MACHINE_STEEL, { turn: MACHINE_CLOSED });
    s.box(0.72, 0.3, 0.05, 0.38, 0.34, 0.46, MACHINE_BRASS, { turn: MACHINE_CLOSED });
  },

  // 정찰 드론: 프로펠러 넷
  drone(s) {
    s.prism(6, 0, 0, 0, 0.42, 0.24, 0.5, MACHINE_DEEP, { top: 1.5 });
    s.prism(6, 0, 0.24, 0, 0.74, 0.42, 0.86, MACHINE_LIGHT, { top: 0.72, team: 1 });
    s.prism(6, 0, 0.42, 0.3, 0.36, 0.2, 0.32, MACHINE_GLOW, { turn: [90, 0, 0], glow: true, top: 0.8 });
    s.box(0, 0.38, 0, 1.36, 0.12, 0.18, MACHINE_STEEL, { turn: [0, 45, 0] });
    s.box(0, 0.38, 0, 1.36, 0.12, 0.18, MACHINE_STEEL, { turn: [0, -45, 0] });
    for (const [x, z] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) {
      s.bind(STILL).prism(6, x, 0.36, z, 0.26, 0.3, 0.26, MACHINE_BRASS);
      s.bind(ROTOR, x, 0, z);
      s.box(x, 0.66, z, 0.74, 0.08, 0.18, MACHINE_LIGHT, { team: 0.85 });
      s.box(x, 0.66, z, 0.18, 0.08, 0.74, MACHINE_LIGHT, { team: 0.85 });
    }
    s.bind(RECOIL).box(0, 0.04, 0.42, 0.18, 0.18, 0.56, MACHINE_STEEL);
  },

  // 톱날 로봇: 두 팔이 둥근 톱날
  sawbot(s) {
    machineLegs(s, 0.22, 0.28, 0.56, 0.36, MACHINE_DEEP);
    s.box(0, 0.5, -0.12, 0.78, 0.78, 0.62, MACHINE_LIGHT, { top: 1.12, turn: [14, 0, 0], team: 1 });
    s.box(0, 1.24, 0.16, 0.5, 0.38, 0.54, MACHINE_STEEL, { top: 0.8 });
    s.box(0, 1.32, 0.42, 0.38, 0.15, 0.08, MACHINE_GLOW, { glow: true });
    s.box(0, 1.6, 0.08, 0.16, 0.22, 0.5, MACHINE_LIGHT, { top: 0.7, team: 1 });
    s.prism(6, 0, 0.72, -0.44, 0.5, 0.6, 0.4, MACHINE_COPPER);
    s.box(-0.5, 0.7, 0.36, 0.22, 0.26, 0.9, MACHINE_LIGHT, { team: 1 });
    s.box(0.5, 0.7, 0.36, 0.22, 0.26, 0.9, MACHINE_LIGHT, { team: 1 });
    s.bind(SAW, 0, 0.83, 0.76);
    machineGear(s, 'x', -0.66, 0.83, 0.76, 0.8, 0.12, MACHINE_LIGHT, 4);
    machineGear(s, 'x', 0.66, 0.83, 0.76, 0.8, 0.12, MACHINE_LIGHT, 4);
  },

  // 박격포차: 바퀴 넷, 비스듬히 선 굵은 포신
  mortar(s) {
    s.box(0, 0.32, -0.02, 0.78, 0.32, 1.36, MACHINE_LIGHT, { team: 1 });
    s.box(0, 0.64, 0.5, 0.7, 0.2, 0.3, MACHINE_LIGHT, { top: 0.8, team: 1 });
    s.box(0, 0.48, 0.68, 0.36, 0.13, 0.08, MACHINE_GLOW, { glow: true });
    for (const x of [-0.24, 0, 0.24]) s.box(x, 0.62, -0.58, 0.2, 0.42, 0.2, MACHINE_COPPER, { top: 0.4 });
    for (const z of [-0.42, 0.42]) {
      s.bind(WHEEL, 0, 0.3, z);
      for (const x of [-0.5, 0.5]) {
        s.prism(8, x + 0.11, 0.3, z, 0.6, 0.22, 0.6, MACHINE_DEEP, { turn: [0, 0, 90] });
        s.box(x, 0.18, z, 0.28, 0.24, 0.24, MACHINE_BRASS);
      }
    }
    s.bind(RECOIL);
    s.prism(8, 0, 0.5, -0.24, 0.52, 1.16, 0.52, MACHINE_LIGHT, { turn: [36, 0, 0], top: 1.12, team: 1 });
    s.prism(8, 0, 1.28, 0.33, 0.76, 0.26, 0.76, MACHINE_BRASS, { turn: [36, 0, 0] });
    s.prism(8, 0, 1.49, 0.48, 0.5, 0.03, 0.5, MACHINE_DARK, { turn: [36, 0, 0] });
  },

  // 증기 보행병: 등에 진 구리 보일러와 굴뚝, 큰 주먹
  walker(s) {
    machineLegs(s, 0.3, 0.38, 0.64, 0.46, MACHINE_DEEP);
    s.box(0, 0.62, 0.04, 0.96, 0.78, 0.64, MACHINE_LIGHT, { top: 1.14, team: 1 });
    s.box(0, 1.38, 0.2, 0.48, 0.34, 0.46, MACHINE_STEEL, { top: 0.85 });
    s.box(0, 1.46, 0.42, 0.36, 0.14, 0.08, MACHINE_GLOW, { glow: true });
    s.prism(8, 0, 0.66, -0.56, 0.84, 0.96, 0.7, MACHINE_COPPER);
    s.prism(8, 0, 1.6, -0.56, 0.9, 0.12, 0.76, MACHINE_BRASS, { top: 0.7 });
    s.prism(6, 0.2, 1.66, -0.6, 0.28, 0.6, 0.28, MACHINE_DEEP, { top: 1.5 });
    for (const [joint, x] of [[STILL, -0.72], [ARM, 0.72]]) {
      s.bind(joint, x, 1.24, 0);
      s.box(x, 0.56, 0.06, 0.3, 0.6, 0.34, MACHINE_STEEL, { turn: MACHINE_CLOSED });
      s.box(x, 0.3, 0.12, 0.46, 0.4, 0.5, MACHINE_BRASS, { turn: MACHINE_CLOSED });
      s.prism(6, x * 0.96, 1.12, 0, 0.56, 0.36, 0.64, MACHINE_LIGHT, { top: 0.66, team: 1, turn: MACHINE_CLOSED });
    }
  },

  // 전격 로봇: 종 모양 몸, 머리 위로 솟은 전기 코일
  tesla(s) {
    machineLegs(s, 0.24, 0.32, 0.4, 0.42, MACHINE_DEEP);
    s.prism(8, 0, 0.26, 0, 1.16, 0.98, 1.06, MACHINE_LIGHT, { top: 0.64, team: 1 });
    s.prism(8, 0, 1.2, 0.02, 0.6, 0.46, 0.58, MACHINE_STEEL, { top: 0.84 });
    s.box(0, 1.34, 0.28, 0.4, 0.15, 0.1, MACHINE_GLOW, { glow: true });
    s.prism(6, 0, 1.62, 0.02, 0.24, 0.68, 0.24, MACHINE_COPPER);
    s.prism(6, 0, 1.74, 0.02, 0.72, 0.14, 0.72, MACHINE_BRASS);
    s.prism(6, 0, 2.02, 0.02, 0.54, 0.14, 0.54, MACHINE_BRASS);
    s.prism(6, 0, 2.28, 0.02, 0.44, 0.38, 0.44, MACHINE_GLOW, { glow: true, top: 0.5 });
    for (const x of [-0.56, 0.56]) {
      s.bind(STILL).prism(6, x, 0.94, 0, 0.5, 0.42, 0.58, MACHINE_LIGHT, { top: 0.7, team: 1 });
      s.bind(RECOIL).box(x, 0.84, 0.36, 0.22, 0.22, 0.66, MACHINE_STEEL);
      s.box(x, 0.81, 0.74, 0.28, 0.28, 0.18, MACHINE_GLOW, { glow: true });
    }
  },

  // 전차
  tank(s) {
    for (const x of [-0.46, 0.46]) {
      s.bind(STILL).box(x, 0, 0, 0.3, 0.46, 1.56, MACHINE_DARK, { top: 0.9 });
      s.box(x, 0.44, 0, 0.4, 0.12, 1.62, MACHINE_LIGHT, { team: 1 });
      for (const z of [-0.5, 0, 0.5]) {
        s.bind(WHEEL, 0, 0.21, z);
        s.prism(6, x + Math.sign(x) * 0.12 + 0.07, 0.21, z, 0.36, 0.14, 0.36, MACHINE_STEEL, { turn: [0, 0, 90] });
      }
    }
    s.bind(STILL).box(0, 0.24, 0, 0.66, 0.4, 1.46, MACHINE_STEEL);
    s.box(0, 0.62, 0.4, 0.62, 0.12, 0.6, MACHINE_LIGHT, { top: 0.8, team: 1 });
    s.box(-0.16, 0.42, 0.74, 0.16, 0.14, 0.08, MACHINE_LAMP, { glow: true });
    s.box(0.16, 0.42, 0.74, 0.16, 0.14, 0.08, MACHINE_LAMP, { glow: true });
    s.prism(6, 0, 0.62, -0.14, 0.9, 0.44, 0.98, MACHINE_LIGHT, { top: 0.76, team: 1 });
    s.prism(6, 0.14, 1.06, -0.24, 0.36, 0.14, 0.36, MACHINE_BRASS);
    s.prism(6, -0.2, 0.62, -0.74, 0.2, 0.38, 0.2, MACHINE_COPPER);
    s.prism(6, 0.2, 0.62, -0.74, 0.2, 0.38, 0.2, MACHINE_COPPER);
    s.bind(RECOIL);
    s.prism(6, 0, 0.84, 0.16, 0.24, 1, 0.24, MACHINE_STEEL, { turn: [90, 0, 0] });
    s.prism(6, 0, 0.84, 0.98, 0.36, 0.28, 0.36, MACHINE_BRASS, { turn: [90, 0, 0] });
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

  // 타이탄: 어깨 포, 금 장식, 빛나는 가슴
  titan(s) {
    machineLegs(s, 0.3, 0.36, 0.74, 0.44, MACHINE_DEEP);
    s.bind(LEG_L, 0, 0.74, 0).box(-0.3, 0.06, 0.12, 0.48, 0.52, 0.46, MACHINE_LIGHT, { top: 0.82, team: 1 });
    s.bind(LEG_R, 0, 0.74, 0).box(0.3, 0.06, 0.12, 0.48, 0.52, 0.46, MACHINE_LIGHT, { top: 0.82, team: 1 });
    s.bind(STILL).box(0, 0.7, 0, 0.74, 0.24, 0.52, MACHINE_GOLD);
    s.box(0, 0.92, 0, 0.82, 0.74, 0.62, MACHINE_LIGHT, { top: 1.42, team: 1 });
    s.prism(8, 0, 1.3, 0.34, 0.66, 0.12, 0.66, MACHINE_GOLD, { turn: [90, 0, 0] });
    s.prism(8, 0, 1.3, 0.42, 0.46, 0.12, 0.46, MACHINE_GLOW, { turn: [90, 0, 0], glow: true, top: 0.7 });
    s.box(0, 1.64, 0.12, 0.42, 0.38, 0.46, MACHINE_STEEL, { top: 0.85 });
    s.box(0, 1.74, 0.34, 0.34, 0.14, 0.08, MACHINE_GLOW, { glow: true });
    s.box(0, 1.98, 0.06, 0.14, 0.34, 0.5, MACHINE_GOLD, { top: 0.55 });
    for (const x of [-0.84, 0.84]) {
      s.bind(STILL).box(x, 0.84, 0.05, 0.3, 0.6, 0.36, MACHINE_STEEL);
      s.box(x, 0.54, 0.1, 0.44, 0.38, 0.5, MACHINE_DEEP);
      s.prism(6, x * 0.98, 1.3, 0, 0.7, 0.4, 0.84, MACHINE_LIGHT, { top: 0.72, team: 1 });
      s.bind(RECOIL);
      s.prism(6, x * 0.94, 1.86, -0.52, 0.52, 0.66, 0.52, MACHINE_LIGHT, { turn: [90, 0, 0], team: 1 });
      s.prism(6, x * 0.94, 1.86, 0.1, 0.42, 0.4, 0.42, MACHINE_STEEL, { turn: [90, 0, 0] });
      s.prism(6, x * 0.94, 1.86, 0.46, 0.52, 0.2, 0.52, MACHINE_GOLD, { turn: [90, 0, 0] });
      s.prism(6, x * 0.94, 1.86, 0.62, 0.34, 0.12, 0.34, MACHINE_GLOW, { turn: [90, 0, 0], glow: true });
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

  // 로봇 광부
  minerSteel(s) {
    person(s, { skin: MACHINE_LIGHT, cloth: MACHINE_LIGHT, legs: MACHINE_DEEP, arms: MACHINE_STEEL, head: 0.52 });
    s.box(0, 1.52, 0.28, 0.36, 0.14, 0.08, MACHINE_GLOW, { glow: true });
    s.prism(8, 0, 1.79, 0.04, 0.8, 0.1, 0.84, MACHINE_GOLD);
    s.prism(8, 0, 1.87, 0.02, 0.62, 0.26, 0.62, MACHINE_GOLD, { top: 0.6 });
    s.box(0, 1.89, 0.31, 0.22, 0.2, 0.16, MACHINE_LAMP, { glow: true });
    s.box(0, 1.22, 0, 1.24, 0.2, 0.44, MACHINE_LIGHT, { top: 0.8, team: 1 }); // 어깨
    s.box(0, 0.7, -0.4, 0.62, 0.66, 0.36, MACHINE_LIGHT, { team: 1 }); // 배낭
    s.bind(ARM, 0.54, 1.3, 0);
    s.box(0.54, 0.7, 0.05, 0.22, 0.62, 0.26, MACHINE_STEEL, { turn: MACHINE_CLOSED });
    s.box(0.54, 0.74, 0.16, 0.12, 1.1, 0.12, MACHINE_WOOD, { turn: [46, 0, 0] });
    s.box(0.54, 1.5, 0.95, 0.18, 0.58, 0.18, MACHINE_STEEL, { turn: [136, 0, 0], top: 0.25 });
    s.box(0.54, 1.5, 0.95, 0.18, 0.58, 0.18, MACHINE_STEEL, { turn: [-44, 0, 0], top: 0.25 });
  },

  machine0: (s) => machineBase(s, 0),
  machine1: (s) => machineBase(s, 1),
  machine2: (s) => machineBase(s, 2),
  machine3: (s) => machineBase(s, 3),

  // 강철 성벽 한 토막 (z 방향 길이 4.2)
  wallMachine(s) {
    s.box(0, 0, 0, 0.8, 1.6, 4, MACHINE_STEEL);
    s.box(0, 0.62, 0, 0.94, 0.5, 4, MACHINE_LIGHT, { team: 1 });
    s.box(0, 1.6, 0, 1.06, 0.2, 4.1, MACHINE_LIGHT, { team: 1 });
    s.box(0, 1.8, -0.62, 0.86, 0.34, 0.62, MACHINE_STEEL);
    s.box(0, 1.8, 0.62, 0.86, 0.34, 0.62, MACHINE_STEEL);
    for (const z of [-1.78, 1.78]) {
      s.box(0, 0, z, 1.16, 2, 0.64, MACHINE_DEEP);
      s.box(0, 2, z, 1.2, 0.18, 0.64, MACHINE_BRASS);
      s.prism(6, 0, 2.18, z, 0.44, 0.34, 0.44, MACHINE_GLOW, { glow: true, top: 0.6 });
    }
  },

  // 고철 더미
  scrap(s) {
    s.prism(7, 0, 0, 0, 1.9, 0.36, 1.6, 0x94705a, { top: 0.62 });
    machineGear(s, 'z', 0.34, 0.54, -0.12, 0.84, 0.2, MACHINE_BRASS);
    s.box(-0.42, 0.34, 0.2, 0.86, 0.14, 0.62, MACHINE_STEEL, { turn: [14, 20, 24] });
    s.prism(6, -0.42, 0.2, -0.3, 0.3, 0.96, 0.3, MACHINE_COPPER, { turn: [-24, 0, 38] });
    s.box(0.5, 0.22, 0.42, 0.46, 0.42, 0.46, MACHINE_LIGHT, { turn: [0, 32, 12] });
  },

  // 광산: 바위산, 나무 받침을 댄 입구, 금덩이
  mine(s) {
    s.prism(8, 0, 0, 0, 4.3, 0.22, 4.3, MACHINE_LIGHT, { team: 1 });
    s.prism(7, -0.15, 0.2, -0.55, 3.5, 1.35, 2.8, MACHINE_ROCK, { top: 0.7 });
    s.prism(6, -0.45, 1.5, -0.7, 2.2, 1.1, 1.8, MACHINE_ROCK_LIGHT, { top: 0.4 });
    s.prism(5, 1.2, 0.2, -0.3, 1.5, 1.5, 1.6, MACHINE_ROCK_LIGHT, { top: 0.4 });
    s.box(0, 0.2, 0.7, 1, 1.12, 0.9, MACHINE_DARK);
    s.box(-0.58, 0.2, 0.8, 0.26, 1.2, 0.86, MACHINE_WOOD);
    s.box(0.58, 0.2, 0.8, 0.26, 1.2, 0.86, MACHINE_WOOD);
    s.box(0, 1.32, 0.82, 1.7, 0.28, 1, MACHINE_WOOD);
    s.prism(6, 0, 1.6, 1.1, 0.26, 0.28, 0.26, MACHINE_LAMP, { glow: true, top: 0.7 });
    s.box(-0.24, 0.22, 1.6, 0.12, 0.1, 0.8, MACHINE_STEEL);
    s.box(0.24, 0.22, 1.6, 0.12, 0.1, 0.8, MACHINE_STEEL);
    s.prism(5, -1.3, 0.2, 1.15, 0.74, 0.5, 0.66, MACHINE_GOLD, { top: 0.5 });
    s.prism(5, -0.96, 0.2, 1.5, 0.44, 0.3, 0.4, MACHINE_GOLD, { top: 0.5 });
    s.prism(5, 1.3, 0.2, 1.2, 0.6, 0.42, 0.6, MACHINE_GOLD, { top: 0.5 });
    s.prism(5, -0.85, 1.52, 0.02, 0.5, 0.36, 0.46, MACHINE_GOLD, { top: 0.5 });
  },
};
