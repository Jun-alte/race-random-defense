// 낮게 웅크린 자세와 두 손의 짧은 날, 등 뒤의 진영색 표식이 암살자의 공통 실루엣이다.
import { LEG_L, LEG_R, STILL, TWIN_EDGE, TWIN_PISTON, TWIN_CLAW } from './shape.js';

const VEIL_INK = 0x19192e;
const VEIL_GOLD = 0xffbd39;
const VEIL_DYE = 0xf5ebdf;

function twinBody(s, coat, trim, light, joint, blade) {
  for (const d of [-1, 1]) {
    const x = d * 0.27;
    const z = d * 0.105;
    s.bind(d < 0 ? LEG_L : LEG_R, x, 0.64, 0);
    s.cut(x, 0, z + 0.05, 0.34, 0.27, 0.51, VEIL_INK, { top: 0.77 });
    s.prism(5, x, 0.18, z - 0.04, 0.26, 0.31, 0.28, trim, { turn: [26, 0, d * 3] });
    s.gem(x, 0.31, z + 0.12, 0.39, 0.49, 0.47, coat, { top: 0.75, turn: [-18 - d * 12, 0, d * 12] });
  }
  s.bind(STILL);
  s.prism(6, 0, 0.51, -0.03, 0.73, 0.79, 0.54, coat, { top: 1.13, turn: [10, 0, 0] });
  s.prism(6, 0, 0.69, 0.02, 0.79, 0.16, 0.62, VEIL_DYE, { team: 1 });
  s.gem(0, 0.63, 0.32, 0.21, 0.31, 0.18, trim, { top: 0, sides: 4 });
  s.cut(0, 1.12, 0.06, 0.88, 0.24, 0.78, VEIL_DYE, { top: 1.12, team: 1 });
  for (const d of [-1, 1]) {
    s.bind(STILL);
    s.gem(d * 0.5, 0.98, -0.03, 0.5, 0.42, 0.61, trim, { top: 0.58, turn: [-5, 0, -d * 13] });
    s.cut(d * 0.53, 1.22, -0.08, 0.37, 0.12, 0.45, VEIL_DYE, { team: 1 });
    // 뒷자락도 진영색을 입혀 전장을 좌우로 뒤집어도 식별되게 한다.
    s.prism(4, d * 0.19, 1.23, -0.22, 0.36, 0.93, 0.14, VEIL_DYE,
      { top: 0.18, team: 0.94, turn: [-119, -d * 18, d * 12] });
    s.bind(joint, d * 0.52, 1.12, 0);
    s.prism(5, d * 0.55, 1.17, -0.065, 0.31, 0.53, 0.28, coat, { turn: [139, 0, d * 9] });
    s.cut(d * 0.61, 0.69, 0.36, 0.31, 0.32, 0.38, VEIL_INK);
    s.prism(5, d * 0.61, 0.86, 0.31, 0.34, 0.14, 0.35, trim, { turn: [90, 0, 0] });
    blade(d, light);
  }
  s.bind(STILL);
}

// 두건 아래 검은 안면에 기울어진 눈을 붙인다.
function veilMask(s, hood, light) {
  s.gem(0, 1.16, 0.015, 1.24, 1.06, 1.15, hood, { top: 0.52, sides: 7 });
  s.cut(0, 1.32, 0.408, 0.79, 0.58, 0.52, VEIL_INK, { top: 1.05 });
  for (const d of [-1, 1]) {
    s.prism(4, d * 0.42, 1.91, 0.4, 0.25, 0.64, 0.3, hood, { turn: [179, 0, d * 6], top: 0.28 });
    s.box(d * 0.183, 1.58, 0.675, 0.248, 0.102, 0.06, light, { glow: true, turn: [0, d * 9, 16 * d] });
  }
  s.gem(0, 1.8, 0.35, 1.03, 0.34, 0.86, hood, { top: 0.33 });
}

