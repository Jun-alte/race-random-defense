// 글자와 버튼. 판의 상태를 읽어서 보여 주기만 하고, 누른 것은 actions로 알린다.

import { PLAIN } from '../rules/battle.js';
import { BOT_LEVELS } from '../rules/bot.js';
import {
  BUILD_COST, CHEST_GOLD, CHEST_WAIT, COLS, CRUMBLE_FROM, ELEMENTS, FIRST_SPAWN, LEVEL_NAMES, LINK_BONUS, MINE, MINERS_PER_MINE,
  MINER_COST, MINER_PERIOD, MINE_COST, RACES, ROWS, SPAWN_EVERY, SPAWN_INCOME, TICK_RATE, TOWER_HP, UNITS, UNITS_PER_BUILDING,
  UPGRADES, UPGRADE_COST, UPGRADE_POWER, WALL, WALL_HP,
} from '../rules/data.js';
import { FieldMap } from './map.js';
import { Report, clockText } from './report.js';

// 건물 카드를 고르는 키. 자판의 자리(code)와 카드에 적는 글자다
export const CARD_KEYS = {
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6',
  Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0', Minus: '-', Equal: '=',
};

// 업그레이드의 자판 자리와 글자. UPGRADES의 차례대로다
export const ARM_KEYS = { KeyQ: 'Q', KeyW: 'W' };
const ARM_TEXTS = UPGRADE_POWER.map((power) => `+${Math.round((power - 1) * 100)}%`); // 단계마다의 효과

// 유닛 그림의 배경색. RACES에 적힌 차례대로 쓰고, 나는 유닛은 하늘색으로 알아보게 한다
const PAPERS = [[0.78, 0.74, 0.85], [0.76, 0.82, 0.83], [0.86, 0.8, 0.7], [0.76, 0.85, 0.76]];
const MINE_PAPER = [0.83, 0.8, 0.72];
const SKY_PAPER = [0.58, 0.8, 0.97];
const paperOf = (race) => PAPERS[Object.keys(RACES).indexOf(race) % PAPERS.length] ?? MINE_PAPER;
const paperFor = (kind) => (UNITS[kind]?.flying ? SKY_PAPER : paperOf(UNITS[kind]?.race)); // 광산은 종족이 없다
const cssColor = (color) => `rgb(${color.map((c) => Math.round(c * 255)).join(' ')})`;

const priceOf = (kind) => (kind === MINE ? MINE_COST : BUILD_COST[UNITS[kind].level]);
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
const MENU_STARS = ['vampire', 'knight', 'tesla', 'titan', 'mage', 'paladin', 'crystal', 'ancient'];

// 종족을 처음 할 때 고유 규칙 아래에 덧붙이는 도움말. 이름은 RACES에서 그 규칙을 켜는 값이다
const RULE_ADVICE = {
  raises: '적을 많이 쓰러뜨릴수록 우리 편이 늘어납니다.',
  links: '건물을 흩어 놓지 말고 위아래나 양옆으로 붙여 놓으세요.',
  pays: '유닛을 많이 살려 둘수록 골드가 빨리 모입니다.',
  gems: '합칠 건물을 누르면 새 건물에 남을 속성이 합치기 버튼에 미리 보입니다.',
};
const BOMB_OPENS = '우리 성벽이 뚫리거나 탑의 체력이 절반 아래로 내려가면';
// 도감의 규칙 칸. [제목, 자판, 그림에 세울 모델, 글]
const RULE_NOTES = [
  ['건물과 길', '', ['militia', 'bowman'], `건물마다 ${SPAWN_EVERY / TICK_RATE}초에 한 번 유닛이 나와 건물이 있는 줄의 길로 들어서고, 나아가면서 한산한 쪽으로 퍼집니다. 가운데 쪽 칸의 유닛이 앞장섭니다. 건물은 언제든 끌어서 옮길 수 있습니다.`],
  ['합치기', 'E', ['skeleton', 'skeleton', 'skeleton'], '같은 건물 3채를 합치면 한 레벨 높은 건물 하나가 됩니다. 어떤 건물이 나올지는 무작위입니다.'],
  ['광산', 'M', ['mine'], `유닛 대신 골드가 나옵니다. 광부를 ${MINERS_PER_MINE}명까지 고용할 수 있고, 한 명이 ${MINER_PERIOD / TICK_RATE}초마다 골드 1을 캡니다.`],
  ['업그레이드', 'Q W', ['paladin'], `모든 유닛의 공격력과 체력을 ${UPGRADE_COST.length}단계까지 올립니다. 이미 전장에 나간 유닛도 바로 강해집니다.`],
  ['폭탄', 'B', ['bomb'], `${BOMB_OPENS} 한 번 쓸 수 있습니다. 전장의 가운데부터 우리 쪽 끝까지 들어온 적이 모두 쓰러집니다.`],
  ['골드 상자', '', ['chest'], `전장 한가운데에 나타나 ${CHEST_WAIT / TICK_RATE}초 뒤에 열립니다. 그때 가장 가까이 있는 쪽이 ${CHEST_GOLD}골드를 얻습니다. 센 건물을 그 줄로 옮기면 차지하기 쉽습니다.`],
  ['성벽과 탑', '', ['tower-kingdom-0'], `탑이 먼저 무너지는 쪽이 집니다. 성벽은 길마다 따로 무너지고, 비행 유닛은 성벽을 넘어가는 대신 탑에 피해를 덜 줍니다. ${CRUMBLE_FROM / TICK_RATE / 60}분이 지나면 양쪽 탑이 저절로 조금씩 무너집니다.`],
  ['전장 보기', 'A S D', ['banner'], '전장은 화면보다 넓고, 화면은 싸움을 따라갑니다. 전장을 끌거나 A와 D를 누르거나 아래의 작은 지도를 누르면 다른 곳을 봅니다. S를 누르면 싸움으로 돌아갑니다. 마우스 휠로 확대합니다.'],
  ['조작', '', ['minerKing'], '건물은 숫자 키로도 고릅니다. 고른 것은 오른쪽 버튼이나 Esc로 내려놓고, 고른 것이 없을 때 Esc를 누르면 멈춥니다.'],
];
const LESSON_UNTIL = FIRST_SPAWN + 5 * TICK_RATE; // 유닛이 싸우는 자리까지 오기 전에 규칙 안내를 치운다
const LOOK_UNTIL = 120 * TICK_RATE; // 전장을 좌우로 옮겨 볼 수 있다고 알려 주는 동안
const PEEK_UNTIL = 180 * TICK_RATE; // 상대 건물을 눌러 볼 수 있다고 알려 주는 동안
const HIRE_UNTIL = 180 * TICK_RATE; // 이보다 늦게 고용한 광부는 판이 끝나기 전에 제값을 다 벌기 어렵다
const HIRE_BACK = (MINER_COST * MINER_PERIOD) / TICK_RATE; // 광부 한 명이 제값을 버는 데 걸리는 시간 (초)
const TOWER_ALARMS = [0.99, 0.5, 0.25]; // 우리 탑의 체력이 이 아래로 내려갈 때마다 알린다
const BOMB_ADVICE = 25; // 우리 성벽을 넘어온 적이 이만큼이면 폭탄을 권한다
const CRUMBLE_NOTICE = 60 * TICK_RATE; // 탑이 저절로 무너지기 시작하는 것을 이만큼 앞서 알린다
const UPGRADE_SHARE = 0.08; // 업그레이드의 값이 건물에 쓴 골드의 이만큼 아래면 권한다. 이보다 이르면 건물을 짓는 편이 낫다 (bot.js의 arms)
const SPARE_GOLD = 2 * BUILD_COST[1]; // 이만큼 쌓였으면 더 비싼 건물을 지으라고 한다. 싼 건물만 짓는 사람은 다 쓰지 못하고 진다
const OFF_SCREEN = 8; // 싸움이 화면의 좌우 끝에서 이만큼 안쪽에 있어도 화면 밖으로 친다
const LANE_NAMES = ['맨 위', '위쪽', '가운데', '아래쪽', '맨 아래'].map((name) => `${name} 길`); // 0번 줄부터

