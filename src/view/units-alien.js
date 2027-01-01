// 외계인족. 뒤로 길게 뻗은 투구와 얇은 관절, 흰 분기포를 공통으로 쓴다.
import { ARM, LEG_L, LEG_R, RECOIL, SPIN, STILL, TWIN_PISTON } from './shape.js';

const ORBIT_INK = 0x201831;
const ORBIT_BODY = 0x49297a;
const ORBIT_PLATE = 0x9155d8;
const ORBIT_RIDGE = 0xbb85ff;
const ORBIT_BEAM = 0x20ffe3;
const ORBIT_IVORY = 0xfff6ea;

function orbitCrest(s, y, length) {
  // 턱이 뾰족한 검은 안면과 양옆까지 이어지는 바늘 모양의 눈
  s.gem(0, y, 0.23, 0.71, 0.57, 0.72, ORBIT_INK, { top: 0.75, sides: 5 });
  for (const d of [-1, 1]) {
    s.box(d * 0.155, y + 0.23, 0.525, 0.35, 0.113, 0.09, ORBIT_BEAM,
      { glow: true, turn: [0, 29 * d, 13 * d] });
    s.prism(4, d * 0.295, y + 0.36, 0.13, 0.24, 0.51, 0.31, ORBIT_PLATE,
      { top: 0.07, turn: [132, -d * 14, 0] });
  }
  s.gem(0, y + 0.3, -0.025, 0.96, 0.53, 1.31, ORBIT_PLATE, { sides: 6, top: 0.38 });
  s.prism(5, 0, y + 0.59, -0.22, 0.88, length, 0.56, ORBIT_PLATE, { top: 0.02, turn: [-74, 0, 0] });
  s.prism(4, 0, y + 0.51, -0.14, 0.42, length * 0.95, 0.31, ORBIT_BODY, { top: 0, turn: [-87, 0, 0] });
}

function orbitFork(s, x, y, long) {
  s.bind(RECOIL);
  s.cut(x, y - 0.15, 0.62, 0.41, 0.33, 0.89, ORBIT_IVORY);
  s.cut(x, y - 0.093, 0.86, 0.445, 0.2, 0.76, ORBIT_INK);
  for (const d of [-1, 1]) {
    s.box(x + d * 0.225, y - 0.05, 0.72, 0.03, 0.104, 0.3, ORBIT_BEAM, { glow: true });
    s.prism(4, x, y, 0.94, 0.35, 0.39, 0.16, ORBIT_IVORY, { turn: [90 - d * 33, 0, 0] });
    s.prism(4, x, y + d * 0.204, 1.24, 0.35, long, 0.13, ORBIT_IVORY, { top: 0.46, turn: [90 - d * 5, 0, 0] });
  }
  s.prism(5, x, y, 1.12, 0.15, long * 0.57, 0.15, ORBIT_BEAM, { top: 2, turn: [90, 0, 0], glow: true });
  s.prism(5, x, y, 1.12 + long * 0.57, 0.3, long * 0.96, 0.3, ORBIT_BEAM, { top: 0, turn: [90, 0, 0], glow: true });
}

// 앞에서 보이는 빈 팔각 고리. 중심의 렌즈는 고리와 같은 관절을 따른다.
function orbitLens(s, x, y, z, radius) {
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    s.box(x+radius*Math.cos(a), y+radius*Math.sin(a), z,
      radius*0.34, radius*0.86, 0.26, k%2 ? ORBIT_IVORY : ORBIT_BEAM,
      { turn: [0,0,k*45], base: false, glow: k%2===0 });
  }
  s.gem(x,y-radius*0.53,z,radius*1.06,radius*1.06,0.55,ORBIT_BEAM,{glow:true});
}

function orbitVessel(s, i) {
  const carrier = i === 9, medic = i === 3;
  const r = carrier ? 2.55 : medic ? 1.17 : 1.71;
  // 의무봇은 원반, 정찰선은 쌍동선, 모선은 외곽에 여섯 개의 포탑이 달린다.
  s.prism(8, 0, 0.12, 0, r * 0.52, 0.36, r * 0.57, ORBIT_BODY, { top: 1.78, base: true });
  s.prism(8, 0, 0.47, 0, r * 0.96, 0.12, r, ORBIT_BEAM, { glow: true });
  s.prism(8, 0, 0.59, 0, r, 0.23, r, ORBIT_PLATE, { top: 0.69 });
  s.gem(0, 0.71, 0, r * 0.63, carrier ? 0.81 : 0.45, r * 0.73, ORBIT_INK);
  if (medic) {
    s.cut(0, 1.14, 0, 0.77, 0.12, 0.24, ORBIT_IVORY);
    s.cut(0, 1.145, 0, 0.24, 0.12, 0.76, ORBIT_IVORY);
    for (const d of [-1, 1]) s.gem(d * 0.6, 0.28, 0, 0.32, 0.69, 0.6, ORBIT_IVORY);
  } else if (!carrier) {
    for (const d of [-1, 1]) {
      s.gem(d * 0.62, 0.22, -0.16, 0.53, 0.63, 1.87, ORBIT_RIDGE, { turn: [0, -d * 14, 0], top: 0.14 });
      s.prism(5, d * 0.62, 0.61, 0.44, 0.32, 0.78, 0.29, ORBIT_IVORY, { top: 0, turn: [90, -d * 12, 0] });
    }
  } else {
    s.bind(SPIN);
    for (let k = 0; k < 6; k++) {
      const x = Math.cos(k * Math.PI / 3), z = Math.sin(k * Math.PI / 3);
      s.gem(x * 1.22, 0.24, z * 1.22, 0.53, 0.92, 0.53, ORBIT_IVORY, { top: 0.08 });
      s.prism(5, x * 1.31, 0.46, z * 1.31, 0.38, 0.48, 0.38, ORBIT_BEAM, { top: 0, turn: [180, 0, 0], glow: true });
    }
    s.bind(STILL).gem(0, 1.38, 0, 0.44, 0.61, 0.44, ORBIT_BEAM, { top: 0.02, glow: true });
  }
  s.bind(RECOIL).cut(0, 0.28, r * 0.44, r * 0.27, 0.27, 0.4, ORBIT_IVORY, { team: 0.65 });
  s.box(0, 0.33, r * 0.44 + 0.21, r * 0.17, 0.14, 0.09, ORBIT_BEAM, { glow: true });
}