function grimEdge(s) {
  const acid = 0xa2ff59, bone = 0xf4e2c8, hood = 0x62328b;
  twinBody(s, 0x3b2553, bone, acid, TWIN_EDGE, (d, light) => {
    s.gem(d * 0.66, 0.86, 0.48, 0.37, 0.94, 0.14, light,
      { turn: [74, d * 20, 0], sides: 4, top: 0, glow: true });
    s.prism(4, d * 0.68, 0.8, 0.48, 0.27, 0.63, 0.16, 0x388d78, { top: 0, turn: [80, d * 17, 0] });
  });
  veilMask(s, hood, acid);
  s.prism(5, 0, 2.03, -0.06, 0.71, 0.72, 0.58, hood, { turn: [-56, 0, 13], top: 0 });
  // 해골의 코와 위턱. 눈을 둘러싼 뼈 조각은 양옆에서도 보인다.
  for (const d of [-1, 1]) {
    s.box(d * 0.193, 1.73, 0.68, 0.41, 0.104, 0.11, bone, { turn: [0, d * 10, 13 * d] });
    s.gem(d * 0.29, 1.34, 0.62, 0.24, 0.21, 0.21, bone);
    s.prism(4, d * 0.275, 1.42, 0.64, 0.13, 0.25, 0.13, bone, { top: 0, turn: [174, 0, -d * 16] });
  }
  for (const x of [-0.125, 0, 0.125]) s.box(x, 1.27, 0.665, 0.096, 0.18, 0.13, bone);
}

function pistonEdge(s) {
  const orange = 0xf39222, steel = 0x526277, cyan = 0x61ecff;
  twinBody(s, steel, orange, cyan, TWIN_PISTON, (d, light) => {
    s.cut(d * 0.65, 0.79, 0.32, 0.37, 0.31, 0.66, orange, { top: 0.95 });
    for (const y of [0.86, 1.03]) {
      s.prism(4, d * 0.65, y, 0.63, 0.18, 0.72, 0.13, 0xe5f7ff, { top: 0.1, turn: [90, d * 8, 0] });
    }
    s.box(d * 0.65, 1.102, 0.375, 0.12, 0.045, 0.38, light, { glow: true });
  });
  s.cut(0, 1.28, 0.085, 1.05, 0.74, 0.95, steel);
  s.cut(0, 1.81, 0.08, 1.12, 0.35, 1.11, orange, { top: 0.83 });
  s.cut(0, 1.43, 0.528, 0.96, 0.39, 0.28, VEIL_INK);
  s.prism(8, 0, 1.626, 0.66, 0.355, 0.09, 0.355, orange, { turn: [90, 0, 0] });
  s.prism(8, 0, 1.626, 0.745, 0.223, 0.055, 0.223, cyan, { turn: [90, 0, 0], glow: true });
  for (const d of [-1, 1]) {
    s.prism(6, d * 0.48, 1.72, 0.06, 0.44, 0.16, 0.44, orange, { turn: [0, 0, -90 * d] });
    s.prism(4, d * 0.47, 1.84, -0.13, 0.145, 0.64, 0.21, steel, { top: 0.55, turn: [-39, 0, -d * 17] });
    s.box(d * 0.465, 1.56, 0.515, 0.064, 0.13, 0.25, cyan, { glow: true });
  }
}

function royalEdge(s) {
  const linen = 0xfff8dc;
  twinBody(s, 0x30366c, VEIL_GOLD, 0xfeebaa, TWIN_EDGE, d => {
    s.prism(4, d * 0.65, 0.86, 0.495, 0.41, 0.13, 0.22, VEIL_GOLD, { turn: [74, d * 17, 0] });
    s.prism(4, d * 0.68, 0.89, 0.54, 0.24, 0.87, 0.18, 0xe0ebff, { top: 0, turn: [72, d * 19, 0] });
  });
  veilMask(s, linen, 0xfeebaa);
  s.prism(6, 0, 2, -0.1, 0.79, 0.63, 0.75, linen, { top: 0.15, turn: [-54, 0, 0] });
  s.gem(0.067, 2.13, 0.04, 0.43, 0.87, 0.195, VEIL_DYE, { turn: [-52, 0, -19], top: 0, team: 1 });
  s.gem(0, 1.81, 0.75, 0.35, 0.37, 0.2, VEIL_GOLD, { top: 0, sides: 4 });
  s.cut(0, 1.23, 0.57, 0.68, 0.28, 0.32, 0x38376a, { top: 1.15 });
  for (const d of [-1, 1]) {
    s.prism(4, d * 0.08, 1.89, 0.74, 0.11, 0.4, 0.11, VEIL_GOLD, { turn: [-29, 0, -d * 73], top: 0.46 });
  }
}

