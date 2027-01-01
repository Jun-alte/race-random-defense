// 글자와 버튼. 판의 상태를 읽어서 보여 주기만 하고, 누른 것은 actions로 알린다.

import { canPickRace } from '../rules/picks.js';
import { buildingLane, footprintText, spanOf } from '../rules/board.js';
import { PLAIN } from '../rules/battle.js';
import { BOT_LEVELS } from '../rules/bot.js';
import {
  BASE_ROWS, BASIC_SHOOTER_COUNT, BASIC_SHOOTER_ELITE_DAMAGE, BUILD_COST, CELLS, TIER_COST, requiredTier, CHEST_GOLD, CHEST_WAIT, COLS, CRUMBLE_FROM, FIRST_SPAWN, LEVEL_NAMES, LINK_BONUS, MINE, MINERS_PER_MINE,
  MINER_COST, MINER_PERIOD, MINE_UPGRADES, MINE_YIELD, START_WORKERS, RACES, RISEN_TICKS, ROWS, UNIT_LIFETIME, SPAWN_EVERY, TEAM_TURN_TICKS, COLUMN_DELAY, BASE_INCOME, GOLD_PERIOD, TICK_RATE, TOWER_HP, GUARDIAN_HP, GUARDIAN_ATTACK, CRUMBLE_TIME, UNITS, UNITS_PER_BUILDING,
  UPGRADES, UPGRADE_COST, UPGRADE_POWER, WALL, WALL_HP, sellValue,
} from '../rules/data.js';
import { BASE_HEIGHT, HALL_X, YARD_Z } from './layout.js';
import { FieldMap } from './map.js';
import { GUARDIANS, guardianFor } from './guardian.js';
import { Report, clockText } from './report.js';

// 전투 수치 및 저장 버전과 독립적인 모델별 무기 설명
const WEAPON_HINTS = {
  skeleton: '사슬 끝에 매단 혼불 철퇴를 내려칩니다.',
  archer: '뼈 활로 해골 모양의 혼불 화살을 쏩니다. 왼쪽에 두면 좋습니다.',
  trooper: '팔에 달린 회전 드릴로 전열을 파고듭니다.',
  gunner: '회전 총열로 볼트를 쏩니다. 한 번에 피해가 들어갑니다.',
  plantUnit0: '가시 꼬투리를 낀 두 주먹으로 적을 칩니다.',
  plantUnit1: '덩굴을 당겨 이끼 낀 돌을 높이 던집니다.',
  monsterUnit0: '나무통으로 만든 망치를 내리칩니다.',
  monsterUnit1: '두 볼에 모은 산성 침을 적 하나에게 뱉습니다.',
  alienUnit0: '손목의 고리에서 충격파를 일으켜 적을 칩니다.',
  alienUnit1: '렌즈에 빛을 모아 펄스 광선을 발사합니다.',
  deepUnit1: '갈고리 달린 작살을 던져 비행 유닛도 노립니다.',
  deepUnit2: '양쪽 지느러미 날로 다친 적을 마무리합니다.',
  dragonUnit1: '입에서 불티가 튀는 불덩이를 뿜습니다.',
  dragonUnit2: '불꽃 삼지창으로 앞줄 너머를 찌릅니다.',
};
const weaponHint = unit => WEAPON_HINTS[unit.model] ?? unit.hint;
const basicShooterNote = `3티어·전설 상대 공격력 ${Math.round(BASIC_SHOOTER_ELITE_DAMAGE * 100)}%`;
const bonusLabel = unit => unit.bonusPct ? `강함 : ${unit.bonusVs}` : '특화 없음';
const matchupLabel = unit => `속성 ${unit.tags.join(' · ')} / ${bonusLabel(unit)}`;

function matchupLine(unit) {
  const [armor, ...traits] = unit.tags;
  return `<span class="matchupLine" title="${matchupLabel(unit)}"><span class="armorTag" data-armor="${armor}">${armor}</span> ${traits.join(' · ')} <b class="${unit.bonusPct ? 'advantage' : 'neutral'}">${bonusLabel(unit)}</b></span>`;
}

// 건물 카드를 고르는 키. 자판의 자리(code)와 카드에 적는 글자다
export const CARD_KEYS = {
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6',
  Digit7: '7', Digit8: '8', BracketLeft: '[', Digit9: '9', Digit0: '0', Minus: '-', BracketRight: ']', Equal: '=',
};

// 업그레이드의 자판 자리와 글자. UPGRADES의 차례대로다
export const ARM_KEYS = { KeyQ: 'Q', KeyW: 'W' };
const ARM_TEXTS = UPGRADE_POWER.map((power) => `+${Math.round((power - 1) * 100)}%`); // 단계마다의 효과

// 유닛 그림의 배경색. RACES에 적힌 차례대로 쓰고, 나는 유닛은 하늘색으로 알아보게 한다
const PAPERS = [[0.78, 0.74, 0.85], [0.76, 0.82, 0.83], [0.86, 0.8, 0.7], [0.75, 0.88, 0.69], [0.91, 0.75, 0.62], [0.68, 0.82, 0.94], [0.52,0.88,0.83], [0.98,0.72,0.5]];
const MINE_PAPER = [0.83, 0.8, 0.72];
const SKY_PAPER = [0.58, 0.8, 0.97];
const paperOf = (race) => PAPERS[Object.keys(RACES).indexOf(race) % PAPERS.length] ?? MINE_PAPER;
const paperFor = (kind) => (UNITS[kind]?.flying ? SKY_PAPER : paperOf(UNITS[kind]?.race)); // 광산은 종족이 없다
const cssColor = (color) => `rgb(${color.map((c) => Math.round(c * 255)).join(' ')})`;

const roleLabel = unit => unit.airOnly ? '공중 전용' : unit.airWing ? '지상·공중' : unit.caster ? '광역 마법사' : unit.assassin ? '은신 암살자' : unit.role;
const detectionNote = unit => unit.detection ? `반경 ${unit.detection} 안의 은신한 적을 아군에게 드러냅니다.` : '';
const priceOf = (kind) => BUILD_COST[UNITS[kind].level];
const readingTime = (text) => 1500 + 65 * text.length; // 글을 띄워 둘 시간 (ms)

// 단추를 만들어 parent의 끝에 붙인다
const addButton = (parent, className, html) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.innerHTML = html;
  parent.append(button);
  return button;
};

// 메뉴의 종족 그림에 세우는 3레벨과 전설의 모델. 날개가 넓은 유닛이 끼면 셋이 모두 작게 그려져서 골라 두었다
const MENU_HERO = { undead: 'zombie', machine: 'gunner', kingdom: 'pikeman', plant: 'plantUnit0', monster: 'monsterUnit2', alien: 'alienUnit1', deep: 'deepUnit0', dragon: 'dragonUnit4' };
const MENU_STARS = ['wraith', 'knight', 'tesla', 'titan', 'mage', 'paladin', 'plantUnit8', 'monsterUnit7', 'alienUnit8'];

