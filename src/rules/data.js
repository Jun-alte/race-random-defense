// 게임 수치. 균형을 맞출 때는 이 파일만 고치면 된다.

export const TICK_RATE = 20; // 규칙을 1초에 몇 번 계산하는지
export const SPAWN_EVERY = 20 * TICK_RATE; // 유닛이 나오는 간격
export const FIRST_SPAWN = 12 * TICK_RATE; // 첫 유닛이 나오는 때

// 전장. x는 좌우, y는 앞뒤이고 가운데가 (0, 0)이다. 왼쪽이 0번 진영, 오른쪽이 1번 진영이다.
// 유닛은 자기 쪽 끝에서 들어와 우리 탑과 성벽을 지나 나아간다. 상대의 성벽은 무너뜨려야 지나가고, 탑이 먼저 무너지는 쪽이 진다.
export const EDGE = 90; // 가운데에서 전장의 좌우 끝까지. 화면보다 넓어서 좌우로 옮겨 가며 본다
export const WALL = EDGE / 3; // 가운데에서 성벽까지. 전장을 셋으로 나눈 자리에 선다
export const WALL_THICK = 0.6; // 성벽의 한가운데에서 면까지. 상대의 땅 유닛은 여기서 막힌다
export const GATE_HALF = 2.9; // 길의 가운데에서 성문 옆 기둥까지. 우리 유닛은 이 사이로 성벽을 지난다
export const TOWER_X = 69; // 가운데에서 탑의 한가운데까지. 탑은 성벽 뒤, 가운데 길에 있다
export const TOWER_RADIUS = 3; // 땅으로 다니는 유닛은 이만큼을 돌아간다
export const HALF_DEPTH = 21; // 가운데에서 앞뒤 끝까지
export const WALK = 2; // 모든 유닛의 걸음에 곱하는 값. 전장을 넓히면 싸움터에 닿는 때가 너무 늦어지지 않게 올린다

// 기지는 전장과 따로 떨어져 있고, 규칙은 칸 번호만 안다. 보이는 자리는 view/layout.js가 정한다.
// 전장은 앞뒤로 다섯 길로 나뉜다. 건물의 줄이 유닛이 나갈 길을, 열이 나가는 차례를 정한다.
export const ROWS = 5; // 0번 줄은 맨 뒤(화면 위쪽) 길로 나간다
export const COLS = 13; // 0번 열의 유닛이 가장 먼저 나간다
export const CELLS = ROWS * COLS;
export const LANE_WIDTH = (2 * HALF_DEPTH) / ROWS;

// 길의 가운데. 성문은 길마다 하나씩 여기에 있다.
export function laneY(row) {
  return (row - (ROWS - 1) / 2) * LANE_WIDTH;
}

export const WALL_HP = 24000; // 길마다 따로 있는 성벽 한 토막. 한번 무너지면 다시 서지 않는다
export const TOWER_HP = 80000;
export const CRUMBLE_FROM = 12 * 60 * TICK_RATE; // 이때부터 두 탑이 저절로 조금씩 무너져서, 판이 끝없이 길어지지 않는다
export const CRUMBLE_TIME = 5 * 60 * TICK_RATE; // 온전한 탑이 저절로 다 무너지기까지 걸리는 시간
export const SIEGE_RANGE = 12; // 성벽이나 탑에서 이만큼까지 다가온 유닛은 다른 유닛과 싸우면서도 함께 무너뜨린다
export const SIEGE_SHARE = 0.5; // 그때 공격력 가운데 성벽이나 탑이 받는 비율
export const FLYER_SIEGE = 0.5; // 나는 유닛이 탑에 주는 피해에 곱하는 값. 성벽을 넘어가므로, 그대로 두면 성벽이 멀쩡한데 탑이 무너진다

export const START_GOLD = 120;
export const SPAWN_INCOME = 50; // 유닛이 나올 때마다 양쪽이 똑같이 받는 골드
// 레벨마다 건물 하나의 값. 같은 건물 셋을 합치면 한 레벨 위 건물이 더 싸게 나오지만, 무엇이 나올지는 고를 수 없다.
// 셋의 값(60, 210, 660)보다 조금만 비싸야 바로 짓는 것도 쓸모가 있다.
export const BUILD_COST = [20, 70, 220, 700];
export const MINE_COST = 50;
export const MINER_COST = 20;
export const MINERS_PER_MINE = 5;
export const MINER_PERIOD = 7 * TICK_RATE; // 광부 한 명이 골드 1을 캐 오는 간격
export const MINE = -1; // 건물 종류 자리에 들어가는 광산 번호

