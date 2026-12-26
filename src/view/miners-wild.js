// 광부 전용 몸체. +z가 앞, 오른팔과 공구는 minerTool이 함께 움직인다.
import { LEG_L, LEG_R, MINER_BODY, STILL } from './shape.js';
import { minerTool } from './miner-tools.js';

function wildOre(s, level, z, y) {
  for (const d of [-1, 1]) {
    s.prism(5, d * 0.2, y, z, 0.44, 0.42, 0.48, 0xffb61b, { top: 0.64, turn: [0, 0, -17 * d] });
  }
  s.prism(5, 0, y + 0.07, z - 0.12, 0.45, 0.48 + level * 0.08, 0.46, 0xffdc36, { top: 0.51, glow: true });
  s.box(0.08, y + 0.42 + level * 0.08, z - 0.23, 0.13, 0.1, 0.12, 0xfff6ac, { glow: true });
}

// 나무뿌리 발과 씨앗 얼굴, 두 겹으로 포개진 잎 위에 피어나는 꽃.
export function minerLeaf(s, level, loaded, mining) {
  const bark = 0x714625, leaf = 0x178150, bud = 0xcbe864;
  const petal = [0xffeee0, 0xff8038, 0xff5198, 0xc37cff][level];
  const trim = [0x68ac3a, 0xffaf31, 0x71ffe7, 0xffd955][level];
  for (const d of [-1, 1]) {
    s.bind(mining ? STILL : d < 0 ? LEG_L : LEG_R, 0, 0.67, 0);
    s.prism(5, 0.2 * d, 0.08, 0, 0.28, 0.63, 0.3, bark);
    s.prism(5, 0.22 * d, 0, 0.1, 0.4, 0.28, 0.61, 0x965930, { top: 0.63 });
  }
  s.bind(mining ? MINER_BODY : STILL);
  s.prism(7, 0, 0.52, 0, 0.67, 0.81, 0.63, leaf, { top: 1.16 });
  s.prism(7, 0, 0.7, 0, 0.79, 0.14, 0.74, 0xe4d8bb, { team: 0.88 });
  s.box(-0.52, 0.72, 0.12, 0.25, 0.59, 0.28, bark);
  s.prism(6, -0.53, 0.62, 0.18, 0.37, 0.31, 0.38, bud);
  for (const d of [-1, 1]) {
    s.prism(5, d * 0.34, 1.34, 0.02, 0.54, 0.58, 0.33, 0x5bb236, { top: 0.1, turn: [12, 0, -d * 135] });
  }
  // 벌어진 씨주머니
  const bag = 0.82 + 0.07 * level;
  s.prism(7, 0, 0.51, -0.74, bag * 0.67, 0.83, 0.58, 0x245332, { top: 1.58 });
  s.prism(7, 0, 1.27, -0.74, bag * 1.16, 0.14, 0.99, trim);
  for (const d of [-1, 1]) {
    s.prism(5, d * 0.23, 0.64, -0.94, 0.32, 0.75, 0.32, 0x89bf39, { top: 0.18, turn: [-15, 0, -d * 13] });
  }
  if (loaded) wildOre(s, level, -0.88, 1.34);

  s.prism(8, 0, 1.26, 0.12, 0.79, 0.63, 0.7, bud, { top: 1.18 });
  for (const d of [-1, 1]) {
    s.box(d * 0.2, 1.5, 0.51, 0.15, 0.2, 0.07, 0x18392c);
    s.box(d * 0.31, 1.42, 0.49, 0.14, 0.08, 0.06, 0xff9463);
  }
  for (let i = 0; i < 6; i++) {
    s.prism(5, 0, 1.96, 0.06, 0.62, 0.81, 0.34, i % 2 ? 0x117248 : 0x229b59,
      { top: 0.13, turn: [104, 60 * i, 0] });
    s.prism(5, 0, 1.92, 0.05, 0.49, 0.66, 0.32, i % 2 ? 0x6fc338 : 0x45b84e,
      { top: 0.1, turn: [68, 60 * i + 30, 0] });
  }
  for (let i = 0; i < 5 + level; i++) {
    s.prism(5, 0, 2.18, 0.04, 0.25, 0.37 + level * 0.072, 0.2, petal,
      { top: 1.27, turn: [68 - level * 4, 360 * i / (5 + level), 0] });
  }
  s.prism(7, 0, 2.16, 0.04, 0.42, 0.29 + 0.08 * level, 0.42, 0xffd043, { top: 0.62, glow: level === 3 });
  if (level > 0) s.box(0, 1.11, 0.37, 0.32, 0.29, 0.18, trim, { glow: level > 1 });
  if (level > 1) s.prism(6, -0.53, 0.93, 0.12, 0.42, 0.13, 0.45, trim);
  if (level === 3) for (const d of [-1, 1]) {
    s.prism(4, d * 0.4, 1.94, 0, 0.19, 0.61, 0.26, trim, { top: 0, turn: [0, 0, -d * 38] });
  }
  minerTool(s, 'leaf', level, mining);
}