// 건물이 유닛에게 더해 주는 힘. match.power가 준 것이나 ELEMENTS의 한 줄을 넘긴다
const powerText = ({ hp, atk, haste, chill }) => {
  const gain = (name, value) => (value > 1 ? `${name} +${Math.round((value - 1) * 100)}%` : '');
  const same = hp === atk; // 둘이 같으면 한데 적는다
  const parts = [same ? '' : gain('체력', hp), gain(same ? '체력·공격력' : '공격력', atk), gain('빠르기', haste), chill ? '적을 느리게' : ''];
  return parts.filter(Boolean).join(' · ');
};

// 정령족의 속성 표시. bits는 ELEMENTS의 bit를 더한 값이고, 색은 index.html의 [data-gem]이 정한다.
// detailed면 속성마다 효과도 적는다.
const EVERY_GEM = Object.values(ELEMENTS).reduce((sum, { bit }) => sum | bit, 0);
const gemList = (bits, detailed = false) => Object.entries(ELEMENTS)
  .filter(([, { bit }]) => bits & bit)
  .map(([key, { name, effect }]) => {
    const badge = `<i class="gem" data-gem="${key}" title="${effect}">${name}</i>`;
    return detailed ? `<span class="trait">${badge}<small>${effect}</small></span>` : badge;
  })
  .join('');
