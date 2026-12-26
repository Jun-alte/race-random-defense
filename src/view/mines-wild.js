// 식물족은 나무뿌리 사이로, 몬스터족은 화산 괴수의 입으로 들어간다.
const wildMineBark = 0x76472e;
const wildMineCoal = 0x352a36;
const wildMineIvory = 0xffe4ac;
const wildMineGold = 0xffbe16;

function wildMineTrack(s) {
  s.prism(8, 0, 0, 0, 4.19, 0.2, 4.19, 0xe7e7dc, { team: 0.84 });
  for (const d of [-1, 1]) {
    s.box(0.25 * d, 0.2, 1.58, 0.1, 0.1, 0.95, 0xb0b6b8);
    s.prism(5, d * 1.29, 0.2, 1.19, 0.67, 0.5, 0.66, wildMineGold, { top: 0.57 });
    s.prism(5, d * 1.02, 0.2, 1.53, 0.39, 0.27, 0.42, 0xffde53, { top: 0.63 });
  }
}

function wildMineBloom(s, x, y, z, size) {
  for (let k = 0; k < 5; k++) {
    const angle = 2 * k * Math.PI / 5;
    s.prism(5, x + 0.54 * size * Math.sin(angle), y, z + 0.54 * size * Math.cos(angle),
      size * 0.76, size * 0.41, size * 0.82, k % 2 ? 0xff7394 : 0xff94b7, { top: 0.75 });
  }
  s.prism(7, x, y + 0.09 * size, z, 0.88 * size, 0.49 * size, 0.88 * size, 0xffda42, { top: 0.77, glow: true });
}

export function mineLeaf(s) {
  wildMineTrack(s);
  s.prism(7, 0, 0.19, -0.4, 3.34, 1.86, 2.45, wildMineBark, { top: 0.53 });
  s.box(0, 0.2, 0.69, 1.38, 1.42, 0.97, 0x1a161c, { top: 0.8 });
  for (const d of [-1, 1]) {
    s.prism(5, d * 0.96, 0.2, 1.08, 0.65, 1.75, 0.72, 0x915931, { top: 0.66, turn: [-10, 0, d * 13] });
    s.prism(6, d * 1.68, 0.2, 0.46, 0.83, 1.63, 0.89, wildMineBark, { top: 0.65, turn: [-19, 0, 31 * d] });
    s.prism(7, d * 1.15, 1.22, -0.15, 1.81, 0.62, 2.35, 0x12734b, { top: 0.68 });
    s.prism(7, d * 1.16, 1.75, -0.16, 1.64, 0.46, 2.11, 0x62b636, { top: 0.56 });
    s.prism(6, d * 1.5, 0.57, 0.41, 0.96, 0.47, 1.07, 0x429739, { top: 0.52 });
    s.prism(5, d * 0.63, 1.21, 1.38, 0.21, 0.36, 0.2, 0xffed83, { glow: true });
  }
  s.prism(8, 0, 1.52, 0.01, 2.77, 0.56, 2.95, 0x28904a, { top: 0.77 });
  s.prism(7, -0.12, 2.02, -0.49, 2.62, 0.46, 2.38, 0x89c73a, { top: 0.67 });
  wildMineBloom(s, -0.09, 2.46, -0.39, 0.48);
  wildMineBloom(s, 1.3, 2.16, 0.08, 0.29);
}

function wildMineIngots(s, levels) {
  for (let row = 0; row < levels; row++) {
    const n = 5 - row;
    for (let k = 0; k < n; k++) {
      s.box((k - (n - 1) / 2) * 0.91, 0.18 + 0.45 * row, 1.69, 0.87, 0.44, 1.51,
        (k + row) % 2 ? 0xffde45 : wildMineGold, { top: 0.75 });
    }
  }
}

export function depotLeaf(s) {
  s.prism(8, 0, 0, 0, 6.68, 0.18, 5.31, wildMineBark);
  s.prism(7, 0, 0.18, -1.06, 2.8, 2.67, 1.65, wildMineBark, { top: 0.53 });
  for (const d of [-1, 1]) {
    for (const e of [-1, 1]) {
      s.prism(6, d * 2.7, 0, e * 1.91, 0.93, 2.98, 0.89, 0x985c2f, { top: 0.55, turn: [-e * 7, 0, d * 8] });
      s.prism(7, d * 2.58, 0.62, e * 1.81, 0.95, 0.33, 0.96, 0xe1e9d7, { team: 1 });
      s.prism(7, d * 2.0, 2.95, e * 1.15, 2.8, 0.79, 2.94, 0x37a052, { top: 0.61 });
    }
    s.prism(6, d * 2.03, 1.81, 2.05, 0.39, 0.61, 0.39, 0xffea7a, { glow: true });
    s.box(d * 2.03, 2.4, 2.05, 0.1, 0.48, 0.1, wildMineBark);
    wildMineBloom(s, d * 2.0, 3.68, 1.14, 0.53);
  }
  s.prism(8, 0, 2.73, 0, 7.01, 0.41, 5.48, 0x145839);
  s.prism(8, 0, 3.02, 0, 5.4, 0.96, 5.35, 0x66b836, { top: 0.7 });
  s.prism(8, 0, 3.86, -0.07, 3.69, 0.36, 3.18, 0x93ce42, { top: 0.73 });
  wildMineBloom(s, 0, 4.19, -0.18, 0.78);
  wildMineIngots(s, 3);
}

