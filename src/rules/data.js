// 게임 수치. 균형을 맞출 때는 이 파일만 고치면 된다.

import { FIELD_MODEL_SIZE } from './field-size.js';
import { AIR_ROSTERS } from './air.js';
import { unitMatchup } from './matchups.js';
import { BRAWLERS } from './brawlers.js';
import { SHOOTERS } from './shooters.js';
import { SUPPORT } from './support.js';

export const TICK_RATE = 20; // 규칙을 1초에 몇 번 계산하는지
export const STEALTH_DELAY = 3 * TICK_RATE;
export const DETECTION_RANGE = 10;
const DETECTOR_MODELS = new Set(['bat', 'drone', 'falcon', 'plantUnit3', 'monsterUnit3', 'alienUnit3', 'deepUnit3', 'dragonUnit6']);
export const UNIT_LIFETIME = 45 * TICK_RATE; // 유닛이 실제로 전장에 나온 순간부터 계산한다
export const SPAWN_EVERY = 20 * TICK_RATE; // 개인전 출전 간격
export const TEAM_TURN_TICKS = 10 * TICK_RATE; // 팀전에서 양쪽 한 명씩 교대하는 간격
export const COLUMN_DELAY = TICK_RATE * 0.4; // 16열의 마지막도 첫 열에서 6초 후에 출전
export const FIRST_SPAWN = 12 * TICK_RATE; // 첫 유닛이 나오는 때

// 전장. x는 좌우, y는 앞뒤이고 가운데가 (0, 0)이다. 왼쪽이 0번 진영, 오른쪽이 1번 진영이다.
// 유닛은 자기 쪽 끝에서 들어와 우리 탑과 성벽을 지나 나아간다. 상대의 성벽은 무너뜨려야 지나가고, 탑이 먼저 무너지는 쪽이 진다.
export const EDGE = 162; // 가운데에서 전장의 좌우 끝까지. 화면보다 넓어서 좌우로 옮겨 가며 본다
export const WALL = EDGE / 3; // 가운데에서 성벽까지. 전장을 셋으로 나눈 자리에 선다
export const WALL_THICK = 0.6; // 성벽의 한가운데에서 면까지. 상대의 모든 유닛은 여기서 막힌다
export const GATE_HALF = 2.9; // 길의 가운데에서 성문 옆 기둥까지. 우리 유닛은 이 사이로 성벽을 지난다
export const TOWER_X = 124.8; // 가운데에서 탑의 한가운데까지. 탑은 성벽 뒤, 가운데 길에 있다
export const TOWER_RADIUS = 3; // 땅으로 다니는 유닛은 이만큼을 돌아간다
export const HALF_DEPTH = 37.2; // 가운데에서 앞뒤 끝까지
export const WALK = 3.12; // 모든 유닛의 걸음에 곱하는 값. 전장을 넓히면 싸움터에 닿는 때가 너무 늦어지지 않게 올린다

// 기지는 전장과 따로 떨어져 있고, 규칙은 칸 번호만 안다. 보이는 자리는 view/layout.js가 정한다.
// 전장은 앞뒤로 다섯 길로 나뉜다. 기지의 가로 두 줄이 한 길로 이어지고, 앞 열부터 출전한다.
export const ROWS = 5; // 0번 줄은 맨 뒤(화면 위쪽) 길로 나간다
export const ROWS_PER_LANE = 2;
export const BASE_ROWS = ROWS * ROWS_PER_LANE;
export const COLS = 16; // 0번 열의 유닛이 가장 먼저 나간다
export const CELLS = BASE_ROWS * COLS;
export const LANE_WIDTH = (2 * HALF_DEPTH) / ROWS;

// 길의 가운데. 성문은 길마다 하나씩 여기에 있다.
export function laneY(row) {
  return (row - (ROWS - 1) / 2) * LANE_WIDTH;
}

// 팀전은 전후 길이는 유지하고 다섯 길을 가로로 넓힌다. 각 판의 규격은 독립적이다.
export const TEAM_WIDTHS = [0, 1, 1.5, 2];
const FIELD_SIZES = TEAM_WIDTHS.map((scale, members) => {
  if (!members) return null;
  const halfDepth = HALF_DEPTH * scale, laneWidth = halfDepth * 2 / ROWS;
  return Object.freeze({
    scale, members, halfDepth, laneWidth, gateHalf: GATE_HALF * scale,
    laneY: row => (row - (ROWS - 1) / 2) * laneWidth,
    rowAt: y => Math.min(ROWS - 1, Math.max(0, Math.floor((y + halfDepth) / laneWidth))),
  });
});
export const DUEL_FIELD = FIELD_SIZES[1];
export const teamField = members => FIELD_SIZES[members];

export const WALL_HP = 24000; // 길마다 따로 있는 성벽 한 토막. 한번 무너지면 다시 서지 않는다
export const WALL_ATTACK = { atk: 20, range: 12, period: TICK_RATE }; // 성벽 한 구간의 자동 사격
export const TOWER_HP = 80000;
export const GUARDIAN_HP = 18000;
export const GUARDIAN_ATTACK = { atk: 56, range: 12, period: 28 };
export const TANK_RANGED_REDUCTION = 0.30; // 탱커가 원거리 유닛의 공격으로 받는 피해 감소율
export const CRUMBLE_FROM = 12 * 60 * TICK_RATE; // 이때부터 수호자가 쓰러진 탑이 조금씩 무너진다
export const CRUMBLE_TIME = 5 * 60 * TICK_RATE; // 이 시간이 지나면 남은 체력으로 판정한다
export const SIEGE_RANGE = 12; // 성벽이나 탑에서 이만큼까지 다가온 유닛은 다른 유닛과 싸우면서도 함께 무너뜨린다
export const SIEGE_SHARE = 0.5; // 그때 공격력 가운데 성벽이나 탑이 받는 비율
export const FLYER_SIEGE = 0.5; // 나는 유닛이 탑에 주는 피해에 곱하는 값.

