// 게임에 나오는 모델 목록

import { KINGDOM_MODELS } from './models-kingdom.js';
import { MACHINE_MODELS } from './models-machine.js';
import { SPIRIT_MODELS } from './models-spirit.js';
import { UNDEAD_MODELS } from './models-undead.js';
import { Shape, person } from './shape.js';

export const MODEL_NAMES = {
  undead: [
    'skeleton', 'archer', 'zombie', 'bat', 'ghoul', 'warlock', 'guard', 'wraith', 'golem', 'vampire', 'knight', 'dragon',
    'minerBone', // 광부
    'undead0', 'undead1', 'undead2', 'undead3', // 레벨별 건물 받침대
    'wallUndead', // 성벽 한 토막. z 방향으로 4.2 길이
    'deadTree', 'tomb', 'pine', 'rock', // 장식
  ],
  machine: [
    'trooper', 'gunner', 'bulwark', 'drone', 'sawbot', 'mortar', 'walker', 'tesla', 'tank', 'giant', 'titan', 'airship',
    'minerSteel',
    'machine0', 'machine1', 'machine2', 'machine3',
    'wallMachine',
    'scrap', 'mine', // 고철 장식, 모든 종족이 함께 쓰는 광산
  ],
  kingdom: [
    'militia', 'bowman', 'pikeman', 'falcon', 'swordsman', 'priest', 'crossbow', 'cavalry', 'mage', 'catapult', 'paladin',
    'gryphon',
    'minerKing',
    'kingdom0', 'kingdom1', 'kingdom2', 'kingdom3',
    'wallKingdom',
    'banner', 'haystack',
    'coin', // 유닛이 벌어 온 골드
  ],
  spirit: [
    'ember', 'frostling', 'pebble', 'breeze', 'flameling', 'icewolf', 'treeling', 'lavagolem', 'crystal', 'storm', 'phoenix',
    'ancient',
    'minerLeaf',
    'spirit0', 'spirit1', 'spirit2', 'spirit3',
    'wallSpirit',
    'mushroom', 'flower', 'blossom',
    'gemFire', 'gemIce', 'gemWind', 'gemEarth', // 합성에서 물려받은 속성
  ],
};

export const PLINTH = [0.7, 0.85, 1, 1.2]; // 레벨마다 건물 받침대의 높이. 유닛 동상을 이 위에 세운다.

export function buildModel(name) {
  const shape = new Shape();
  const build = UNDEAD_MODELS[name] ?? MACHINE_MODELS[name] ?? KINGDOM_MODELS[name] ?? SPIRIT_MODELS[name];
  if (build) build(shape);
  else person(shape, { skin: 0xd8d0c0, cloth: 0x8a8f98 }); // 아직 없는 모델은 기본 몸으로 대신한다
  return shape.finish();
}
