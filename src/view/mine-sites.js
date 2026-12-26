import { minePearl, depotPearl, mineEmber, depotEmber } from './mines-depths.js';
import { mineBone, depotBone, mineKing, depotKing } from './mines-classic.js';
import { mineSteel, depotSteel, mineOrbit, depotOrbit } from './mines-tech.js';
import { mineLeaf, depotLeaf, mineHorn, depotHorn } from './mines-wild.js';
import { tierHall } from './tier-hall.js';

// 같은 폭의 마당에 각 진영의 갱도와 금고를 놓는다. 지면, 난간, 레일, 등불은 종족마다 다르다.
const MINE_SITES = {
  deep:    { mine: minePearl, depot: depotPearl, colors: [0x4a9d9c, 0x274661, 0x9ee7db, 0xe4abff] },
  dragon:  { mine: mineEmber, depot: depotEmber, colors: [0x81444b, 0x352335, 0xe7a34a, 0xff762a] },
  undead:  { mine: mineBone, depot: depotBone, colors: [0x83718e, 0x493759, 0xd5c4ac, 0x6cf6af] },
  machine: { mine: mineSteel, depot: depotSteel, colors: [0x8b898e, 0x36404f, 0xfab526, 0xffdf7c] },
  kingdom: { mine: mineKing, depot: depotKing, colors: [0xcfa772, 0x70402c, 0xd2d7de, 0xffe488] },
  plant:   { mine: mineLeaf, depot: depotLeaf, colors: [0x8cab61, 0x51422b, 0xe0b66f, 0xd1ff6d] },
  monster: { mine: mineHorn, depot: depotHorn, colors: [0x985740, 0x433348, 0xbfa698, 0xff7125] },
  alien:   { mine: mineOrbit, depot: depotOrbit, colors: [0x5f608f, 0x282544, 0x57e9ef, 0xec6bff] },
};

function mineGround(s, race, colors) {
  const [ground, edge, rail, lamp] = colors;
  s.box(0, 0, 0, 37, 0.18, 10.8, edge);
  s.box(0, 0.18, 0, 36.6, 0.12, 10.4, ground);
  for (const sign of [-1, 1]) {
    s.box(0, 0.3, sign * 4.88, 36, 0.25, 0.32, edge);
    for (let x = -17; x <= 17; x += 2) s.box(x, 0.27, sign * 4.88, 0.37, 0.58, 0.4, edge);
    for (const x of [-17, -8, 8, 17]) {
      s.box(x, 0.3, sign * 4.82, 0.28, 1.1, 0.28, edge);
      s.prism(5, x, 1.39, sign * 4.82, 0.57, 0.59, 0.57, lamp, { glow: true, top: race === 'monster' ? 0 : 0.67 });
    }
  }
  for (let x = -10; x <= 10; x += 1.25) s.box(x, 0.3, 0, 0.46, 0.055, 1.92, edge);
  for (const z of [-0.65, 0.65]) s.box(0, 0.36, z, 21, 0.06, 0.14, rail, { glow: race === 'alien' });
  for (const x of [-13, 13]) s.box(x, 0.3, 0, 8, 0.12, 8, edge);
}

export const SITE_MODELS = {};
for (const [race, { mine, depot, colors }] of Object.entries(MINE_SITES)) {
  SITE_MODELS['mine-' + race] = mine;
  SITE_MODELS['depot-' + race] = depot;
  SITE_MODELS['yard-' + race] = s => mineGround(s, race, colors);
  for (let i = 0; i < 4; i++) SITE_MODELS['hall-' + race + '-' + i] = s => tierHall(s, race, i);
}
// 설명서와 이전 건물 도감용 기본 모델
SITE_MODELS.mine = mineKing;
SITE_MODELS.mineYard = SITE_MODELS['yard-kingdom'];
SITE_MODELS.goldDepot = depotKing;