export const START_GOLD = 120;
export const GOLD_PERIOD = 10 * TICK_RATE;
export const BASE_INCOME = 20;
// 1티어부터 시작한다. 현재 단계의 값을 지불하면 다음 등급까지 건설할 수 있다.
export const TIER_COST = [100, 200, 300];
export const BUILD_COST = [20, 70, 190, 400];
export const START_WORKERS = 2;
export const MINE_UPGRADES = [60, 120, 240];
export const MINE_YIELD = [3, 4, 5, 6];
export const MINER_COST = 20;
export const MINERS_PER_MINE = 10;
export const MINER_PERIOD = 7 * TICK_RATE; // 광부 한 명이 왕복하는 시간
export const MINE = -1; // 이전 저장 파일의 광산 번호

// 업그레이드. 진영의 모든 유닛이 바로 강해지고, 이미 전장에 나간 유닛도 함께 오른다. command('upgrade', 번호)의 번호는 이 차례다
export const UPGRADES = ['공격력', '체력'];
export const UPGRADE_COST = [200, 400, 700]; // 단계마다의 값. 둘을 따로 올린다
export const UPGRADE_POWER = [1, 1.25, 1.5, 1.75]; // 단계마다 공격력이나 체력에 곱하는 값

// 폭탄. 밀리는 쪽이 한 판에 한 번 만회할 기회다. 우리 성벽이 한 토막이라도 뚫리면 쓸 수 있고,
// 전장의 가운데에서 우리 쪽 끝까지 들어온 적을 모두 쓰러뜨린다
export const BOMB_PAST = 4; // 가운데를 이만큼 넘은 자리까지 닿는다
export const BOMB_HP = TOWER_HP / 2; // 탑의 체력이 이 아래로 내려가면 쓸 수 있다

// 골드 상자. 전장의 한가운데, 다섯 길 가운데 하나에 잠긴 채로 나타난다. 자물쇠가 풀리면 가장 가까이 있는 유닛의 진영이 가져간다.
// 더 일찍 나타나거나 골드가 더 들어 있으면, 광산을 짓느라 군대가 작은 쪽이 상자를 빼앗겨서 광산이 손해가 된다
export const CHEST_FIRST = 100 * TICK_RATE; // 첫 상자가 나타나는 때
export const CHEST_WAIT = 40 * TICK_RATE; // 잠겨 있는 시간. 센 건물을 그 줄로 옮겨 유닛을 보낼 수 있을 만큼이다
export const CHEST_EVERY = 50 * TICK_RATE; // 누가 가져간 뒤 다음 상자가 나타날 때까지
export const CHEST_GOLD = 25;
export const CHEST_REACH = 3; // 상자에서 이만큼 안에 있어야 연다

export const LEVEL_NAMES = ['1레벨', '2레벨', '3레벨', '전설'];

export const UNITS_PER_BUILDING = [7, 5, 3, 1];
export const BASIC_SHOOTER_COUNT = 3;
export const BASIC_SHOOTER_ELITE_DAMAGE = 0.3; // 20골드 사수가 3티어 이상 유닛에 가하는 공격력 비율
// 레벨마다 체력·공격력·방어력에 곱하는 값.
export const LEVEL_POWER = [1, 1.2, 2, 3.5];
// 종족마다 체력과 공격력에 곱하는 값: [1~3레벨, 전설]. 유닛 하나하나를 고치지 않고 종족끼리의 세기를 맞춘다.
// 하나로는 맞지 않는다. 전설이 드문 '보통'끼리 맞추면 전설이 많은 '어려움'끼리가 크게 기울고, 거꾸로도 그렇다.
const RACE_POWER = { undead: [1.135, 0.975], machine: [0.87, 1.355], kingdom: [0.95, 0.96], plant: [0.97, 0.95], monster: [0.98, 0.96], alien: [0.98, 0.96], deep: [1, 1], dragon: [1, 1] };

export const RISE_EVERY = 5; // 언데드: 적이 이만큼 쓰러질 때마다 해골병 하나가 일어난다
export const RISEN_TICKS = 12 * TICK_RATE; // 일어난 해골병이 싸우는 시간
export const LINK_BONUS = 0.1; // 기계족: 옆에 붙은 건물 하나마다 체력과 공격력이 이만큼 오른다
export const UNITS_PER_GOLD = 20; // 왕국군: 유닛이 나올 때 살아 있는 유닛 이만큼마다 골드 1을 더 번다
export const MOST_PAY = 15; // 그렇게 더 버는 골드의 한도. 없으면 이기고 있는 쪽이 끝없이 부유해진다
export const HEAL_RANGE = 4; // 힐러가 둘레의 아군을 치료하는 거리
export const HEAL_EVERY = TICK_RATE; // 한 유닛이 다시 치료받기까지 걸리는 시간. 치료하는 유닛이 여럿이어도 겹치지 않는다

export const CHILL_TICKS = TICK_RATE; // 얼음에 맞은 적이 느려지는 시간
export const CHILL_SPEED = 0.6; // 그동안의 걸음

// 날아가는 공격의 빠르기 (1초에 가는 거리)
export const SHOT_SPEED = { arrow: 24, bolt: 32, orb: 14, shell: 15, flame: 17, beam: 400 };

