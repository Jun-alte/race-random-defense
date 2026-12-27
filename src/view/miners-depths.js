import { LEG_L, LEG_R, MINER_BODY, STILL } from './shape.js';
import { minerTool } from './miner-tools.js';

function scaledMiner(s, level, loaded, mining, reef) {
  const scale = reef ? 0x1ca7a4 : 0xd84331, dark = reef ? 0x253662 : 0x362132;
  const spark = reef ? 0x6fffe4 : 0xffbc40;
  const trim = [reef ? 0x8870c8 : 0x885243, 0xe18e49, 0xafd8ee, 0xffce55][level];
  for (const d of [-1, 1]) {
    s.bind(mining ? STILL : d < 0 ? LEG_L : LEG_R, 0, 0.67, 0);
    s.prism(5, 0.2*d, 0.08, 0, 0.29, 0.62, 0.31, dark);
    s.box(0.21*d, 0, 0.1, 0.37, 0.27, reef ? 0.78 : 0.58, scale, { top: 0.69 });
  }
  s.bind(mining ? MINER_BODY : STILL);
  s.prism(7, 0, 0.51, 0, 0.78, 0.86, 0.71, dark, { top: 1.16 });
  s.prism(7, 0, 0.75, 0, 0.88, 0.17, 0.82, 0xffffff, { team: 1 });
  s.box(-0.5, 0.66, 0.1, 0.32, 0.65, 0.36, scale);
  s.box(-0.5, 0.63, 0.14, 0.36, 0.29, 0.38, trim);
  s.prism(7, 0, 0.55, -0.74, 0.65, 0.8, 0.6, reef ? 0x683ca4 : 0x713536, { top: 1.45 });
  s.prism(7, 0, 1.3, -0.74, 1.01, 0.14, 0.94, trim);
  if (loaded) for (let i = -1; i <= 1; i++) {
    s.prism(5, i*0.23, 1.38, -0.75, 0.43, i ? 0.35 : 0.52 + level*0.08, 0.45, i ? 0xffb120 : 0xffed66,
      { top: 0.58, turn: [0, 0, -i*15], glow: !i });
  }
  s.prism(8, 0, 1.25, 0.05, 1.04, 0.7, 0.98, scale, { top: 0.93 });
  if (reef) {
    // 잠수경과 옆지느러미
    s.box(0, 1.42, 0.43, 0.9, 0.43, 0.28, trim);
    s.box(0, 1.48, 0.48, 0.8, 0.31, 0.26, dark);
    s.prism(6, 0, 1.22, 0.49, 0.29, 0.22, 0.29, 0xd4a4fc);
  } else {
    s.box(0, 1.26, 0.48, 0.67, 0.3, 0.49, 0xee783f, { top: 0.82 });
    s.prism(5, 0, 0.59, -0.34, 0.39, 1.08, 0.41, scale, { top: 0.1, turn: [-108, 0, 0] });
  }
  for (const d of [-1, 1]) {
    s.box(0.2*d, 1.56, reef ? 0.61 : 0.5, 0.13, 0.16, 0.07, spark, { glow: true });
    if (reef) {
      for (const angle of [36, 77]) s.prism(4, d*0.38, 1.61, -0.03, 0.32, 0.48, 0.2, 0xff7569,
        { top: 0.04, turn: [-14, 0, -angle*d] });
    } else {
      s.prism(5, d*0.33, 1.81, -0.04, 0.29, 0.61, 0.3, spark, { top: 0.04, turn: [-34, 0, -22*d] });
      s.prism(4, d*0.31, 0.94, -0.33, 0.62, 0.78, 0.22, 0xab252e, { top: 0.08, turn: [-18, 0, -42*d] });
      s.box(0.15*d, 1.49, 0.65, 0.09, 0.08, 0.1, dark);
    }
    if (level) s.prism(6, d*0.51, 1.1, 0.05, 0.51, 0.28, 0.56, trim, { top: 0.69 });
  }
  s.prism(8, 0, 1.84, 0, 1.11, 0.22, 1.03, trim, { top: 0.6 });
  if (level >= 2) s.prism(6, 0, 1.95, 0.28, 0.33, 0.34, 0.32, spark, { top: 0.47, glow: true });
  if (level === 3) s.prism(5, 0, 1.96, -0.17, 0.39, 0.63, 0.44, reef ? 0xf6bafa : 0xff7338, { top: 0.04, turn: [-28, 0, 0] });
  minerTool(s, reef ? 'pearl' : 'ember', level, mining);
  s.bind(STILL);
}

export function minerPearl(s, level, loaded, mining) {
  scaledMiner(s, level, loaded, mining, true);
}
export function minerEmber(s, level, loaded, mining) {
  scaledMiner(s, level, loaded, mining, false);
}
