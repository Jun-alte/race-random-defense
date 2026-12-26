// 어깨에서 광맥까지 뻗은 자세를 기준으로 그린다. 이동할 때에는 팔을 들어 공구를 든다.
import { STILL, MINER_GRIP, MINER_SAW, MINER_DRILL } from './shape.js';
import { machineGear } from './models-machine.js';

const MINER_MATERIALS = { // 팔, 손, 자루, 날, 강화 장식
  pearl: [0x1ca7a4, 0x8870c8, 0x444269, 0x6fffe4, 0xf6bafa],
  ember: [0xd84331, 0x713536, 0x543143, 0x362132, 0xffbc40],
  bone:  [0xe0d4b9, 0xcbb59a, 0x563956, 0xb2f5cc, 0x47ffb8],
  king:  [0x396daa, 0x8e482d, 0xb06c33, 0xc4dae6, 0xffdd59],
  leaf:  [0x658d37, 0x99bd47, 0x744727, 0x91de44, 0xffba46],
  horn:  [0xa75a3d, 0x502e2a, 0x75462b, 0x726076, 0xff6933],
  steel: [0x434451, 0xf5a81b, 0x747e94, 0xdce9ee, 0x7be9ff],
  orbit: [0x443568, 0xbc99ff, 0x5c52a6, 0x7ffbfe, 0xfa84ff],
};

export function minerTool(s, kind, level, mining) {
  const [arm, hand, shaft, blade, light] = MINER_MATERIALS[kind];
  const trim = [shaft, 0xc77d42, 0xa4dae9, 0xffc240][level];
  const x = 0.48;
  const closed = { base: true };
  const draw = () => {
    s.bind(mining ? MINER_GRIP : STILL);
    const width = kind === 'bone' ? 0.18 : kind === 'horn' ? 0.38 : 0.28;
    s.box(x, 1.3 - width / 2, 0.36, width, width, 0.86, arm, closed);
    s.box(x, 1.12, 0.76, 0.36, 0.36, 0.36, hand, closed);
    s.box(x, 1.21, 1.08, 0.18, 0.18, 1.3, shaft, closed);
    if (level) s.box(x, 1.1, 0.53, 0.4, 0.4, 0.14, trim, closed);
    if (level >= 2) s.box(x, 1.15, 1.04, 0.3, 0.3, 0.13, trim, closed);
    if (level === 3) s.box(x, 1.18, 0.53, 0.44, 0.24, 0.09, light, { base: true, glow: true });

    if (kind === 'steel') {
      s.box(x, 1.08, 1.21, 0.41, 0.44, 0.54, hand, closed);
      if (mining) s.bind(MINER_SAW, x, 1.29, 1.6);
      machineGear(s, 'x', x, 1.29, 1.6, 0.8, 0.23, blade, 4 + level);
      s.box(x, 1.14, 1.6, 0.33, 0.3, 0.3, level === 3 ? light : trim, { base: true, glow: level === 3 });
    } else if (kind === 'orbit') {
      // 고리 모양의 발진기 아래로 뻗는 빛의 송곳
      s.prism(8, x, 1.46, 1.36, 0.53, 0.38, 0.53, shaft, { turn: [151, 0, 0] });
      if (mining) s.bind(MINER_DRILL);
      s.prism(6, x, 1.2, 1.5, 0.37, 0.52, 0.37, blade, { turn: [151, 0, 0], top: 0.03, glow: true });
      for (let i = 0; i <= level; i++) {
        const r = 0.62 - 0.1 * i;
        s.prism(8, x, 1.31 - i * 0.12, 1.44 + i * 0.067, r, 0.065, r, i % 2 ? light : blade, { turn: [151, 0, 0], glow: true });
      }
    } else if (kind === 'pearl') {
      s.box(x, 1.25, 1.54, 0.77, 0.2, 0.31, trim, closed);
      for (let i = -1; i <= 1; i++) s.prism(5, x + i*0.28, 1.28, 1.56, 0.24, i ? 0.43 : 0.63, 0.26, blade, { top: 0.08, turn: [162, 0, 0], glow: true });
      s.prism(6, x, 1.41, 1.54, 0.29, 0.24, 0.31, light);
    } else if (kind === 'ember') {
      s.prism(6, x, 1.04, 1.54, 0.54, 0.52, 0.55, blade);
      s.prism(6, x, 1.23, 1.54, 0.58, 0.13, 0.59, light, { glow: true });
      for (const angle of [157, 18]) s.prism(5, x, 1.31, 1.54, 0.41, 0.67, 0.46, 0xff8132, { top: 0.03, turn: [angle, 0, 0] });
    } else if (kind === 'horn') {
      // 무거운 돌망치와 쇠띠
      s.box(x, 0.85, 1.57, 0.56, 0.9, 0.58, blade, closed);
      for (const y of [0.79, 1.63]) s.box(x, y, 1.57, 0.61, 0.16, 0.64, trim, closed);
      s.box(x, 1.2, 1.57, 0.6, 0.2, 0.22, level > 1 ? light : hand, { base: true, glow: level > 1 });
    } else if (kind === 'leaf') {
      // 굽은 가시와 새잎
      s.prism(5, x, 1.4, 1.47, 0.43, 0.4, 0.42, arm, { turn: [144, 0, 0], top: 0.7 });
      s.prism(5, x, 1.15, 1.66, 0.32, 0.39, 0.32, 0xffe8a2, { turn: [177, 0, 0], top: 0.02 });
      for (const d of [-1, 1]) s.prism(5, x, 1.35, 1.52, 0.23, 0.54, 0.4, d > 0 && level > 1 ? light : blade, { turn: [d * 40, 0, 0], top: 0.08 });
    } else {
      s.box(x, 1.13, 1.54, 0.35, 0.34, 0.33, trim, closed);
      if (kind === 'bone') {
        // 갈비뼈처럼 굽은 낫날
        s.prism(5, x, 1.48, 1.5, 0.3, 0.44, 0.39, arm, { turn: [141, 0, 0], top: 0.74 });
        s.prism(5, x, 1.19, 1.74, 0.24, 0.48, 0.32, blade, { turn: [192, 0, 0], top: 0.01, glow: true });
        s.prism(5, x, 1.39, 1.53, 0.26, 0.4, 0.29, light, { turn: [27, 0, 0], top: 0.08, glow: true });
      } else {
        // 왕국의 양날 곡괭이
        for (const angle of [157, 17]) s.prism(5, x, 1.3, 1.55, 0.33, 0.58, 0.31, blade, { turn: [angle, 0, 0], top: angle > 90 ? 0.05 : 0.35 });
      }
      if (level >= 2) s.box(x, 1.21, 1.54, 0.4, 0.18, 0.18, light, { base: true, glow: true });
    }
  };
  if (mining) draw();
  else s.tilt(x, 1.3, 0, [-35, 0, 0], draw);
}