export const RACES = {
  undead: {
    name: '언데드',
    rule: `적이 ${RISE_EVERY}명 쓰러질 때마다 그 자리에서 해골병이 일어나 ${RISEN_TICKS / TICK_RATE}초 동안 함께 싸웁니다.`,
    raises: true, // 쓰러진 적을 일으킨다
    links: false, // 붙은 건물끼리 강해진다
    pays: false, // 살아 있는 유닛만큼 골드를 번다
    kinds: [],
  },
  machine: {
    name: '기계족',
    rule: `변이 맞닿은 건물 한 채마다 체력과 공격력이 ${LINK_BONUS * 100}% 오릅니다. 최대 4채까지 적용됩니다.`,
    raises: false,
    links: true,
    pays: false,
    kinds: [],
  },
  kingdom: {
    name: '왕국군',
    rule: `유닛이 나올 때, 살아 있는 우리 유닛 ${UNITS_PER_GOLD}명마다 골드 1을 더 법니다(최대 ${MOST_PAY}).`,
    raises: false,
    links: false,
    pays: true,
    kinds: [],
  },
  plant: {
    name: '식물족', rule: '깊은 뿌리로 버팁니다. 모든 유닛의 체력이 12% 높습니다.',
    bonus: { hp: 1.12 }, kinds: [],
  },
  monster: {
    name: '몬스터족', rule: '야성의 힘으로 모든 유닛의 공격력이 10% 높습니다.',
    bonus: { atk: 1.1 }, kinds: [],
  },
  alien: {
    name: '외계인족', rule: '공간을 가속해 모든 유닛의 이동과 공격 속도가 10% 빠릅니다.',
    bonus: { haste: 1.1 }, kinds: [],
  },
  deep: {
    name: '심해족', rule: '밀물 · 같은 길에 서로 다른 역할을 배치하면 그 길에서 출전한 유닛은 첫 피해를 50% 덜 받습니다.',
    tide: true, kinds: [],
  },
  dragon: {
    name: '용족', rule: '강하 · 비룡과 흑룡은 날아서 진군한 뒤 착지해 싸웁니다. 착지 중에는 근접 공격에도 맞습니다.',
    kinds: [],
  },
};

// 격전 중에는 자주 물어뜯어 버티고, 적에게 닿지 못할 때는 낮아진 기본 체력이 약점이다.
const ZOMBIE_BITE = { every: 1.1, lifesteal: 0.8 };