// 업그레이드. 진영의 모든 유닛이 바로 강해지고, 이미 전장에 나간 유닛도 함께 오른다. command('upgrade', 번호)의 번호는 이 차례다
export const UPGRADES = ['공격력', '체력'];
export const UPGRADE_COST = [40, 70, 100]; // 단계마다의 값. 둘을 따로 올린다
export const UPGRADE_POWER = [1, 1.25, 1.5, 1.75]; // 단계마다 공격력이나 체력에 곱하는 값

// 폭탄. 밀리는 쪽이 한 판에 한 번 만회할 기회다. 우리 성벽이 한 토막이라도 뚫리면 쓸 수 있고,
// 전장의 가운데에서 우리 쪽 끝까지 들어온 적을 모두 쓰러뜨린다
export const BOMB_PAST = 4; // 가운데를 이만큼 넘은 자리까지 닿는다
export const BOMB_HP = TOWER_HP / 2; // 나는 유닛에게 밀려 성벽이 그대로여도, 탑의 체력이 이 아래로 내려가면 쓸 수 있다

// 골드 상자. 전장의 한가운데, 다섯 길 가운데 하나에 잠긴 채로 나타난다. 자물쇠가 풀리면 가장 가까이 있는 유닛의 진영이 가져간다.
// 더 일찍 나타나거나 골드가 더 들어 있으면, 광산을 짓느라 군대가 작은 쪽이 상자를 빼앗겨서 광산이 손해가 된다
export const CHEST_FIRST = 100 * TICK_RATE; // 첫 상자가 나타나는 때
export const CHEST_WAIT = 40 * TICK_RATE; // 잠겨 있는 시간. 센 건물을 그 줄로 옮겨 유닛을 보낼 수 있을 만큼이다
export const CHEST_EVERY = 50 * TICK_RATE; // 누가 가져간 뒤 다음 상자가 나타날 때까지
export const CHEST_GOLD = 25;
export const CHEST_REACH = 3; // 상자에서 이만큼 안에 있어야 연다

export const LEVEL_NAMES = ['1레벨', '2레벨', '3레벨', '전설'];

export const UNITS_PER_BUILDING = [5, 20, 40, 60];
// 레벨마다 체력·공격력·방어력에 곱하는 값.
// 3레벨부터는 유닛 수가 천천히 늘어서, 능력치가 크게 올라야 합성이 이득이 된다.
export const LEVEL_POWER = [1, 1.2, 2, 3.5];
// 종족마다 체력과 공격력에 곱하는 값: [1~3레벨, 전설]. 유닛 하나하나를 고치지 않고 종족끼리의 세기를 맞춘다.
// 하나로는 맞지 않는다. 전설이 드문 '보통'끼리 맞추면 전설이 많은 '어려움'끼리가 크게 기울고, 거꾸로도 그렇다.
const RACE_POWER = { undead: [1.22, 0.975], machine: [0.925, 1.06], kingdom: [0.835, 1.13], spirit: [1.1, 0.965] };

export const RISE_EVERY = 5; // 언데드: 적이 이만큼 쓰러질 때마다 해골병 하나가 일어난다
export const RISEN_TICKS = 12 * TICK_RATE; // 일어난 해골병이 싸우는 시간
export const LINK_BONUS = 0.1; // 기계족: 옆에 붙은 건물 하나마다 체력과 공격력이 이만큼 오른다
export const UNITS_PER_GOLD = 20; // 왕국군: 유닛이 나올 때 살아 있는 유닛 이만큼마다 골드 1을 더 번다
export const MOST_PAY = 15; // 그렇게 더 버는 골드의 한도. 없으면 이기고 있는 쪽이 끝없이 부유해진다
export const HEAL_RANGE = 4; // 사제와 성기사가 둘레의 아군을 치료하는 거리
export const HEAL_EVERY = TICK_RATE; // 한 유닛이 다시 치료받기까지 걸리는 시간. 치료하는 유닛이 여럿이어도 겹치지 않는다