// 몸집이 낮고 넓은 오거. 뿔의 금속 띠와 등짐의 테두리는 광산 강화에 맞춰 바뀐다.
export function minerHorn(s, level, loaded, mining) {
  const hide = 0xd84c26, snout = 0xff8343, ivory = 0xffe5aa, leather = 0x532f2a;
  const rim = [0x93502e, 0xcd7841, 0x8ddcde, 0xffbf31][level];
  const stone = [0x62595c, 0x7b554d, 0x3c566b, 0x4f315d][level];
  for (const d of [-1, 1]) {
    s.bind(mining ? STILL : d < 0 ? LEG_L : LEG_R, 0, 0.66, 0);
    s.box(d * 0.26, 0.15, 0, 0.37, 0.57, 0.41, hide);
    s.box(d * 0.26, 0, 0.07, 0.43, 0.31, 0.6, leather, { top: 0.89 });
    s.box(d * 0.26, 0.23, 0.03, 0.44, 0.11, 0.52, rim);
  }
  s.bind(mining ? MINER_BODY : STILL);
  s.box(0, 0.55, 0, 0.83, 0.82, 0.73, hide, { top: 1.34 });
  s.box(0, 0.59, 0, 1.02, 0.22, 0.89, leather);
  s.box(0, 0.57, 0.46, 0.39, 0.27, 0.09, rim);
  s.box(-0.66, 0.69, 0.08, 0.39, 0.63, 0.47, snout);
  s.box(-0.66, 0.78, 0.08, 0.45, 0.21, 0.52, stone);
  s.box(-0.61, 1.13, 0, 0.62, 0.33, 0.76, stone, { top: 0.64 });
  if (level) s.box(-0.61, 1.15, 0, 0.65, 0.12, 0.78, rim);
  if (level >= 2) s.prism(5, -0.61, 1.4, 0, 0.27, 0.45, 0.26, ivory, { top: 0, turn: [0, 0, 33] });
  s.box(0, 1.28, 0.15, 1.01, 0.76, 0.83, hide, { top: 0.9 });
  s.box(0, 1.31, 0.58, 0.82, 0.31, 0.38, snout);
  s.box(0, 1.48, 0.76, 0.36, 0.17, 0.09, 0x862f24);
  s.box(0, 1.94, 0.12, 1.02, 0.17, 0.98, 0xe8dcd2, { team: 0.85 });
  for (const d of [-1, 1]) {
    s.box(d * 0.23, 1.68, 0.565, 0.2, 0.15, 0.09, 0xffdc4d, { glow: true });
    s.box(d * 0.24, 1.81, 0.56, 0.39, 0.12, 0.14, leather, { turn: [0, 0, d * 19] });
    s.prism(4, d * 0.31, 1.39, 0.75, 0.17, 0.38, 0.2, ivory, { top: 0, turn: [14, 0, -d * 12] });
    s.prism(6, d * 0.38, 1.95, 0.09, 0.38, 0.41, 0.36, ivory, { top: 0.78, turn: [0, 0, -d * 54] });
    s.prism(6, d * 0.7, 2.18, 0.09, 0.29, 0.43 + level * 0.05, 0.29, ivory, { top: 0.05, turn: [0, 0, d * 12] });
    if (level) s.prism(6, d * 0.69, 2.13, 0.09, 0.36, 0.13 + level * 0.03, 0.36, rim);
  }
  if (level > 1) s.box(0, 2.04, 0.09, 0.38, 0.17, 0.82, rim);
  if (level === 3) s.prism(5, 0, 2.14, 0.12, 0.34, 0.46, 0.43, 0xff8a36, { top: 0.07, glow: true });
  const w = 1.09 + level * 0.06;
  s.box(0, 0.53, -0.83, w, 0.86, 0.8, stone, { top: 1.09 });
  s.box(0, 0.68, -0.83, w + 0.09, 0.12, 0.87, rim);
  s.box(0, 1.31, -0.83, w + 0.15, 0.16, 0.95, rim);
  s.box(0, 1.46, -0.83, w - 0.1, 0.02, 0.72, 0x382831);
  for (const d of [-1, 1]) s.box(d * 0.34, 0.56, -1.26, 0.12, 0.78, 0.13, leather);
  if (loaded) wildOre(s, level, -0.95, 1.46);
  minerTool(s, 'horn', level, mining);
}