// hp 체력, atk 공격력, armor 방어력, every 공격 간격(초), speed 1초에 걷는 거리, range 사거리,
// splash 범위 공격 반지름, pierce 방어력 무시, lifesteal 준 피해 중 체력으로 되찾는 비율,
// heal 공격할 때마다 둘레의 아군이 되찾는 체력, role 전투 역할,
// size 그리는 배율, wide 서로 겹치지 않으려고 차지하는 지름
const ROSTER = {
  undead: [
    [
      { model: 'skeleton', name: '해골병사', building: '공동묘지', hint: '수로 밀어붙이는 기본 병사입니다.', hp: 78.5, atk: 12, every: 0.9, speed: 3.2, size: 0.95, wide: 0.95 },
      { model: 'archer', name: '해골궁수', building: '뼈 활터', hint: '멀리서 쏩니다. 내 배치판 왼쪽에 두면 좋습니다.', hp: 39.5, atk: 11.5, every: 1.3, speed: 2.9, range: 9, shot: 'arrow', size: 0.95, wide: 0.95 },
      { model: 'zombie', role: '탱커', name: '좀비', building: '시체 구덩이', hint: '적에게 달라붙어야 오래 버팁니다. 배치판 오른쪽에 두면 먼저 출전합니다.', hp: 116, atk: 7, ...ZOMBIE_BITE, speed: 2.5, size: 0.95, wide: 0.95 },
      { model: 'bat', name: '흡혈박쥐', building: '박쥐 둥지', hint: '빠르게 날아가 피를 빱니다.', hp: 50, atk: 8.5, every: 0.6, speed: 4, lifesteal: 0.3, flying: true, size: 0.7, wide: 1 },
    ],
    [
      { model: 'ghoul', name: '구울', building: '납골당', hint: '아주 빠르게 할큅니다.', hp: 69, atk: 17, every: 0.5, speed: 3.7, size: 1, wide: 1 },
      { model: 'warlock', name: '주술사', building: '저주의 제단', hint: '저주로 적을 공격하고 주변 아군을 회복합니다.', hp: 38.5, atk: 12, every: 2.2, speed: 2.8, range: 6, heal: 7, splash: 1.7, shot: 'orb', size: 1, wide: 1 },
      { model: 'guard', role: '탱커', name: '해골 방패병', building: '무덤 대장간', hint: '방어력이 높아 약한 공격을 잘 막습니다.', hp: 96.5, atk: 12.5, armor: 4, every: 1.1, speed: 2.7, size: 1.05, wide: 1.1 },
    ],
    [
      { model: 'wraith', name: '망령', building: '망령의 탑', hint: '적의 방어력을 무시합니다.', hp: 38, atk: 34.5, every: 1.2, speed: 3.2, range: 7, pierce: true, shot: 'orb', flying: true, size: 1.05, wide: 1.2 },
      { model: 'golem', role: '탱커', name: '누더기 골렘', building: '시체 작업장', hint: '한 번에 여럿을 후려칩니다.', hp: 93.5, atk: 25, every: 1.6, speed: 2.6, splash: 1.8, size: 1.25, wide: 1.4 },
    ],
    [
      { model: 'knight', name: '죽음의 기사', building: '죽음의 성채', hint: '말을 타고 적진을 무너뜨립니다.', hp: 127, atk: 95, armor: 4, every: 1.1, speed: 3.7, splash: 1.8, size: 1.15, wide: 1.6 },
    ],
  ],
  machine: [
    [
      { model: 'trooper', role: '탱커', name: '톱니병', building: '조립 공장', hint: '튼튼한 기본 병사입니다.', hp: 112, atk: 10.5, armor: 1, every: 1, speed: 3, size: 0.95, wide: 1 },
      { model: 'gunner', name: '볼트 사수', building: '볼트 공방', hint: '느리지만 세게 쏩니다. 내 배치판 왼쪽에 두면 좋습니다.', hp: 64, atk: 12.5, every: 1.6, speed: 2.8, range: 8.5, shot: 'bolt', size: 0.95, wide: 0.95 },
      { model: 'bulwark', role: '탱커', name: '방패 로봇', building: '철판 공장', hint: '방어력으로 버팁니다. 내 배치판 오른쪽에 두면 좋습니다.', hp: 133, atk: 7, armor: 3, every: 1.2, speed: 2.6, size: 1, wide: 1.05 },
      { model: 'drone', name: '정찰 드론', building: '드론 격납고', hint: '공중에서 공격하며 주변 아군을 수리합니다.', hp: 69, atk: 7, every: 0.8, speed: 3.8, range: 5.5, heal: 5, shot: 'bolt', flying: true, size: 1, wide: 1.05 },
    ],
    [
      { model: 'sawbot', name: '톱날 로봇', building: '톱날 공장', hint: '빠르게 달려들어 갈아 버립니다.', hp: 98.5, atk: 19, every: 0.6, speed: 3.4, size: 1.05, wide: 1.05 },
      { model: 'mortar', name: '박격포차', building: '박격포 공장', hint: '아주 멀리서 여럿을 맞힙니다.', hp: 49, atk: 14, every: 3.6, speed: 2.5, range: 12, splash: 1.9, shot: 'shell', size: 1.1, wide: 1.1 },
      { model: 'walker', role: '탱커', name: '증기 보행병', building: '증기 공장', hint: '체력과 방어력이 고르게 높습니다.', hp: 141, atk: 15, armor: 3, every: 1.3, speed: 2.6, size: 1.1, wide: 1.15 },
    ],
    [
      { model: 'tesla', name: '전격 로봇', building: '전격 발전소', hint: '방어력을 무시하는 전기를 쏩니다.', hp: 47, atk: 26, every: 1.2, speed: 2.8, range: 6.5, pierce: true, shot: 'beam', size: 1.1, wide: 1.2 },
      { model: 'tank', role: '탱커', name: '전차', building: '전차 공장', hint: '두꺼운 장갑으로 버티며 포를 쏩니다.', hp: 75.5, atk: 13, armor: 4, every: 2.4, speed: 2.6, range: 8, splash: 1.8, shot: 'shell', size: 1.4, wide: 1.5 },
    ],
    [
      { model: 'titan', name: '타이탄', building: '타이탄 조립소', hint: '광선으로 적을 녹이는 거대 로봇입니다.', hp: 110, atk: 60, armor: 4, every: 1.4, speed: 2.6, range: 6, pierce: true, shot: 'beam', size: 1.35, wide: 1.6 },
    ],
  ],
  kingdom: [
    [
      { model: 'militia', name: '민병대', building: '마을 회관', hint: '쇠스랑을 든 기본 병사입니다.', hp: 95, atk: 11.3, every: 0.95, speed: 3.1, size: 0.95, wide: 0.95 },
      { model: 'bowman', name: '장궁병', building: '활터', hint: '아주 멀리서 쏩니다. 내 배치판 왼쪽에 두면 좋습니다.', hp: 39.5, atk: 14.2, every: 1.8, speed: 2.9, range: 10, shot: 'arrow', size: 0.95, wide: 0.95 },
      { model: 'pikeman', role: '딜러', name: '창병', building: '창병 훈련장', hint: '긴 창으로 앞사람 뒤에서도 찌릅니다.', hp: 88.5, atk: 13.5, every: 1.4, speed: 2.8, range: 1.5, size: 0.95, wide: 0.95 },
      { model: 'falcon', name: '사냥매', building: '매 사육장', hint: '가장 빠르게 날아가 할큅니다.', hp: 69, atk: 15.8, every: 0.9, speed: 4.2, flying: true, size: 0.8, wide: 1 },
    ],
    [
      { model: 'swordsman', role: '탱커', name: '검사', building: '검사 병영', hint: '공격력과 방어력이 고르게 좋습니다.', hp: 105.5, atk: 16.9, armor: 2, every: 0.8, speed: 3, size: 1, wide: 1.05 },
      { model: 'priest', name: '사제', building: '예배당', hint: '공격하면서 둘레의 아군을 치료합니다.', hp: 47.5, atk: 10.3, every: 1.6, speed: 2.8, range: 7, heal: 7, shot: 'orb', size: 1, wide: 1 },
      { model: 'crossbow', name: '석궁병', building: '석궁 공방', hint: '방어력을 무시하는 화살을 쏩니다.', hp: 57, atk: 19.4, every: 1.6, speed: 2.7, range: 8.5, pierce: true, shot: 'bolt', size: 1, wide: 1 },
    ],
    [
      { model: 'cavalry', role: '탱커', name: '기병', building: '마구간', hint: '말을 타고 가장 먼저 부딪칩니다.', hp: 111, atk: 46, armor: 2, every: 0.9, speed: 4, size: 1.05, wide: 1.4 },
      { model: 'mage', name: '마법사', building: '마법사의 탑', hint: '방어력을 무시하는 불덩이로 여럿을 태웁니다.', hp: 29, atk: 19, every: 1.9, speed: 2.8, range: 8, splash: 2.1, pierce: true, shot: 'flame', size: 1.05, wide: 1.1 },
    ],
    [
      { model: 'paladin', name: '성기사', building: '대성당', hint: '망치를 휘두르며 둘레의 아군을 치료합니다.', hp: 186, atk: 92, armor: 4, every: 1.2, speed: 2.9, splash: 1.8, heal: 7, size: 1.25, wide: 1.5 },
    ],
  ],
  plant: [
    [
      { model: 'plantUnit0', name: '새싹병', building: '새싹 터', role: '딜러', hint: '빠르게 접근해 근접 공격을 합니다.', hp: 90, atk: 12, every: 1, speed: 3.2, size: 0.94, wide: 0.94 },
      { model: 'plantUnit1', name: '가시꽃', building: '가시 화단', role: '딜러', hint: '앞줄 뒤에서 거리를 두고 공격합니다.', hp: 44, atk: 12, every: 1.4, speed: 2.9, shot: 'arrow', range: 9, size: 0.93, wide: 0.93 },
      { model: 'plantUnit2', name: '껍질목', building: '나무 울타리', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 141, atk: 7, every: 1.4, speed: 2.5, armor: 2, size: 1, wide: 1 },
      { model: 'plantUnit3', name: '꿀꽃', building: '꿀샘', flying: true, role: '힐러', hint: '꽃잎 날개로 날며 공격할 때 주변 아군을 치료합니다.', hp: 52, atk: 6, every: 1.4, speed: 3, heal: 5, range: 4, shot: 'orb', size: 0.88, wide: 0.88 },
    ],
    [
      { model: 'plantUnit4', name: '덩굴손', building: '덩굴 정원', role: '딜러', hint: '앞줄 뒤에서 거리를 두고 공격합니다.', hp: 86, atk: 20, every: 0.9, speed: 3.3, range: 2, size: 1.04, wide: 1.04 },
      { model: 'plantUnit5', name: '포자버섯', building: '버섯 온실', role: '딜러', hint: '한 번에 주변 적까지 공격합니다.', hp: 47, atk: 14, every: 2.3, speed: 2.7, range: 8, shot: 'orb', splash: 1.8, size: 1, wide: 1 },
      { model: 'plantUnit6', name: '떡갈수호자', building: '참나무 숲', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 138, atk: 14, every: 1.3, speed: 2.6, armor: 3, size: 1.07, wide: 1.07 },
    ],
    [
      { model: 'plantUnit7', name: '연꽃무녀', building: '연꽃 연못', role: '힐러', hint: '공격할 때 주변 아군의 체력을 회복합니다.', hp: 68, atk: 19, every: 1.3, speed: 2.9, heal: 9, shot: 'orb', range: 5, size: 1.2, wide: 1.2 },
      { model: 'plantUnit8', name: '식충화', building: '늪지 화원', role: '딜러', hint: '적에게 준 피해의 일부를 흡수합니다.', hp: 96, atk: 38, every: 1.1, speed: 3.1, lifesteal: 0.3, size: 1.16, wide: 1.16 },
    ],
    [
      { model: 'plantUnit9', name: '세계수', building: '태고의 숲', role: '탱커', hint: '한 번에 주변 적까지 공격합니다.', hp: 160, atk: 84, every: 1.4, speed: 2.6, armor: 4, splash: 2.1, size: 1.35, wide: 1.35 },
    ],
  ],
  monster: [
    [
      { model: 'monsterUnit0', name: '고블린', building: '약탈자 야영지', role: '딜러', hint: '빠르게 접근해 근접 공격을 합니다.', hp: 73, atk: 11, every: 0.8, speed: 3.6, size: 0.94, wide: 0.94 },
      { model: 'monsterUnit1', name: '독침꾼', building: '독침 우리', role: '딜러', hint: '앞줄 뒤에서 거리를 두고 공격합니다.', hp: 43, atk: 12, every: 1.4, speed: 2.9, shot: 'bolt', range: 8, size: 0.93, wide: 0.93 },
      { model: 'monsterUnit2', name: '오크', building: '오크 진지', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 129, atk: 8, every: 1.3, speed: 2.7, armor: 2, size: 1, wide: 1 },
      { model: 'monsterUnit3', name: '날개임프', building: '악마 소굴', role: '딜러', hint: '빠르게 날아가 지상의 적을 할큅니다.', hp: 54, atk: 9, every: 0.8, speed: 4, flying: true, size: 0.88, wide: 0.88 },
    ],
    [
      { model: 'monsterUnit4', name: '트롤', building: '트롤 동굴', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 136, atk: 14, every: 1.2, speed: 2.6, armor: 2, size: 1.04, wide: 1.04 },
      { model: 'monsterUnit5', name: '부두술사', building: '주술 토템', role: '힐러', hint: '공격할 때 주변 아군의 체력을 회복합니다.', hp: 58, atk: 10, every: 1.5, speed: 2.9, range: 5, heal: 8, shot: 'orb', size: 1, wide: 1 },
      { model: 'monsterUnit6', name: '늑대인간', building: '달빛 굴', role: '딜러', hint: '적에게 준 피해의 일부를 흡수합니다.', hp: 87, atk: 18, every: 0.7, speed: 3.8, lifesteal: 0.15, size: 1.07, wide: 1.07 },
    ],
    [
      { model: 'monsterUnit7', name: '외눈거인', building: '바위 골짜기', role: '탱커', hint: '한 번에 주변 적까지 공격합니다.', hp: 113, atk: 24, every: 1.7, speed: 2.6, armor: 2, splash: 1.9, size: 1.2, wide: 1.2 },
      { model: 'monsterUnit8', name: '불도깨비', building: '불씨 가마', role: '딜러', hint: '한 번에 주변 적까지 공격합니다.', hp: 42, atk: 18, every: 2, speed: 3, range: 8, splash: 2, shot: 'flame', size: 1.16, wide: 1.16 },
    ],
    [
      { model: 'monsterUnit9', name: '마왕', building: '마왕성', role: '탱커', hint: '한 번에 주변 적까지 공격합니다.', hp: 145, atk: 88, every: 1.1, speed: 3.4, armor: 3, splash: 1.8, size: 1.35, wide: 1.35 },
    ],
  ],
  alien: [
    [
      { model: 'alienUnit0', name: '침투병', building: '차원문', role: '딜러', hint: '빠르게 접근해 근접 공격을 합니다.', hp: 81, atk: 12, every: 0.9, speed: 3.4, size: 0.94, wide: 0.94 },
      { model: 'alienUnit1', name: '광선병', building: '펄스 기지', role: '딜러', hint: '앞줄 뒤에서 거리를 두고 공격합니다.', hp: 43, atk: 11, every: 1.4, speed: 3, range: 8, shot: 'beam', size: 0.93, wide: 0.93 },
      { model: 'alienUnit2', name: '방벽병', building: '보호막 기지', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 122, atk: 8, every: 1.4, speed: 2.6, armor: 3, size: 1, wide: 1 },
      { model: 'alienUnit3', name: '의무봇', building: '회복 캡슐', role: '힐러', hint: '공격할 때 주변 아군의 체력을 회복합니다.', hp: 48, atk: 6, every: 1.4, speed: 3.2, heal: 5, range: 4, shot: 'orb', flying: true, size: 0.88, wide: 0.88 },
    ],
    [
      { model: 'alienUnit4', name: '추적자', building: '추적 기지', role: '딜러', hint: '방어력을 무시하며 거대한 적에게 강합니다.', hp: 89, atk: 21, every: 0.9, speed: 3.6, pierce: true, size: 1.04, wide: 1.04 },
      { model: 'alienUnit5', name: '정찰선', building: '우주 정거장', role: '딜러', hint: '공중에서 지상과 공중의 적을 사격합니다.', hp: 53, atk: 14, every: 1.3, speed: 3.6, flying: true, range: 6, shot: 'bolt', size: 1, wide: 1 },
      { model: 'alienUnit6', name: '중력포', building: '중력 연구소', role: '딜러', hint: '한 번에 주변 적까지 공격합니다.', hp: 48, atk: 15, every: 2.8, speed: 2.5, range: 10, shot: 'shell', splash: 1.9, size: 1.07, wide: 1.07 },
    ],
    [
      { model: 'alienUnit7', name: '강습병', building: '강습 기지', role: '탱커', hint: '높은 방어력으로 앞줄을 지킵니다.', hp: 120, atk: 28, every: 1.3, speed: 2.8, armor: 4, size: 1.2, wide: 1.2 },
      { model: 'alienUnit8', name: '집정관', building: '의회', role: '딜러', hint: '방어력을 무시하며 사령에게 강합니다.', hp: 47, atk: 30, every: 1.4, speed: 3, range: 7, pierce: true, shot: 'beam', size: 1.16, wide: 1.16 },
    ],
    [
      { model: 'alienUnit9', name: '모선', building: '궤도 조선소', role: '딜러', hint: '한 번에 주변 적까지 공격합니다.', hp: 64, atk: 42, every: 2.3, speed: 2.9, range: 9, shot: 'beam', splash: 2.3, flying: true, size: 1.35, wide: 1.35 },
    ],
  ],
};

