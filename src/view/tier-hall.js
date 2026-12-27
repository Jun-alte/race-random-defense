import { reefShell, forgeWing, forgeEgg } from './reef-forge.js';
// 연구 전당. 차례대로 외벽, 지붕, 지붕의 그늘, 빛나는 문장 색이다.
const HALL_PALETTE = {
  deep:    [0xa8dbd3, 0x169697, 0x433266, 0x6fffe4],
  dragon:  [0x915450, 0xd84331, 0x352335, 0xffbc40],
  undead:  [0xb9adc8, 0x884bc3, 0x342443, 0x74ffae],
  machine: [0xb2c8d5, 0xe67529, 0x2d4054, 0x7dfaff],
  kingdom: [0xf0dab1, 0xc73c3c, 0x452c42, 0xffe283],
  plant:   [0xdabb86, 0x409758, 0x194e3e, 0xc5ff78],
  monster: [0xba7963, 0x932c24, 0x3d2130, 0xff9846],
  alien:   [0xabbada, 0x4662cc, 0x1f2048, 0xfc89ff],
};

function hallCrest(s, race, y, dark, light, trim) {
  const z = -0.91;
  const ivory = 0xffefca;
  if (race === 'deep') {
    reefShell(s, 0, y, z, 1.06);
  } else if (race === 'dragon') {
    forgeEgg(s, 0, y, z, 0.93);
    for (const d of [-1, 1]) forgeWing(s, d*0.35, y+0.14, z, d, 0.96);
  } else if (race === 'undead') {
    s.box(0, y, z, 1.05, 0.46, 0.87, ivory);
    s.prism(8, 0, y + 0.28, z, 1.69, 0.79, 1.23, ivory, { top: 0.79 });
    for (const d of [-1, 1]) {
      s.box(0.36 * d, y + 0.43, z + 0.55, 0.44, 0.43, 0.17, dark);
      s.box(0.36 * d, y + 0.52, z + 0.66, 0.21, 0.21, 0.09, light, { glow: true });
      s.prism(5, 0.69 * d, y + 0.67, z - 0.05, 0.32, 0.56, 0.35, light, { top: 0, glow: true, turn: [0, 0, -d * 23] });
    }
  } else if (race === 'machine') {
    // 톱니 아랫부분이 지붕에 살짝 묻힌다.
    for (let k = 0; k < 4; k++) {
      const deg = 45 * k;
      const rad = deg * Math.PI / 180;
      s.box(0.89 * Math.sin(rad), y + 0.38 - 0.89 * Math.cos(rad), z, 0.36, 1.78, 0.55, trim, { turn: [0, 0, deg] });
    }
    s.prism(8, 0, y + 0.38, z - 0.34, 1.4, 0.68, 1.4, dark, { turn: [90, 0, 0] });
    s.prism(6, 0, y + 0.38, z + 0.33, 0.73, 0.12, 0.73, light, { turn: [90, 0, 0], glow: true });
  } else if (race === 'kingdom') {
    s.box(0, y, z, 1.98, 0.41, 0.91, trim);
    for (const d of [-1, 0, 1]) {
      s.prism(4, d * 0.6, y + 0.37, z, 0.68, d ? 0.7 : 0.91, 0.88, 0xffdc54, { top: 0.09, turn: [0, 0, -d * 26] });
      s.box(d * 0.61, y + 0.1, z + 0.47, 0.24, 0.22, 0.12, d ? light : 0xe63632, { glow: true });
    }
  } else if (race === 'plant') {
    for (let k = 0; k < 6; k++) {
      const angle = k * Math.PI / 3;
      s.prism(5, 0.6 * Math.sin(angle), y + 0.15, z + 0.6 * Math.cos(angle), 0.8, 0.86, 0.81,
        k % 2 ? 0xff92b3 : 0xffdeea, { top: 0.14, turn: [24, k * 60, 0] });
    }
    s.prism(8, 0, y + 0.09, z, 1.19, 1.12, 1.19, 0xffc532, { top: 0.48 });
    s.prism(6, 0, y + 1.18, z, 0.58, 0.1, 0.58, light, { glow: true });
  } else if (race === 'monster') {
    s.prism(6, 0, y, z, 1.62, 0.77, 1.12, dark, { top: 0.79 });
    s.box(0, y + 0.21, z + 0.47, 0.87, 0.39, 0.24, light, { glow: true });
    s.box(0, y + 0.23, z + 0.61, 0.15, 0.35, 0.08, dark);
    for (const d of [-1, 1]) {
      s.prism(5, d * 0.53, y + 0.09, z, 0.68, 0.75, 0.71, ivory, { top: 0.63, turn: [0, 0, -d * 49] });
      s.prism(5, d * 1.08, y + 0.52, z, 0.44, 0.74, 0.52, ivory, { top: 0 });
    }
  } else {
    // 외계인의 공중에 뜬 양뿔 결정과 궤도 고리.
    s.prism(4, 0, y + 0.12, z, 0.13, 0.48, 0.13, light, { top: 7, glow: true });
    s.prism(4, 0, y + 0.59, z, 0.91, 0.7, 0.91, light, { top: 0, glow: true });
    for (let k = 0; k < 8; k++) {
      const angle = k * Math.PI / 4;
      s.box(Math.sin(angle) * 1.07, y + 0.47 + 0.33 * Math.sin(angle), z + Math.cos(angle) * 1.07,
        0.76, 0.14, 0.21, 0x8ef3ff, { turn: [0, k * 45, 0], glow: true });
    }
  }
}

