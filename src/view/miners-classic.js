// 언데드 묘지 발굴꾼과 왕국군 왕실 채굴사. 광석은 짐틀 뒤쪽에서 위로 솟는다.
import { LEG_L, LEG_R, MINER_BODY, STILL } from './shape.js';
import { minerTool } from './miner-tools.js';

function classicOre(s, level) {
  for (const d of [-1, 1]) {
    s.prism(5, d * 0.22, 1.47, -0.83, 0.49, 0.42 + level * 0.05, 0.5,
      d < 0 ? 0xffae10 : 0xffd127, { top: 0.55, turn: [0, 0, -d * 16] });
  }
  s.prism(5, 0, 1.5, -0.73, 0.46, 0.55 + level * 0.10, 0.49, 0xffe455, { top: 0.48, turn: [-10, 0, 0] });
  s.box(0, 1.96 + level * 0.10, -0.84, 0.16, 0.13, 0.18, 0xfff9b7, { glow: true, turn: [0, 33, 0] });
}

export function minerBone(s, level, loaded, mining) {
  const ivory = 0xffefce, hollow = 0x271934, emerald = 0x5aff95;
  const hood = [0x693390, 0x8040ac, 0x552e98, 0x7829ad][level];
  const rim = [0x734c48, 0xb78754, 0xb5c7d9, 0xffc245][level];
  for (const d of [-1, 1]) {
    s.bind(mining ? STILL : d < 0 ? LEG_L : LEG_R, 0, 0.69, 0);
    s.box(d * 0.19, 0, 0.06, 0.28, 0.2, 0.42, hollow, { base: true });
    s.box(d * 0.19, 0.18, 0, 0.15, 0.54, 0.16, ivory);
    s.box(d * 0.19, 0.36, 0.04, 0.23, 0.15, 0.22, level > 0 ? rim : 0xdac59d);
  }
  s.bind(mining ? MINER_BODY : STILL);
  s.box(0, 0.51, -0.1, 0.81, 0.85, 0.52, hood, { top: 0.78 });
  s.box(0, 0.73, 0.03, 0.57, 0.66, 0.38, hollow);
  for (let i = 0; i < 3; i++) s.box(0, 0.89 + 0.14 * i, 0.23, 0.43 + i * 0.075, 0.075, 0.12, ivory);
  s.box(0, 0.69, 0, 0.81, 0.16, 0.56, rim);
  s.box(0, 1.26, 0, 0.88, 0.23, 0.6, hood, { top: 0.86 });
  // 보라색 두건과 드러난 턱, 녹빛 눈구멍.
  s.prism(8, 0, 1.43, -0.08, 1.04, 0.66, 0.9, hood, { top: 0.88 });
  s.prism(8, 0, 2.085, -0.08, 0.92, 0.32, 0.8, hood, { top: 0.32, turn: [-24, 0, 0] });
  s.box(0, 1.4, 0.31, 0.46, 0.23, 0.37, 0xe1cea3);
  s.box(0, 1.61, 0.21, 0.77, 0.49, 0.65, ivory, { top: 0.94 });
  for (const d of [-1, 1]) {
    s.box(d * 0.194, 1.71, 0.525, 0.22, 0.23, 0.055, hollow);
    s.box(d * 0.194, 1.76, 0.56, 0.105, 0.11, 0.04, emerald, { glow: true });
    s.box(d * 0.08, 1.4, 0.498, 0.035, 0.11, 0.025, hollow);
    if (level >= 2) s.prism(5, d * 0.39, 1.99, -0.03, 0.23, 0.4, 0.24, rim, { top: 0.15, turn: [-20, 0, -d * 25] });
  }
  s.box(0, 1.61, 0.54, 0.095, 0.105, 0.03, hollow);
  if (level >= 1) s.box(0, 2.04, 0.26, 0.85, 0.13, 0.57, rim, { top: 0.87 });
  if (level === 3) s.prism(5, 0, 2.15, 0.22, 0.35, 0.49, 0.38, emerald, { top: 0, glow: true, turn: [-14, 0, 0] });
  // 왼손에 든 혼불 등.
  s.box(-0.49, 0.93, 0, 0.17, 0.42, 0.18, ivory);
  s.box(-0.49, 1.19, 0, 0.38, 0.26, 0.46, level ? rim : hood, { top: 0.72 });
  s.box(-0.56, 0.93, 0.26, 0.2, 0.18, 0.61, ivory);
  s.box(-0.61, 0.68, 0.56, 0.13, 0.42, 0.11, rim);
  s.prism(6, -0.61, 0.43, 0.56, 0.52, 0.12, 0.52, hollow);
  s.prism(6, -0.61, 0.54, 0.56, 0.38, 0.36, 0.38, emerald, { top: 0.65, glow: true });
  s.prism(6, -0.61, 0.89, 0.56, 0.5, 0.11, 0.5, rim, { top: 0.55 });
  // 위쪽이 벌어지는 관 모양 짐틀.
  s.box(0, 0.55, -0.66, 0.63, 0.78, 0.6, 0x513345, { top: 1.46 });
  s.box(0, 1.29, -0.66, 0.96, 0.25, 0.9, rim, { top: 0.82 });
  s.box(0, 1.53, -0.66, 0.68, 0.02, 0.61, hollow);
  s.box(0, 0.75, -1.07, 0.11, 0.58, 0.11, ivory);
  s.box(0, 1.09, -1.085, 0.46, 0.11, 0.11, ivory);
  if (loaded) classicOre(s, level);
  minerTool(s, 'bone', level, mining);
}