const TRAITS = {
  ...BRAWLERS, ...SHOOTERS, ...SUPPORT,
  zombie: { name: '굶주린 돌진', dash: 4, text: `${ZOMBIE_BITE.every}초마다 물어뜯어 준 피해의 ${Math.round(ZOMBIE_BITE.lifesteal * 100)}%를 회복합니다.` },
};
export const UNITS = [];

export function requiredTier(kind) {
  return UNITS[kind]?.level ?? Infinity;
}

export function sellValue(kind) {
  return Math.floor(BUILD_COST[UNITS[kind].level] * 3 / 5);
}

function addUnit(race, level, raw, racePower = RACE_POWER[race][level < 3 ? 0 : 1]) {
  const { hp, atk, armor = 0, heal = 0, every, speed, wide, size: modelSize = 1, range = 0.5, splash = 0, ...rest } = raw;
  const power = LEVEL_POWER[level];
  const role = raw.role ?? (heal ? '힐러' : '딜러');
  const basicDealer = raw.building && level === 0 && role === '딜러';
  const basicShooter = Boolean(basicDealer && raw.shot);
  // 작은 딜러는 전열에서도 덜 붐비도록 외형과 충돌 반경을 함께 줄인다.
  const smallScale = basicDealer ? 0.84 : 1;
  const footprint = level === 3 ? 3 : role === '탱커' ? 2 : 1;
  const size = level === 3 ? Math.max(1.55, modelSize * 1.25)
    : role === '탱커' ? Math.max(1.30, modelSize * 1.20)
    : modelSize * smallScale;
  UNITS.push({
    pierce: false,
    lifesteal: 0,
    flying: false,
    shot: null,
    ...rest,
    ...unitMatchup(raw),
    detection: DETECTOR_MODELS.has(raw.model) ? DETECTION_RANGE : 0,
    stealthDelay: raw.assassin ? STEALTH_DELAY : 0,
    role, footprint, size, basicShooter,
    // 전투 중 무기를 휘두를 공간. 출입, 성벽 충돌, 원거리 공격의 거리 판정에는 기존 반경을 쓴다.
    combatRadius: (raw.building ? FIELD_MODEL_SIZE[raw.model] : size) * 1.18,
    squadSize: basicShooter ? BASIC_SHOOTER_COUNT : UNITS_PER_BUILDING[level],
    rangedReduction: role === '탱커' ? TANK_RANGED_REDUCTION : 0,
    trait: raw.building ? TRAITS[raw.model] : undefined,
    race,
    level,
    hp: hp * power * racePower,
    // 20골드 사수만 조정한다. 원거리 힐러와 상위 등급은 기존 수치를 쓴다.
    atk: atk * power * racePower * (basicShooter ? 0.615 : 1),
    armor: armor * power,
    heal: heal * power,
    period: Math.round(every * TICK_RATE),
    speed: (speed * WALK) / TICK_RATE,
    range: basicShooter ? range - 2 : range,
    splash,
    radius: wide / 2 * smallScale,
  });
  return UNITS.length - 1;
}

