// 나무 요정과 야수 전용 전투 모형. 앞은 +z, 발의 높이는 0이다.
import { ARM, LEG_L, LEG_R, RECOIL, SLING, SLING_STONE, SPIT_JAW, STILL, WING_L, WING_R } from './shape.js';

const wildUnitDark = 0x28202c;
const wildUnitBone = 0xffebbe;
const wildUnitWood = 0x753e24;

function wildStride(s, wide, skin, foot) {
  for (const d of [-1, 1]) {
    const x = 0.28 * d * wide;
    s.bind(d < 0 ? LEG_L : LEG_R, 0, 0.68, 0);
    s.cut(x, 0, 0.1, 0.37 * wide, 0.27, 0.54, foot, { top: 0.8 });
    s.prism(5, x, 0.14, 0.01, 0.27 * wide, 0.34, 0.31, skin, { turn: [22, 0, 0] });
    s.prism(5, x, 0.4, 0.13, 0.33 * wide, 0.4, 0.38, skin, { turn: [-24, 0, d * 20] });
  }
  s.bind(STILL);
}

function wildBloomHead(s, x, y, z, length, color, n, tilt) {
  for (let j = 0; j < n; j++) {
    s.gem(x, y, z, length * 0.67, length, length * 0.44, color,
      { turn: [tilt, 360 * j / n, 0], top: 0, sides: 4 });
  }
  s.gem(x, y - 0.03, z, length * 0.71, length * 0.44, length * 0.72, 0xffbd19);
}