function thornEdge(s) {
  const leaf = 0x6ab934, dark = 0x196146, rose = 0xe63274, lime = 0xf3ff6d;
  twinBody(s, dark, leaf, lime, TWIN_EDGE, d => {
    s.gem(d * 0.62, 0.85, 0.39, 0.43, 1.04, 0.18, leaf, { turn: [67, d * 23, 0], top: 0, sides: 4 });
    for (const i of [0, 1]) {
      s.prism(4, d * (0.68 + i * 0.09), 0.92 + i * 0.09, 0.56 + i * 0.23, 0.185, 0.36, 0.16, rose,
        { turn: [57, d * 56, 0], top: 0 });
    }
  });
  veilMask(s, dark, lime);
  for (const d of [-1, 1]) {
    s.gem(d * 0.27, 1.75, 0.45, 0.47, 1.15, 0.29, leaf, { turn: [-58, 0, -d * 41], top: 0, sides: 5 });
    s.gem(d * 0.42, 1.75, 0.29, 0.54, 0.84, 0.26, 0x368836, { turn: [-134, 0, d * 28], top: 0 });
  }
  for (let k = 0; k < 5; k++) {
    s.gem(0, 2.064, 0.14, 0.38, 0.57, 0.21, rose, { turn: [57, k * 72, 0], top: 0, sides: 4 });
  }
  s.gem(0, 2.19, 0.14, 0.38, 0.28, 0.38, 0xffb122);
}

function talonEdge(s) {
  const rust = 0xb24934, bone = 0xffdea7, fur = 0x3c293e;
  twinBody(s, fur, rust, 0xff9717, TWIN_CLAW, d => {
    s.gem(d * 0.64, 0.69, 0.44, 0.55, 0.49, 0.58, fur);
    for (const i of [-1, 0, 1]) {
      s.prism(4, d * (0.66 + i * 0.143), 0.97, 0.575, 0.145, i ? 0.58 : 0.73, 0.26, bone,
        { turn: [111, d * (8 + i * 6), 0], top: 0 });
    }
  });
  s.gem(0, 1.14, 0.1, 1.18, 1.05, 1.12, fur, { top: 0.56 });
  for (const d of [-1, 1]) {
    s.prism(4, d * 0.32, 1.85, 0.05, 0.48, 0.7, 0.46, fur, { top: 0, turn: [-9, 0, -19 * d] });
    s.prism(4, d * 0.365, 1.956, 0.209, 0.28, 0.42, 0.14, rust, { top: 0, turn: [-14, 0, -d * 21] });
    s.box(d * 0.206, 1.62, 0.574, 0.27, 0.14, 0.15, 0xff9f20, { turn: [0, d * 21, 24 * d], glow: true });
    s.gem(d * 0.39, 1.63, 0.37, 0.42, 0.58, 0.37, rust, { top: 0, turn: [-142, 0, d * 42] });
    s.prism(4, d * 0.18, 1.45, 0.74, 0.135, 0.31, 0.14, bone, { top: 0, turn: [169, 0, -d * 14] });
  }
  s.cut(0, 1.344, 0.597, 0.58, 0.26, 0.44, 0x896058, { top: 0.82 });
  s.gem(0, 1.455, 0.817, 0.25, 0.19, 0.17, VEIL_INK);
}

function voidEdge(s) {
  const purple = 0xa857f1, aqua = 0x29fff5;
  twinBody(s, 0x4d2482, purple, aqua, TWIN_EDGE, (d, light) => {
    s.gem(d * 0.6, 0.69, 0.43, 0.455, 0.49, 0.58, 0xf9ecff);
    s.prism(4, d * 0.66, 0.9, 0.57, 0.25, 1, 0.15, light, { top: 0, turn: [66, d * 24, 0], glow: true });
    s.prism(4, d * 0.706, 0.9, 0.58, 0.156, 0.74, 0.145, purple, { top: 0, turn: [82, d * 16, 0] });
  });
  s.gem(0, 1.22, 0.25, 0.86, 0.93, 0.89, VEIL_INK, { top: 0.5 });
  for (const d of [-1, 1]) {
    s.gem(d * 0.295, 1.58, 0.48, 0.57, 1.67, 0.54, purple, { turn: [-61, 0, -d * 12], top: 0, sides: 5 });
    s.gem(d * 0.192, 1.55, 0.65, 0.14, 0.425, 0.095, aqua, { turn: [-42, 0, -35 * d], top: 0, glow: true });
    s.gem(d * 0.42, 1.61, -0.22, 0.31, 0.91, 0.24, 0xf1efff, { turn: [-99, 0, -d * 21], top: 0 });
  }
  s.gem(0, 1.79, 0.412, 0.37, 0.91, 0.39, aqua, { turn: [-46, 0, 0], top: 0, glow: true });
}

export const ASSASSIN_MODELS = {
  undeadAssassin: grimEdge, machineAssassin: pistonEdge, kingdomAssassin: royalEdge,
  plantAssassin: thornEdge, monsterAssassin: talonEdge, alienAssassin: voidEdge,
};