export function mineHorn(s) {
  wildMineTrack(s);
  s.prism(8, 0, 0.18, -0.31, 3.84, 1.51, 3.03, wildMineCoal, { top: 0.82 });
  s.prism(8, 0, 1.55, -0.39, 3.14, 0.84, 2.54, 0x903535, { top: 0.63 });
  s.prism(8, 0, 2.37, -0.39, 1.91, 0.16, 1.53, 0x412332);
  s.prism(8, 0, 2.53, -0.39, 1.43, 0.06, 1.1, 0xff5912, { glow: true });
  s.box(0, 0.2, 1.07, 1.86, 1.29, 0.58, 0x130d1c, { top: 0.75 });
  for (const d of [-1, 1]) {
    s.prism(5, d * 1.04, 0.18, 0.9, 0.89, 1.38, 0.86, 0x682835, { top: 0.71 });
    s.prism(6, d * 1.22, 1.49, 0.08, 0.72, 0.83, 0.71, wildMineIvory, { top: 0.65, turn: [0, 0, -d * 51] });
    s.prism(6, d * 1.86, 1.96, 0.08, 0.47, 0.77, 0.46, wildMineIvory, { top: 0, turn: [0, 0, 14 * d] });
    s.prism(5, d * 0.86, 0.19, 1.43, 0.5, 1.03, 0.48, wildMineIvory, { top: 0.05, turn: [7, 0, -d * 8] });
    s.box(d * 0.54, 1.55, 1.24, 0.67, 0.23, 0.27, 0xff7219, { turn: [0, 0, 18 * d], glow: true });
    s.box(d * 0.61, 1.75, 1.17, 1.19, 0.26, 0.53, wildMineCoal, { turn: [0, 0, 17 * d] });
    s.prism(4, d * 0.48, 1.48, 1.35, 0.26, 0.34, 0.25, wildMineIvory, { top: 0, turn: [180, 0, 0] });
  }
  s.box(0, 1.44, 1.08, 1.54, 0.16, 0.64, 0x8a2c27);
}

export function depotHorn(s) {
  s.box(0, 0, 0, 6.77, 0.18, 5.31, wildMineCoal);
  s.box(0, 0.18, -1.84, 5.92, 2.68, 0.96, 0x612835);
  for (const d of [-1, 1]) {
    for (const e of [-1, 1]) {
      s.box(d * 2.73, 0, e * 1.93, 0.91, 2.88, 1.06, wildMineCoal, { top: 0.72 });
      s.box(d * 2.73, 0.54, e * 1.93, 0.96, 0.25, 1.12, 0xb85a2c);
      s.box(d * 2.73, 2.29, e * 1.93, 0.89, 0.34, 1.04, 0xe4dcd0, { team: 1 });
      s.prism(5, d * 2.48, 3.04, e * 1.49, 0.79, 1.58, 0.82, wildMineIvory, { top: 0.05, turn: [-e * 8, 0, -d * 32] });
    }
    s.prism(6, d * 2.58, 0.12, 2.24, 0.56, 1.99, 0.58, wildMineIvory, { top: 0.06, turn: [6, 0, d * 4] });
  }
  s.box(0, 2.73, 0, 7.04, 0.41, 5.54, wildMineCoal);
  s.box(0, 3.11, 0, 6.61, 1.08, 5.12, 0xc34123, { top: 0.47 });
  s.box(0, 4.14, 0, 3.43, 0.34, 2.85, wildMineCoal);
  for (const d of [-1, 0, 1]) {
    s.box(d * 0.94, 4.46, 0, 0.41, 0.11, 2.27, 0xff7921, { glow: true });
    s.prism(4, d * 0.91, 2.81, 2.48, 0.47, 0.63, 0.41, wildMineIvory, { top: 0, turn: [180, 0, 0] });
  }
  wildMineIngots(s, 4);
}