export function minerKing(s, level, loaded, mining) {
  const leather = 0x9c4e26, boot = 0x48263a, beard = 0xb8411d;
  const hat = [0xffb529, 0xff8621, 0xffb51d, 0xffd443][level];
  const trim = [0x62392a, 0xbb7131, 0xc8e1ed, 0xffce42][level];
  const plume = level >= 2 ? 0x1473ce : 0xdf2540;
  for (const d of [-1, 1]) {
    s.bind(mining ? STILL : d < 0 ? LEG_L : LEG_R, 0, 0.68, 0);
    s.box(d * 0.2, 0.2, 0, 0.3, 0.54, 0.36, 0x29486d);
    s.box(d * 0.2, 0, 0.065, 0.34, 0.33, 0.53, boot, { base: true });
    s.box(d * 0.2, 0.29, 0, 0.36, 0.12, 0.43, trim);
  }
  s.bind(mining ? MINER_BODY : STILL);
  s.box(0, 0.58, 0, 0.78, 0.83, 0.57, leather, { top: 1.05 });
  s.box(0, 0.73, 0, 0.83, 0.16, 0.62, boot);
  s.box(0, 0.73, 0.33, 0.23, 0.18, 0.07, 0xffd04a);
  s.box(-0.52, 0.85, 0, 0.28, 0.5, 0.33, 0x295696);
  s.box(-0.52, 0.71, 0.07, 0.31, 0.28, 0.38, boot);
  s.box(-0.52, 1.17, 0, 0.4, 0.25, 0.53, level ? trim : leather, { top: 0.72 });
  s.box(0, 1.39, 0.04, 0.74, 0.59, 0.71, 0xffc08b);
  s.box(0, 1.19, 0.37, 0.41, 0.44, 0.4, beard, { top: 1.6 });
  for (const d of [-1, 1]) {
    s.box(d * 0.18, 1.68, 0.4, 0.093, 0.13, 0.055, boot);
    s.box(d * 0.14, 1.53, 0.52, 0.33, 0.12, 0.25, 0xff822f, { turn: [0, 0, d * -12] });
    s.box(d * 0.35, 1.45, 0.13, 0.14, 0.44, 0.48, beard);
    s.box(d * 0.28, 0.9, 0.3, 0.11, 0.5, 0.09, trim);
    if (level >= 2) s.box(d * 0.4, 1.65, 0, 0.14, 0.32, 0.35, trim);
  }
  s.box(0, 1.62, 0.47, 0.18, 0.13, 0.22, 0xffb072);
  s.prism(8, 0, 1.86, 0.06, 1.14, 0.12, 1.14, hat);
  s.prism(8, 0, 1.98, 0, 1, 0.34, 1, hat, { top: 0.66 });
  s.prism(8, 0, 1.98, 0, 1.04, 0.1, 1.04, trim);
  s.box(0, 1.94, 0.51, 0.38, 0.34, 0.21, boot);
  s.box(0, 1.99, 0.63, 0.25, 0.24, 0.06, level >= 2 ? 0x93ffff : 0xfff6a6, { glow: true });
  s.box(0, 2.28, -0.04, 0.2, 0.15, 0.23, trim);
  s.box(0, 2.37, -0.03, 0.21, 0.34, 0.38, plume, { turn: [-32, 0, 0] });
  s.box(0, 2.4, -0.35, 0.18, 0.22, 0.37, plume, { turn: [-15, 0, 0] });
  if (level === 3) for (const d of [-1, 1]) {
    s.prism(4, d * 0.35, 2.06, 0.14, 0.24, 0.47, 0.3, 0xffec84, { top: 0, turn: [0, 0, -d * 28] });
  }
  // 나무 등짐의 널빤지와 금속 테.
  s.box(0, 0.59, -0.68, 0.79, 0.9, 0.66, 0x68391f, { top: 1.19 });
  for (let k = -2; k <= 2; k++) s.box(k * 0.18, 0.66, -1.05, 0.154, 0.8, 0.09, 0xc77a3d);
  for (const y of [0.71, 1.39]) s.box(0, y, -0.69, 1.01, 0.13, 0.87, trim);
  s.box(0, 1.51, -0.69, 0.82, 0.025, 0.68, boot);
  if (loaded) classicOre(s, level);
  minerTool(s, 'king', level, mining);
}