// 정령족: 합성에 쓴 건물의 속성이 새 건물에 남아서, 거기서 나오는 유닛이 강해진다.
// 건물의 gems에 bit를 더해 적는다.
export const CHILL_TICKS = TICK_RATE; // 얼음에 맞은 적이 느려지는 시간
export const CHILL_SPEED = 0.6; // 그동안의 걸음
export const ELEMENTS = {
  fire: { bit: 1, name: '불', gem: 'gemFire', effect: '공격력 +12%', atk: 1.12 },
  ice: { bit: 2, name: '얼음', gem: 'gemIce', effect: '맞은 적이 1초 동안 느려짐', chill: true },
  wind: { bit: 4, name: '바람', gem: 'gemWind', effect: '걸음과 공격 속도 +10%', haste: 1.1 },
  earth: { bit: 8, name: '땅', gem: 'gemEarth', effect: '체력 +12%', hp: 1.12 },
};

// 날아가는 공격의 빠르기 (1초에 가는 거리)
export const SHOT_SPEED = { arrow: 24, bolt: 32, orb: 14, shell: 15, flame: 17, beam: 400 };

export const RACES = {
  undead: {
    name: '언데드',
    rule: `적이 ${RISE_EVERY}명 쓰러질 때마다 그 자리에서 해골병이 일어나 ${RISEN_TICKS / TICK_RATE}초 동안 함께 싸웁니다.`,
    raises: true, // 쓰러진 적을 일으킨다
    links: false, // 붙은 건물끼리 강해진다
    pays: false, // 살아 있는 유닛만큼 골드를 번다
    gems: false, // 합성 재료의 속성이 남는다
    kinds: [],
  },
  machine: {
    name: '기계족',
    rule: `붙여 놓은 건물끼리 연결됩니다. 옆 건물 하나마다 체력과 공격력이 ${LINK_BONUS * 100}% 오릅니다.`,
    raises: false,
    links: true,
    pays: false,
    gems: false,
    kinds: [],
  },
  kingdom: {
    name: '왕국군',
    rule: `유닛이 나올 때, 살아 있는 우리 유닛 ${UNITS_PER_GOLD}명마다 골드 1을 더 법니다(최대 ${MOST_PAY}).`,
    raises: false,
    links: false,
    pays: true,
    gems: false,
    kinds: [],
  },
  spirit: {
    name: '정령족',
    rule: '합성에 쓴 건물의 속성이 새 건물에 남습니다. 불은 공격력, 땅은 체력, 바람은 빠르기를 올리고 얼음은 적을 느리게 합니다.',
    raises: false,
    links: false,
    pays: false,
    gems: true,
    kinds: [],
  },
};