for (const race of Object.keys(ROSTER)) {
  RACES[race].kinds = ROSTER[race].map((list, level) => list.map((raw) => addUnit(race, level, raw)));
}

// 기존 60종의 번호를 유지하면서 각 종족의 2티어 마지막에 한 자리씩 추가한다.
const ASSASSINS = {
  undead:  { name: '망령 자객', building: '망령의 지하묘지', skill: '혼령 걸음', hp: 60, atk: 17, every: 0.65, speed: 3.8 },
  machine: { name: '칼날 로봇', building: '칼날 조립소', skill: '위상 전환', hp: 82, atk: 20, every: 0.75, speed: 3.6 },
  kingdom: { name: '왕실 자객', building: '비밀 훈련소', skill: '그림자 걸음', hp: 74, atk: 18, every: 0.65, speed: 3.7 },
  plant:   { name: '밤가시', building: '가시 덤불', skill: '뿌리 잠행', hp: 70, atk: 19, every: 0.70, speed: 3.6 },
  monster: { name: '검은발톱', building: '그늘 동굴', skill: '야수의 습격', hp: 68, atk: 15, every: 0.60, speed: 3.9 },
  alien:   { name: '공허 사냥꾼', building: '공허 관문', skill: '공간 도약', hp: 65, atk: 19, every: 0.75, speed: 3.7 },
};
for (const [race, { skill, ...raw }] of Object.entries(ASSASSINS)) {
  const model = race + 'Assassin';
  const blink = 8;
  const seconds = 6;
  TRAITS[model] = {
    name: skill, blink, cooldown: seconds * TICK_RATE,
    text: `거리 ${blink} 안의 지상 사수에게 순간이동합니다(재사용 ${seconds}초). 공격하면 은신이 풀리고 ${STEALTH_DELAY / TICK_RATE}초간 공격하지 않으면 다시 숨습니다.`,
  };
  RACES[race].kinds[1].push(addUnit(race, 1, {
    ...raw, model, assassin: true, size: 0.97, wide: 0.9, role: '딜러',
    hint: '앞줄을 지나 후방을 노리는 근접 암살자입니다. 성벽을 넘지는 못합니다.',
  }));
}

