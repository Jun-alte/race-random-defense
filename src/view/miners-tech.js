// 기계족의 궤도 운반차와 외계인족의 공중 탐사선.
import { MINER_BODY, STILL, WHEEL } from './shape.js';
import { minerTool } from './miner-tools.js';

export function minerSteel(s, level, loaded, mining) {
  const black = 0x232333, steel = 0x748197, yellow = 0xffbd0e, blue = 0x48daff;
  const accent = [0xffb111, 0xf16f21, 0xc3dee9, 0x52f7ee][level];

  // 궤도의 노란 구동 바퀴와 회전하는 검은 축 표시.
  for (const d of [-1, 1]) {
    s.bind(STILL).box(d * 0.52, 0.02, 0, 0.42, 0.5, 1.42, black, { top: 0.92 });
    for (const z of [-0.4, 0.4]) {
      s.bind(WHEEL, d * 0.73, 0.26, z);
      s.prism(8, d * 0.69, 0.26, z, 0.41, 0.1, 0.41, yellow, { turn: [0, 0, -90 * d] });
      s.box(d * 0.8, 0.2, z, 0.05, 0.12, 0.26, black, { base: true });
    }
    s.bind(STILL).box(d * 0.52, 0.49, 0, 0.49, 0.14, 1.46, yellow);
  }
  s.box(0, 0.28, 0, 0.86, 0.48, 1.09, steel);
  s.bind(mining ? MINER_BODY : STILL);
  s.box(0, 0.65, 0.04, 1.01, 0.74, 0.84, yellow, { top: 0.89 });
  s.box(0, 0.87, 0.46, 0.72, 0.32, 0.09, black);
  for (const x of [-0.22, 0, 0.22]) s.box(x, 0.9, 0.52, 0.1, 0.26, 0.04, accent, { turn: [0, 0, -18] });
  s.box(-0.63, 1.01, 0.04, 0.31, 0.38, 0.53, black);
  s.box(-0.63, 0.8, 0.35, 0.38, 0.34, 0.6, yellow, { base: true });
  for (const y of [0.78, 1.03]) s.box(-0.63, y, 0.73, 0.32, 0.12, 0.26, steel, { base: true });
  s.box(0, 1.35, 0.1, 0.76, 0.16, 0.71, steel);
  s.box(0, 1.48, 0.15, 1.03, 0.51, 0.82, black, { top: 0.92 });
  s.box(0, 1.59, 0.56, 0.76, 0.22, 0.12, blue, { glow: true });
  s.box(0, 1.95, 0.18, 1.18, 0.22, 1.04, yellow, { top: 0.72 });

  // 배기통과 뒤쪽으로 넓어지는 적재함. 금괴는 기본 단계부터 보인다.
  s.prism(6, -0.6, 1.24, -0.32, 0.23, 0.75, 0.23, steel);
  s.prism(6, -0.6, 1.91, -0.32, 0.3, 0.17, 0.3, black);
  s.box(0, 0.75, -0.72, 0.92, 0.56, 0.54, black, { top: 1.45 });
  s.box(0, 1.27, -0.72, 1.41, 0.13, 0.84, accent);
  s.box(0, 1.37, -0.72, 1.1, 0.04, 0.61, black);
  if (loaded) {
    for (const d of [-1, 1]) s.box(d * 0.27, 1.4, -0.74, 0.49, 0.36, 0.6, 0xffb100, { top: 0.78 });
    s.box(0, 1.74, -0.74, 0.62, 0.27, 0.46, 0xffdc45, { top: 0.72, glow: true });
  }
  if (level >= 1) {
    s.box(0, 2.15, 0.14, 0.69, 0.14, 0.71, black);
    s.prism(6, 0, 2.28, 0.14, 0.44, 0.27, 0.44, 0xff6816, { top: 0.82, glow: true });
  }
  if (level >= 2) for (const d of [-1, 1]) {
    s.box(d * 0.58, 1.52, 0.1, 0.2, 0.42, 0.61, steel, { top: 0.75 });
    s.box(d * 0.61, 1.62, 0.26, 0.2, 0.19, 0.38, accent, { glow: true });
  }
  if (level === 3) for (const d of [-1, 1]) {
    s.box(d * 0.44, 2.1, -0.12, 0.17, 0.57, 0.26, black, { turn: [-22, 0, -d * 22] });
    s.box(d * 0.63, 2.54, -0.32, 0.22, 0.2, 0.28, accent, { glow: true });
  }
  minerTool(s, 'steel', level, mining);
}

