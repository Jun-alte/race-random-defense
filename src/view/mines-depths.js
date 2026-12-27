import { reefCoral, reefShell, forgeWing, forgeEgg, forgeSpire } from './reef-forge.js';

function depthsShaft(s, reef) {
  const rock = reef ? 0x276274 : 0x422637, face = reef ? 0x29a6a2 : 0x743540;
  const light = reef ? 0x6fffe4 : 0xff7128, trim = reef ? 0xf6c6ff : 0xffbc40;
  s.prism(8, 0, 0, -0.26, 4.18, 2.14, 3.19, rock, { top: 0.61 });
  s.prism(7, 0, 1.28, -0.24, 3.61, 1.02, 2.8, face, { top: 0.51 });
  s.box(0, 0, 1.25, 1.71, 1.56, 0.41, 0x131428);
  s.box(0, 1.42, 1.42, 2.18, 0.42, 0.47, face, { top: 0.75 });
  s.box(0, 1.78, 1.44, 2.04, 0.12, 0.48, trim);
  for (const d of [-1, 1]) {
    s.box(0.27*d, 0, 1.64, 0.11, 0.09, 0.9, trim);
    s.prism(6, d*0.96, 0, 1.43, 0.51, 1.61, 0.58, face, { top: 0.82 });
    s.prism(6, d*0.96, 1.09, 1.43, 0.52, 0.26, 0.59, light, { glow: true });
    s.prism(5, d*1.42, 0, 0.78, 1.24, 1.45, 1.35, rock, { top: 0.67 });
    if (reef) reefCoral(s, d*1.42, 1.24, 0.67, 0.96);
    else forgeSpire(s, d*1.48, 1.12, 0.3, 0.83);
    for (let k = 0; k < 3; k++) s.prism(5, d*(1.21+k*0.29), 0.03, 1.41, 0.42,
      k === 1 ? 0.88 : 0.59, 0.45, k === 1 ? 0xffdb45 : 0xf89c18, { top: 0.56, turn: [9, 0, -d*17] });
  }
  if (reef) reefShell(s, 0, 2.15, 0.23, 0.81);
  else {
    s.prism(8, 0, 2.28, -0.23, 1.81, 0.16, 1.44, light, { glow: true });
    for (const d of [-1, 1]) forgeWing(s, d*0.14, 1.77, 1.37, d, 0.75);
  }
}

function depthsVault(s, reef) {
  const wall = reef ? 0x376677 : 0x422637, roof = reef ? 0x169697 : 0xa12936;
  const edge = reef ? 0x683ca4 : 0x211a29, trim = reef ? 0x6fffe4 : 0xffbc40;
  s.box(0, 0, 0, 6.73, 0.21, 5.37, edge);
  s.box(0, 0.21, -0.92, 5.94, 2.53, 2.78, wall);
  s.box(0, 0.24, 0.51, 4.64, 2.15, 0.15, edge);
  for (const d of [-1, 1]) {
    s.prism(6, d*2.67, 0.2, 1.43, 0.78, 2.58, 0.81, roof);
    for (const y of [0.4, 2.32]) s.prism(6, d*2.67, y, 1.43, 0.92, 0.21, 0.97, trim);
    s.box(d*2.65, 0.21, -0.17, 0.67, 2.55, 3, wall);
  }
  s.box(0, 2.68, -0.14, 6.54, 0.25, 4.81, trim);
  s.box(0, 2.93, -0.14, 6.61, 0.81, 4.88, roof, { top: 0.63 });
  for (const d of [-1, 1]) s.prism(6, d*2.22, 3.48, 0, 0.83, 0.73, 0.8, edge, { top: 0.62 });
  if (reef) {
    reefShell(s, 0, 3.7, -0.81, 0.98);
    for (const d of [-1, 1]) reefCoral(s, d*2.18, 3.34, -0.08, 0.91);
  } else {
    forgeEgg(s, 0, 3.71, -0.81, 0.95);
    for (const d of [-1, 1]) forgeWing(s, d*0.57, 3.66, -0.81, d, 1.08);
  }
  for (let row = 0; row < 3; row++) for (let k = 0; k < 5-row; k++) {
    s.box((k-(4-row)/2)*0.93, 0.21+row*0.44, 1.7, 0.86, 0.44, 1.46, row === 2 ? 0xffdf4b : 0xffb420, { top: 0.76 });
  }
}

export function minePearl(s) { depthsShaft(s, true); }
export function mineEmber(s) { depthsShaft(s, false); }
export function depotPearl(s) { depthsVault(s, true); }
export function depotEmber(s) { depthsVault(s, false); }