// 종족을 처음 할 때 고유 규칙 아래에 덧붙이는 도움말. 이름은 RACES에서 그 규칙을 켜는 값이다
const RULE_ADVICE = {
  tide: '같은 길에 탱커와 딜러를 하나씩 놓으세요. 청록색으로 빛나는 두 행에 밀물 보호막이 적용됩니다.',
  raises: '적을 많이 쓰러뜨릴수록 우리 편이 늘어납니다.',
  links: '건물을 흩어 놓지 말고 위아래나 양옆으로 붙여 놓으세요.',
  pays: '유닛을 많이 살려 둘수록 골드가 빨리 모입니다.',
  bonus: '탱커는 앞줄에, 힐러는 아군이 모이는 길에 배치하세요.',
};
const BOMB_OPENS = '우리 성벽이 뚫리거나 탑의 체력이 절반 아래로 내려가면';
// 도감의 규칙 칸. [제목, 자판, 그림에 세울 모델, 글]
const RULE_NOTES = [
  ['은신과 탐지', '', ['undeadAssassin', 'falcon'], '암살자는 은신한 채 출전합니다. 공격하면 드러나며 3초간 공격하지 않으면 다시 숨습니다. 보라색으로 보이는 아군은 은신 중입니다. 하늘색 표식이 달린 탐지 유닛은 반경 10 안의 은신한 적을 찾아 금색으로 표시합니다. 은신 중에도 범위 피해를 받습니다.'],
  ['공중전', '[ ]', ['machineInterceptor', 'kingdomWing'], '70골드 요격기는 공중의 적만 공격합니다. 지상 병력이나 성벽, 탑은 공격하지 않습니다. 190골드 비행대는 지상과 공중의 적을 모두 공격하며 공성에도 참여합니다.'],
  ['기본 사수', '', ['bowman', 'archer'], `20골드 원거리 딜러는 한 번에 ${BASIC_SHOOTER_COUNT}명이 출전합니다. 3티어 이상 유닛에게는 상성 효과를 포함한 공격력의 ${Math.round(BASIC_SHOOTER_ELITE_DAMAGE * 100)}%만 적용됩니다.`],
  ['유닛 상성', '', ['swordsman', 'zombie'], '검사의 ‘강함 : 일반’은 일반 장갑인 좀비를 공격할 때 추가 피해를 준다는 뜻입니다. 장갑 분류는 방어력 수치와 별개입니다.'],
  ['공격 보너스', '', ['monsterUnit1', 'militia'], '독침꾼은 생체에게 공격력 +6%를 받습니다. 상대 체력이 절반 이하면 맹독 쐐기 +20%와 합쳐 +26%입니다. 범위 공격은 맞은 적마다 따로 계산하며, 건물 피해와 치료량에는 보너스가 없습니다.'],
  ['배치 크기', '', ['archer', 'guard', 'knight'], `배치판은 ${COLS}열 × ${BASE_ROWS}행입니다. 일반 유닛은 1×1, 탱커는 2×2, 전설은 3×3의 빈자리가 필요합니다. 초록색이면 배치할 수 있고 빨간색이면 다른 건물과 겹칩니다. 두 행이 한 길이며, 건물의 중심이 경계에 걸리면 위쪽 길로 출전합니다.`],
  ['건물과 길', '', ['militia', 'bowman'], `개인전에서는 ${SPAWN_EVERY / TICK_RATE}초마다, 팀전에서는 내 차례마다 배치한 길로 출전합니다. 성문을 나서면 다섯 길에서 공격할 수 있는 적을 찾아 가까운 적부터 쫓습니다. 오른쪽 맨 앞칸부터 한 칸마다 ${COLUMN_DELAY / TICK_RATE}초 간격으로 출전합니다. 출전 중 옮긴 건물은 다음 출전부터 새 위치를 따릅니다.`],
  ['광역 마법사', '-', ['undeadCaster', 'deepCaster', 'dragonCaster'], '3티어를 열고 보라색 카드를 선택하세요. 190골드에 마법사 3명이 출전합니다. 탱커 뒤에 두면 몰려든 적을 한꺼번에 공격할 수 있습니다. 적 암살자가 접근하지 않게 지켜 주세요.'],
  ['대열 이동', 'A D', ['militia', 'bowman'], '건물 하나는 끌어서 옮깁니다. 내 배치에서 A 또는 왼쪽 방향키로 전체를 한 칸 뒤로, D 또는 오른쪽 방향키로 한 칸 앞으로 옮길 수 있습니다. 한 채라도 경계에 닿아 있으면 그쪽으로 이동할 수 없습니다. 이동에는 골드가 들지 않습니다.'],
  ['기지 시야', '', ['tower-kingdom-0'], '모든 모드에서 상대의 배치판은 보이지 않습니다. 2대2와 3대3에서는 내 배치판 옆에 아군 기지가 함께 보입니다. 건설과 이동, 판매는 내 기지에서만 할 수 있습니다.'],
  ['팀전 교대', '', ['banner'], `2대2와 3대3에서는 양 팀이 같은 번호끼리 한 명씩 출전합니다. 첫 출전은 ${FIRST_SPAWN / TICK_RATE}초 후, 이후 ${TEAM_TURN_TICKS / TICK_RATE}초마다 다음 번호로 넘어갑니다. 살아남은 유닛은 다음 병력과 함께 싸웁니다. 각자 채굴하고 배치하며, 성벽과 탑은 공유합니다. 팀 폭탄은 주장이 사용합니다.`],
  ['유닛 생존 시간', '', ['knight', 'skeleton'], `각 유닛은 전장에 나온 뒤 ${UNIT_LIFETIME / TICK_RATE}초가 지나면 체력이 남아 있어도 쓰러집니다. 언데드가 되살린 해골병은 ${RISEN_TICKS / TICK_RATE}초 동안 싸웁니다. 시간이 다 돼 쓰러진 유닛은 적의 처치 수에 포함되지 않습니다.`],
  ['전투 역할', '', ['bulwark', 'archer', 'priest'], '탱커가 앞에서 공격을 견디고 딜러가 적을 처치합니다. 힐러는 공격할 때 주변 아군을 회복합니다. 원하는 등급의 건물을 골드로 바로 지을 수 있습니다.'],
  ['돌진과 후퇴', '', ['ghoul', 'bowman'], '돌진은 4초마다 최대 0.5초 동안 이동 속도가 두 배가 됩니다. 후퇴는 적이 가까이 오면 1.5초마다 0.4초 동안 거리를 벌립니다. 유닛별 발동 거리는 도감에서 확인하세요.'],
  ['고유 능력', '', ['mage', 'guard', 'priest'], '전투 중 능력이 발동하면 공격은 밝은 불꽃, 방어는 파란빛, 치료는 초록빛으로 표시됩니다.'],
  ['건물 판매', 'X Del', ['coin'], '내 배치에서 건물을 선택한 뒤 X 또는 Delete 키를 누르거나 판매 버튼을 누르세요. 건설 비용의 60%를 돌려받고, 이미 출전한 유닛은 계속 싸웁니다.'],
  ['티어 전당', 'T', ['hall-kingdom-0'], `광산 왼쪽 전당에서 ${TIER_COST.join(' · ')}골드를 차례로 내면 ${BUILD_COST.slice(1).join(' · ')}골드 유닛이 열립니다. 유닛 구매비는 별도입니다.`],
  ['광산', 'E · M', ['mine'], `기본 수입은 ${GOLD_PERIOD / TICK_RATE}초마다 ${BASE_INCOME}골드입니다. 광부는 ${START_WORKERS}명으로 시작해 E로 최대 ${MINERS_PER_MINE}명까지 고용합니다. M으로 강화하면 한 명이 ${MINER_PERIOD / TICK_RATE}초마다 가져오는 골드가 ${MINE_YIELD.join(' → ')}로 늘어납니다.`],
  ['업그레이드', 'Q W', ['paladin'], `모든 유닛의 공격력과 체력을 각각 ${UPGRADE_COST.length}단계까지 올립니다. 단계별 비용은 ${UPGRADE_COST.join(' · ')}골드입니다. 이미 전장에 나간 유닛도 바로 강해집니다.`],
  ['폭탄', 'B', ['bomb'], `${BOMB_OPENS} 한 번 쓸 수 있습니다. 3인전에서는 내 탑 주변의 적이, 그 외에는 전장 중앙을 넘어온 적이 쓰러집니다.`],
  ['골드 상자', '', ['chest'], `전장 한가운데에 나타나 ${CHEST_WAIT / TICK_RATE}초 뒤에 열립니다. 그때 가장 가까이 있는 쪽이 ${CHEST_GOLD}골드를 얻습니다. 3인전에서는 세 진영이 중앙 광장의 상자 하나를 두고 싸웁니다.`],
  ['성벽과 수호자', '', [GUARDIANS.kingdom.model, 'tower-kingdom-0'], `성벽을 돌파하고 뒤에서 탑을 지키는 수호자 한 마리(체력 ${GUARDIAN_HP.toLocaleString('ko-KR')})를 처치하세요. 수호자는 지상과 공중을 공격하며 부활하지 않습니다. 수호자가 쓰러진 탑만 피해를 받으며 ${CRUMBLE_FROM / TICK_RATE / 60}분부터 자연 붕괴가 시작됩니다. ${(CRUMBLE_FROM + CRUMBLE_TIME) / TICK_RATE / 60}분에 탑, 수호자, 성벽의 남은 체력과 병력 수 순으로 승패를 가립니다.`],
  ['전장 보기', 'A S D', ['banner'], '스페이스바로 배치와 전투를 전환합니다. 전장은 화면보다 넓고, 화면은 싸움을 따라갑니다. 전장을 끌거나 A와 D를 누르거나 아래의 작은 지도를 누르면 다른 곳을 봅니다. S를 누르면 싸움으로 돌아갑니다. 마우스 휠로 확대합니다.'],
  ['조작', '', ['minerKing'], '숫자 키와 - 키(광역 마법사), = 키(전설)로 건물을 고릅니다. 고른 것은 오른쪽 버튼이나 Esc로 내려놓고, 고른 것이 없을 때 Esc를 누르면 멈춥니다.'],
];
const LESSON_UNTIL = FIRST_SPAWN + 5 * TICK_RATE; // 유닛이 싸우는 자리까지 오기 전에 규칙 안내를 치운다
const LOOK_UNTIL = 120 * TICK_RATE; // 전장을 좌우로 옮겨 볼 수 있다고 알려 주는 동안
const HIRE_UNTIL = 180 * TICK_RATE; // 이보다 늦게 고용한 광부는 판이 끝나기 전에 제값을 다 벌기 어렵다
const TOWER_ALARMS = [0.99, 0.5, 0.25]; // 우리 탑의 체력이 이 아래로 내려갈 때마다 알린다
const BOMB_ADVICE = 25; // 우리 성벽을 넘어온 적이 이만큼이면 폭탄을 권한다
const CRUMBLE_NOTICE = 60 * TICK_RATE; // 탑이 저절로 무너지기 시작하는 것을 이만큼 앞서 알린다
const UPGRADE_SHARE = 0.08; // 업그레이드의 값이 건물에 쓴 골드의 이만큼 아래면 권한다. 이보다 이르면 건물을 짓는 편이 낫다 (bot.js의 arms)
const SPARE_GOLD = 2 * BUILD_COST[1]; // 이만큼 쌓였으면 더 비싼 건물을 지으라고 한다. 싼 건물만 짓는 사람은 다 쓰지 못하고 진다
const OFF_SCREEN = 8; // 싸움이 화면의 좌우 끝에서 이만큼 안쪽에 있어도 화면 밖으로 친다
const LANE_NAMES = ['맨 위', '위쪽', '가운데', '아래쪽', '맨 아래'].map((name) => `${name} 길`); // 0번 줄부터

// 판이 끝난 까닭마다 큰 글자와 설명
const ENDINGS = {
  win: ['승리', '상대의 탑이 무너졌습니다.'],
  lose: ['패배', '우리 탑이 무너졌습니다.'],
  left: ['승리', '상대가 판을 떠났습니다.'],
  broken: ['무승부', '두 화면의 계산이 어긋나서 판을 멈췄습니다.'],
};

export class Hud {
  #renderer;
  #at = {}; // id로 찾은 요소
  #cards = []; // 내 종족의 건물 카드. 레벨 순서다
  #arms = []; // 업그레이드 단추. UPGRADES의 차례다
  #dealt = ''; // 카드에 적힌 종족
  #peep = null; // 포인터나 초점이 있는 카드. 건물 종류는 카드를 나눠 준 뒤에야 적히므로 보여 줄 때 읽는다
  #rivals = [];
  #sandbox = false;
  #pictures = new Map(); // 모델과 바탕색마다 한 번만 그린다
  #unpainted = new Map(); // 그래픽 카드를 잃은 동안 그리지 못한 그림 → #paintModels에 건넬 나머지 값
  #infoKey = '';
  #sureUntil = 0; // 이때까지 나가기를 한 번 더 누르면 나간다
  #clock = 0; // 소식과 까닭을 띄워 두는 시간을 재는 시계 (ms). 멈춰 둔 동안에는 가지 않는다
  #beat = 0; // 지난 프레임
  #refusedUntil = 0; // 이때까지 하지 못한 까닭을 붉게 보여 준다
  #refusal = ''; // 그 까닭. 비어 있으면 보통의 안내 글이 까닭이다
  #refusedCard = true; // 카드를 들고 있을 때만 보여 줄 까닭인지
  aiming = false; // 포인터나 초점이 폭탄 단추에 있는지. 장면이 닿는 곳을 보여 준다
  #seen = null; // 지난 프레임에 본 판의 모습. 소식은 이것과 견주어 찾는다
  #news = []; // 차례로 띄울 소식 { tone, text, since 띄우기 시작한 때 }
  #report; // 결과 화면의 표와 그래프
  #map; // 전장의 작은 지도
  #comma = new Intl.NumberFormat('ko-KR');