// hp 체력, atk 공격력, armor 방어력, every 공격 간격(초), speed 1초에 걷는 거리, range 사거리,
// splash 범위 공격 반지름, pierce 방어력 무시, lifesteal 준 피해 중 체력으로 되찾는 비율,
// heal 공격할 때마다 둘레의 아군이 되찾는 체력, element 정령족 건물의 속성,
// size 그리는 배율, wide 서로 겹치지 않으려고 차지하는 지름
const ROSTER = {
  undead: [
    [
      { model: 'skeleton', name: '해골병사', building: '공동묘지', hint: '수로 밀어붙이는 기본 병사입니다.', hp: 78.5, atk: 12, every: 0.9, speed: 3.2, size: 0.95, wide: 0.95 },
      { model: 'archer', name: '해골궁수', building: '뼈 활터', hint: '멀리서 쏩니다. 바깥쪽 칸에 두면 좋습니다.', hp: 39.5, atk: 11.5, every: 1.3, speed: 2.9, range: 9, shot: 'arrow', size: 0.95, wide: 0.95 },
      { model: 'zombie', name: '좀비', building: '시체 구덩이', hint: '느리지만 오래 버팁니다. 가운데 쪽 칸에 두면 좋습니다.', hp: 133, atk: 8, every: 1.4, speed: 2.5, size: 0.95, wide: 0.95 },
      { model: 'bat', name: '흡혈박쥐', building: '박쥐 둥지', hint: '빠르게 날아가 피를 빱니다.', hp: 50, atk: 8.5, every: 0.6, speed: 4, lifesteal: 0.3, flying: true, size: 0.7, wide: 1 },
    ],
    [
      { model: 'ghoul', name: '구울', building: '납골당', hint: '아주 빠르게 할큅니다.', hp: 69, atk: 17, every: 0.5, speed: 3.7, size: 1, wide: 1 },
      { model: 'warlock', name: '주술사', building: '저주의 제단', hint: '저주가 터지면 여럿이 다칩니다.', hp: 38.5, atk: 12, every: 2.2, speed: 2.8, range: 8, splash: 1.7, shot: 'orb', size: 1, wide: 1 },
      { model: 'guard', name: '해골 방패병', building: '무덤 대장간', hint: '방어력이 높아 약한 공격을 잘 막습니다.', hp: 96.5, atk: 12.5, armor: 4, every: 1.1, speed: 2.7, size: 1.05, wide: 1.1 },
    ],
    [
      { model: 'wraith', name: '망령', building: '망령의 탑', hint: '적의 방어력을 무시합니다.', hp: 38, atk: 34.5, every: 1.2, speed: 3.2, range: 7, pierce: true, shot: 'orb', flying: true, size: 1.05, wide: 1.2 },
      { model: 'golem', name: '누더기 골렘', building: '시체 작업장', hint: '한 번에 여럿을 후려칩니다.', hp: 93.5, atk: 25, every: 1.6, speed: 2.6, splash: 1.8, size: 1.25, wide: 1.4 },
      { model: 'vampire', name: '흡혈귀', building: '핏빛 저택', hint: '때린 만큼 체력을 되찾습니다.', hp: 71, atk: 40, every: 0.8, speed: 3.4, lifesteal: 0.35, size: 1.2, wide: 1.2 },
    ],
    [
      { model: 'knight', name: '죽음의 기사', building: '죽음의 성채', hint: '말을 타고 적진을 무너뜨립니다.', hp: 127, atk: 95, armor: 4, every: 1.1, speed: 3.7, splash: 1.8, size: 1.15, wide: 1.6 },
      { model: 'dragon', name: '뼈용', building: '뼈용 둥지', hint: '하늘에서 넓게 불을 뿜습니다.', hp: 33.5, atk: 41, every: 1.7, speed: 3.2, range: 8, splash: 2.6, shot: 'flame', flying: true, size: 0.65, wide: 1.6 },
    ],
  ],
  machine: [
    [
      { model: 'trooper', name: '톱니병', building: '조립 공장', hint: '튼튼한 기본 병사입니다.', hp: 112, atk: 10.5, armor: 1, every: 1, speed: 3, size: 0.95, wide: 1 },
      { model: 'gunner', name: '볼트 사수', building: '볼트 공방', hint: '느리지만 세게 쏩니다. 바깥쪽 칸에 두면 좋습니다.', hp: 64, atk: 12.5, every: 1.6, speed: 2.8, range: 8.5, shot: 'bolt', size: 0.95, wide: 0.95 },
      { model: 'bulwark', name: '방패 로봇', building: '철판 공장', hint: '방어력으로 버팁니다. 가운데 쪽 칸에 두면 좋습니다.', hp: 133, atk: 7, armor: 3, every: 1.2, speed: 2.6, size: 1, wide: 1.05 },
      { model: 'drone', name: '정찰 드론', building: '드론 격납고', hint: '빠르게 날아다니며 쏩니다.', hp: 69, atk: 7, every: 0.8, speed: 3.8, range: 5.5, shot: 'bolt', flying: true, size: 1, wide: 1.05 },
    ],
    [
      { model: 'sawbot', name: '톱날 로봇', building: '톱날 공장', hint: '빠르게 달려들어 갈아 버립니다.', hp: 98.5, atk: 19, every: 0.6, speed: 3.4, size: 1.05, wide: 1.05 },
      { model: 'mortar', name: '박격포차', building: '박격포 공장', hint: '아주 멀리서 여럿을 맞힙니다.', hp: 49, atk: 14, every: 3.6, speed: 2.5, range: 12, splash: 1.9, shot: 'shell', size: 1.1, wide: 1.1 },
      { model: 'walker', name: '증기 보행병', building: '증기 공장', hint: '체력과 방어력이 고르게 높습니다.', hp: 141, atk: 15, armor: 3, every: 1.3, speed: 2.6, size: 1.1, wide: 1.15 },
    ],
    [
      { model: 'tesla', name: '전격 로봇', building: '전격 발전소', hint: '방어력을 무시하는 전기를 쏩니다.', hp: 47, atk: 26, every: 1.2, speed: 2.8, range: 6.5, pierce: true, shot: 'beam', size: 1.1, wide: 1.2 },
      { model: 'tank', name: '전차', building: '전차 공장', hint: '두꺼운 장갑으로 버티며 포를 쏩니다.', hp: 75.5, atk: 13, armor: 4, every: 2.4, speed: 2.6, range: 8, splash: 1.8, shot: 'shell', size: 1.4, wide: 1.5 },
      { model: 'giant', name: '강철 거인', building: '거인 제작소', hint: '한 번에 여럿을 후려칩니다.', hp: 112, atk: 25, armor: 3, every: 1.8, speed: 2.5, splash: 1.9, size: 1.4, wide: 1.5 },
    ],
    [
      { model: 'titan', name: '타이탄', building: '타이탄 조립소', hint: '광선으로 적을 녹이는 거대 로봇입니다.', hp: 110, atk: 60, armor: 4, every: 1.4, speed: 2.6, range: 6, pierce: true, shot: 'beam', size: 1.35, wide: 1.6 },
      { model: 'airship', name: '비행 전함', building: '전함 조선소', hint: '하늘에서 폭격합니다.', hp: 44.5, atk: 40, every: 2.6, speed: 2.8, range: 10, splash: 2.6, shot: 'shell', flying: true, size: 1.35, wide: 1.6 },
    ],
  ],
  kingdom: [
    [
      { model: 'militia', name: '민병대', building: '마을 회관', hint: '쇠스랑을 든 기본 병사입니다.', hp: 95, atk: 11.3, every: 0.95, speed: 3.1, size: 0.95, wide: 0.95 },
      { model: 'bowman', name: '장궁병', building: '활터', hint: '아주 멀리서 쏩니다. 바깥쪽 칸에 두면 좋습니다.', hp: 39.5, atk: 14.2, every: 1.8, speed: 2.9, range: 10, shot: 'arrow', size: 0.95, wide: 0.95 },
      { model: 'pikeman', name: '창병', building: '창병 훈련장', hint: '긴 창으로 앞사람 뒤에서도 찌릅니다.', hp: 88.5, atk: 13.5, every: 1.4, speed: 2.8, range: 1.5, size: 0.95, wide: 0.95 },
      { model: 'falcon', name: '사냥매', building: '매 사육장', hint: '가장 빠르게 날아가 할큅니다.', hp: 69, atk: 15.8, every: 0.9, speed: 4.2, flying: true, size: 0.8, wide: 1 },
    ],
    [
      { model: 'swordsman', name: '검사', building: '검사 병영', hint: '공격력과 방어력이 고르게 좋습니다.', hp: 105.5, atk: 16.9, armor: 2, every: 0.8, speed: 3, size: 1, wide: 1.05 },
      { model: 'priest', name: '사제', building: '예배당', hint: '공격하면서 둘레의 아군을 치료합니다.', hp: 47.5, atk: 10.3, every: 1.6, speed: 2.8, range: 7, heal: 7, shot: 'orb', size: 1, wide: 1 },
      { model: 'crossbow', name: '석궁병', building: '석궁 공방', hint: '방어력을 무시하는 화살을 쏩니다.', hp: 57, atk: 19.4, every: 1.6, speed: 2.7, range: 8.5, pierce: true, shot: 'bolt', size: 1, wide: 1 },
    ],
    [
      { model: 'cavalry', name: '기병', building: '마구간', hint: '말을 타고 가장 먼저 부딪칩니다.', hp: 111, atk: 46, armor: 2, every: 0.9, speed: 4, size: 1.05, wide: 1.4 },
      { model: 'mage', name: '마법사', building: '마법사의 탑', hint: '방어력을 무시하는 불덩이로 여럿을 태웁니다.', hp: 29, atk: 19, every: 1.9, speed: 2.8, range: 8, splash: 2.1, pierce: true, shot: 'flame', size: 1.05, wide: 1.1 },
      { model: 'catapult', name: '투석기', building: '투석기 공방', hint: '아주 멀리서 바위를 던집니다.', hp: 39, atk: 19.5, every: 3.6, speed: 2.4, range: 13, splash: 2.4, shot: 'shell', size: 1.15, wide: 1.4 },
    ],
    [
      { model: 'paladin', name: '성기사', building: '대성당', hint: '망치를 휘두르며 둘레의 아군을 치료합니다.', hp: 186, atk: 92, armor: 4, every: 1.2, speed: 2.9, splash: 1.8, heal: 7, size: 1.25, wide: 1.5 },
      { model: 'gryphon', name: '그리핀 기사', building: '그리핀 둥지', hint: '하늘에서 내리꽂습니다.', hp: 180, atk: 105, armor: 2, every: 0.6, speed: 3.9, flying: true, size: 1.05, wide: 1.6 },
    ],
  ],
  spirit: [
    [
      { model: 'ember', name: '불씨', building: '불씨 화로', hint: '불꽃을 던집니다.', element: 'fire', hp: 48.5, atk: 10.4, every: 1.2, speed: 3, range: 6, shot: 'flame', size: 0.95, wide: 0.95 },
      { model: 'frostling', name: '눈송이', building: '서리 샘', hint: '얼음 조각을 멀리 날립니다. 바깥쪽 칸에 두면 좋습니다.', element: 'ice', hp: 38.5, atk: 10.1, every: 1.3, speed: 2.9, range: 8.5, shot: 'bolt', size: 0.95, wide: 0.95 },
      { model: 'pebble', name: '돌멩이', building: '돌무더기', hint: '느리지만 단단합니다. 가운데 쪽 칸에 두면 좋습니다.', element: 'earth', hp: 129, atk: 7.6, armor: 1.5, every: 1.3, speed: 2.5, size: 0.95, wide: 1 },
      { model: 'breeze', name: '산들바람', building: '바람 언덕', hint: '빠르게 날아가 휘젓습니다.', element: 'wind', hp: 64.5, atk: 12.3, every: 0.75, speed: 4.1, flying: true, size: 0.85, wide: 1 },
    ],
    [
      { model: 'flameling', name: '불꽃 정령', building: '불꽃 제단', hint: '주먹질에 불똥이 튑니다.', element: 'fire', hp: 80, atk: 15.2, every: 0.8, speed: 3.2, splash: 1.1, size: 1, wide: 1 },
      { model: 'icewolf', name: '서리 늑대', building: '늑대 굴', hint: '떼 지어 빠르게 뭅니다.', element: 'ice', hp: 79, atk: 16.7, every: 0.55, speed: 3.8, size: 1, wide: 1.1 },
      { model: 'treeling', name: '새싹지기', building: '어린 숲', hint: '방패를 들고 오래 버팁니다.', element: 'earth', hp: 114, atk: 11.8, armor: 3, every: 1.2, speed: 2.6, size: 1.05, wide: 1.1 },
    ],
    [
      { model: 'lavagolem', name: '용암 골렘', building: '용암 웅덩이', hint: '뜨거운 주먹으로 여럿을 칩니다.', element: 'fire', hp: 95, atk: 22, armor: 2, every: 1.7, speed: 2.5, splash: 1.9, size: 1.3, wide: 1.45 },
      { model: 'crystal', name: '얼음 수정', building: '수정 동굴', hint: '방어력을 무시하는 얼음빛을 쏩니다.', element: 'ice', hp: 32.5, atk: 26, every: 1.4, speed: 2.8, range: 7.5, pierce: true, shot: 'beam', size: 1.1, wide: 1.2 },
      { model: 'storm', name: '폭풍 정령', building: '폭풍의 눈', hint: '하늘에서 방어력을 무시하는 번개를 칩니다.', element: 'wind', hp: 31.5, atk: 17, every: 1.3, speed: 3.2, range: 6, splash: 1.5, pierce: true, shot: 'beam', flying: true, size: 1, wide: 1.4 },
    ],
    [
      { model: 'phoenix', name: '불사조', building: '불사조 둥지', hint: '하늘에서 넓게 불을 뿜습니다.', element: 'fire', hp: 46, atk: 48.5, every: 1.6, speed: 3.5, range: 7, splash: 2.4, shot: 'flame', flying: true, size: 0.8, wide: 1.6 },
      { model: 'ancient', name: '고대 나무', building: '세계수', hint: '느린 걸음으로 모두를 짓밟습니다.', element: 'earth', hp: 149.5, atk: 78, armor: 5, every: 1.6, speed: 2.4, splash: 2.2, size: 1.35, wide: 1.6 },
    ],
  ],
};

export const UNITS = [];

function addUnit(race, level, raw, racePower = RACE_POWER[race][level < 3 ? 0 : 1]) {
  const { hp, atk, armor = 0, heal = 0, every, speed, wide, range = 0.5, splash = 0, ...rest } = raw;
  const power = LEVEL_POWER[level];
  UNITS.push({
    pierce: false,
    lifesteal: 0,
    flying: false,
    shot: null,
    element: null,
    ...rest,
    race,
    level,
    hp: hp * power * racePower,
    atk: atk * power * racePower,
    armor: armor * power,
    heal: heal * power,
    period: Math.round(every * TICK_RATE),
    speed: (speed * WALK) / TICK_RATE,
    range,
    splash,
    radius: wide / 2,
  });
  return UNITS.length - 1;
}

for (const race of Object.keys(ROSTER)) {
  RACES[race].kinds = ROSTER[race].map((list, level) => list.map((raw) => addUnit(race, level, raw)));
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