export function minerOrbit(s, level, loaded, mining) {
  const violet = 0x773bd5, iris = 0xcb99ff, dark = 0x251542, mint = 0x38ffed;
  const pulse = [mint, 0x91a4ff, 0xff67ce, 0xffee96][level];
  // 추진 결정과 발광 띠가 달린 원반.
  s.bind(STILL).prism(6, 0, 0.12, 0, 0.21, 0.46, 0.21, mint, { top: 2.8, glow: true });
  s.prism(10, 0, 0.4, 0, 0.93, 0.29, 0.93, dark, { top: 1.79, base: true });
  s.prism(10, 0, 0.67, 0, 1.74, 0.12, 1.74, mint, { glow: true });
  s.prism(10, 0, 0.79, 0, 1.68, 0.25, 1.68, violet, { top: 0.53 });
  s.bind(mining ? MINER_BODY : STILL);
  s.prism(6, 0, 0.94, 0.02, 0.58, 0.56, 0.5, dark, { top: 1.43 });
  s.prism(4, 0, 1.18, 0.35, 0.23, 0.21, 0.23, pulse, { glow: true, turn: [90, 0, 0] });
  s.box(-0.47, 1.16, 0.02, 0.24, 0.31, 0.34, iris, { turn: [0, 0, 22] });
  s.prism(6, -0.61, 1.2, 0.11, 0.31, 0.39, 0.31, violet, { turn: [88, 0, 0] });
  s.prism(6, -0.61, 1.21, 0.5, 0.25, 0.17, 0.25, mint, { turn: [88, 0, 0], glow: true });

  // 넓적한 두개골과 옆에서도 보이는 세 개의 눈.
  s.prism(8, 0, 1.43, 0.09, 0.58, 0.48, 0.52, iris, { top: 1.98 });
  s.prism(8, 0, 1.9, 0.09, 1.15, 0.29, 1.04, violet, { top: 0.56 });
  for (const d of [-1, 1]) {
    s.box(d * 0.31, 1.68, 0.43, 0.29, 0.25, 0.19, dark, { turn: [0, d * 29, d * 16] });
    s.box(d * 0.35, 1.73, 0.52, 0.12, 0.15, 0.09, mint, { glow: true });
  }
  s.prism(5, 0, 1.99, 0.54, 0.2, 0.1, 0.2, pulse, { glow: true, turn: [90, 0, 0] });
  s.box(0, 1.05, -0.54, 0.66, 0.17, 0.69, violet);
  s.prism(8, 0, 1.2, -0.77, 0.57, 0.09, 0.57, mint, { glow: true });
  if (loaded) for (const d of [-1, 0, 1]) {
    const u = d * 0.4, y = d ? 1.48 : 1.76;
    s.prism(5, u, y, -0.83, 0.4, 0.35, 0.4, 0xffdf4d, { top: 0, glow: true });
    s.prism(5, u, y, -0.83, 0.4, 0.27, 0.4, 0xff9808, { top: 0, turn: [180, 0, 0] });
  }
  if (level >= 1) for (const d of [-1, 1]) {
    s.prism(5, 0.45 * d, 1.89, 0, 0.23, 0.67, 0.3, violet, { top: 0.16, turn: [-20, 0, -30 * d] });
    s.prism(5, d * 0.76, 2.35, -0.22, 0.21, 0.18, 0.21, pulse, { glow: true, top: 0.53 });
  }
  if (level >= 2) for (const d of [-1, 1]) {
    s.prism(4, d * 0.66, 0.85, -0.25, 0.25, 0.74, 0.36, iris, { top: 0.1, turn: [-54, 0, -9 * d] });
    s.box(d * 0.71, 0.89, -0.54, 0.19, 0.16, 0.48, pulse, { glow: true });
  }
  if (level === 3) {
    s.prism(6, 0, 2.52, 0, 0.51, 0.32, 0.51, pulse, { top: 0, glow: true });
    s.prism(6, 0, 2.52, 0, 0.51, 0.25, 0.51, mint, { top: 0, glow: true, turn: [180, 0, 0] });
  }
  minerTool(s, 'orbit', level, mining);
}