// 적이 쓰러진 자리에서 일어나는 해골병
export const RISEN = addUnit('undead', 0, {
  model: 'skeleton', name: '일어난 해골병', building: '', hint: '', hp: 60, atk: 9, every: 1, speed: 3.2, size: 0.85, wide: 0.85,
});

// 탑. 스스로 쏘아서, 성벽을 넘어오거나 새어 들어온 몇 명쯤은 막아 낸다. 사거리는 탑의 한가운데에서 잰다.
// 싸움터에 나오지는 않지만, 쏘는 공격을 유닛과 똑같이 다루려고 유닛처럼 적어 둔다.
export const TOWER = addUnit('undead', 0, {
  name: '탑', building: '', hint: '', hp: 1, atk: 100, every: 0.8, speed: 0, range: 14, shot: 'bolt', wide: 1,
}, 1);


// 이전 판의 소환 해골병과 탑을 포함한 번호를 유지한다. 모델의 끝 번호는
// 등록 순서와 같고, 배치 카드에서는 자객(10번)을 2티어 마지막으로 보여 준다.
const EXTRA_ROSTERS = {
  deep: [
    { name: '집게게', building: '게바위', role: '탱커', hint: '두꺼운 집게로 앞줄을 막아 냅니다.', hp: 128, atk: 9, every: 1.25, speed: 2.7, armor: 2, size: 1, wide: 1.05 },
    { name: '작살 어인', building: '작살 초소', hint: '긴 작살을 던져 비행 유닛도 노립니다.', hp: 45, atk: 12, every: 1.35, speed: 2.9, range: 9, shot: 'bolt', size: 0.96, wide: 0.96 },
    { name: '쌍검 상어', building: '상어 암초', hint: '두 자루의 칼로 다친 적을 마무리합니다.', hp: 79, atk: 11, every: 0.8, speed: 3.6, size: 0.98, wide: 0.98 },
    { name: '해파리', building: '발광 산호', hint: '수면 위를 떠다니며 공격하고 아군을 회복합니다.', hp: 50, atk: 6, every: 1.4, speed: 3.1, range: 5, shot: 'orb', flying: true, heal: 5, size: 0.88, wide: 0.9 },
    { name: '복어포병', building: '가시 포대', hint: '터지는 가시탄으로 몰려 있는 적을 노립니다.', hp: 52, atk: 15, every: 2.7, speed: 2.55, range: 10, shot: 'shell', splash: 1.85, size: 1.02, wide: 1.05 },
    { name: '바다거북', building: '등갑 요새', hint: '등껍질과 방패로 적의 화살을 받아 냅니다.', role: '탱커', hp: 136, atk: 14, every: 1.35, speed: 2.55, armor: 3, size: 1.1, wide: 1.2 },
    { name: '가오리', building: '해류 고리', hint: '공중에서 꼬리 가시를 쏩니다.', hp: 54, atk: 15, every: 1.3, speed: 3.65, range: 7, shot: 'bolt', flying: true, size: 1.06, wide: 1.15 },
    { name: '아귀 거인', building: '심연 동굴', hint: '거대한 턱으로 전선을 지키는 중장 병사입니다.', role: '탱커', hp: 121, atk: 28, every: 1.55, speed: 2.65, armor: 3, splash: 1.45, size: 1.25, wide: 1.4 },
    { name: '해마술사', building: '물결 성소', hint: '방어를 관통하는 수압탄을 발사합니다.', hp: 47, atk: 26, every: 1.6, speed: 2.9, range: 8, shot: 'orb', pierce: true, size: 1.08, wide: 1.15 },
    { name: '크라켄', building: '소용돌이 심연', hint: '두 번째 공격마다 촉수를 뻗어 다른 지상 적 최대 세 명을 추가로 칩니다.', hp: 147, atk: 76, every: 1.25, speed: 2.95, range: 1.85, splash: 2.4, armor: 3, size: 1.38, wide: 1.6 },
    { name: '먹물 자객', building: '먹물 동굴', skill: '먹물 잠행', hint: '먹물을 뿌리고 지상 사수에게 접근하는 암살자입니다.', hp: 72, atk: 18, every: 0.7, speed: 3.7, size: 0.97, wide: 0.9, assassin: true },
  ],
  dragon: [
    { name: '지룡', building: '비늘 둥지', role: '탱커', hint: '단단한 비늘로 지상 전열을 지킵니다.', hp: 125, atk: 10, every: 1.3, speed: 2.65, armor: 2, size: 1.01, wide: 1.1 },
    { name: '새끼용', building: '불씨 둥지', hint: '지상에서 작은 불덩이를 뿜습니다.', hp: 43, atk: 11, every: 1.35, speed: 2.9, range: 8.5, shot: 'flame', size: 0.94, wide: 0.95 },
    { name: '용인 창병', building: '용창 병영', hint: '긴 창으로 앞줄 너머를 찌릅니다.', hp: 86, atk: 14, every: 1.35, speed: 3.1, range: 1.55, size: 0.98, wide: 1 },
    { name: '백룡', building: '백옥 성소', hint: '지상에서 공격할 때마다 옆의 아군을 치료합니다.', hp: 51, atk: 6, every: 1.5, speed: 2.9, range: 5, heal: 5, shot: 'orb', size: 0.95, wide: 1 },
    { name: '비룡', building: '비룡 절벽', hint: '날아서 진군하고 교전 시 착지합니다. 근접 공격은 지상 적에게만 닿습니다.', hp: 80, atk: 19, every: 0.85, speed: 3.85, flying: true, landing: true, size: 1.04, wide: 1.08 },
    { name: '용암거북', building: '용암 웅덩이', hint: '단단한 바위 갑옷으로 근접 병력을 막아 냅니다.', role: '탱커', hp: 135, atk: 15, every: 1.45, speed: 2.55, armor: 3, size: 1.1, wide: 1.18 },
    { name: '청룡', building: '뇌운 봉우리', hint: '비행하며 전격을 발사합니다.', hp: 55, atk: 16, every: 1.45, speed: 3.4, range: 7, shot: 'beam', flying: true, size: 1.08, wide: 1.1 },
    { name: '흑룡', building: '흑요석 둥지', hint: '진군할 때 날고 적 앞에서 착지해 지상을 휩씁니다.', hp: 100, atk: 35, every: 1.35, speed: 3.45, armor: 1, splash: 1.65, flying: true, landing: true, size: 1.23, wide: 1.35 },
    { name: '금룡', building: '황금 제단', hint: '상공에서 아군을 넓게 치료합니다.', hp: 65, atk: 18, every: 1.4, speed: 3.1, range: 6.5, heal: 9, shot: 'orb', flying: true, size: 1.16, wide: 1.2 },
    { name: '고룡', building: '태고의 화산', hint: '상공에서 거대한 화염 숨결로 적 무리를 휩씁니다.', hp: 78, atk: 44, every: 2.35, speed: 2.9, range: 8.5, shot: 'flame', splash: 2.3, flying: true, size: 1.38, wide: 1.5 },
    { name: '그림자 용', building: '그림자 둥지', skill: '그림자 균열', hint: '그림자 속으로 사라져 지상 사수를 노리는 암살자입니다.', hp: 70, atk: 17, every: 0.65, speed: 3.75, size: 0.97, wide: 0.9, assassin: true },
  ],
};