const elementBit = (unit) => ELEMENTS[unit.element]?.bit ?? 0;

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
    this.#report = new Report({ versus: at.versus, graph: at.graph, plot: at.plot, scale: at.plotScale, spot: at.plotSpot, lesson: at.resultLesson });

    this.#map = new FieldMap(at.map);
    at.map.addEventListener('pointerdown', actions.pressMap);

    const letters = Object.values(CARD_KEYS);
    const most = Math.max(...Object.values(RACES).map(({ kinds }) => kinds.flat().length));
    for (let i = 0; i < most; i++) {
      this.#cards.push(addButton(at.cards, 'card', `<img alt="" draggable="false"><b></b><em></em><i class="gem"></i><kbd>${letters[i] ?? ''}</kbd><span class="pips"><i></i><i></i><i></i></span>`));
    }
    at.mine.dataset.kind = MINE;
    at.mineCost.textContent = MINE_COST;
    for (const card of [...this.#cards, at.mine]) {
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
      [[at.infoAction], actions.useSelected],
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
      [[at.menuCodex, at.pauseCodex], actions.openCodex],
      [[at.menuRules, at.pauseRules], actions.openRules],
      [[at.sound], actions.toggleSound],
    ]) {
      for (const button of buttons) button.addEventListener('click', () => action());
    }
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
      const card = addButton(at.races, 'race', '<img alt=""><span><b><span></span><i></i></b><small></small><strong></strong></span>');
      card.dataset.race = race;
      const star = (rank) => rank.find((kind) => MENU_STARS.includes(UNITS[kind].model)) ?? rank[0];
      const lineup = [star(kinds[2]), kinds[0][0], star(kinds[3])].map((kind) => UNITS[kind].model); // 3레벨, 1레벨, 전설
      this.#paint(card.querySelector('img'), paperOf(race), renderer.portrait(lineup, 0, 640, many ? 250 : 360, paperOf(race)));
      card.querySelector('b span').textContent = name;
      card.querySelector('small').textContent = rule;
      const last = (name.charCodeAt(name.length - 1) - 0xac00) % 28; // 끝 글자의 받침. 0은 없음, 8은 ㄹ
      card.querySelector('strong').textContent = many ? '시작' : `${name}${last === 0 || last === 8 ? '로' : '으로'} 시작`;
      card.addEventListener('click', () => actions.start(race));

      const tab = addButton(at.codexTabs, '', name);
      tab.dataset.race = race;
      tab.addEventListener('click', () => this.#fillCodex(race));
    }
    addButton(at.codexTabs, '', '규칙').addEventListener('click', () => this.#fillRules());
    at.codex.addEventListener('click', (e) => {
      if (e.target === at.codex || e.target === at.codexClose) at.codex.close(); // 바깥의 어두운 곳을 눌러도 닫힌다
    });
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
    if (mode === 'over') this.#put(at.tip, ''); // 결과 창 뒤에 마지막 글이 남지 않게 한다
    // 창에 초점을 준다. 버튼에 주면 연타하던 키로 바로 눌릴 수 있다.
    ({ over: at.resultBox, pause: at.pauseBox, seek: at.seekBox })[mode]?.focus();
  }

  // 온라인에서는 속도를 바꾸거나 멈출 수 없고, 나갈 수만 있다
  setOnline(online) {
    document.body.toggleAttribute('data-online', online);
    this.#at.again.textContent = online ? '새 상대 찾기' : '다시 하기';
  }

  // 글자와 버튼이 화면 위아래를 가리는 높이. 숨은 것은 0이다.
  insets() {
    const { tray, status, menu } = this.#at;
    return { top: tray.offsetHeight, bottom: status.offsetHeight + menu.offsetHeight };
  }

  // 안내 글을 띄울 높이. 기지와 전장 사이의 절벽이라 어느 쪽도 가리지 않는다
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
    const { name, rule, gems } = RACES[race];
    at.lessonTitle.textContent = `${name}의 고유 규칙`;
    at.lessonRule.textContent = rule;
    at.lessonGems.innerHTML = gems ? gemList(EVERY_GEM, true) : '';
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
    if (saved) savedGame.textContent = `이어하기 (${RACES[saved.race].name}, ${clockText(saved.seconds)})`;
  }

  // 상대 고르개와 기다리는 화면
  // ready: 온라인을 쓸 수 있는지(undefined면 알아보는 중), linked: 지금 이어져 있는지
  // here: 이 페이지를 연 다른 창의 수, waiting: 그 가운데 상대를 기다리는 창의 수
  // records: 종족마다 고른 상대와의 전적. 붙은 적이 없으면 undefined
  showRivals({ chosen, ready, linked, here, waiting, records }) {
    const at = this.#at;
    for (const card of at.races.children) {
      const record = records[card.dataset.race];
      this.#put(card.querySelector('i'), record ? `${record.wins}승 ${record.losses}패` : '');
    }
    this.#rivals.forEach((label, i) => { label.firstElementChild.checked = i === chosen; });
    const online = this.#rivals.at(-1);
    online.firstElementChild.disabled = !ready;
    online.querySelector('small').textContent = waiting ? `${waiting}명 대기 중` : '';

    let note = '';
    if (ready === undefined) note = '온라인에 연결할 수 있는지 알아보는 중입니다.';
    else if (!ready) note = '온라인은 claude.ai 링크로 열었을 때만 됩니다.';
    else if (chosen === BOT_LEVELS.length) note = '이 링크를 함께 연 사람과 붙습니다. 혼자 시험하려면 창을 두 개 여세요.';
    this.#put(at.rivalNote, note);
    const company = here ? `나 말고 ${here}명이 이 페이지를 열어 두었습니다.` : '아직 나만 이 페이지를 열어 두었습니다.';
    this.#put(at.seekHere, linked ? company : '연결하는 중입니다.');
  }

  // rival: 난이도의 번호. 온라인이면 BOT_LEVELS에 없는 번호다, story: 판의 흐름(story.js)
  // record: 이 종족으로 이 난이도와 붙은 전적 { wins, losses, fastest 가장 빨리 이긴 틱 수, quickest 이번 판이 그 판인지 }. 온라인이면 null
  showResult({ ending, rival, match, me, story, record }) {
    const at = this.#at;
    at.result.dataset.ending = ending;
    [at.verdict.textContent, at.reason.textContent] = ENDINGS[ending];
    const notes = [`${BOT_LEVELS[rival]?.name ?? '온라인'} 상대`, clockText(match.tick / TICK_RATE)];
    if (record) notes.push(`${RACES[match.sides[me].race].name} ${record.wins}승 ${record.losses}패`);
    if (record?.quickest) notes.push('가장 빠른 승리');
    else if (record?.fastest && record.fastest !== match.tick) notes.push(`최단 ${clockText(record.fastest / TICK_RATE)}`);
    at.resultNote.textContent = notes.join(' · ');
    this.#report.show(match, story, me, ending === 'lose');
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
    const names = match.sides.map(({ race }) => RACES[race].name).join(' 대 ');
    put(at.meter, `${names} · 유닛 ${this.#comma.format(counts[0] + counts[1])}명 · ${fps}fps`);
    at.band.hidden = !stalled || mode !== 'play';
    this.#showWaiting(mode === 'play' ? waiting : []);
    if (mode !== 'play' && mode !== 'pause' && mode !== 'over') return;
    this.#showView(match, side, camera, fight, now, this.aiming && !plan.bombed);
    if (mode === 'over') return; // 결과 창 뒤에서는 지도만 다시 그린다. 창을 맞출 때마다 지워진다

    const me = match.sides[side];
    this.#showBase(me, '우리', at.homeRace, at.homeBar, at.homeHp, at.homeWalls);
    this.#showBase(match.sides[1 - side], '상대', at.foeRace, at.foeBar, at.foeHp, at.foeWalls);
    this.#showPerks(at.homePerks, me, match.canBomb(side));
    this.#showPerks(at.foePerks, match.sides[1 - side], match.canBomb(1 - side));
    const wait = match.spawnAt - match.tick;
    put(at.countdown, String(Math.ceil(wait / TICK_RATE)));
    this.#stretch(at.countBar, 1 - wait / SPAWN_EVERY);
    put(at.elapsed, clockText(match.tick / TICK_RATE));
    put(at.homeCrowd, this.#comma.format(counts[side]));
    put(at.foeCrowd, this.#comma.format(counts[1 - side]));
    put(at.speed, `${speed}배`);
    const sure = now < this.#sureUntil;
    put(at.leave, sure ? '정말 나가기' : '나가기');
    at.leave.dataset.sure = sure;

    put(at.gold, this.#comma.format(plan.gold));
    put(at.spawnIncome, `${SPAWN_EVERY / TICK_RATE}초마다 +${SPAWN_INCOME}`);
    const extra = match.income(side) - SPAWN_INCOME; // 왕국군이 살아 있는 유닛만큼 더 버는 몫
    put(at.payIncome, extra ? `+${extra}` : '');
    const miners = match.miners(side);
    put(at.mineIncome, miners ? `광부 ${miners}명 +${Math.round((miners * SPAWN_EVERY) / MINER_PERIOD)}` : '광부 없음'); // 위에 적힌 20초마다의 수입과 견줄 수 있게 한다

    if (this.#dealt !== me.race) this.#deal(me.race);
    const copies = new Map();
    for (const building of me.cells) if (building) copies.set(building.kind, (copies.get(building.kind) ?? 0) + 1);
    for (const card of [...this.#cards, at.mine]) {
      const kind = Number(card.dataset.kind);
      if (!card.hidden) this.#showCard(card, plan.gold < priceOf(kind), copies.get(kind) ?? 0, ui.placing === kind);
    }
    // 카드의 그림은 한 프레임에 하나씩 그린다. 한꺼번에 그리면 판이 시작할 때 화면이 끊긴다
    const blank = [...this.#cards, at.mine].find((card) => !card.hidden && !card.firstElementChild.hasAttribute('src'));
    if (blank) this.#paintKind(blank.firstElementChild, Number(blank.dataset.kind));

    this.#showArms(plan);
    const reach = plan.can('bomb') ? match.battle.reach(side) : 0; // 지금 폭탄을 쓰면 쓰러질 적의 수
    this.#showBomb(plan, reach);
    this.#showInfo(match, side, plan, ui);
    if (match.tick >= LESSON_UNTIL) at.lesson.hidden = true;
    this.#follow(match, side);
    if (match.winner >= 0) this.#news = [];
    const refused = (ui.placing !== null || !this.#refusedCard) && this.#clock < this.#refusedUntil;
    const news = refused || stalled ? undefined : this.#headline();
    const text = news?.text ?? ((refused && this.#refusal) || this.#advice(match, side, plan, ui, refused, camera.reach > 0));
    put(at.tip, stalled ? '' : text);
    const tone = refused ? 'bad' : news?.tone ?? '';
    if (at.tip.dataset.tone !== tone) at.tip.dataset.tone = tone;
  }

  // 작은 지도에 지금 보이는 곳을 그리고, 싸움이 화면 밖에 있으면 그쪽 끝에 단추를 띄운다
  #showView(match, side, camera, fight, now, aiming) {
    const { toFight } = this.#at;
    const view = camera.corners();
    this.#map.draw(match, side, view, now, aiming);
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
    for (const tab of at.codexTabs.children) tab.setAttribute('aria-pressed', tab.dataset.race === race);
    at.codexList.classList.toggle('rules', !race);
    at.codexList.replaceChildren(...pages);
    at.codexList.scrollTop = 0;
  }

  #fillRules() {
    const at = this.#at;
    at.codexRule.textContent = '';
    at.codexGems.innerHTML = '';
    this.#turnCodex(undefined, RULE_NOTES.map(([title, keys, models, text]) => {
      const note = document.createElement('article');
      note.innerHTML = `<img alt=""><div><h4>${title}${keys.split(' ').map((key) => key && `<kbd>${key}</kbd>`).join('')}</h4></div><p>${text}</p>`;
      this.#paintModels(note.firstElementChild, models, false, MINE_PAPER);
      return note;
    }));
  }

  #fillCodex(race) {
    const at = this.#at;
    const soars = RACES[race].kinds.flat().some((kind) => UNITS[kind].flying);
    at.codexRule.textContent = `${RACES[race].rule}${soars ? ' 비행 유닛은 성벽을 넘어가는 대신 탑에 피해를 덜 줍니다.' : ''}`;
    at.codexGems.innerHTML = RACES[race].gems ? gemList(EVERY_GEM, true) : '';
    this.#turnCodex(race, RACES[race].kinds.map((kinds, level) => {
      const rank = document.createElement('section');
      rank.innerHTML = `<h3><em data-level="${level}">${LEVEL_NAMES[level]}</em>한 번에 ${UNITS_PER_BUILDING[level]}명</h3>`;
      for (const kind of kinds) {
        const unit = UNITS[kind];
        const flies = unit.flying ? '<em class="flies">비행 유닛</em> ' : '';
        const entry = document.createElement('article');
        entry.innerHTML = `<img alt=""><div><h4>${unit.name}${gemList(elementBit(unit))}</h4><p>${unit.building} <span><i class="coin"></i>${BUILD_COST[level]}</span></p><dl>${this.#stats(unit)}</dl></div><p>${flies}${unit.hint}</p>`;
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
      this.#pictures.set(key, this.#renderer.portrait(models, theirs ? 1 : 0, 200, 200, paper));
    }
    this.#paint(img, paper, this.#pictures.get(key));
  }

  // 능력치. power는 건물과 업그레이드가 더해 주는 힘이다. 치료는 치료하는 유닛에게만 있다
  #stats(unit, power = PLAIN) {
    return [
      ['체력', Math.round(unit.hp * power.hp)],
      ['공격력', Math.round(unit.atk * power.atk)],
      ['방어력', Math.round(unit.armor)],
      ['사거리', unit.range > 1 ? unit.range : '근접'],
      ...(unit.heal ? [['치료', Math.round(unit.heal)]] : []),
    ].map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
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
  #showBase(base, whose, name, bar, hp, walls) {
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

  // 탑의 이름 옆에 올린 업그레이드와 쓸 수 있는 폭탄을 적는다. 상대가 무엇을 갖추었는지 보고 대비할 수 있게 양쪽 다 적는다
  #showPerks(perks, { upgrades }, armed) {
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
      button.title = `모든 유닛의 ${UPGRADES[i]}이 바로 오릅니다. 이미 전장에 나간 유닛도 함께 강해집니다.`;
    });
  }

  // 폭탄 단추. match.canBomb가 참이 되기 전에는 잠겨 있다
  #showBomb(plan, reach) {
    const { bomb } = this.#at;
    const ready = plan.can('bomb');
    const effect = '전장의 가운데에서 우리 쪽 끝까지 들어온 적을 모두 쓰러뜨립니다. 한 판에 한 번만 쓸 수 있습니다. (B)';
    let [text, title, state] = ['잠김', `${BOMB_OPENS} 쓸 수 있습니다. ${effect}`, `${BOMB_OPENS} 쓸 수 있습니다`];
    if (plan.bombed) [text, title, state] = ['씀', '폭탄을 이미 썼습니다.', '이미 썼습니다'];
    else if (ready) [text, title, state] = [`${reach}명`, effect, `지금 쓰면 적 ${reach}명이 쓰러집니다`];
    if (bomb.dataset.state === text) return;
    bomb.dataset.state = text;
    bomb.lastElementChild.textContent = text;
    bomb.disabled = plan.bombed;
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
        const count = events.filter(({ bombed }) => bombed === event.side).length;
        this.#tell(tone, ours ? `폭탄으로 적 ${count}명을 쓰러뜨렸습니다.` : `상대의 폭탄에 우리 유닛 ${count}명이 쓰러졌습니다. 이제 상대에게는 폭탄이 없습니다.`);
      }
    }
  }

  // 새로 무너진 성벽 토막, 쓸 수 있게 된 폭탄, 상대의 업그레이드와 전설 건물, 새로 나타난 골드 상자, 우리 탑의 위험, 탑이 저절로 무너지는 때를
  // 소식으로 모은다. 처음 보는 판이면(이어하기) 그 전에 있던 일은 알리지 않는다
  #follow(match, side) {
    const stands = match.sides.map(({ walls }) => walls.map((hp) => hp > 0));
    const armed = [0, 1].map((owner) => match.canBomb(owner));
    const late = match.tick >= CRUMBLE_FROM ? 2 : match.tick >= CRUMBLE_FROM - CRUMBLE_NOTICE ? 1 : 0; // 1은 곧 무너진다, 2는 무너진다
    const before = this.#seen;
    const { chest } = match;
    const [me, foe] = [match.sides[side], match.sides[1 - side]];
    const { upgrades } = foe;
    const weak = me.walls.findIndex((hp) => hp > 0 && hp < WALL_HP / 3); // 무너지기 직전인 우리 성벽
    const hurt = late === 2 ? 0 : TOWER_ALARMS.filter((part) => me.hp < part * TOWER_HP).length; // 저절로 무너질 때는 이것으로 알리지 않는다
    const legends = new Set(foe.cells.filter((b) => UNITS[b?.kind]?.level === LEVEL_NAMES.length - 1));
    const same = before?.match === match;
    const warned = (same && before.warned) || weak >= 0;
    const taught = (same && before.taught) || chest >= 0; // 골드 상자를 여는 방법을 알려 주었는지
    this.#seen = { match, stands, armed, late, chest, upgrades: [...upgrades], warned, taught, hurt, legends };
    if (!same) {
      this.#news = [];
      return;
    }
    stands.forEach((pieces, owner) => pieces.forEach((standing, row) => {
      if (standing || !before.stands[owner][row]) return;
      const [tone, whose] = owner === side ? ['bad', '우리'] : ['good', '상대'];
      this.#tell(tone, `${LANE_NAMES[row]}의 ${whose} 성벽이 무너졌습니다.`);
    }));
    // 성벽은 잇달아 약해지므로 처음 한 번만 알린다. 길마다 알리면 붉은 글이 끊이지 않는다
    if (warned && !before.warned) this.#tell('bad', () => me.walls[weak] > 0 && `${LANE_NAMES[weak]}의 우리 성벽이 곧 무너집니다.`);
    if (armed[side] && !before.armed[side]) {
      this.#tell('good', () => match.canBomb(side) && '이제 폭탄을 쓸 수 있습니다. B를 누르면 가운데를 넘어온 적이 모두 쓰러집니다. 한 판에 한 번뿐입니다.');
    }
    if (armed[1 - side] && !before.armed[1 - side]) {
      this.#tell('warn', () => match.canBomb(1 - side) && '이제 상대도 폭탄을 쓸 수 있습니다. 가운데를 넘어간 우리 유닛이 모두 쓰러질 수 있습니다.');
    }
    upgrades.forEach((level, i) => {
      if (level > before.upgrades[i]) this.#tell('warn', `상대가 ${UPGRADES[i]}을 ${level}단계로 올렸습니다.`);
    });
    for (const legend of legends) {
      if (before.legends.has(legend)) continue;
      const { name, building } = UNITS[legend.kind];
      const lane = () => LANE_NAMES[Math.floor(foe.cells.indexOf(legend) / COLS)]; // 그사이에 다른 줄로 옮길 수 있다
      this.#tell('warn', () => `상대의 전설 건물: ${building}. ${lane()}로 ${name} ${UNITS_PER_BUILDING[LEVEL_NAMES.length - 1]}명이 나옵니다.`);
    }
    if (chest >= 0 && before.chest < 0) {
      // 유닛이 가운데에 닿는 데 11~19초가 걸려서, 자물쇠가 풀리기 전에 닿는 것은 대개 바로 다음에 나오는 유닛뿐이다
      const rule = before.taught ? '' : ` ${CHEST_WAIT / TICK_RATE}초 뒤 더 가까운 쪽이 가져갑니다.`;
      this.#tell('warn', () => match.chest === chest
        && `${LANE_NAMES[chest]}에 골드 상자(${CHEST_GOLD}골드)가 나타났습니다.${rule} 다음 유닛이 나오기 전에 센 건물을 그 줄로 옮기세요.`);
    }
    if (hurt > before.hurt) {
      const over = stands[side].every(Boolean) ? '비행 유닛이 성벽을 넘어와 우리 탑을 때리고 있습니다.' : '상대가 우리 탑을 때리고 있습니다.';
      const bomb = armed[side] && match.battle.reach(side, -WALL) >= BOMB_ADVICE ? ' B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다.' : '';
      this.#alarm(`${[over, '우리 탑이 절반밖에 남지 않았습니다.', '우리 탑이 곧 무너집니다.'][hurt - 1]}${bomb}`);
    }
    if (late > before.late) {
      const text = late === 1
        ? `${CRUMBLE_NOTICE / TICK_RATE / 60}분 뒤부터 양쪽 탑이 저절로 조금씩 무너집니다. 탑의 체력이 적은 쪽이 집니다.`
        : `${CRUMBLE_FROM / TICK_RATE / 60}분이 지나 양쪽 탑이 조금씩 무너집니다.`;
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

  // 내 종족의 건물을 카드에 적는다. 그림은 update에서 하나씩 그린다
  #deal(race) {
    this.#dealt = race;
    const kinds = RACES[race].kinds.flat();
    this.#cards.forEach((card, i) => {
      const unit = UNITS[kinds[i]];
      card.hidden = !unit;
      if (!unit) return;
      const [image, name, price, gem] = card.children;
      Object.assign(card.dataset, { kind: kinds[i], level: unit.level, state: '' });
      image.removeAttribute('src');
      image.style.background = cssColor(paperFor(kinds[i]));
      name.textContent = unit.name;
      price.dataset.level = unit.level;
      price.innerHTML = `<small>${LEVEL_NAMES[unit.level]}</small><i class="coin"></i>${BUILD_COST[unit.level]}`;
      gem.hidden = !unit.element;
      if (unit.element) gem.dataset.gem = unit.element;
    });
  }

  // poor: 골드가 모자라는지, copies: 기지에 서 있는 같은 건물의 수, picked: 지으려고 골랐는지
  #showCard(card, poor, copies, picked) {
    const state = [poor, copies, picked].join();
    if (card.dataset.state === state) return;
    card.dataset.state = state;
    card.dataset.copies = Math.min(3, copies);
    card.classList.toggle('poor', poor);
    card.setAttribute('aria-pressed', picked);
    const unit = UNITS[card.dataset.kind];
    if (!unit) return; // 광산은 적힌 글자를 그대로 읽으면 된다
    const parts = [unit.building, unit.name, LEVEL_NAMES[unit.level], `${BUILD_COST[unit.level]}골드`];
    if (unit.element) parts.push(`${ELEMENTS[unit.element].name} 속성`);
    if (unit.flying) parts.push('비행 유닛');
    if (copies) parts.push(`기지에 ${copies}채`);
    if (poor) parts.push('골드가 모자랍니다');
    card.setAttribute('aria-label', parts.join(', '));
  }

  // 가리키는 카드, 지으려고 고른 건물, 고른 내 건물, 보고 있는 상대 건물 가운데 하나의 정보
  #showInfo(match, side, plan, ui) {
    const at = this.#at;
    const card = this.#peep ? Number(this.#peep.dataset.kind) : ui.proven ? null : ui.placing;
    const theirs = card === null && ui.foe >= 0;
    const owner = theirs ? 1 - side : side;
    const cell = card !== null ? -1 : theirs ? ui.foe : ui.selected;
    const { race, cells } = match.sides[owner];
    const building = cells[cell]; // 카드를 보고 있으면 없다
    const placed = Boolean(building);
    const kind = card ?? building?.kind;
    at.info.hidden = kind === undefined;
    if (kind === undefined) return;

    const links = placed && kind !== MINE && RACES[race].links ? match.neighbors(owner, cell) : 0;
    const gems = placed ? building.gems : 0; // 합성 재료에서 물려받은 속성
    const miners = placed ? building.miners : 0;
    const mergeable = placed && !theirs && plan.can('merge', cell);
    const kept = mergeable ? match.materials(side, cell).gems : 0; // 여기서 합치면 새 건물에 남을 속성
    const hireable = placed && !theirs && plan.can('hire', cell);
    // 합치려면 몇 채가 더 있어야 하는지. 상대의 건물과 더 합칠 수 없는 건물에는 적지 않는다
    const gathers = kind !== MINE && !theirs && UNITS[kind].level < LEVEL_NAMES.length - 1;
    const gathered = gathers ? `같은 건물 ${Math.min(3, match.copies(side, kind))}/3채` : '';
    const note = theirs && kind !== MINE ? `${LANE_NAMES[Math.floor(cell / COLS)]}로 나옵니다` : placed ? '' : gathered;
    const { upgrades } = match.sides[owner];
    const key = [kind, placed, theirs, note, links, gems, miners, gathered, mergeable, kept, hireable, upgrades].join();
    if (key === this.#infoKey) return;
    this.#infoKey = key;

    this.#paintKind(at.infoImage, kind, theirs);
    at.infoFoe.hidden = !theirs;
    at.infoLevel.hidden = kind === MINE;
    at.infoGems.innerHTML = gems ? `<span>물려받은 속성</span>${gemList(gems)}` : '';
    at.infoSide.hidden = kind === MINE && (theirs || !placed);
    at.infoNote.textContent = note;
    at.infoAction.hidden = theirs || !placed || (kind !== MINE && !gathers);
    if (kind === MINE) {
      at.infoName.textContent = '광산';
      at.infoElement.innerHTML = '';
      at.infoFrom.textContent = placed ? `광부 ${miners}/${MINERS_PER_MINE}명` : `광부를 ${MINERS_PER_MINE}명까지 고용합니다.`;
      at.infoHint.textContent = `광부 한 명이 ${MINER_PERIOD / TICK_RATE}초마다 골드 1을 캡니다.`;
      at.infoPower.textContent = '';
      at.infoAction.innerHTML = miners >= MINERS_PER_MINE ? '광부가 다 찼습니다' : `<span>광부 고용 <kbd>E</kbd></span><span><i class="coin"></i>${MINER_COST}</span>`;
      at.infoAction.disabled = !hireable;
      at.infoStats.innerHTML = '';
    } else {
      const unit = UNITS[kind];
      const power = placed ? match.power(owner, cell) : PLAIN;
      const [atk, hp] = UPGRADES.map((_, i) => match.upgraded(owner, i)); // 업그레이드는 모든 유닛에 듣는다
      let more = '';
      if (links) more = `연결 ${links}채: 체력·공격력 +${Math.round(links * LINK_BONUS * 100)}%`;
      else if (gems) more = powerText(power);
      else if (unit.element && gathers) more = `합성 효과: ${powerText(ELEMENTS[unit.element])}`;
      at.infoName.textContent = unit.name;
      at.infoLevel.dataset.level = unit.level;
      at.infoLevel.textContent = LEVEL_NAMES[unit.level];
      at.infoElement.innerHTML = gemList(elementBit(unit));
      at.infoFrom.innerHTML = `${unit.building} · ${unit.flying ? '<b>비행 유닛</b>' : '한 번에'} ${UNITS_PER_BUILDING[unit.level]}명`;
      at.infoHint.textContent = gems ? '' : unit.hint; // 물려받은 속성을 보여 줄 자리를 낸다
      at.infoPower.textContent = more;
      at.infoAction.innerHTML = mergeable
        ? `<span>합치기 <kbd>E</kbd></span>${kept ? `<span class="kept">${gemList(kept)}</span>` : ''}`
        : gathered;
      at.infoAction.disabled = !mergeable;
      at.infoStats.innerHTML = this.#stats(unit, { hp: power.hp * hp, atk: power.atk * atk });
    }
  }

  // 지금 하면 좋은 일 한 줄. refused면 방금 카드를 짓지 못했으므로 그 까닭이 먼저다. wide는 전장이 화면보다 넓은지
  #advice(match, side, plan, ui, refused, wide) {
    const me = match.sides[side];
    const army = me.cells.filter((b) => b && b.kind !== MINE);
    const mines = me.cells.filter((b) => b?.kind === MINE).length;
    const empty = ui.placing === null; // 지으려고 든 것이 없는지
    const ready = me.cells.some((b, cell) => plan.can('merge', cell)); // 합칠 것이 있는지
    const upgrade = this.#upgradeAdvice(plan, match.sides[1 - side].upgrades, army.reduce((sum, { kind }) => sum + priceOf(kind), 0));
    const urgent = ready || upgrade !== ''; // 그러면 카드를 들고 있어도 그것부터 알려 준다
    const early = match.tick < HIRE_UNTIL; // 광산과 광부를 권할 때인지
    if (match.winner >= 0) return '';
    if (ui.lifted >= 0) {
      return plan.can('merge', ui.lifted) ? '옮길 칸에 놓으세요. 같은 건물 위에 놓으면 합칩니다.' : '옮길 칸에 놓으세요. 건물이 있는 칸이면 자리를 맞바꿉니다.';
    }
    if (!refused && plan.can('bomb') && match.battle.reach(side, -WALL) >= BOMB_ADVICE) {
      return '적이 성벽을 넘어 몰려옵니다. B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다. 한 판에 한 번뿐입니다.';
    }
    if (!empty) {
      const short = priceOf(ui.placing) - plan.gold;
      if (!me.cells.includes(null)) return '빈칸이 없습니다. 같은 건물 3채를 합치면 자리가 납니다.';
      if (short > 0 && (refused || !urgent)) {
        // 전설 카드를 든 채 골드가 모일 때까지 기다리면 그사이에 성벽이 뚫린다. 다음에 버는 골드로 살 수 있을 때만 기다리라고 한다
        const soon = short <= match.income(side);
        return `골드가 ${this.#comma.format(short)} 모자랍니다. ${soon ? '카드를 고른 채로 기다려도 됩니다.' : '그동안 싼 건물부터 지으세요.'}`;
      }
      if (ui.placing === MINE) return '광산을 지을 빈칸을 누르세요.';
      if (!urgent && army.length < 3) {
        return [
          '왼쪽 위 내 기지의 빈칸을 누르면 지어집니다. 이어서 여러 채를 지을 수 있습니다.',
          '위 줄의 유닛은 위쪽 길로, 아래 줄의 유닛은 아래쪽 길로 나갑니다.',
          '가운데에 가까운 칸의 유닛이 먼저 나가 앞장섭니다.',
        ][army.length];
      }
      if (!urgent && UNITS[ui.placing].level < LEVEL_NAMES.length - 1 && match.copies(side, ui.placing) === 2) {
        return '하나 더 지으면 3채가 되어 합칠 수 있습니다.';
      }
    }
    const mine = me.cells[ui.selected]?.kind === MINE; // 광산을 골라 두었는지
    if (ready) {
      const hires = mine && plan.miners(ui.selected) < MINERS_PER_MINE; // 그러면 E는 합치기가 아니라 고용이다
      if (!RACES[me.race].gems) return `같은 건물 3채가 모였습니다. ${hires ? '' : 'E를 누르거나 '}건물을 눌러 합치세요.`;
      if (plan.can('merge', ui.selected)) return '합치기 버튼에 보이는 속성이 새 건물에 남습니다. E를 누르면 합칩니다.';
      return '같은 건물 3채가 모였습니다. 건물을 누르면 합쳤을 때 남을 속성이 보입니다.';
    }
    const [miners, places] = [match.miners(side), mines * MINERS_PER_MINE];
    if (miners && miners < places && plan.gold >= MINER_COST && early) {
      return `광부를 더 고용하세요(${miners}/${places}명). 한 명 값 ${MINER_COST}골드는 ${Math.floor(HIRE_BACK / 60)}분 ${HIRE_BACK % 60}초면 되찾습니다.`;
    }
    if (upgrade) return upgrade;
    const held = empty ? 0 : priceOf(ui.placing);
    if (me.built && plan.gold >= SPARE_GOLD && me.cells.includes(null) && BUILD_COST.some((cost) => cost > held && cost <= plan.gold)) {
      return '골드가 쌓여 있습니다. 더 비싼 건물을 지으면 강한 유닛이 나옵니다.';
    }
    if (!empty) return '';
    if (!me.built) return '위에서 지을 건물을 고르세요. 비싼 건물일수록 강한 유닛이 많이 나옵니다.';
    if (army.length < 3 && plan.gold >= BUILD_COST[0]) {
      return `건물을 더 지으세요. ${SPAWN_EVERY / TICK_RATE}초마다 모든 건물에서 유닛이 나옵니다.`;
    }
    if (!mines && army.length >= 3 && plan.gold >= MINE_COST && early) return '광산을 지으면 골드를 따로 벌 수 있습니다. M을 누르고 빈칸을 고르세요.';
    if (mines && !miners && early) {
      const when = plan.gold < MINER_COST ? `골드가 ${MINER_COST} 모이면 ` : '';
      return when + (mine ? `광부를 고용하세요. 광산 하나에 ${MINERS_PER_MINE}명까지 일합니다.` : '광산을 누르고 광부를 고용하세요.');
    }
    if (army.length >= 3 && army.every(({ kind }) => UNITS[kind].level === 0)) {
      return '같은 건물 3채를 합치면 한 레벨 위 건물 가운데 하나가 무작위로 나옵니다.';
    }
    if (wide && army.length > 3 && !ui.looked && match.tick < LOOK_UNTIL) {
      return '전장은 화면보다 넓습니다. 전장을 끌거나 A와 D를 누르면 좌우를 볼 수 있습니다.';
    }
    if (army.length > 3 && !ui.peeked && match.tick < PEEK_UNTIL && match.sides[1 - side].cells.some(Boolean)) {
      return '상대 건물을 누르면 어떤 유닛이 어느 길로 나오는지 볼 수 있습니다.';
    }
    return '';
  }

  // 업그레이드를 권하는 글. 아직 이르면 빈 글이다. theirs는 상대의 업그레이드, worth는 건물에 쓴 골드.
  // 골드가 생기는 대로 건물을 짓는 사람은 업그레이드할 골드가 모이는 때가 없으므로, 모자라도 모으라고 권한다
  #upgradeAdvice({ upgrades, gold }, theirs, worth) {
    const least = Math.min(...upgrades);
    const cost = UPGRADE_COST[least]; // 덜 올린 것의 다음 단계. 모두 끝까지 올렸으면 없다
    const [ours, foes] = [upgrades, theirs].map((levels) => levels.reduce((sum, level) => sum + level, 0));
    const behind = ours < foes; // 상대보다 뒤졌으면 군대가 절반만 되어도 권한다
    if (!(cost <= worth * UPGRADE_SHARE * (behind ? 2 : 1))) return '';
    const why = behind ? `상대는 업그레이드를 ${foes}번 했고 우리는 ${ours}번 했습니다.` : '군대가 커져서 업그레이드할 때가 되었습니다.';
    const keys = Object.values(ARM_KEYS);
    const which = UPGRADES.map((name, i) => `${keys[i]}로 ${name}`).filter((_, i) => upgrades[i] === least).join('이나 ');
    return `${why} ${gold < cost ? `${cost}골드를 모아 ` : ''}${which}을 올리면 모든 유닛이 강해집니다.${gold < cost ? '' : ` ${cost}골드입니다.`}`;
  }
}
