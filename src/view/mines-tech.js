// 기계족은 용광로와 톱니식 금고, 외계인족은 수정 관문과 부유 원반을 쓴다.
import { STILL, SPIN } from './shape.js';
import { machineGear } from './models-machine.js';

const techMineMetal = 0x384056;
const techMineInk = 0x121021;
const techMineYellow = 0xffb40e;
const techMineGold = 0xffce32;
const techMinePlum = 0x462764;
const techMinePurple = 0x9352ed;
const techMineMint = 0x39ffea;

export function mineSteel(s) {
  const iron = techMineMetal, amber = techMineYellow;
  s.prism(8, 0, 0, 0, 4.24, 0.22, 4.24, iron);
  s.box(0, 0.2, -0.25, 2.88, 1.35, 2.14, iron, { top: 0.86 });
  // 뒤쪽 굴뚝과 양옆의 달아오른 제련로
  for (const d of [-1, 1]) {
    const h = d > 0 ? 2.22 : 2.65;
    s.prism(8, d * 0.73, 1.46, -0.94, 0.58, h - 1.46, 0.58, iron);
    s.prism(8, d * 0.73, h - 0.26, -0.94, 0.78, 0.23, 0.78, amber);
    s.prism(8, d * 0.73, h - 0.03, -0.94, 0.49, 0.065, 0.49, 0xff5924, { glow: true });
    s.prism(8, d * 1.38, 0.22, 0.04, 1.07, 1.05, 1.27, amber);
    s.prism(8, d * 1.38, 0.98, 0.04, 1.13, 0.17, 1.33, iron);
    s.prism(8, d * 1.38, 1.27, 0.04, 1.06, 0.28, 1.24, 0xe0e9f2, { top: 0.6, team: 1 });
    for (const x of [-0.15, 0.15]) s.box(d * 1.38 + x, 0.47, 0.67, 0.13, 0.41, 0.07, 0xff5724, { glow: true });
    s.box(d * 0.73, 0.22, 0.96, 0.33, 1.35, 0.74, amber);
    s.box(d * 0.73, 0.23, 1.16, 0.39, 0.31, 0.43, iron);
    s.box(d * 0.27, 0.23, 1.5, 0.12, 0.09, 1.07, 0xb4d2de);
    s.prism(6, d * 1.21, 0.22, 1.13, 0.67, 0.51, 0.62, techMineGold, { top: 0.55 });
  }
  s.box(0, 0.22, 0.82, 1.19, 1.22, 0.19, techMineInk);
  s.box(0, 1.39, 0.84, 1.99, 0.29, 1.1, iron);
  for (let k = -3; k <= 3; k++) s.box(k * 0.26, 1.38, 1.4, 0.15, 0.32, 0.07, amber, { turn: [0, 0, -23] });
  // 위에서 봐도 눈에 띄도록 톱니를 위로 향하게 놓는다.
  s.prism(8, 0, 1.54, 0.26, 1.54, 0.29, 1.54, techMineInk);
  machineGear(s.bind(SPIN, 0, 0, 0.26), 'y', 0, 1.96, 0.26, 1.47, 0.27, amber, 6);
  s.bind(STILL).prism(6, 0, 2.09, 0.26, 0.7, 0.14, 0.7, iron);
  s.prism(6, 0, 2.23, 0.26, 0.35, 0.06, 0.35, 0x63dfff, { glow: true });
}

export function depotSteel(s) {
  const iron = techMineMetal, amber = techMineYellow;
  s.box(0, 0, 0, 6.96, 0.24, 5.38, iron);
  s.box(0, 0.22, -0.61, 6.28, 2.63, 3.53, 0x505c6b);
  s.box(0, 0.28, 1.18, 4.78, 2.37, 0.23, techMineInk);
  for (const d of [-1, 1]) {
    s.box(d * 2.82, 0.22, 1.72, 0.73, 2.62, 1.32, amber);
    s.box(d * 2.82, 0.6, 2.41, 0.51, 1.72, 0.11, iron);
    s.box(d * 2.82, 1.33, 2.48, 0.21, 0.77, 0.12, 0x77f3ff, { glow: true });
    s.box(d * 2.75, 3.01, 0, 1.08, 1.03, 4.89, amber, { top: 0.81 });
    for (const z of [-1.29, -0.43, 0.43, 1.29]) s.box(d * 2.75, 4.04, z, 0.76, 0.12, 0.42, techMineInk);
  }
  s.box(0, 2.72, 0, 7.08, 0.41, 5.58, iron);
  s.box(0, 3.11, 0, 4.58, 0.42, 5.21, 0xe9ecef, { top: 0.84, team: 1 });
  s.prism(12, 0, 3.49, 0, 3.9, 0.27, 3.9, techMineInk);
  machineGear(s.bind(SPIN), 'y', 0, 3.96, 0, 2.98, 0.42, amber, 7);
  s.bind(STILL).prism(8, 0, 4.16, 0, 1.7, 0.27, 1.7, iron);
  s.prism(6, 0, 4.43, 0, 0.98, 0.15, 0.98, techMineGold);
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 5 - row; k++) s.box((k - 2 + 0.5 * row) * 0.91, 0.24 + row * 0.52, 2.01, 0.89, 0.52, 1.41, techMineGold, { top: 0.74 });
  }
}