for (const [race, roster] of Object.entries(EXTRA_ROSTERS)) {
  const tiers = [[], [], [], []];
  roster.forEach(({ skill, ...raw }, index) => {
    const model = race + 'Unit' + index;
    if (raw.assassin) TRAITS[model] = {
      ...TRAITS.undeadAssassin, name: skill,
    };
    const level = index < 4 ? 0 : index < 7 || index === 10 ? 1 : index < 9 ? 2 : 3;
    tiers[level].push(addUnit(race, level, { model, ...raw }));
  });
  RACES[race].kinds = tiers;
}

// 저장된 건물과 피해 기록의 유닛 번호가 바뀌지 않도록 새 병종은 항상 마지막에 등록한다.
const CASTER_ROSTER = {
  undead: { name: '혼등술사', building: '혼등 사원', hint: '앞줄이 붙잡은 적에게 혼불을 터뜨립니다.', hp: 34, atk: 25, every: 2.15, range: 9, shot: 'orb' },
  machine: { name: '축전술사', building: '축전탑', hint: '간격을 두고 늘어선 적에게도 전기가 이어집니다.', hp: 44, atk: 23, every: 1.95, range: 8, shot: 'beam' },
  kingdom: { name: '서리현자', building: '빙정 서고', hint: '넓게 퍼진 적을 얼음 파편으로 공격합니다.', hp: 36, atk: 23, every: 2, range: 8.5, shot: 'bolt' },
  plant: { name: '가시꽃술사', building: '가시꽃 정원', hint: '적이 오래 머무는 교전 지점에 강합니다.', hp: 38, atk: 27, every: 2.45, range: 9, shot: 'orb' },
  monster: { name: '지진 주술사', building: '울림 북터', hint: '방패병 바로 뒤에서 전방을 연달아 두드립니다.', hp: 48, atk: 25, every: 2.3, range: 7, shot: 'shell' },
  alien: { name: '균열술사', building: '균열 관측소', hint: '한 줄로 밀려오는 적을 꿰뚫습니다.', hp: 35, atk: 24, every: 2, range: 9.5, shot: 'beam' },
  deep: { name: '해일술사', building: '소라 신전', hint: '넓게 진군하는 적의 전열을 휩씁니다.', hp: 40, atk: 24, every: 2.2, range: 8, shot: 'orb' },
  dragon: { name: '유성룡', building: '별똥 둥지', hint: '지상에서 유성을 불러 모인 적의 중심을 노립니다.', hp: 39, atk: 30, every: 2.6, range: 9, shot: 'flame' },
};
for (const [race, raw] of Object.entries(CASTER_ROSTER)) {
  RACES[race].kinds[2].push(addUnit(race, 2, {
    ...raw, caster: race, model: race + 'Caster', speed: 2.8, size: 1.09, wide: 1.12,
  }));
}

for (const [race, pair] of Object.entries(AIR_ROSTERS)) {
  pair.forEach((raw, index) => {
    const airOnly = index === 0;
    const model = race + (airOnly ? 'Interceptor' : 'Wing');
    const hint = airOnly ? '공중의 적만 요격합니다. 지상 유닛과 건물은 공격할 수 없습니다.'
      : raw.splash ? '지상과 공중의 적을 공격하며 주변에도 피해를 줍니다.' : '상공에서 지상과 공중의 적을 모두 노립니다.';
    TRAITS[model] = { name: airOnly ? '공중 요격' : '공중 지원', text: hint, retreat: airOnly ? 0.32 : 0.42 };
    RACES[race].kinds[index + 1].push(addUnit(race, index + 1, {
      ...raw, model, hint, airOnly, airWing: true, flying: true, speed: airOnly ? 4.1 : 3.15,
      wide: airOnly ? 0.86 : 1.12, size: airOnly ? 0.92 : 1.12,
    }));
  });
}