export function tierHall(s, race, tier) {
  const [stone, roof, dark, light] = HALL_PALETTE[race];
  const trim = [0xb87548, 0xd3dce5, 0xffb423, 0xffdf63][tier];
  const z = -0.4;
  s.prism(8, 0, 0, 0, 7.46, 0.32, 6.95, dark);
  s.prism(8, 0, 0.31, 0, 7.14, 0.27, 6.66, stone);
  for (let k = 0; k < 3; k++) s.box(0, k * 0.22, 3.22 - k * 0.34, 3.44 - 0.23 * k, 0.24, 0.56, stone);
  s.prism(8, 0, 0.56, z, 5.87, 1.6, 4.9, stone);
  for (const d of [-1, 1]) {
    const x = d * 2.46;
    s.box(x, 0.52, 1.68, 1.25, 1.86, 1.36, dark);
    s.box(x, 0.58, 2.38, 0.83, 1.42, 0.12, roof);
    s.box(x, 0.91, 2.47, 0.42, 0.82, 0.11, light, { glow: true });
    s.box(x, 1.98, 1.68, 1.46, 0.25, 1.58, trim);
    s.prism(4, x, 2.2, 1.68, 1.47, 0.88 + tier * 0.3, 1.57, roof, { top: 0.2 });
    s.prism(6, x, 3.03 + tier * 0.3, 1.68, 0.29, 0.26, 0.29, light, { glow: true });
    s.box(d * 3, 0.77, z, 0.21, 1.39, 1.29, 0xeee3cc, { team: 1 });
  }
  // 층마다 옆면의 채광창과 정면의 승급 표시를 한 줄씩 더한다.
  const count = tier + 1;
  for (let floor = 0; floor < count; floor++) {
    const y = 1.91 + floor * 1.06;
    const w = 5.95 - 0.32 * floor, depth = 4.98 - 0.26 * floor;
    s.prism(8, 0, y, z, w, 0.91, depth, roof);
    s.prism(8, 0, y + 0.76, z, w + 0.34, 0.32, depth + 0.32, trim, { top: 1.03 });
    for (const d of [-1, 1]) for (const offset of [-0.53, 0.53]) {
      s.box(d * w / 2, y + 0.12, z + offset, 0.11, 0.53, 0.36, light, { glow: true });
    }
  }
  const eaves = 1.91 + count * 1.06;
  s.prism(8, 0, eaves, z, 6.64 - 0.29 * tier, 0.64, 5.42 - 0.2 * tier, roof, { top: 0.56 });
  s.prism(8, 0, eaves + 0.61, z, 3.75 - 0.16 * tier, 0.16, 3.04 - 0.11 * tier, dark);
  hallCrest(s, race, eaves + 0.74, dark, light, trim);
  // 양쪽 테두리 사이의 화살표는 지붕보다 앞으로 돌출해 위에서 내려다봐도 보인다.
  s.box(0, 0.63, 2.03, 3.04, eaves - 0.35, 1.24, dark);
  for (const d of [-1, 1]) {
    s.box(d * 1.48, 0.65, 2.63, 0.18, eaves - 0.34, 0.24, trim);
    for (let k = 0; k < count; k++) {
      s.box(d * 1.06, 1.39 + k * 1.04, 2.74, 0.39, 1.35, 0.24, light, { turn: [0, 0, d * 54], glow: true });
    }
  }
  s.box(0, eaves + 0.25, 2.02, 3.32, 0.2, 1.58, trim);
  for (let i = 0; i < count; i++) {
    s.box((i - tier / 2) * 0.73, eaves + 0.44, 2.02, 0.44, 0.13, 1.12, light, { glow: true });
  }
}