export function forestFighter(s, i) {
  const tank = i === 2 || i === 6;
  const healer = i === 3 || i === 7;
  if (i === 3) {
    for (const d of [-1, 1]) {
      s.bind(d < 0 ? WING_L : WING_R, d * 0.32, 1.31, -0.18);
      for (const k of [0, 1]) {
        s.gem(d * (0.91 + k * 0.13), 1.19 + k * 0.31, -0.34, 1.31, 0.22, 0.59,
          k ? 0xffe886 : 0xbaf3bb, {turn:[0, d * 22, d * (9 + k * 23)]});
      }
    }
    s.bind(STILL);
  }
  const wide = tank ? 1.26 : 0.91;
  const wood = tank ? 0x844c2b : i === 5 ? 0xe5be82 : 0x549628;
  const face = tank ? 0xa76937 : i === 5 ? 0xffe1a4 : i === 7 ? 0x8ed98e : 0xb0d94a;
  wildStride(s, wide, wood, tank ? 0x602f18 : wildUnitWood);
  s.cut(0, 0.56, 0, wide * 0.78, 0.83, 0.71, wood, { top: 1.13 });
  s.prism(6, 0, 0.72, 0, wide * 0.91, 0.14, 0.79, 0xe1edcd, { team: 0.92 });
  for (const d of [-1, 1]) {
    s.gem(d * 0.38, 1.27, -0.17, 0.52, tank ? 0.91 : 0.68, 0.32, tank ? 0x539330 : 0x287038,
      { turn: [-131, 0, -d * 48], top: 0.07 });
    s.bind(d < 0 || i === 1 ? STILL : healer || i === 5 ? RECOIL : ARM, 0.5 * wide, 1.24, 0);
    s.gem(d * 0.53 * wide, 0.69, 0.04, 0.38 * wide, 0.69, 0.47, wood);
    s.gem(d * 0.59 * wide, 0.63, 0.31, 0.44 * wide, 0.45, 0.49, face);
    s.bind(STILL);
  }
  if (i === 8) { // 식충화의 벌어진 턱과 두 줄의 이빨
    s.bind(ARM, 0, 1.35, 0);
    s.gem(0, 1.19, 0.21, 1.36, 1.27, 1.24, 0xb22947);
    s.gem(0, 1.29, 0.57, 1.23, 0.96, 0.82, 0x390f2a);
    for (const d of [-1, 1]) {
      s.gem(0, d < 0 ? 1.16 : 1.99, 0.62, 1.34, 0.39, 0.87, 0xf44449);
      for (const x of [-0.39, 0, 0.39]) s.prism(4, x, 1.74 + d * 0.35, 0.97, 0.18, 0.27, 0.19, wildUnitBone, { top: 0, turn: [d < 0 ? 0 : 180, 0, 0] });
      s.gem(d * 0.51, 1.89, 0.21, 0.33, 0.7, 0.29, 0xffb02f, { top: 0.09, turn: [0, 0, -d * 28] });
    }
    return;
  }
  s.gem(0, 1.13, 0.11, wide * 1.07, 0.89, 0.92, face, { top: 0.68 });
  for (const d of [-1, 1]) {
    const x = 0.23 * d * wide;
    s.gem(x, 1.41, 0.5, 0.31, 0.31, 0.16, wildUnitDark);
    s.gem(x, 1.47, 0.58, 0.16, 0.19, 0.08, healer ? 0x6dffcc : 0xffcd1b, { glow: true });
    if (tank) s.prism(5, x * 0.38, 1.69, 0.51, 0.18, 0.52, 0.22, wildUnitWood, { turn: [0, 0, -63 * d] });
  }
  if (i === 1) { // 두 덩굴을 뒤로 당겼다가 이끼 낀 돌을 날린다.
    wildBloomHead(s, 0, 1.84, 0.06, 0.68, 0xea2850, 7, 85);
    s.bind(SLING, 0, 1.22, -0.39);
    for (const d of [-1, 1]) {
      s.prism(6, d*0.46, 1.22, -0.39, 0.23, 1.37, 0.24, 0x276e23, { turn: [-11, 0, d*8] });
      for (let j=0; j<3; j++) {
        s.prism(4, d*(0.43-j*0.05), 1.52+0.38*j, -0.48-0.07*j, 0.17, 0.35, 0.19, 0xffdf75,
          { top: 0, turn: [-28, 0, -d*64] });
      }
      s.gem(d*0.23, 2.32, -0.61, 0.44, 0.66, 0.55, 0x76ae17, { top: 0, turn: [-7,0,-d*46] });
    }
    s.prism(8, 0, 2.35, -0.64, 0.69, 0.21, 0.65, 0x654328, { top: 1.35 });
    s.bind(SLING_STONE, 0, 1.22, -0.39);
    s.gem(0, 2.49, -0.62, 1.02, 0.86, 0.95, 0x897975, { sides: 7, top: 0.68 });
    s.gem(-0.08, 3.06, -0.64, 0.84, 0.34, 0.73, 0x8bd12a);
  } else if (tank) { // 껍질목은 통나무 방패, 떡갈수호자는 가지뿔과 도토리 철퇴
    s.prism(7, 0, 1.85, 0, 1.39, 0.3, 1.06, 0x407229, { top: 0.69 });
    if (i === 2) {
      s.cut(-0.67, 0.24, 0.59, 0.92, 1.44, 0.36, 0x542d1b);
      for (const d of [-1, 0, 1]) s.prism(5, -0.67 + d * 0.26, 0.29, 0.77, 0.25, 1.49 - Math.abs(d) * 0.17, 0.25, d ? 0x92552c : 0xc18442);
      s.cut(-0.67, 0.9, 0.88, 0.91, 0.21, 0.1, 0x699733);
    } else for (const d of [-1, 1]) {
      s.prism(5, d * 0.32, 1.92, 0, 0.32, 0.82, 0.32, wildUnitWood, { top: 0.22, turn: [-9, 0, -d * 37] });
      s.gem(d * 0.76, 1.18, 0.05, 0.75, 0.59, 0.82, 0x669c2f);
      s.gem(d * 0.67, 2.29, 0, 0.28, 0.57, 0.29, 0x9bc631, { top: 0.01, turn: [0, 0, -d * 56] });
    }
    s.bind(ARM, 0.6, 1.29, 0);
    s.prism(5, 0.78, 0.4, 0.31, 0.19, 1.26, 0.19, wildUnitWood, { turn: [22, 0, 0] });
    s.gem(0.78, 1.4, 0.76, i === 2 ? 0.47 : 0.83, 0.69, 0.65, i === 2 ? 0x87461a : 0xb87931);
    if (i === 6) s.prism(7, 0.78, 1.89, 0.76, 0.83, 0.24, 0.7, 0x6e3c1c, { top: 0.63 });
  } else if (healer) { // 꿀꽃과 연꽃무녀
    const tint = i === 7 ? 0xff79aa : 0xffab05;
    wildBloomHead(s, 0, 1.89, 0, 0.79, tint, i === 7 ? 8 : 6, i === 7 ? 44 : 82);
    if (i === 7) wildBloomHead(s, 0, 0.91, 0, 0.81, 0x227460, 6, 118);
    s.bind(RECOIL);
    s.prism(5, 0.62, 0.33, 0.49, 0.13, 1.39, 0.14, 0x427139);
    wildBloomHead(s, 0.62, 1.61, 0.49, 0.39, tint, 4, 53);
    s.gem(0.62, 1.74, 0.49, 0.32, 0.52, 0.32, i === 7 ? 0x88ffe1 : 0xffd62f, { glow: true });
  } else if (i === 4) { // 덩굴손의 가시 채찍
    for (const d of [-1, 1]) s.gem(d * 0.19, 1.8, 0.07, 0.49, 0.9, 0.59, 0x34733b, { top: 0.01, turn: [-32, 0, -d * 32] });
    s.bind(ARM, 0.51, 1.25, 0);
    for (let j = 0; j < 6; j++) {
      const y = 0.8 + j * 0.16, z = 0.27 + j * 0.26;
      s.prism(5, 0.52, y, z, 0.23, 0.36, 0.24, j % 2 ? 0x357322 : 0x7cc02d, { turn: [59, 0, 0] });
      if (j % 2) s.prism(4, 0.52, y, z, 0.17, 0.41, 0.18, wildUnitBone, { top: 0, turn: [2, 0, -28] });
    }
  } else { // 포자버섯
    s.prism(9, 0, 1.8, 0, 1.82, 0.16, 1.73, wildUnitBone);
    s.gem(0, 1.78, 0, 2, 0.77, 1.84, 0xd9412b, { sides: 8 });
    for (const [x, z] of [[0, 0.46], [0.43, -0.2], [-0.36, -0.25]]) s.prism(6, x, 2.37, z, 0.36, 0.12, 0.35, wildUnitBone);
    s.bind(RECOIL).gem(0.56, 0.86, 0.52, 0.56, 0.64, 0.57, 0xc2de3a);
  }
}