function techMineShard(s, x, y, z, size, color, base) {
  s.prism(5, x, y, z, size, size * 0.91, size, color, { top: 0, glow: true });
  s.prism(5, x, y, z, size, size * 0.64, size, base, { top: 0, turn: [180, 0, 0] });
}

export function mineOrbit(s) {
  const plum = techMinePlum, violet = techMinePurple, mint = techMineMint;
  s.prism(12, 0, 0, 0, 4.22, 0.2, 4.22, plum);
  s.prism(12, 0, 0.2, 0, 4.07, 0.07, 4.07, mint, { glow: true });
  s.prism(12, 0, 0.27, 0, 3.97, 0.12, 3.97, violet, { top: 0.84 });
  s.prism(8, 0, 0.34, -0.33, 3.01, 1.25, 2.37, plum, { top: 0.72 });
  // 어두운 관문을 감싸는 빛의 테두리와 도열한 수정 기둥
  s.box(0, 0.39, 0.89, 1.42, 1.15, 0.52, 0x0a0821, { top: 0.84 });
  for (const d of [-1, 1]) {
    s.prism(6, d * 1.34, 0.37, -0.16, 0.94, 0.71, 1.01, violet, { top: 0.74 });
    s.prism(6, d * 1.34, 1.08, -0.16, 0.73, 0.11, 0.79, 0xf4f4fa, { team: 1 });
    techMineShard(s, d * 1.34, 1.75, -0.16, 0.69, mint, 0x128eae);
    s.box(d * 0.82, 0.36, 1.04, 0.34, 1.27, 0.58, violet, { turn: [0, 0, d * 8] });
    s.box(d * 0.7, 0.39, 1.33, 0.1, 1.13, 0.08, mint, { glow: true, turn: [0, 0, d * 8] });
    techMineShard(s, d * 1.19, 0.7, 1.01, 0.44, techMineGold, 0xfa8719);
  }
  s.prism(8, 0, 1.48, 0.09, 2.36, 0.19, 2.72, violet, { top: 0.92 });
  s.box(0, 1.48, 1.32, 1.17, 0.1, 0.11, mint, { glow: true });
  techMineShard(s.bind(SPIN, 0, 0, -0.36), 0, 2.14, -0.36, 0.63, 0xff83fd, 0xa73be5);
  s.bind(STILL);
}

export function depotOrbit(s) {
  const plum = techMinePlum, violet = techMinePurple, mint = techMineMint;
  // 보관소는 광석을 공중에 붙잡아 두는 원반형 선박이다.
  s.prism(12, 0, 0, 0, 6.52, 0.34, 5.34, plum, { top: 0.91 });
  s.prism(12, 0, 0.34, 0, 5.78, 0.1, 4.81, mint, { glow: true });
  s.prism(12, 0, 0.44, 0, 5.63, 0.16, 4.67, violet, { top: 0.81 });
  s.prism(8, 0, 0.56, -0.8, 2.4, 1.78, 2.4, plum, { top: 0.55 });
  for (const d of [-1, 1]) {
    s.prism(6, d * 2.23, 0.48, 0, 0.53, 1.81, 0.66, mint, { top: 0.55, glow: true });
    techMineShard(s, d * 1.17, 1.29, 1.42, 0.82, techMineGold, 0xff9712);
  }
  techMineShard(s.bind(SPIN, 0, 0, 1.58), 0, 1.64, 1.58, 1.16, 0xffdf44, 0xff900e);
  s.bind(STILL).prism(12, 0, 2.21, 0, 4.74, 0.57, 3.65, plum, { top: 1.44, base: true });
  s.prism(12, 0, 2.78, 0, 7.04, 0.41, 5.56, violet);
  s.prism(12, 0, 3.19, 0, 6.94, 0.18, 5.48, mint, { glow: true });
  s.prism(12, 0, 3.37, 0, 6.79, 0.55, 5.35, violet, { top: 0.58 });
  s.prism(10, 0, 3.92, 0, 3.71, 0.19, 3.01, 0xe3dbff, { top: 0.86, team: 1 });
  s.prism(10, 0, 4.11, 0, 3.14, 0.49, 2.56, 0x55edff, { top: 0.46, glow: true });
}
