// 게임에 나오는 모델 목록

import { UNITS } from '../rules/data.js';
import { GUARDIAN_MODELS, GUARDIANS } from './guardian.js';
import { SKY_MODELS } from './units-air.js';
import { CASTER_MODELS } from './units-mages.js';
import { DEEP_MODELS } from './units-deep.js';
import { DRAGON_MODELS } from './units-dragon.js';
import { minerPearl, minerEmber } from './miners-depths.js';
import { ASSASSIN_MODELS } from './units-assassins.js';
import { SITE_MODELS } from './mine-sites.js';
import { KINGDOM_MODELS } from './models-kingdom.js';
import { MACHINE_MODELS } from './models-machine.js';
import { minerBone, minerKing } from './miners-classic.js';
import { minerSteel, minerOrbit } from './miners-tech.js';
import { minerLeaf, minerHorn } from './miners-wild.js';
import { GROVE_MODELS } from './models-grove.js';
import { FRONTIER_MODELS } from './models-frontier.js';
import { UNDEAD_MODELS } from './models-undead.js';
import { Shape, person } from './shape.js';

export const MODEL_NAMES = {
  undead: [
    'skeleton', 'archer', 'zombie', 'bat', 'ghoul', 'warlock', 'guard', 'wraith', 'golem', 'vampire', 'knight', 'dragon',
    'minerBone', // 광부
    'undead0', 'undead1', 'undead2', 'undead3', // 레벨별 건물 받침대
    'deadTree', 'tomb', 'pine', 'rock', // 장식
  ],
  machine: [
    'trooper', 'gunner', 'bulwark', 'drone', 'sawbot', 'mortar', 'walker', 'tesla', 'tank', 'giant', 'titan', 'airship',
    'minerSteel',
    'machine0', 'machine1', 'machine2', 'machine3',
    'scrap',
  ],
  kingdom: [
    'militia', 'bowman', 'pikeman', 'falcon', 'swordsman', 'priest', 'crossbow', 'cavalry', 'mage', 'catapult', 'paladin',
    'gryphon',
    'minerKing',
    'kingdom0', 'kingdom1', 'kingdom2', 'kingdom3',
    'banner', 'haystack',
    'coin', // 유닛이 벌어 온 골드
    'chest', 'chestOpen', // 전장 한가운데의 골드 상자
    'bomb',
  ],
  plant: [...Array.from({ length: 10 }, (_, i) => 'plantUnit' + i), 'plant0', 'plant1', 'plant2', 'plant3', 'minerLeaf', 'mushroom', 'flower', 'blossom'],
  monster: [...Array.from({ length: 10 }, (_, i) => 'monsterUnit' + i), 'monster0', 'monster1', 'monster2', 'monster3', 'minerHorn', 'monsterTotem'],
  deep: [...Object.keys(DEEP_MODELS), 'deep0', 'deep1', 'deep2', 'deep3', 'minerPearl', 'coralFan', 'pearlShell'],
  dragon: [...Object.keys(DRAGON_MODELS), 'dragon0', 'dragon1', 'dragon2', 'dragon3', 'minerEmber', 'magmaSpire', 'dragonEgg'],
  alien: [...Array.from({ length: 10 }, (_, i) => 'alienUnit' + i), 'alien0', 'alien1', 'alien2', 'alien3', 'minerOrbit', 'alienBeacon'],
};

for (const race of Object.keys(MODEL_NAMES)) {
  if (ASSASSIN_MODELS[race + 'Assassin']) MODEL_NAMES[race].push(race + 'Assassin');
  MODEL_NAMES[race].push(GUARDIANS[race].model, race + 'Caster', race + 'Interceptor', race + 'Wing');
  MODEL_NAMES[race].push('mine-' + race, 'depot-' + race, 'yard-' + race, 'hall-' + race + '-0', 'hall-' + race + '-3');
}

export const PLINTH = [0.7, 0.85, 1, 1.2]; // 레벨마다 건물 받침대의 높이. 유닛 동상을 이 위에 세운다.

const MINER_MODELS = { minerBone, minerKing, minerSteel, minerOrbit, minerLeaf, minerHorn, minerPearl, minerEmber };

const FIGHTER_NAMES = new Set(UNITS.filter(unit => unit.building).map(unit => unit.model));

export function buildModel(name) {
  const shape = new Shape();
  shape.carved = FIGHTER_NAMES.has(name);
  const gear = /^(miner[A-Za-z]+)(?:-([0-3])(-loaded|-mining)?)?$/.exec(name);
  if (gear && MINER_MODELS[gear[1]]) {
    MINER_MODELS[gear[1]](shape, Number(gear[2] ?? 0), gear[3] === '-loaded', gear[3] === '-mining');
    return shape.finish();
  }
  const build = GUARDIAN_MODELS[name] ?? SKY_MODELS[name] ?? CASTER_MODELS[name] ?? DEEP_MODELS[name] ?? DRAGON_MODELS[name] ?? ASSASSIN_MODELS[name] ?? SITE_MODELS[name] ?? UNDEAD_MODELS[name] ?? MACHINE_MODELS[name] ?? KINGDOM_MODELS[name] ?? GROVE_MODELS[name] ?? FRONTIER_MODELS[name];
  if (build) build(shape);
  else person(shape, { skin: 0xd8d0c0, cloth: 0x8a8f98 }); // 아직 없는 모델은 기본 몸으로 대신한다
  return shape.finish();
}
