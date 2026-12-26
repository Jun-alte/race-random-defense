import { reefCoral, reefShell, forgeEgg, forgeSpire } from './reef-forge.js';
// 식물의 꽃잎과 나이테, 몬스터의 뿔, 외계 장비의 빛으로 진영색과 별개로 종족을 구분한다.
import { eyes } from './shape.js';
import { forestFighter, monsterFighter } from './units-wild.js';
import { alienFighter } from './units-alien.js';
import { PLINTH } from './models.js';

const factionIvory = 0xffedc4;
const factionMint = 0x72ffe3;
const factionSteel = 0x39426a;
const factionWood = 0x805137;

export const FRONTIER_MODELS = {
  monsterTotem(s) {
    s.prism(5, 0, 0, 0, 0.72, 1.75, 0.68, factionWood, { top: 0.7 });
    s.box(0, 1.3, 0, 0.92, 0.6, 0.85, factionIvory);
    eyes(s, 1.52, 0.45, 0x451c26);
  },
  alienBeacon(s) {
    s.prism(7, 0, 0, 0, 1.2, 0.53, 1.2, factionSteel, { top: 0.7 });
    s.prism(5, 0, 0.52, 0, 0.68, 1.75, 0.68, factionMint, { top: 0, glow: true });
  },
};
for (let i = 0; i < 10; i++) {
  if (i > 0 && i < 9) FRONTIER_MODELS['plantUnit' + i] = (s) => forestFighter(s, i);
  FRONTIER_MODELS['monsterUnit' + i] = (s) => monsterFighter(s, i);
  FRONTIER_MODELS['alienUnit' + i] = (s) => alienFighter(s, i);
}
for (const race of ['alien', 'monster']) for (let level = 0; level < 4; level++) {
  FRONTIER_MODELS[race + level] = (s) => {
    const alien = race === 'alien';
    const h = PLINTH[level];
    s.box(0, 0, 0, 4.25, 0.25, 4.25, 0xffffff, { team: 1 });
    s.prism(alien ? 8 : 4, 0, 0.25, 0, 4.05, h - 0.26, 4.05, alien ? factionSteel : factionWood, { top: 0.87 });
    for (const d of [-1, 1]) for (const e of [-1, 1]) {
      s.prism(5, d * 1.58, 0.22, e * 1.58, 0.39, h + 0.24 + level * 0.19, 0.39, alien ? factionMint : factionIvory, { top: alien ? 0.72 : 0, glow: alien });
    }
  };
}

FRONTIER_MODELS.coralFan = s => reefCoral(s, 0, 0, 0, 1.4);
FRONTIER_MODELS.pearlShell = s => reefShell(s, 0, 0, 0, 0.88);
FRONTIER_MODELS.magmaSpire = s => forgeSpire(s, 0, 0, 0, 1.24);
FRONTIER_MODELS.dragonEgg = s => forgeEgg(s, 0, 0, 0, 1.04);

for (const race of ['deep', 'dragon']) for (let level = 0; level < 4; level++) {
  FRONTIER_MODELS[race + level] = s => {
    const h = PLINTH[level], reef = race === 'deep';
    const trim = reef ? 0x6fffe4 : 0xffbc40;
    s.box(0, 0, 0, 4.25, 0.25, 4.25, 0xffffff, { team: 1 });
    s.prism(8, 0, 0.25, 0, 4.1, h - 0.35, 4.1, reef ? 0x276274 : 0x352335);
    s.prism(8, 0, h - 0.1, 0, 4.16, 0.1, 4.16, reef ? 0x29afad : 0xd84331);
    for (const d of [-1, 1]) for (const e of [-1, 1]) {
      const x = d*1.61, z = e*1.61;
      s.prism(5, x, 0.21, z, 0.57, h, 0.57, reef ? 0x683ca4 : 0x582736, { top: 0.65 });
      s.prism(5, x, h+0.18, z, 0.39, 0.31+level*0.17, 0.39, trim,
        { top: reef ? 0.54 : 0, glow: reef, turn: [0, 0, -d*14] });
    }
  };
}