  constructor(renderer, actions) {
    this.#renderer = renderer;
    const at = this.#at;
    for (const el of document.querySelectorAll('[id]')) at[el.id] = el;
    this.#report = new Report({
      versus: at.versus, graph: at.graph, plot: at.plot, scale: at.plotScale, spot: at.plotSpot, lesson: at.resultLesson,
      damageTeams: at.damageTeams, damageSummary: at.damageSummary, damageList: at.damageList,
      damageScope: at.damageScope, storyScope: at.storyScope,
      paint: (img, kind, theirs) => this.#paintKind(img, kind, theirs),
    });

    this.#map = new FieldMap(at.map);
    for (const button of at.views.querySelectorAll('button[data-view]')) {
      button.addEventListener('click', () => actions.switchView(button.dataset.view));
      button.addEventListener('mousedown', (e) => e.preventDefault());
    }
    at.shiftBack.addEventListener('click', () => actions.shift(1));
    at.shiftFront.addEventListener('click', () => actions.shift(0));
    at.map.addEventListener('pointerdown', actions.pressMap);
    at.tierGate.addEventListener('mousedown', e => e.preventDefault());

    const letters = Object.values(CARD_KEYS);
    const most = Math.max(...Object.values(RACES).map(({ kinds }) => kinds.flat().length));
    for (let i = 0; i < most; i++) {
      this.#cards.push(addButton(at.cards, 'card', `<img alt="" draggable="false"><b></b><em></em><kbd>${letters[i] ?? ''}</kbd><span class="footprint" aria-hidden="true"></span>`));
    }
    for (const card of this.#cards) {
      const kind = () => Number(card.dataset.kind);
      card.addEventListener('pointerdown', (e) => {
        if (e.button === 0) actions.pressCard(kind(), e);
      });
      card.addEventListener('click', (e) => {
        if (e.detail === 0) actions.toggleCard(kind()); // 키보드로 누른 경우. 마우스는 pointerdown에서 처리한다.
      });
      for (const type of ['pointerenter', 'focus']) card.addEventListener(type, () => { this.#peep = card; });
      for (const type of ['pointerleave', 'blur']) card.addEventListener(type, () => { this.#peep = null; });
    }
    UPGRADES.forEach((name, i) => {
      const button = addButton(at.infoEmpty, 'arm', `<b>${name}<span></span></b><kbd>${Object.values(ARM_KEYS)[i]}</kbd><small></small><em></em>`);
      button.addEventListener('click', () => actions.upgrade(i));
      this.#arms.push(button);
    });
    for (const type of ['pointerenter', 'focus']) at.bomb.addEventListener(type, () => { this.aiming = true; });
    for (const type of ['pointerleave', 'blur']) at.bomb.addEventListener(type, () => { this.aiming = false; });
    for (const walls of [at.homeWalls, at.foeWalls]) {
      for (let row = 0; row < ROWS; row++) walls.append(document.createElement('i'));
    }

    for (const [buttons, action] of [
      [[at.sellBuilding], () => actions.sell()],
      [[at.hireWorker], actions.hire],
      [[at.deepenMine], actions.deepen],
      [[at.tierGate], actions.tier],
      [[at.speed], actions.changeSpeed],
      [[at.bomb], actions.dropBomb],
      [[at.toFight], actions.toFight],
      [[at.stop], actions.pause],
      [[at.resume], actions.resume],
      [[at.restart], actions.restart],
      [[at.again], actions.again],
      [[at.nextLevel], () => actions.changeLevel(Number(at.nextLevel.dataset.level))],
      [[at.quit, at.toMenu], actions.openMenu],
      [[at.showMenu], actions.showMenu],
      [[at.watch], actions.watch],
      [[at.savedGame], actions.resumeSaved],
      [[at.stopSeek], actions.stopSeeking],
      [[at.newInvite], actions.newInvite],
      [[at.retrySeek], actions.retrySeek],
      [[at.menuCodex, at.pauseCodex], actions.openCodex],
      [[at.menuRules, at.pauseRules], actions.openRules],
      [[at.sound], actions.toggleSound],
    ]) {
      for (const button of buttons) button.addEventListener('click', () => action());
    }
    at.copyInvite.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(at.inviteLink.value);
        this.#put(at.copyInvite, '복사 완료');
      } catch {
        at.inviteLink.select();
        this.#put(at.copyInvite, '선택한 주소 복사');
      }
    });
    at.inviteLink.addEventListener('focus', () => at.inviteLink.select());
    at.leave.addEventListener('click', () => {
      if (performance.now() < this.#sureUntil) actions.openMenu();
      else this.#sureUntil = performance.now() + 3000;
    });
    at.lessonClose.addEventListener('click', () => { at.lesson.hidden = true; });
    // 마우스로 누른 버튼에 초점이 남으면 다른 곳을 보고 있어도 Space나 Enter가 그 버튼을 누른다. 초점은 키보드로만 옮긴다.
    for (const area of [at.tray, at.sound, at.lesson, at.toFight]) area.addEventListener('mousedown', (e) => e.preventDefault());

    [...BOT_LEVELS.map(({ name }) => name), '온라인'].forEach((name, i) => {
      const label = document.createElement('label');
      label.innerHTML = '<input type="radio" name="rival"><span></span><small></small>';
      label.querySelector('span').textContent = name;
      label.firstElementChild.addEventListener('change', () => actions.chooseRival(i));
      at.rivalPicks.append(label);
      this.#rivals.push(label);
    });

    const many = Object.keys(RACES).length > 2; // 셋부터는 그림을 위에 얹은 좁은 카드로 만든다
    at.races.classList.toggle('many', many);
    for (const [race, { name, rule, kinds }] of Object.entries(RACES)) {
      const enabled = canPickRace(race);
      if (enabled) at.botRace.add(new Option(name, race));
      const card = addButton(at.races, 'race', '<img alt=""><span><b><span></span><i></i></b><small></small><strong></strong></span>');
      card.dataset.race = race;
      const star = (rank) => rank.find((kind) => MENU_STARS.includes(UNITS[kind].model)) ?? rank[0];
      const lineup = [UNITS[star(kinds[2])].model, MENU_HERO[race], UNITS[star(kinds[3])].model];
      card.querySelector('img').src = renderer.portrait(lineup, 0, 640, many ? 250 : 360, paperOf(race), true);
      card.querySelector('b span').textContent = name;
      card.querySelector('small').textContent = rule;
      const last = (name.charCodeAt(name.length - 1) - 0xac00) % 28; // 끝 글자의 받침. 0은 없음, 8은 ㄹ
      card.querySelector('strong').textContent = many ? '시작' : `${name}${last === 0 || last === 8 ? '로' : '으로'} 시작`;
      if (enabled) {
        card.addEventListener('click', () => actions.start(race));
      } else {
        card.disabled = true;
        card.querySelector('strong').textContent = '선택 불가';
        card.querySelector('small').textContent = '비행과 착지 방식을 조정하는 동안 잠시 쉬어 갑니다. 유닛 도감에서 확인할 수 있습니다.';
      }

      const tab = addButton(at.codexTabs, '', name);
      tab.dataset.race = race;
      tab.addEventListener('click', () => this.#fillCodex(race));
    }
    const guards = addButton(at.codexTabs, '', '수호자');
    guards.dataset.page = 'guardians';
    guards.addEventListener('click', () => this.#fillGuardians());
    addButton(at.codexTabs, '', '규칙').addEventListener('click', () => this.#fillRules());
    at.codex.addEventListener('click', (e) => {
      if (e.target === at.codex || e.target === at.codexClose) at.codex.close(); // 바깥의 어두운 곳을 눌러도 닫힌다
    });
  }

  ambushPortrait(race) {
    const paper = paperOf(race);
    const img = document.createElement('img');
    img.alt = '';
    this.#paint(img, paper, this.#renderer.portrait([UNITS[RACES[race].kinds[1].find(i=>UNITS[i].assassin)].model], 0, 310, 196, paper));
    return img;
  }

  setMode(mode) {
    const at = this.#at;
    document.body.dataset.mode = mode;
    at.tray.inert = mode === 'over' || mode === 'pause';
    at.menu.inert = mode === 'seek';
    this.#infoKey = '';
    this.#peep = null;
    this.aiming = false;
    this.#sureUntil = 0;
    this.#refusedUntil = 0;
    if (mode === 'over') {
      at.resultBox.scrollTop = 0;
      this.#put(at.tip, '');
    } // 결과 창 뒤에 마지막 글이 남지 않게 한다
    // 창에 초점을 준다. 버튼에 주면 연타하던 키로 바로 눌릴 수 있다.
    ({ over: at.resultBox, pause: at.pauseBox, seek: at.seekBox })[mode]?.focus();
  }

  // 온라인에서는 속도를 바꾸거나 멈출 수 없고, 나갈 수만 있다
  setSession(online, sandbox = false) {
    this.#sandbox = sandbox;
    this.#at.pauseTitle.textContent = sandbox ? '샌드박스 · 멈춤' : '멈춤';
    this.#at.purse.setAttribute('aria-label', sandbox ? '샌드박스 · 골드 무제한' : '골드');
    document.body.toggleAttribute('data-online', online);
    this.#at.again.textContent = online ? '새 상대 찾기' : '다시 하기';
  }

  // 글자와 버튼이 화면 위아래를 가리는 높이. 숨은 것은 0이다.
  setView(view) {
    this.#peep = null;
    document.body.dataset.view = view;
    for (const button of this.#at.views.querySelectorAll('button[data-view]')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
    }
    if (view !== 'home') this.dismissLesson();
  }

  dismissLesson() {
    this.#at.lesson.hidden = true;
  }

  insets() {
    const { tray, status, menu } = this.#at;
    return { top: tray.offsetHeight, bottom: status.offsetHeight + menu.offsetHeight };
  }

  // 안내 글을 띄울 높이. 조작 막대 바로 아래에 띄운다
  placeNote(y) {
    document.body.style.setProperty('--cliff', `${Math.round(y)}px`);
  }

  // 작은 지도를 창에 맞추고, 싸움이 있는 쪽을 가리키는 단추를 띄울 높이(전장의 한가운데)를 정한다
  placeMap(y) {
    document.body.style.setProperty('--field', `${Math.round(y)}px`);
    this.#map.fit();
  }

  // 작은 지도에서 화면의 가로 위치가 가리키는 전장의 x
  mapX(clientX) {
    return this.#map.xAt(clientX);
  }

  // 처음 해 보는 종족의 고유 규칙을 빈 전장 위에 띄운다. null이면 치운다. 유닛이 나오면 저절로 사라진다.
  // first면 이기는 방법도 함께 알려 준다
  showLesson(race, first = false) {
    const at = this.#at;
    at.lesson.hidden = race === null;
    if (race === null) return;
    const { name, rule } = RACES[race];
    at.lessonTitle.textContent = `${name}의 고유 규칙`;
    at.lessonRule.textContent = rule;
    at.lessonAdvice.textContent = Object.keys(RULE_ADVICE).filter((key) => RACES[race][key]).map((key) => RULE_ADVICE[key]).join(' ');
    at.lessonGoal.hidden = !first;
  }

  showSound(muted) {
    const { sound } = this.#at;
    sound.dataset.muted = muted;
    sound.title = muted ? '소리 켜기' : '소리 끄기';
    sound.setAttribute('aria-label', sound.title);
  }

  // 이어할 판이 없으면 null
  showSaved(saved) {
    const { savedGame } = this.#at;
    savedGame.hidden = !saved;
    if (saved) savedGame.textContent = `이어하기 (${saved.triangle ? '1:1:1 · ' : saved.size > 1 ? saved.size + '대' + saved.size + ' · ' : ''}${RACES[saved.race].name}, ${clockText(saved.seconds)})`;
  }

  opponentRace() {
    return this.#at.botRace.value;
  }

  // 상대 고르개와 기다리는 화면
  // ready: 온라인을 쓸 수 있는지(undefined면 알아보는 중), linked: 지금 이어져 있는지
  // here: 이 페이지를 연 다른 창의 수, waiting: 그 가운데 상대를 기다리는 창의 수
  // records: 종족마다 고른 상대와의 전적. 붙은 적이 없으면 undefined
  showFriend(status, link = '', failed = false) {
    const at = this.#at;
    this.#put(at.seekTitle, failed ? '연결하지 못했습니다' : link ? '친구 초대' : '친구와 연결 중');
    this.#put(at.seekHere, status);
    this.#put(at.seekHint, link ? '아래 링크를 친구 한 명에게 보내고 이 창을 열어 두세요.' : '');
    at.inviteLink.hidden = at.copyInvite.hidden = !link;
    at.inviteLink.value = link;
    this.#put(at.copyInvite, '초대 링크 복사');
    at.retrySeek.hidden = !failed;
    at.seekRing.hidden = failed;
  }

  showRivals({ chosen, sandbox, ready, linked, here, waiting, records, direct, invited }) {
    const at = this.#at;
    for (const card of at.races.children) {
      const record = records[card.dataset.race];
      this.#put(card.querySelector('i'), record ? `${record.wins}승 ${record.losses}패` : '');
    }
    this.#rivals.forEach((label, i) => { label.firstElementChild.checked = i === chosen; });
    at.botRaceField.hidden = chosen === BOT_LEVELS.length;
    const online = this.#rivals.at(-1);
    online.firstElementChild.disabled = !ready;
    this.#put(online.querySelector('span'), direct ? '친구 대전' : '온라인');
    at.newInvite.hidden = !invited || chosen !== BOT_LEVELS.length;
    online.querySelector('small').textContent = waiting ? `${waiting}명 대기 중` : '';

    let note = '';
    if (ready === undefined) note = '온라인에 연결할 수 있는지 알아보는 중입니다.';
    else if (!ready) note = '친구 대전은 배포된 게임 링크를 최신 브라우저로 열어 주세요.';
    else if (direct && chosen === BOT_LEVELS.length) note = invited
      ? '친구가 초대했습니다. 종족을 고르면 참여합니다.'
      : '종족을 고른 뒤 초대 링크를 친구에게 보내세요.';
    else if (chosen === BOT_LEVELS.length) note = '이 링크를 함께 연 사람과 붙습니다. 혼자 시험하려면 창을 두 개 여세요.';
    if (sandbox) note = 'AI와 1대1 연습 · 내 골드만 무제한입니다. 연습 판은 저장하거나 전적에 반영하지 않습니다.';
    else if (chosen === 2) note = '어려움 · 광산을 빠르게 키우고 내 배치에 맞춰 사수와 암살자를 보냅니다.';
    else if (chosen === 1) note = '보통 · 병력을 늘리면서 채굴과 전투 강화에 투자합니다.';
    else if (chosen === 0) note = '쉬움 · 천천히 병력을 모으고 성벽을 방어합니다.';
    this.#put(at.rivalNote, note);
    const company = here ? `나 말고 ${here}명이 이 페이지를 열어 두었습니다.` : '아직 나만 이 페이지를 열어 두었습니다.';
    this.#put(at.seekHere, linked ? company : '연결하는 중입니다.');
  }

  // rival: 난이도의 번호. 온라인이면 BOT_LEVELS에 없는 번호다, story: 판의 흐름(story.js)
  // record: 이 종족으로 이 난이도와 붙은 전적 { wins, losses, fastest 가장 빨리 이긴 틱 수, quickest 이번 판이 그 판인지 }. 온라인이면 null
  showResult({ ending, rival, match, me, story, record, damageTeams }) {
    const at = this.#at;
    at.result.dataset.ending = ending;
    [at.verdict.textContent, at.reason.textContent] = ENDINGS[ending];
    const notes = [`${BOT_LEVELS[rival]?.name ?? '온라인'} 상대`, clockText(match.tick / TICK_RATE)];
    if (match.rosters) {
      const size=match.rosters[0].length;
      if (match.coopSeat != null) notes[0]='AI '+BOT_LEVELS[match.level].name;
      notes.unshift(size+'대'+size+(match.coopSeat != null?' 협동전':' 팀전'));
    }
    if (this.#sandbox) notes.unshift('샌드박스');
    if (record) notes.push(`${RACES[match.sides[me].race].name} ${record.wins}승 ${record.losses}패`);
    if (record?.quickest) notes.push('가장 빠른 승리');
    else if (record?.fastest && record.fastest !== match.tick) notes.push(`최단 ${clockText(record.fastest / TICK_RATE)}`);
    at.resultNote.textContent = notes.join(' · ');
    this.#report.show(match, story, me, ending === 'lose', damageTeams);
    // 졌으면 쉬운 상대를, 이겼으면 센 상대를 권한다
    const next = ending === 'lose' ? rival - 1 : rival + 1;
    at.nextLevel.hidden = !record || !BOT_LEVELS[next];
    if (at.nextLevel.hidden) return;
    at.nextLevel.dataset.level = next;
    at.nextLevel.textContent = `${BOT_LEVELS[next].name}${ending === 'lose' ? '으로 하기' : '에 도전'}`;
  }

  // 하려던 것을 하지 못했다. 안내 글을 잠깐 붉게 띄운다. card면 들고 있는 카드를 짓지 못한 것이라, 카드를 내려놓으면 함께 사라진다
  refuse(reason = '', card = true) {
    this.#refusal = reason;
    this.#refusedCard = card;
    this.#refusedUntil = this.#clock + (reason ? readingTime(reason) : 3500); // 까닭이 없으면 모자란 골드를 알리는 글이 뜬다
  }

  // 그래픽 카드를 되찾았으므로, 그동안 그리지 못한 그림을 그린다
  repaint() {
    const late = [...this.#unpainted];
    this.#unpainted.clear();
    for (const [img, rest] of late) this.#paintModels(img, ...rest);
  }

  // 다른 것을 고르거나 조작이 되었으므로 붉은 안내 글을 거둔다
  forgive() {
    this.#refusedUntil = 0;
  }

  // 프레임마다 부른다. 바뀐 값만 화면에 쓴다.
  // plan: 보낸 조작까지 셈한 내 진영, waiting: 적용을 기다리는 칸의 화면 위치, stalled: 상대의 신호가 끊겼는지
  // fight: 싸움이 벌어지는 전장의 x. 화면이 저절로 따라가고 있으면 null
  update({ match, me: side, plan, waiting, stalled, mode, ui, speed, fps, camera, fight }) {
    const at = this.#at;
    const put = this.#put;
    const now = performance.now();
    if (mode === 'play') this.#clock += Math.min(250, now - this.#beat);
    this.#beat = now;
    const { counts } = match.battle;
    const field = match.trio ?? match;
    const names = field.sides.map(({ race }) => RACES[race].name).join(' 대 ');
    put(at.meter, `${names} · 유닛 ${this.#comma.format(field.battle.counts.reduce((total,count) => total + count, 0))}명 · ${fps}fps`);
    at.band.hidden = !stalled || mode !== 'play';
    this.#showWaiting(mode === 'play' ? waiting : []);
    if (mode === 'play' && camera.view === 'home' && match.winner < 0) {
      this.#showTier(camera, plan);
      at.shiftBack.disabled = !plan.can('shift', 1);
      at.shiftFront.disabled = !plan.can('shift', 0);
    } else at.tierGate.hidden = true;
    if (mode !== 'play' && mode !== 'pause' && mode !== 'over') return;
    this.#showView(match, side, camera, fight, now, this.aiming && !plan.bombed);
    if (mode === 'over') return; // 결과 창 뒤에서는 지도만 다시 그린다. 창을 맞출 때마다 지워진다

    const me = match.sides[side];
    this.#showBase(me, '우리', at.homeRace, at.homeBar, at.homeHp, at.homeWalls, at.homeGuardian, guardianFor(match, side));
    this.#showBase(match.sides[1 - side], '상대', at.foeRace, at.foeBar, at.foeHp, at.foeWalls, at.foeGuardian, guardianFor(match, 1 - side));
    this.#showPerks(at.homePerks, match.canBomb(side), me.upgrades);
    this.#showPerks(at.foePerks, match.canBomb(1 - side));
    // 위 명단은 양 팀의 교대 시각, 아래 막대는 내가 배치를 마쳐야 하는 시각이다.
    const seat = match.coopSeat ?? 0;
    const wait = (match.rosters ? match.nextFor(seat) : match.spawnAt) - match.tick;
    const period = match.rosters
      ? match.round <= seat ? FIRST_SPAWN + seat * match.turnTicks : match.rosters[0].length * match.turnTicks
      : SPAWN_EVERY;
    put(at.countLabel, match.rosters ? '내 출전' : '다음 유닛');
    put(at.countdown, String(Math.ceil(wait / TICK_RATE)));
    this.#stretch(at.countBar, 1 - wait / period);
    put(at.elapsed, clockText(match.tick / TICK_RATE));
    put(at.homeCrowd, this.#comma.format(counts[side]));
    put(at.foeCrowd, this.#comma.format(counts[1 - side]));
    put(at.speed, `${speed}배`);
    const sure = now < this.#sureUntil;
    put(at.leave, sure ? '정말 나가기' : '나가기');
    at.leave.dataset.sure = sure;

    put(at.gold, this.#sandbox ? '∞' : this.#comma.format(plan.gold));
    put(at.spawnIncome, this.#sandbox ? '샌드박스' : `기본 +${BASE_INCOME} / ${GOLD_PERIOD / TICK_RATE}초`);
    const extra = this.#sandbox ? 0 : match.musterBonus(side);
    put(at.payIncome, extra ? `출전 보너스 +${extra}` : '');
    const { workers, mineLevel } = plan.soon;
    const yieldPerWorker = MINE_YIELD[mineLevel];
    const price = MINE_UPGRADES[mineLevel];
    put(at.mineIncome, this.#sandbox ? '골드 무제한' : `광산 +${workers.length * yieldPerWorker} / ${MINER_PERIOD / TICK_RATE}초`);
    put(at.mineTitle, `광산 Lv.${mineLevel + 1} · 광부 ${workers.length}/${MINERS_PER_MINE}`);
    put(at.mineRate, `1인당 ${MINER_PERIOD / TICK_RATE}초에 ${yieldPerWorker}골드`);
    put(at.hireLabel, workers.length === MINERS_PER_MINE ? '고용 완료' : `광부 고용 · ${MINER_COST}골드`);
    put(at.deepenLabel, price ? `광산 강화 · ${price}골드` : '최고 레벨');
    at.hireWorker.disabled = !plan.can('hire');
    at.deepenMine.disabled = !plan.can('deepen');
    at.deepenMine.title = price ? `광부 한 명당 ${yieldPerWorker} → ${MINE_YIELD[mineLevel + 1]}골드` : '더 강화할 수 없습니다.';

    if (this.#dealt !== me.race) this.#deal(me.race);
    const copies = new Map();
    for (const building of me.cells) if (building) copies.set(building.kind, (copies.get(building.kind) ?? 0) + 1);
    for (const card of this.#cards) {
      const kind = Number(card.dataset.kind);
      if (!card.hidden) this.#showCard(card, plan.gold < priceOf(kind), copies.get(kind) ?? 0, ui.placing === kind, plan.soon.tier);
    }
    // 카드의 그림은 한 프레임에 하나씩 그린다. 한꺼번에 그리면 판이 시작할 때 화면이 끊긴다
    const blank = this.#cards.find((card) => !card.hidden && !card.firstElementChild.hasAttribute('src'));
    if (blank) this.#paintKind(blank.firstElementChild, Number(blank.dataset.kind));

    this.#showArms(plan);
    const reach = plan.can('bomb') ? (match.frontReach?.(side) ?? match.battle.reach(side)) : 0; // 지금 폭탄을 쓰면 쓰러질 적의 수
    this.#showBomb(plan, reach);
    this.#showInfo(match, side, plan, ui);
    if (match.tick >= LESSON_UNTIL) at.lesson.hidden = true;
    this.#follow(match, side);
    if (match.winner >= 0) this.#news = [];
    const refused = (ui.placing !== null || !this.#refusedCard) && this.#clock < this.#refusedUntil;
    const news = refused || stalled ? undefined : this.#headline();
    const hint = camera.view === 'battle' ? (match.tick < LOOK_UNTIL && !ui.looked ? '드래그로 이동 · 휠로 확대 · S로 전투 따라가기' : '')
      : this.#advice(match, side, plan, ui, refused);
    const text = news?.text ?? ((refused && this.#refusal) || hint);
    put(at.tip, stalled ? '' : text);
    const tone = refused ? 'bad' : news?.tone ?? '';
    if (at.tip.dataset.tone !== tone) at.tip.dataset.tone = tone;
  }

  // 전장 정보는 마우스를 받지 않아 카메라 드래그나 확대를 가로막지 않는다.
  showEnemy(kind, pointer) {
    const panel = this.#at.enemyInfo;
    if (kind < 0 || !pointer) {
      if (!panel.hidden) panel.hidden = true;
      return;
    }
    if (panel.dataset.kind !== String(kind)) {
      const unit = UNITS[kind];
      panel.dataset.kind = kind;
      panel.innerHTML = `<strong>${unit.name}</strong>${matchupLine(unit)}`;
    }
    panel.hidden = false;
    panel.style.left = (pointer.x + (pointer.x > innerWidth / 2 ? -16 : 16)) + 'px';
    panel.style.top = Math.max(8, Math.min(innerHeight - 88, pointer.y - 26)) + 'px';
    panel.style.transform = pointer.x > innerWidth / 2 ? 'translateX(-100%)' : '';
  }

  // 작은 지도에 지금 보이는 곳을 그리고, 싸움이 화면 밖에 있으면 그쪽 끝에 단추를 띄운다
  #showView(match, side, camera, fight, now, aiming) {
    const { toFight } = this.#at;
    if (camera.view !== 'battle') {
      toFight.hidden = true;
      this.#map.draw(match, side, [], now, aiming, camera.deck);
      return;
    }
    const view = camera.corners();
    this.#map.draw(match, side, view, now, aiming, camera.deck);
    const [left, right] = [Math.max(view[0].x, view[3].x), Math.min(view[1].x, view[2].x)];
    let way = '';
    if (fight !== null && fight < left + OFF_SCREEN && (camera.zoom > 1 || camera.slide > -camera.reach)) way = 'left';
    else if (fight !== null && fight > right - OFF_SCREEN && (camera.zoom > 1 || camera.slide < camera.reach)) way = 'right';
    toFight.hidden = !way;
    if (way && toFight.dataset.way !== way) toFight.dataset.way = way;
  }

  // ---- 도감 ----

  // race가 없으면 규칙을 편다
  openCodex(race) {
    if (race) this.#fillCodex(race);
    else this.#fillRules();
    this.#at.codex.showModal();
    this.#at.codexTabs.querySelector('[aria-pressed=true]').focus(); // 그대로 두면 첫 칸에 초점이 가서 그것을 고른 것처럼 보인다
  }

  // 열려 있었는지를 돌려준다
  closeCodex() {
    const { codex } = this.#at;
    const { open } = codex;
    codex.close();
    return open;
  }

  // 종족의 칸을 고른 것으로 하고 펼칠 것을 바꾼다. race가 없으면 규칙이다
  #turnCodex(race, pages) {
    const at = this.#at;
    for (const tab of at.codexTabs.children) tab.setAttribute('aria-pressed', (tab.dataset.page ?? tab.dataset.race) === race);
    at.codexList.classList.toggle('rules', !race);
    at.codexList.classList.toggle('guardians', race === 'guardians');
    at.codexList.replaceChildren(...pages);
    at.codexList.scrollTop = 0;
  }

  #fillRules() {
    const at = this.#at;
    at.codexRule.textContent = '';
    this.#turnCodex(undefined, RULE_NOTES.map(([title, keys, models, text]) => {
      const note = document.createElement('article');
      note.innerHTML = `<img alt=""><div><h4>${title}${keys.split(' ').map((key) => key && `<kbd>${key}</kbd>`).join('')}</h4></div><p>${text}</p>`;
      this.#paintModels(note.firstElementChild, models, false, MINE_PAPER);
      return note;
    }));
  }

  #fillGuardians() {
    const { atk, range, period } = GUARDIAN_ATTACK;
    this.#at.codexRule.textContent = `진영당 한 마리가 성벽 뒤에서 탑을 지킵니다. 팀전은 주장 종족을 따릅니다. 체력 ${GUARDIAN_HP.toLocaleString('ko-KR')} · 공격력 ${atk} · 사거리 ${range} · ${period / TICK_RATE}초마다 지상과 공중 공격`;
    this.#turnCodex('guardians', Object.entries(RACES).map(([race, info]) => {
      const guard = GUARDIANS[race];
      const entry = document.createElement('article');
      entry.innerHTML = `<img alt=""><div><small>${info.name}${canPickRace(race) ? '' : ' · 선택 불가'}</small><h4>${guard.name}</h4><strong>${guard.attack}</strong></div><p>${guard.text}</p>`;
      this.#paintModels(entry.firstElementChild, [guard.model], false, paperOf(race));
      return entry;
    }));
  }

  #fillCodex(race) {
    const at = this.#at;
    at.codexRule.textContent = RACES[race].rule + (race === 'undead' ? ' 일어난 해골병은 일반·사령이며 공격 특화가 없습니다.' : '')
      + ' 근접은 지상만, 요격기는 공중만 공격합니다. 초록색으로 표시한 속성의 적에게 추가 피해를 줍니다.';
    this.#turnCodex(race, RACES[race].kinds.map((kinds, level) => {
      const rank = document.createElement('section');
      rank.innerHTML = `<h3><em data-level="${level}">${LEVEL_NAMES[level]}</em>한 번에 ${level ? UNITS_PER_BUILDING[level] : `${BASIC_SHOOTER_COUNT}~${UNITS_PER_BUILDING[0]}`}명</h3>`;
      for (const kind of kinds) {
        const unit = UNITS[kind];
        const flies = unit.detection ? '<em class="flies">은신 탐지</em> ' : unit.landing ? '<em class="flies">비행 후 착지</em> ' : '';
        const trait = unit.trait;
        const move = trait?.dash ? `적과의 거리가 ${trait.dash} 이내면 돌진합니다.`
          : trait?.retreat ? `적이 사거리의 ${Math.round(trait.retreat * 100)}% 안으로 접근하면 후퇴합니다.` : '';
        const entry = document.createElement('article');
        entry.innerHTML = `<img alt=""><div><h4>${unit.name} · ${roleLabel(unit)} · ${footprintText(kind)}</h4><p>${unit.building} · ${unit.squadSize}명 <span><i class="coin"></i>${BUILD_COST[level]}</span></p><dl>${this.#stats(unit, { ...PLAIN, ...RACES[race].bonus })}</dl></div><p>${unit.basicShooter ? basicShooterNote + ' · ' : ''}${flies}${unit.detection ? detectionNote(unit) : unit.airWing ? '공격 대상 · ' + (unit.airOnly ? '비행 유닛' : '지상·비행·건물') : weaponHint(unit)}</p>${matchupLine(unit)}`;
        if (trait) {
          const skill = document.createElement('p');
          skill.className = 'codexSkill';
          skill.innerHTML = `<strong>${trait.name}</strong> ${trait.text}${move ? `<span>${move}</span>` : ''}`;
          entry.append(skill);
        }
        this.#paintKind(entry.firstElementChild, kind);
        rank.append(entry);
      }
      return rank;
    }));
  }

  // ---- 아래는 안에서만 쓴다 ----

  #put(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  #stretch(bar, ratio) {
    const scale = `scaleX(${Math.min(1, Math.max(0, ratio)).toFixed(3)})`;
    if (bar.style.transform !== scale) bar.style.transform = scale;
  }

  // 1% 아래는 소수 첫째 자리까지. 조금이라도 남아 있으면 0%로 보이지 않게 한다.
  #percent(ratio) {
    const rest = ratio * 100;
    if (rest >= 1) return `${Math.floor(rest)}%`;
    return rest > 0 ? `${Math.max(1, Math.floor(rest * 10)) / 10}%` : '0%';
  }

  // 그림의 배경색을 요소에도 칠한다. 칸의 비율이 달라도 그림이 잘리지 않고 이어져 보인다.
  #paint(img, paper, url) {
    img.src = url;
    img.style.background = cssColor(paper);
  }

  // theirs면 상대의 색으로 그린다
  #paintKind(img, kind, theirs = false) {
    this.#paintModels(img, [UNITS[kind]?.model ?? 'mine'], theirs, paperFor(kind));
  }

  #paintModels(img, models, theirs, paper) {
    const key = `${models} ${theirs} ${paper}`;
    this.#unpainted.delete(img);
    if (!this.#pictures.has(key)) {
      if (this.#renderer.lost) { // 지금 그리면 빈 그림이 남는다
        img.removeAttribute('src');
        this.#unpainted.set(img, [models, theirs, paper]);
        return;
      }
      const large = models.length === 1 && models[0].startsWith('guardian-');
      this.#pictures.set(key, this.#renderer.portrait(models, theirs ? 1 : 0, large ? 448 : 200, large ? 288 : 200, paper));
    }
    this.#paint(img, paper, this.#pictures.get(key));
  }

  // 능력치. power는 건물과 업그레이드가 더해 주는 힘이다. 치료는 치료하는 유닛에게만 있다
  #stats(unit, power = PLAIN) {
    const stats = [
      ['체력', Math.round(unit.hp * power.hp)],
      ['공격력', Math.round(unit.atk * power.atk)],
      ['방어력', Math.round(unit.armor)],
      ['사거리', unit.shot ? unit.range : '근접'],
      ...(unit.heal ? [['치료', Math.round(unit.heal)]] : []),
    ].map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
    if (!unit.rangedReduction) return stats;
    const percent = Math.round(unit.rangedReduction * 100);
    return stats + `<div class="tankGuard" title="탱커는 원거리 유닛에게 받는 피해가 추가로 ${percent}% 감소합니다. 성벽과 탑의 사격은 제외됩니다."><dt>원거리 피해</dt><dd>−${percent}%</dd></div>`;
  }

  // 보낸 조작이 적용되기를 기다리는 칸 위에 도는 표시를 띄운다
  #showWaiting(spots) {
    const { marks } = this.#at;
    while (marks.children.length < spots.length) marks.append(document.createElement('i'));
    [...marks.children].forEach((mark, i) => {
      mark.hidden = i >= spots.length;
      if (!mark.hidden) mark.style.translate = `${spots[i].x.toFixed(1)}px ${spots[i].y.toFixed(1)}px`;
    });
  }

  // 아래 막대의 한쪽: 탑의 체력과, 길마다 한 토막씩인 성벽
  #showBase(base, whose, name, bar, hp, walls, guardian, guard) {
    const protectedNow = base.guardianHp > 0 && base.hp > 0;
    const state = protectedNow ? this.#percent(base.guardianHp / GUARDIAN_HP) : '처치됨';
    const label = protectedNow ? `${whose} 수호자 ${guard.name} ${state} · 탑 보호 중` : `${whose} 수호자 ${guard.name} 처치됨 · 탑 보호 해제`;
    if (guardian && guardian.title !== label) {
      guardian.title = label;
      guardian.setAttribute('aria-label', label);
      guardian.classList.toggle('fallen', !protectedNow);
      this.#put(guardian, state);
    }
    const rest = base.hp / TOWER_HP;
    this.#put(name, RACES[base.race].name);
    this.#put(hp, this.#percent(rest));
    this.#stretch(bar, rest);
    base.walls.forEach((left, row) => {
      const piece = walls.children[row];
      const text = `${LANE_NAMES[row]}의 ${whose} 성벽 ${this.#percent(left / WALL_HP)}`;
      if (piece.title === text) return;
      piece.title = text;
      piece.classList.toggle('broken', left <= 0);
      piece.style.setProperty('--rest', Math.max(0, left / WALL_HP).toFixed(3));
    });
  }

  // 양쪽 탑의 폭탄 상태는 공개하고, 강화 내역은 내 진영에만 표시한다.
  #showPerks(perks, armed, upgrades = []) {
    const state = [...upgrades, armed].join();
    if (perks.dataset.state === state) return;
    perks.dataset.state = state;
    const raised = upgrades.map((level, i) => (level ? `<i title="${UPGRADES[i]} ${level}단계 (${ARM_TEXTS[level]})">${UPGRADES[i][0]}${level}</i>` : ''));
    perks.innerHTML = `${raised.join('')}${armed ? '<i class="armed" title="폭탄을 쓸 수 있습니다">폭탄</i>' : ''}`;
  }

  // 업그레이드 단추. 다음 단계의 값과 지금까지의 효과를 적는다
  #showArms({ gold, upgrades }) {
    this.#arms.forEach((button, i) => {
      const level = upgrades[i];
      const cost = UPGRADE_COST[level];
      const poor = gold < cost;
      const state = [level, poor].join();
      if (button.dataset.state === state) return;
      button.dataset.state = state;
      button.classList.toggle('poor', poor);
      button.disabled = cost === undefined;
      const [name, , effect, price] = button.children;
      const [now, next] = [ARM_TEXTS[level], ARM_TEXTS[level + 1]];
      name.lastElementChild.textContent = level ? `${level}단계` : '';
      effect.textContent = level && next ? `${now} → ${next}` : next ?? now;
      price.innerHTML = cost === undefined ? '완료' : `<i class="coin"></i>${cost}`;
      const parts = [`${UPGRADES[i]} 업그레이드`, `${UPGRADE_COST.length}단계 가운데 ${level}단계`];
      if (level) parts.push(`지금 ${now}`);
      if (next) parts.push(`다음 단계는 ${next}, ${cost}골드`);
      if (poor) parts.push('골드가 모자랍니다');
      button.setAttribute('aria-label', parts.join(', '));
      button.setAttribute('aria-description', '이미 출전한 병력을 포함한 모든 아군 유닛에 즉시 적용됩니다.');
    });
  }

  // 폭탄 단추. match.canBomb가 참이 되기 전에는 잠겨 있다
  #showBomb(plan, reach) {
    const { bomb } = this.#at;
    const ready = plan.can('bomb');
    const effect = plan.match.triangle ? '우리 탑 주위에 들어온 두 진영의 적을 모두 쓰러뜨립니다. 한 판에 한 번만 쓸 수 있습니다. (B)' : '전장의 가운데에서 우리 쪽 끝까지 들어온 적을 모두 쓰러뜨립니다. 한 판에 한 번만 쓸 수 있습니다. (B)';
    let [text, title, state] = ['잠김', `${BOMB_OPENS} 쓸 수 있습니다. ${effect}`, `${BOMB_OPENS} 쓸 수 있습니다`];
    const teammate = plan.match.coopSeat === 1 && plan.match.coopAlive[0];
    if (plan.bombed) [text, title, state] = ['씀', '폭탄을 이미 썼습니다.', '이미 썼습니다'];
    else if (teammate) [text, title, state] = ['방장', '협동전에서는 방장이 팀 폭탄을 사용합니다.', '방장만 사용할 수 있습니다'];
    else if (ready) [text, title, state] = [`${reach}명`, effect, `지금 쓰면 적 ${reach}명이 쓰러집니다`];
    const status = (plan.match.triangle ? '3' : '2') + text;
    if (bomb.dataset.state === status) return;
    bomb.dataset.state = status;
    bomb.lastElementChild.textContent = text;
    bomb.disabled = plan.bombed || teammate;
    bomb.classList.toggle('idle', !ready || !reach);
    bomb.title = title;
    bomb.setAttribute('aria-label', `폭탄, ${state}`);
  }

  // 전장에서 일어난 일 가운데 폭탄과 골드 상자를 소식으로 모은다. 틱마다 부른다
  hear({ battle }, side) {
    const events = battle.events ?? [];
    for (const event of events) {
      const ours = event.side === side;
      const tone = ours ? 'good' : 'bad';
      if (event.kind === 'chest') {
        this.#tell(tone, ours ? `골드 상자를 열어 ${CHEST_GOLD}골드를 얻었습니다.` : '상대가 골드 상자를 가져갔습니다.');
      } else if (event.kind === 'bomb') {
        const count = events.filter(e => e.bombed === event.side && (ours || e.side === side)).length;
        this.#tell(tone, ours ? `폭탄으로 적 ${count}명을 쓰러뜨렸습니다.` : `상대의 폭탄에 우리 유닛 ${count}명이 쓰러졌습니다.`);
      }
    }
  }

  // 새로 무너진 성벽 토막, 쓸 수 있게 된 폭탄, 새로 나타난 골드 상자, 우리 탑의 위험, 탑이 저절로 무너지는 때를
  // 소식으로 모은다. 처음 보는 판이면(이어하기) 그 전에 있던 일은 알리지 않는다
  #follow(match, side) {
    const stands = match.sides.map(({ walls }) => walls.map((hp) => hp > 0));
    const armed = [0, 1].map((owner) => match.canBomb(owner));
    const late = match.tick >= CRUMBLE_FROM ? 2 : match.tick >= CRUMBLE_FROM - CRUMBLE_NOTICE ? 1 : 0; // 1은 곧 무너진다, 2는 무너진다
    const before = this.#seen;
    const { chest } = match;
    const me = match.sides[side];
    const weak = me.walls.findIndex((hp) => hp > 0 && hp < WALL_HP / 3); // 무너지기 직전인 우리 성벽
    const hurt = late === 2 ? 0 : TOWER_ALARMS.filter((part) => me.hp < part * TOWER_HP).length; // 저절로 무너질 때는 이것으로 알리지 않는다
    const same = before?.match === match;
    const warned = (same && before.warned) || weak >= 0;
    const taught = (same && before.taught) || chest >= 0; // 골드 상자를 여는 방법을 알려 주었는지
    const allyHere=match.coopAlive?.[1-match.coopSeat];
    this.#seen = { match, stands, armed, late, chest, warned, taught, hurt, allyHere };
    if (!same) {
      this.#news = [];
      return;
    }
    if (before.allyHere && !allyHere) {
      const lead=match.coopSeat===1 && !me.bombed;
      this.#tell('warn',lead ? '친구의 기지는 AI가 맡았습니다. 이제 팀 폭탄을 사용할 수 있습니다.' : '친구의 기지는 AI가 맡았습니다. 전투를 계속하세요.');
    }
    stands.forEach((pieces, owner) => pieces.forEach((standing, row) => {
      if (standing || !before.stands[owner][row]) return;
      const [tone, whose] = owner === side ? ['bad', '우리'] : ['good', '상대'];
      this.#tell(tone, `${LANE_NAMES[row]}의 ${whose} 성벽이 무너졌습니다.`);
    }));
    // 성벽은 잇달아 약해지므로 처음 한 번만 알린다. 길마다 알리면 붉은 글이 끊이지 않는다
    if (warned && !before.warned) this.#tell('bad', () => me.walls[weak] > 0 && `${LANE_NAMES[weak]}의 우리 성벽이 곧 무너집니다.`);
    if (armed[side] && !before.armed[side]) {
      this.#tell('good', () => match.canBomb(side) && (match.triangle ? '폭탄을 쓸 수 있습니다. B를 누르면 우리 탑 주변의 적이 모두 쓰러집니다.' : '이제 폭탄을 쓸 수 있습니다. B를 누르면 가운데를 넘어온 적이 모두 쓰러집니다. 한 판에 한 번뿐입니다.'));
    }
    if (armed[1 - side] && !before.armed[1 - side]) {
      this.#tell('warn', () => match.canBomb(1 - side) && '상대도 폭탄을 쓸 수 있습니다. 적진에 들어간 우리 유닛이 모두 쓰러질 수 있습니다.');
    }
    if (chest >= 0 && before.chest < 0) {
      // 유닛이 가운데에 닿는 데 11~19초가 걸려서, 자물쇠가 풀리기 전에 닿는 것은 대개 바로 다음에 나오는 유닛뿐이다
      const rule = before.taught ? '' : ` ${CHEST_WAIT / TICK_RATE}초 뒤 더 가까운 쪽이 가져갑니다.`;
      this.#tell('warn', () => match.chest === chest
        && (match.triangle ? `중앙 광장에 골드 상자(${CHEST_GOLD}골드)가 나타났습니다.${rule}` : `${LANE_NAMES[chest]}에 골드 상자(${CHEST_GOLD}골드)가 나타났습니다.${rule} 다음 유닛이 나오기 전에 센 건물을 그 줄로 옮기세요.`));
    }
    if (hurt > before.hurt) {
      const over = '상대가 우리 탑을 때리고 있습니다.';
      const bomb = armed[side] && (match.frontReach?.(side, -WALL) ?? match.battle.reach(side, -WALL)) >= BOMB_ADVICE ? ' B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다.' : '';
      this.#alarm(`${[over, '우리 탑이 절반밖에 남지 않았습니다.', '우리 탑이 곧 무너집니다.'][hurt - 1]}${bomb}`);
    }
    if (late > before.late) {
      const text = late === 1
        ? `${CRUMBLE_NOTICE / TICK_RATE / 60}분 뒤부터 수호자가 쓰러진 탑이 조금씩 무너집니다.`
        : `${CRUMBLE_FROM / TICK_RATE / 60}분이 지나 수호자가 쓰러진 탑이 조금씩 무너집니다.`;
      this.#tell('warn', text);
    }
  }

  // 소식을 줄 세운다. 나쁜 소식은 기다리고 있는 다른 소식보다 먼저 띄운다.
  // 기다리는 동안 사실이 아니게 될 수 있는 글은 함수로 적는다. 띄워 두는 동안 줄곧 다시 묻고, 거짓이면 거둔다
  #tell(tone, text) {
    const late = tone === 'bad' ? this.#news.findIndex((news) => news.since === undefined && news.tone !== 'bad') : -1;
    this.#news.splice(late < 0 ? this.#news.length : late, 0, { tone, text });
  }

  // 가장 급한 소식. 밀려 있는 것보다 먼저 띄우고, 보이던 소식은 나중에 다시 나오지 않게 버린다
  #alarm(text) {
    if (this.#news[0]?.since !== undefined) this.#news.shift();
    this.#news.unshift({ tone: 'bad', text });
  }

  // 지금 띄울 소식. 없으면 undefined. 글이 길수록 오래 띄우고, 밀려 있으면 빨리 넘긴다
  #headline() {
    while (this.#news.length) {
      const [first] = this.#news;
      const text = typeof first.text === 'function' ? first.text() : first.text;
      first.since ??= this.#clock;
      const time = text ? readingTime(text) / (this.#news.length > 1 ? 2 : 1) : -1;
      if (this.#clock - first.since <= time) return { tone: first.tone, text };
      this.#news.shift();
    }
    return undefined;
  }

  #showTier(camera, plan) {
    const { tierGate: button, tierLabel } = this.#at;
    const tier = plan.soon.tier;
    const cost = TIER_COST[tier];
    const foot = camera.toScreen(-HALL_X, YARD_Z + 4.7, BASE_HEIGHT);
    const roof = camera.toScreen(-HALL_X, YARD_Z - 2.8, BASE_HEIGHT + 4.9 + tier * 1.1);
    const top = Math.max(camera.top, roof.y);
    const bottom = Math.min(camera.height - camera.bottom, foot.y + 7);
    button.hidden = foot.x < 0 || foot.x > camera.width || bottom < top + 22;
    if (button.hidden) return;
    const label = cost ? (tier + 1) + ' → ' + (tier + 2) + '티어 · ' + cost + '골드' : '4티어 · 최고 단계';
    const tip = cost ? BUILD_COST[tier + 1] + '골드 유닛 구매 해금' : '모든 유닛을 구매할 수 있습니다.';
    this.#put(tierLabel, label);
    if (button.title !== tip) {
      button.title = tip;
      button.setAttribute('aria-label', '티어 전당 ' + label + ' · ' + tip);
      button.disabled = !cost;
    }
    const ready = String(plan.can('tier'));
    if (button.dataset.ready !== ready) button.dataset.ready = ready;
    const margin = camera.width < 975 ? 57 : 86;
    button.style.left = Math.max(margin, Math.min(camera.width - margin, foot.x)) + 'px';
    button.style.top = top + 'px';
    button.style.height = (bottom - top) + 'px';
    button.style.width = Math.max(44, 2 * (camera.toScreen(-HALL_X + 4, YARD_Z + 4.7, BASE_HEIGHT).x - foot.x)) + 'px';
  }

  // 내 종족의 건물을 카드에 적는다. 그림은 update에서 하나씩 그린다
  #deal(race) {
    this.#dealt = race;
    const kinds = RACES[race].kinds.flat();
    this.#cards.forEach((card, i) => {
      const unit = UNITS[kinds[i]];
      card.hidden = !unit;
      if (!unit) return;
      const [image, name, price] = card.children;
      Object.assign(card.dataset, { kind: kinds[i], level: unit.level, state: '' });
      card.classList.toggle('assassin', !!unit.assassin);
      card.classList.toggle('caster', !!unit.caster);
      card.classList.toggle('detector', !!unit.detection);
      card.classList.toggle('airWing', !!unit.airWing);
      card.dataset.special = unit.detection ? '탐지' : unit.airOnly ? '대공' : unit.airWing ? '겸용' : '';
      image.removeAttribute('src');
      image.style.background = cssColor(paperFor(kinds[i]));
      price.dataset.level = unit.level;
      price.innerHTML = `<small>${unit.caster ? '광역' : unit.assassin ? '암살' : card.dataset.special || roleLabel(unit)}</small><i class="coin"></i>${BUILD_COST[unit.level]}`;
      name.textContent = unit.name;
      card.querySelector('.footprint').textContent = footprintText(kinds[i]);
      card.dataset.span = unit.footprint;
      const amount = document.createElement('span');
      amount.textContent = ' ×' + unit.squadSize;
      name.append(amount);
    });
  }

  // poor: 골드가 모자라는지, copies: 기지에 서 있는 같은 건물의 수, picked: 지으려고 골랐는지
  #showCard(card, poor, copies, picked, tier) {
    const needs = requiredTier(Number(card.dataset.kind));
    const locked = needs > tier;
    const state = [poor, copies, picked, locked].join();
    if (card.dataset.state === state) return;
    card.dataset.state = state;
    card.dataset.copies = copies;
    card.classList.toggle('poor', poor && !locked);
    if (locked) card.dataset.lock = (needs + 1) + '티어';
    else delete card.dataset.lock;
    card.setAttribute('aria-disabled', locked);
    card.title = locked ? (needs + 1) + '티어 필요 · 광산 왼쪽 전당에서 승급 (T)' : '';
    card.setAttribute('aria-pressed', picked);
    const unit = UNITS[card.dataset.kind];
    if (!unit) return;
    const parts = [unit.building, unit.name, LEVEL_NAMES[unit.level], unit.squadSize + '명 출전', `${BUILD_COST[unit.level]}골드`];
    parts.push(roleLabel(unit), footprintText(Number(card.dataset.kind)) + ' 배치', matchupLabel(unit));
    if (unit.basicShooter) parts.push(basicShooterNote);
    if (unit.rangedReduction) parts.push(`원거리 유닛에게 받는 피해 ${Math.round(unit.rangedReduction * 100)}% 감소`);
    if (WEAPON_HINTS[unit.model]) parts.push(weaponHint(unit));
    if (unit.trait) parts.push(unit.trait.name, unit.trait.text);
    if (unit.detection) parts.push('은신 탐지', detectionNote(unit));
    if (unit.flying) parts.push(unit.landing ? '비행 후 착지' : '비행 유닛');
    if (copies) parts.push(`기지에 ${copies}채`);
    if (locked) parts.push(card.title);
    else if (poor) parts.push('골드가 모자랍니다');
    card.setAttribute('aria-label', parts.join(', '));
  }

  // 가리키는 카드나 고른 내 건물의 정보
  #showInfo(match, side, plan, ui) {
    const at = this.#at;
    const card = this.#peep ? Number(this.#peep.dataset.kind) : ui.proven ? null : ui.placing;
    const cell = card !== null ? -1 : ui.selected;
    const { race, cells, upgrades } = match.sides[side];
    const building = cells[cell]; // 카드를 보고 있으면 없다
    const placed = Boolean(building);
    const kind = card ?? building?.kind;
    at.info.hidden = kind === undefined;
    const own = placed && kind !== MINE && ui.lifted < 0;
    at.sellBuilding.hidden = !own;
    at.sellBuilding.disabled = !own || !plan.can('sell', cell);
    if (kind === undefined) return;

    const links = placed && kind !== MINE && RACES[race].links ? match.neighbors(side, cell) : 0;
    const note = placed && kind !== MINE ? LANE_NAMES[buildingLane(cell, kind)] + '로 나옵니다' : '';
    const power = placed ? match.power(side, cell) : { ...PLAIN, ...RACES[race].bonus };
    const key = [kind, placed, own, note, links, power.tide, upgrades].join();
    if (key === this.#infoKey) return;
    this.#infoKey = key;

    this.#paintKind(at.infoImage, kind);
    at.infoNote.textContent = own ? '' : note;
    const unit = UNITS[kind];
    if (own) {
      const gold = sellValue(kind);
      at.sellPrice.textContent = `판매 +${gold}G`;
      at.sellBuilding.setAttribute('aria-label', `${unit.building} 판매, ${gold}골드 환급, 단축키 X 또는 Delete`);
    }
    const [atk, hp] = UPGRADES.map((_, i) => match.upgraded(side, i)); // 업그레이드는 모든 유닛에 듣는다
    let more = '';
    if (links) more = `연결 ${links}채: 체력·공격력 +${Math.round(links * LINK_BONUS * 100)}%`;
    at.infoName.textContent = unit.name;
    at.infoLevel.dataset.level = unit.level;
    at.infoLevel.textContent = LEVEL_NAMES[unit.level] + ' · ' + footprintText(kind);
    at.infoElement.textContent = roleLabel(unit);
    at.infoFrom.innerHTML = `${unit.building} · ${power.tide ? '<b>밀물</b> · ' : ''}${unit.landing ? '<b>비행 후 착지</b>' : unit.flying ? '<b>비행 유닛</b>' : '한 번에'} ${unit.squadSize}명`;
    if (own) at.infoFrom.append(' · ' + LANE_NAMES[buildingLane(cell, kind)]);
    const trait = unit.trait;
    const hint = weaponHint(unit);
    const penalty = unit.basicShooter ? basicShooterNote + ' · ' : '';
    const details = trait ? `<strong>${trait.name}</strong> ${trait.text}` : hint;
    at.infoHint.innerHTML = matchupLine(unit) + penalty + (unit.detection ? `<strong>은신 탐지</strong> 반경 ${unit.detection} · ` : '') + details;
    at.infoHint.title = matchupLabel(unit) + ' ' + penalty + detectionNote(unit) + '\n' + (trait ? `${trait.name} · ${trait.text} ${hint}` : hint);
    at.infoHint.scrollTop = 0;
    at.infoPower.textContent = more;
    at.infoStats.innerHTML = this.#stats(unit, { hp: power.hp * hp, atk: power.atk * atk });
  }

  // 지금 하면 좋은 일 한 줄. refused면 방금 카드를 짓지 못했으므로 그 까닭이 먼저다.
  #advice(match, side, plan, ui, refused) {
    const me = match.sides[side];
    const army = me.cells.filter((b) => b && b.kind !== MINE);
    const free = CELLS - army.reduce((total, b) => total + spanOf(b.kind) ** 2, 0);
    const empty = ui.placing === null; // 지으려고 든 것이 없는지
    const upgrade = this.#sandbox ? '' : this.#upgradeAdvice(plan, army.reduce((sum, { kind }) => sum + priceOf(kind), 0));
    const urgent = upgrade !== ''; // 그러면 카드를 들고 있어도 그것부터 알려 준다
    const early = match.tick < HIRE_UNTIL; // 광산과 광부를 권할 때인지
    if (match.winner >= 0) return '';
    if (ui.lifted >= 0) {
      return '초록색 자리에 놓으세요. 두 건물이 모두 들어가면 자리를 맞바꿉니다.';
    }
    if (!refused && plan.can('bomb') && (match.frontReach?.(side, -WALL) ?? match.battle.reach(side, -WALL)) >= BOMB_ADVICE) {
      return '적이 성벽을 넘어 몰려옵니다. B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다. 한 판에 한 번뿐입니다.';
    }
    if (!empty) {
      const short = priceOf(ui.placing) - plan.gold;
      if (free < spanOf(ui.placing) ** 2) return `${footprintText(ui.placing)} 공간이 부족합니다. 건물을 옮기거나 판매하세요.`;
      if (short > 0 && (refused || !urgent)) {
        // 전설 카드를 든 채 골드가 모일 때까지 기다리면 그사이에 성벽이 뚫린다. 다음에 버는 골드로 살 수 있을 때만 기다리라고 한다
        const soon = short <= BASE_INCOME;
        return `골드가 ${this.#comma.format(short)} 모자랍니다. ${soon ? '카드를 고른 채로 기다려도 됩니다.' : '그동안 싼 건물부터 지으세요.'}`;
      }
      if (!urgent && spanOf(ui.placing) > 1 && !refused) return `${footprintText(ui.placing)} 빈자리를 고르세요. 두 행이 한 길이며 밝게 표시된 길로 출전합니다.`;
      if (!urgent && army.length < 3) {
        return [
          '내 기지의 빈칸을 누르면 지어집니다. 이어서 여러 채를 지을 수 있습니다.',
          '두 행씩 한 길로 출전합니다. 성문을 나서면 다른 길의 적과도 싸웁니다.',
          '오른쪽에 가까운 칸의 유닛이 먼저 나가 앞장섭니다.',
        ][army.length];
      }
    }
    if (this.#sandbox) {
      if (!empty) return '';
      return plan.can('tier') ? '골드가 무제한입니다. T를 눌러 다음 티어를 열 수 있습니다.' : '모든 티어가 열렸습니다. 원하는 유닛을 배치해 보세요.';
    }
    if (early && army.length >= 3 && plan.soon.workers.length < 4 && plan.can('hire')) {
      return 'E로 광부를 고용하면 7초마다 광산 수입이 늘어납니다.';
    }
    if (empty && army.length >= 3 && plan.can('tier')) {
      return '광산 왼쪽 전당에서 승급하면 ' + BUILD_COST[plan.soon.tier + 1] + '골드 유닛을 살 수 있습니다. (T)';
    }
    if (upgrade) return upgrade;
    const held = empty ? 0 : priceOf(ui.placing);
    if (me.built && plan.gold >= SPARE_GOLD && free > 0 && BUILD_COST.some((cost, level) => level <= plan.soon.tier && cost > held && cost <= plan.gold)) {
      return '골드가 쌓여 있습니다. 더 비싼 건물을 지으면 강한 유닛이 나옵니다.';
    }
    if (!empty) return '';
    if (!me.built) return `위에서 카드를 고르세요. 20골드 원거리 딜러는 ${BASIC_SHOOTER_COUNT}명, 나머지 1티어는 ${UNITS_PER_BUILDING[0]}명이 출전합니다.`;
    if (army.length < 3 && plan.gold >= BUILD_COST[0]) {
      const period = match.rosters ? match.rosters[0].length * match.turnTicks : SPAWN_EVERY;
      return `건물을 더 지으세요. ${period / TICK_RATE}초마다 오른쪽 앞열부터 차례로 출전합니다.`;
    }
    if (!ui.looked && match.tick < LOOK_UNTIL) return '스페이스바를 누르면 전투 화면으로 전환합니다.';
    return '';
  }

  // 업그레이드를 권하는 글. 아직 이르면 빈 글이다. worth는 내 건물에 쓴 골드.
  // 골드가 생기는 대로 건물을 짓는 사람은 업그레이드할 골드가 모이는 때가 없으므로, 모자라도 모으라고 권한다
  #upgradeAdvice({ upgrades, gold }, worth) {
    const least = Math.min(...upgrades);
    const cost = UPGRADE_COST[least]; // 덜 올린 것의 다음 단계. 모두 끝까지 올렸으면 없다
    if (cost === undefined || cost > worth * UPGRADE_SHARE) return '';
    const keys = Object.values(ARM_KEYS);
    const which = UPGRADES.map((name, i) => `${keys[i]}로 ${name}`).filter((_, i) => upgrades[i] === least).join('이나 ');
    return `군대가 커져서 업그레이드할 때가 되었습니다. ${gold < cost ? `${cost}골드를 모아 ` : ''}${which}을 올리면 모든 유닛이 강해집니다.${gold < cost ? '' : ` ${cost}골드입니다.`}`;
  }
}