export function alienFighter(s, i) {
  if (i === 3 || i === 5 || i === 9) return orbitVessel(s, i);
  const tank = i === 2 || i === 7, armed = i === 1 || i === 6 || i === 8;
  const width = tank ? 1.23 : 1;
  for (const d of [-1, 1]) {
    const hip = d * 0.2 * width;
    s.bind(d < 0 ? LEG_L : LEG_R, hip, 0.76, 0);
    s.gem(hip * 2.16, 0, 0.09, 0.36 * width, 0.3, 0.61, ORBIT_PLATE, { top: 0.39, turn: [0, d * 20, 0] });
    s.prism(5, hip * 2.16, 0.12, -0.09, 0.22, 0.47, 0.21, ORBIT_BODY, { top: 1.31, turn: [30, 0, d * 6] });
    s.gem(hip * 1.97, 0.36, 0.13, 0.33 * width, 0.56, 0.37, ORBIT_PLATE, { turn: [-14, 0, d * 21], top: 0.57 });
  }
  s.bind(STILL).gem(0, 0.61, 0, 0.55 * width, 0.68, 0.46, ORBIT_INK);
  s.gem(0, 0.95, -0.07, 0.87 * width, 0.59, 0.62, ORBIT_BODY, { top: 0.74 });
  s.gem(0, 1.1, 0.22, 0.31, 0.32, 0.15, ORBIT_IVORY, { team: 0.86 });
  orbitCrest(s, 1.36, i === 4 ? 1.36 : i === 0 ? 0.64 : 1.02);
  for (const d of [-1, 1]) {
    const x = d * 0.49 * width;
    s.bind(STILL).gem(x, 1.21, -0.09, tank ? 0.74 : 0.5, tank ? 0.53 : 0.39, 0.61, ORBIT_PLATE, { top: 0.21 });
    s.prism(4, x, 1.33, -0.06, 0.47, tank ? 0.84 : 0.58, 0.38, ORBIT_RIDGE, { top: 0.04, turn: [-54, 0, -d * 21] });
    if (i === 7 || i === 8) s.prism(5, x, 1.06, -0.28, 0.27, 1.47, 0.49, i === 7 ? ORBIT_IVORY : ORBIT_BEAM,
      { top: 0, glow: i === 8, turn: [-17, 0, -d * 22] });
    if (i === 0) s.bind(TWIN_PISTON, x, 1.34, 0);
    else if (!armed && d > 0) s.bind(ARM, x, 1.34, 0);
    s.gem(x, 0.85, 0.04, 0.26 * width, 0.53, 0.32, ORBIT_BODY);
    s.gem(x, 0.82, 0.3, 0.34 * width, 0.31, 0.67, ORBIT_PLATE, { turn: [0, -d * 23, 0] });
    s.gem(x * 0.64, 0.86, 0.54, 0.3, 0.32, 0.29, ORBIT_BODY);
    if (i === 2 && d < 0) {
      s.gem(x, 0.22, 0.69, 1.21, 1.52, 0.38, ORBIT_RIDGE, { top: 0.72 });
      s.gem(x, 0.36, 0.81, 0.89, 1.21, 0.4, ORBIT_BODY);
      s.gem(x, 0.62, 1.01, 0.29, 0.69, 0.11, ORBIT_BEAM, { glow: true, top: 0.1 });
    } else if (i === 0) {
      s.cut(d*0.54,0.77,0.58,0.54,0.43,0.47,ORBIT_INK);
      orbitLens(s, d*0.59, 1.01, 0.87, 0.4);
    } else if (!armed && d > 0) {
      s.prism(4, x * 0.66, 1, 0.58, 0.24 * width, i === 4 ? 1.49 : 0.77, 0.32, ORBIT_BEAM, { turn: [51, d * 13, 0], top: 0, glow: true });
    }
  }
  if (i === 1) {
    s.bind(RECOIL).prism(7,0,1.11,0.47,0.78,0.49,0.78,ORBIT_INK,{turn:[90,0,0]});
    orbitLens(s, 0, 1.11, 1.02, 0.61);
    orbitLens(s, 0, 1.11, 1.44, 0.39);
  }
  if (i === 8) {
    for (const d of [-1, 1]) orbitFork(s, d * 0.44, 1.17, 0.36);
  }
  if (i === 6) {
    s.bind(RECOIL).cut(0, 0.94, 0.7, 0.69, 0.56, 1.41, ORBIT_INK);
    for (const z of [0.53, 0.96, 1.39]) s.prism(8, 0, 1.21, z, 0.81, 0.18, 0.81, ORBIT_IVORY, { turn: [90, 0, 0] });
    s.gem(0, 0.95, 1.69, 0.56, 0.54, 0.57, ORBIT_BEAM, { glow: true });
  }
}