// 야수는 굽힌 무릎과 넓은 가슴, 돌출한 턱으로 앞을 향한다.
export function monsterFighter(s, i) {
  const skin = [0x8db337, 0xb96739, 0xd63724, 0xe64a42, 0x327f75, 0x8a5098, 0x616278, 0xda874c, 0xba3321, 0x94202e][i];
  const wide = [1, 0.95, 1.34, 0.87, 1.42, 0.98, 1.1, 1.52, 1.07, 1.3][i];
  const armor = 0x413948, strap = 0x583326;
  const heavy = wide > 1.2;
  const hand = 0.65 * wide;
  wildStride(s, wide, skin, skin);
  s.gem(0, 0.49, 0, wide * 0.95, 0.7, 0.77, skin);
  s.gem(0, 0.81, 0, wide * 1.19, 0.92, 0.99, skin, { top: 0.68, sides: 7 });
  s.prism(5, -0.45 * wide, 1.5, 0.23, 0.24, 1.14 * wide, 0.23, strap, { turn: [11, 0, -129] });
  s.cut(0, 0.73, 0, 0.94 * wide, 0.22, 0.91, strap);
  s.prism(4, 0, 0.81, 0.44, 0.59 * wide, 0.51, 0.17, 0x925527, { top: 0, turn: [165, 0, 0] });
  s.gem(0, 0.67, 0.52, 0.39, 0.32, 0.21, 0xd7cfc6, { team: 0.62 });
  const jaw = i === 6 ? 0.76 : 0.57;
  s.gem(0, 1.34, 0.18, heavy ? 1.25 : 1.02, 0.93, 0.99, skin, { top: 0.63 });
  if (i === 1) {
    // 양 볼의 독주머니와 벌어지는 아래턱
    for (const d of [-1, 1]) {
      s.gem(d*0.52, 1.12, 0.41, 0.56, 0.61, 0.59, 0x5b2583);
      s.gem(d*0.57, 1.23, 0.52, 0.44, 0.44, 0.51, 0xbdfc17, { glow: true });
    }
    s.cut(0, 1.39, 0.7, 0.82, 0.34, 0.49, 0x29162c);
    s.bind(SPIT_JAW, 0, 1.41, 0.34);
    s.gem(0, 1.19, 0.74, 0.97, 0.36, 0.89, 0x714078);
    s.gem(0, 1.39, 0.91, 0.64, 0.19, 0.66, 0xb4ff1c, { glow: true });
    for (const d of [-1,1]) s.gem(0.2*d, 1.13, 1.04, 0.14, 0.33, 0.14, 0x78eb21, { glow: true });
    s.bind(STILL);
  } else {
    s.cut(0, 1.31, jaw, heavy ? 0.87 : 0.66, 0.35, 0.51, skin);
    s.box(0, 1.58, jaw + 0.23, 0.55, 0.082, 0.09, 0x481523);
  }
  s.gem(0, 1.65, jaw + 0.09, 0.37, 0.23, 0.34, i === 6 ? wildUnitDark : skin);
  if (i === 7) {
    s.cut(0, 1.77, 0.64, 0.71, 0.41, 0.18, wildUnitDark);
    s.gem(0, 1.79, 0.73, 0.46, 0.37, 0.16, 0xffd730, { glow: true });
    s.box(0, 1.84, 0.81, 0.09, 0.24, 0.05, wildUnitDark);
  }
  for (const d of [-1, 1]) {
    if (i !== 7) {
      s.prism(5, d * 0.055, 1.81, 0.62, 0.29, 0.42, 0.19, 0x381d1e, { turn: [0, 0, -d * 66], top: 0.86 });
      s.gem(0.225 * d, 1.765, 0.712, 0.15, 0.17, 0.07, 0xffed98, { glow: true });
    }
    s.prism(4, d * (heavy ? 0.31 : 0.21), 1.5, jaw + 0.18, heavy ? 0.2 : 0.14, heavy ? 0.32 : 0.23, 0.19, wildUnitBone, { top: 0, turn: [-11, 0, d * 6] });
    s.prism(5, d * 0.38, 1.79, 0.15, 0.39, i === 0 ? 0.67 : 0.47, 0.37, skin, { top: 0, turn: [-12, 0, -d * (i === 6 ? 21 : 61)] });
    if (i === 3 || i === 9) {
      s.bind(d < 0 ? WING_L : WING_R, d * 0.4, 1.33, -0.26);
      s.gem(d * 0.33, 1.25, -0.2, 0.47, 1.5, 1.18, i === 3 ? 0x762342 : 0x411736, { top: 0, sides: 4, turn: [-28, 0, -d * 56] });
      s.prism(5, d * 0.31, 1.47, -0.31, 0.21, 1.44, 0.26, armor, { top: 0, turn: [-23, 0, -d * 47] });
      s.bind(STILL);
      s.prism(6, d * 0.32, 2, 0, 0.34, i === 9 ? 0.96 : 0.52, 0.31, i === 9 ? 0xe3a232 : wildUnitBone, { top: 0.07, turn: [-24, 0, -d * 25] });
    }
    if (d > 0 && i !== 1) s.bind([5, 8].includes(i) ? RECOIL : ARM, d * hand, 1.33, 0);
    s.gem(d * hand, 0.84, 0, wide * 0.51, 0.83, 0.68, skin, { turn: [7, 0, d * 13] });
    s.gem(d * hand, 0.63, 0.28, wide * 0.52, 0.7, 0.77, skin);
    s.gem(d * hand, 0.55, 0.53, wide * 0.46, 0.55, 0.53, skin);
    if ((d < 0 && heavy) || i === 9) {
      s.cut(d * 0.61 * wide, 1.32, -0.04, 0.86, 0.48, 1.03, i === 4 ? 0x705037 : armor, { top: 0.64, turn: [0, 0, -d * 18] });
      for (const z of [-0.19, 0.33]) s.prism(5, d * hand, 1.59, z, 0.29, 0.48, 0.29, wildUnitBone, { top: 0, turn: [17, 0, -d * 30] });
    }
    if (i === 3 || i === 6) for (const offset of [-0.14, 0, 0.14]) {
      s.prism(4, d * hand + offset, 0.89, 0.68, 0.14, i === 6 ? 0.72 : 0.45, 0.16, wildUnitBone, { top: 0, turn: [111, 0, 0] });
    }
  }
  s.bind(STILL);
  if ([0, 2, 6, 9].includes(i)) {
    for (const j of [-1, 0, 1]) s.gem(0, 2, 0.07 + j * 0.23, i === 6 ? 0.7 : 0.43, j === 0 ? 0.75 : 0.55, 0.59, wildUnitDark, { top: 0, sides: 5, turn: [-42, 0, j * 21] });
  } else if (i === 5) {
    s.cut(0, 1.4, 0.68, 0.96, 0.91, 0.23, 0xe5ca84, { top: 1.25 });
    for (const d of [-1, 1]) {
      s.box(d * 0.24, 1.81, 0.81, 0.31, 0.13, 0.07, 0x292337);
      s.gem(d * 0.26, 2.16, 0.27, 0.39, 0.84, 0.25, 0x45cbad, { top: 0.03, turn: [-34, 0, -d * 28] });
    }
  } else if (i === 8) {
    for (const d of [-1, 0, 1]) s.gem(d * 0.25, 2, 0.11, 0.49, d ? 0.66 : 0.99, 0.58, d ? 0xff5e0f : 0xffb122, { top: 0.02, turn: [-27, 0, -d * 21] });
  } else if (i === 7) s.prism(6, 0, 2.1, 0.09, 0.45, 0.69, 0.5, wildUnitBone, { top: 0, turn: [-22, 0, 0] });
  else if (i === 1) s.gem(0, 1.98, -0.07, 1.1, 0.53, 1.13, 0x576e23);
  else if (i === 4) s.gem(0, 2.02, 0, 1.14, 0.44, 1.01, 0x144643);

  if (i === 1 || i === 3 || i === 6) return;
  s.bind([5, 8].includes(i) ? RECOIL : ARM, hand, 1.33, 0);
  if (i === 8) {
    s.gem(hand, 0.95, 0.67, 0.66, 0.71, 0.62, 0x3566ff);
    s.gem(hand, 1.21, 0.76, 0.46, 0.78, 0.48, 0x60e8ff, { glow: true, top: 0.01 });
  } else {
    s.prism(6, hand, 0.32, 0.57, 0.2, 1.42, 0.21, wildUnitWood, { turn: [9, 0, 0] });
    if (i === 2) { // 오크의 검은 가시 철퇴
      s.prism(6, hand, 1.19, 0.71, 0.32, 0.13, 0.32, 0x9f8062);
      s.gem(hand, 1.28, 0.71, 0.76, 1.07, 0.79, armor, { turn: [9, 0, 0], top: 0.71 });
      s.prism(5, hand, 2.24, 0.88, 0.36, 0.44, 0.32, wildUnitBone, { top: 0 });
      for (const d of [-1, 1]) s.prism(5, hand, 1.79, 0.84, 0.32, 0.62, 0.34, wildUnitBone, { top: 0, turn: [d * 40, 0, d * 78] });
    } else if (i === 0) {
      // 고블린의 화약통 망치. 도화선의 불씨가 위에서도 보인다.
      s.prism(8, hand, 1.54, 0.24, 0.87, 1.08, 0.87, 0xc23e14, { turn: [90,0,0] });
      for (const z of [0.3, 1.06]) s.prism(8, hand, 1.54, z, 0.97, 0.19, 0.97, armor, { turn: [90,0,0] });
      s.prism(7, hand, 1.54, 1.31, 0.63, 0.08, 0.63, 0xffbf42, { turn: [90,0,0] });
      s.box(hand, 1.91, 0.73, 0.12, 0.29, 0.12, 0x412c27, { turn: [-24,0,0] });
      s.gem(hand, 2.08, 0.64, 0.33, 0.54, 0.36, 0xff991a, { top: 0, glow: true, turn: [-28,0,0] });
    } else if (i === 4 || i === 7) {
      s.cut(hand, 1.37, 0.74, 0.71, i === 4 ? 0.59 : 0.95, 1.45, i === 4 ? 0x8f5333 : 0x767185, { turn: [8, 0, 0] });
      s.cut(hand, 1.32, 0.76, 0.78, i === 4 ? 0.68 : 1.06, 0.28, armor);
    } else if (i === 5) {
      s.prism(5, hand, 1.5, 0.75, 0.46, 0.7, 0.44, wildUnitBone, { top: 1.42 });
      s.gem(hand, 2.15, 0.75, 0.47, 0.63, 0.47, 0x84fab9, { glow: true, top: 0.04 });
    } else {
      s.cut(hand, 1.28, 0.75, 0.31, 0.18, 0.93, 0xffb736);
      s.gem(hand, 1.39, 0.75, 0.24, 1.48, 0.77, 0xe64216, { top: 0, sides: 5, turn: [14, 0, 0] });
    }
  }
}
