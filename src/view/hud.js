// 글자와 버튼. 판의 상태를 읽어서 보여 주기만 하고, 누른 것은 actions로 알린다.

import { PLAIN } from '../rules/battle.js';
import { BOT_LEVELS } from '../rules/bot.js';
import {
  BASE_HP, COLS, CRUMBLE_FROM, ELEMENTS, FIRST_SPAWN, HAND_SIZE, LEVEL_NAMES, LINK_BONUS, MINE, MINERS_PER_MINE, MINER_COST, MINER_PERIOD,
  MINE_COST, RACES, SPAWN_EVERY, SPAWN_INCOME, SUMMON_COST, TICK_RATE, UNITS, UNITS_PER_BUILDING,
} from '../rules/data.js';

// 유닛 그림의 배경색. RACES에 적힌 차례대로 쓴다
const PAPERS = [[0.78, 0.74, 0.85], [0.76, 0.82, 0.83], [0.86, 0.8, 0.7], [0.76, 0.85, 0.76]];
const MINE_PAPER = [0.83, 0.8, 0.72];
const paperOf = (race) => PAPERS[Object.keys(RACES).indexOf(race) % PAPERS.length] ?? MINE_PAPER;

// 메뉴의 종족 그림에 세우는 3레벨과 전설의 모델. 날개가 넓은 유닛이 끼면 셋이 모두 작게 그려져서 골라 두었다
const MENU_STARS = ['vampire', 'knight', 'tesla', 'titan', 'mage', 'paladin', 'crystal', 'ancient'];

// 종족을 처음 할 때 고유 규칙 아래에 덧붙이는 도움말. 이름은 RACES에서 그 규칙을 켜는 값이다
const RULE_ADVICE = {
  raises: '적을 많이 쓰러뜨릴수록 우리 편이 늘어납니다.',
  links: '건물을 흩어 놓지 말고 위아래나 양옆으로 붙여 놓으세요.',
  pays: '유닛을 많이 살려 둘수록 골드가 빨리 모입니다.',
  gems: '합칠 건물을 누르면 새 건물에 남을 속성이 합치기 버튼에 미리 보입니다.',
};
const LESSON_UNTIL = FIRST_SPAWN + 5 * TICK_RATE; // 유닛이 싸우는 자리까지 오기 전에 규칙 안내를 치운다
const PEEK_UNTIL = 180 * TICK_RATE; // 상대 건물을 눌러 볼 수 있다고 알려 주는 동안
const LANE_NAMES = ['첫', '두', '세', '네', '다섯']; // 0번 줄이 화면 맨 위의 길로 나온다

// 건물이 유닛에게 더해 주는 힘. match.power가 준 것이나 ELEMENTS의 한 줄을 넘긴다
const powerText = ({ hp, atk, haste, chill }) => {
  const gain = (name, value) => (value > 1 ? `${name} +${Math.round((value - 1) * 100)}%` : '');
  const parts = [gain('공격력', atk), gain('체력', hp), gain('빠르기', haste), chill ? '적을 느리게' : ''];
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
  win: ['승리', '상대 성벽을 무너뜨렸습니다.'],
  lose: ['패배', '내 성벽이 무너졌습니다.'],
  left: ['승리', '상대가 판을 떠났습니다.'],
  broken: ['무승부', '두 화면의 계산이 어긋나서 판을 멈췄습니다.'],
};

export class Hud {
  #renderer;
  #at = {}; // id로 찾은 요소
  #cards = [];
  #rivals = [];
  #pictures = new Map(); // 건물 종류마다 한 번만 그린다
  #infoKey = '';
  #sureUntil = 0; // 이때까지 나가기를 한 번 더 누르면 나간다
  #comma = new Intl.NumberFormat('ko-KR');

  constructor(renderer, actions) {
    this.#renderer = renderer;
    const at = this.#at;
    for (const el of document.querySelectorAll('[id]')) at[el.id] = el;

    at.summonCost.textContent = SUMMON_COST;
    at.mineCost.textContent = MINE_COST;

    for (let i = 0; i < HAND_SIZE; i++) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'card';
      card.disabled = true;
      card.innerHTML = `<kbd>${i + 1}</kbd><em></em><img alt="" draggable="false"><b></b><span></span>`;
      card.addEventListener('pointerdown', (e) => {
        if (e.button === 0) actions.pressCard(i, e);
      });
      card.addEventListener('click', (e) => {
        if (e.detail === 0) actions.toggleCard(i); // 키보드로 누른 경우. 마우스는 pointerdown에서 처리한다.
      });
      at.hand.append(card);
      this.#cards.push(card);
    }

    for (const [buttons, action] of [
      [[at.summon], actions.summon],
      [[at.mine], actions.toggleMining],
      [[at.infoAction], actions.useSelected],
      [[at.speed], actions.changeSpeed],
      [[at.stop], actions.pause],
      [[at.resume], actions.resume],
      [[at.restart], actions.restart],
      [[at.again], actions.again],
      [[at.quit, at.toMenu], actions.openMenu],
      [[at.showMenu], actions.showMenu],
      [[at.watch], actions.watch],
      [[at.savedGame], actions.resumeSaved],
      [[at.stopSeek], actions.stopSeeking],
      [[at.menuCodex, at.pauseCodex], actions.openCodex],
      [[at.sound], actions.toggleSound],
    ]) {
      for (const button of buttons) button.addEventListener('click', () => action());
    }
    at.leave.addEventListener('click', () => {
      if (performance.now() < this.#sureUntil) actions.openMenu();
      else this.#sureUntil = performance.now() + 3000;
    });
    at.lessonClose.addEventListener('click', () => { at.lesson.hidden = true; });
    // 마우스로 누른 버튼에 초점이 남으면 Space가 소환 대신 그 버튼을 누른다. 초점은 키보드로만 옮긴다.
    for (const area of [at.tray, at.sound, at.lesson]) area.addEventListener('mousedown', (e) => e.preventDefault());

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
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'race';
      card.dataset.race = race;
      card.innerHTML = '<img alt=""><span><b></b><small></small><strong></strong></span>';
      const star = (rank) => rank.find((kind) => MENU_STARS.includes(UNITS[kind].model)) ?? rank[0];
      const lineup = [star(kinds[2]), kinds[0][0], star(kinds[3])].map((kind) => UNITS[kind].model); // 3레벨, 1레벨, 전설
      this.#paint(card.querySelector('img'), race, renderer.portrait(lineup, 0, 640, many ? 250 : 360, paperOf(race)));
      card.querySelector('b').textContent = name;
      card.querySelector('small').textContent = rule;
      const last = (name.charCodeAt(name.length - 1) - 0xac00) % 28; // 끝 글자의 받침. 0은 없음, 8은 ㄹ
      card.querySelector('strong').textContent = many ? '시작' : `${name}${last === 0 || last === 8 ? '로' : '으로'} 시작`;
      card.addEventListener('click', () => actions.start(race));
      at.races.append(card);

      const tab = document.createElement('button');
      tab.type = 'button';
      tab.dataset.race = race;
      tab.textContent = name;
      tab.addEventListener('click', () => this.#fillCodex(race));
      at.codexTabs.append(tab);
    }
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
    this.#sureUntil = 0;
    // 창에 초점을 준다. 버튼에 주면 연타하던 Space로 바로 눌릴 수 있다.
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

  // 처음 해 보는 종족의 고유 규칙을 빈 전장 위에 띄운다. null이면 치운다. 유닛이 나오면 저절로 사라진다
  showLesson(race) {
    const at = this.#at;
    at.lesson.hidden = race === null;
    if (race === null) return;
    const { name, rule, gems } = RACES[race];
    at.lessonTitle.textContent = `${name}의 고유 규칙`;
    at.lessonRule.textContent = rule;
    at.lessonGems.innerHTML = gems ? gemList(EVERY_GEM, true) : '';
    at.lessonAdvice.textContent = Object.keys(RULE_ADVICE).filter((key) => RACES[race][key]).map((key) => RULE_ADVICE[key]).join(' ');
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
    if (saved) savedGame.textContent = `이어하기 (${RACES[saved.race].name}, ${this.#clock(saved.seconds)})`;
  }

  // 상대 고르개와 기다리는 화면
  // ready: 온라인을 쓸 수 있는지(undefined면 알아보는 중), linked: 지금 이어져 있는지
  // here: 이 페이지를 연 다른 창의 수, waiting: 그 가운데 상대를 기다리는 창의 수
  showRivals({ chosen, ready, linked, here, waiting }) {
    const at = this.#at;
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

  showResult({ ending, rival, seconds, summons, best }) {
    const at = this.#at;
    at.result.dataset.ending = ending;
    [at.verdict.textContent, at.reason.textContent] = ENDINGS[ending];
    at.resultRival.textContent = BOT_LEVELS[rival]?.name ?? '온라인';
    at.resultTime.textContent = this.#clock(seconds);
    at.resultSummons.textContent = `${summons}번`;
    at.resultLevel.textContent = LEVEL_NAMES[best];
  }

  // 프레임마다 부른다. 바뀐 값만 화면에 쓴다.
  // plan: 보낸 조작까지 셈한 내 진영, waiting: 적용을 기다리는 칸의 화면 위치, stalled: 상대의 신호가 끊겼는지
  update({ match, me: side, plan, waiting, stalled, mode, ui, speed, fps }) {
    const at = this.#at;
    const put = this.#put;
    const [left, right] = match.battle.counts;
    const crowd = `유닛 ${this.#comma.format(left + right)}명 · ${fps}fps`;
    put(at.meter, `${match.sides.map(({ race }) => RACES[race].name).join(' 대 ')} · ${crowd}`);
    at.band.hidden = !stalled || mode !== 'play';
    this.#showWaiting(mode === 'play' ? waiting : []);
    if (mode !== 'play') return;

    const me = match.sides[side];
    const foe = match.sides[1 - side];
    for (const [base, race, hp, bar] of [[me, at.homeRace, at.homeHp, at.homeBar], [foe, at.foeRace, at.foeHp, at.foeBar]]) {
      const rest = base.hp / BASE_HP;
      put(race, `${base === me ? '내 성벽' : '상대 성벽'} · ${RACES[base.race].name}`);
      put(hp, this.#percent(rest));
      this.#stretch(bar, rest);
    }
    const wait = match.spawnAt - match.tick;
    put(at.countdown, String(Math.ceil(wait / TICK_RATE)));
    this.#stretch(at.countBar, 1 - wait / SPAWN_EVERY);
    put(at.elapsed, this.#clock(match.tick / TICK_RATE));
    put(at.crowd, crowd);
    put(at.speed, `${speed}배`);
    const sure = performance.now() < this.#sureUntil;
    put(at.leave, sure ? '정말 나가기' : '나가기');
    at.leave.dataset.sure = sure;

    const miners = match.miners(side);
    put(at.gold, this.#comma.format(plan.gold));
    put(at.spawnIncome, `유닛 나올 때 +${SPAWN_INCOME}`);
    put(at.payIncome, RACES[me.race].pays ? `유닛 덕 +${match.income(side) - SPAWN_INCOME}` : ''); // 왕국군이 살아 있는 유닛만큼 더 버는 몫
    put(at.mineIncome, miners ? `${MINER_PERIOD / TICK_RATE}초마다 +${miners} (광부 ${miners}명)` : '광부 없음');
    at.summon.disabled = !plan.can('summon');
    at.mine.disabled = !ui.mining && (plan.gold < MINE_COST || !me.cells.includes(null));
    at.mine.setAttribute('aria-pressed', ui.mining);

    const coming = plan.hand.filter((i) => i < 0).length; // 뽑는 중인 카드의 수
    this.#cards.forEach((card, i) => {
      this.#showCard(card, me.hand[i], ui.armed === i);
      card.classList.toggle('waiting', i < me.hand.length ? !plan.hand.includes(i) : i < me.hand.length + coming);
    });
    this.#showInfo(match, side, plan, ui);
    if (match.tick >= LESSON_UNTIL) at.lesson.hidden = true;
    put(at.tip, stalled ? '' : this.#advice(match, side, plan, ui));
  }

  // ---- 유닛 도감 ----

  openCodex(race) {
    this.#fillCodex(race);
    this.#at.codex.showModal();
  }

  // 열려 있었는지를 돌려준다
  closeCodex() {
    const { codex } = this.#at;
    const { open } = codex;
    codex.close();
    return open;
  }

  #fillCodex(race) {
    const at = this.#at;
    for (const tab of at.codexTabs.children) tab.setAttribute('aria-pressed', tab.dataset.race === race);
    at.codexRule.textContent = RACES[race].rule;
    at.codexGems.innerHTML = RACES[race].gems ? gemList(EVERY_GEM, true) : '';
    at.codexList.replaceChildren(...RACES[race].kinds.map((kinds, level) => {
      const rank = document.createElement('section');
      rank.innerHTML = `<h3><em data-level="${level}">${LEVEL_NAMES[level]}</em>한 번에 ${UNITS_PER_BUILDING[level]}명</h3>`;
      for (const kind of kinds) {
        const unit = UNITS[kind];
        const entry = document.createElement('article');
        entry.innerHTML = `<img alt=""><div><h4>${unit.name}${gemList(elementBit(unit))}</h4><p>${unit.building}</p><dl>${this.#stats(unit)}</dl></div><p>${unit.hint}</p>`;
        this.#paintKind(entry.firstElementChild, kind);
        rank.append(entry);
      }
      return rank;
    }));
    at.codexList.scrollTop = 0;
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

  #clock(seconds) {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  // 그림의 배경색을 요소에도 칠한다. 칸의 비율이 달라도 그림이 잘리지 않고 이어져 보인다.
  #paint(img, race, url) {
    img.src = url;
    img.style.background = `rgb(${paperOf(race).map((c) => Math.round(c * 255)).join(' ')})`;
  }

  // theirs면 상대의 색으로 그린다
  #paintKind(img, kind, theirs = false) {
    const race = UNITS[kind]?.race; // 광산은 종족이 없다
    const key = `${kind} ${theirs}`;
    if (!this.#pictures.has(key)) {
      const model = UNITS[kind]?.model ?? 'mine';
      this.#pictures.set(key, this.#renderer.portrait([model], theirs ? 1 : 0, 200, 200, paperOf(race)));
    }
    this.#paint(img, race, this.#pictures.get(key));
  }

  // 능력치. power는 건물이 더해 주는 힘(match.power)이다. 치료는 치료하는 유닛에게만 있다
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

  #showCard(card, kind, armed) {
    const key = kind === undefined ? '' : String(kind);
    if (card.dataset.kind !== key) {
      card.dataset.kind = key;
      card.disabled = kind === undefined;
      if (kind === undefined) {
        card.removeAttribute('aria-label');
      } else {
        const unit = UNITS[kind];
        const [, level, image, name, gem] = card.children;
        level.dataset.level = unit.level;
        level.textContent = LEVEL_NAMES[unit.level];
        this.#paintKind(image, kind);
        name.textContent = unit.name;
        gem.innerHTML = gemList(elementBit(unit));
        const trait = unit.element ? `, ${ELEMENTS[unit.element].name} 속성` : '';
        card.setAttribute('aria-label', `${unit.building}, ${unit.name}, ${LEVEL_NAMES[unit.level]}${trait}`);
      }
    }
    if (card.getAttribute('aria-pressed') !== String(armed)) card.setAttribute('aria-pressed', armed);
  }

  // 고른 카드, 지으려는 광산, 고른 내 건물, 보고 있는 상대 건물 가운데 하나의 정보
  #showInfo(match, side, plan, ui) {
    const at = this.#at;
    const theirs = ui.foe >= 0;
    const owner = theirs ? 1 - side : side;
    const cell = theirs ? ui.foe : ui.selected;
    const { race, hand, cells } = match.sides[owner];
    const building = cells[cell];
    const kind = ui.mining ? MINE : ui.armed >= 0 ? hand[ui.armed] : building?.kind;
    at.info.hidden = kind === undefined;
    if (kind === undefined) return;

    const placed = Boolean(building) && !ui.mining && ui.armed < 0;
    const lane = theirs && kind !== MINE ? `${LANE_NAMES[Math.floor(cell / COLS)]} 번째 길로 나옵니다` : '';
    const links = placed && kind !== MINE && RACES[race].links ? match.neighbors(owner, cell) : 0;
    const gems = placed ? building.gems : 0; // 합성 재료에서 물려받은 속성
    const miners = placed ? building.miners : 0;
    // 아래는 내 건물에만 있는 것이다
    const copies = theirs || kind === MINE ? 0 : match.copies(side, kind);
    const mergeable = placed && !theirs && plan.can('merge', cell);
    const kept = mergeable ? match.materials(side, cell).gems : 0; // 여기서 합치면 새 건물에 남을 속성
    const hireable = placed && !theirs && plan.can('hire', cell);
    const key = [kind, placed, theirs, lane, links, gems, miners, copies, mergeable, kept, hireable].join();
    if (key === this.#infoKey) return;
    this.#infoKey = key;

    this.#paintKind(at.infoImage, kind, theirs);
    at.infoFoe.hidden = !theirs;
    at.infoLevel.hidden = kind === MINE;
    at.infoGems.innerHTML = gems ? `<span>물려받은 속성</span>${gemList(gems)}` : '';
    at.infoSide.hidden = theirs && kind === MINE;
    at.infoLane.textContent = lane;
    at.infoAction.hidden = theirs || (kind === MINE ? !placed : UNITS[kind].level === 3);
    if (kind === MINE) {
      at.infoName.textContent = '광산';
      at.infoElement.innerHTML = '';
      at.infoFrom.textContent = `광부 ${miners}/${MINERS_PER_MINE}명`;
      at.infoHint.textContent = `광부 한 명이 ${MINER_PERIOD / TICK_RATE}초마다 골드 1을 캡니다.`;
      at.infoPower.textContent = '';
      at.infoAction.innerHTML = miners >= MINERS_PER_MINE ? '광부가 다 찼습니다' : `광부 고용 <i class="coin"></i>${MINER_COST}`;
      at.infoAction.disabled = !hireable;
      at.infoStats.innerHTML = '';
    } else {
      const unit = UNITS[kind];
      const power = placed ? match.power(owner, cell) : PLAIN;
      let more = '';
      if (links) more = `연결 ${links}채: 체력·공격력 +${Math.round(links * LINK_BONUS * 100)}%`;
      else if (gems) more = powerText(power);
      else if (unit.element && unit.level < 3 && !theirs) more = `합치면 남는 효과: ${powerText(ELEMENTS[unit.element])}`;
      at.infoName.textContent = unit.name;
      at.infoLevel.dataset.level = unit.level;
      at.infoLevel.textContent = LEVEL_NAMES[unit.level];
      at.infoElement.innerHTML = gemList(elementBit(unit));
      at.infoFrom.textContent = `${unit.building} · 한 번에 ${UNITS_PER_BUILDING[unit.level]}명`;
      at.infoHint.textContent = gems ? '' : unit.hint; // 물려받은 속성을 보여 줄 자리를 낸다
      at.infoPower.textContent = more;
      at.infoAction.innerHTML = mergeable
        ? `<span>합치기 <kbd>E</kbd></span>${kept ? `<span class="kept">${gemList(kept)}</span>` : ''}`
        : `같은 건물 ${Math.min(3, copies)}/3채`;
      at.infoAction.disabled = !mergeable;
      at.infoStats.innerHTML = this.#stats(unit, power);
    }
  }

  // 지금 하면 좋은 일 한 줄
  #advice(match, side, plan, ui) {
    const me = match.sides[side];
    const buildings = me.cells.filter((b) => b && b.kind !== MINE).length;
    const mines = me.cells.filter((b) => b?.kind === MINE).length;
    if (match.winner >= 0) return '';
    if (ui.mining) return '광산을 지을 빈칸을 누르세요.';
    if (ui.lifted >= 0) return '옮길 칸에 놓으세요. 건물이 있는 칸이면 자리를 맞바꿉니다.';
    if (me.cells.some((b, cell) => plan.can('merge', cell))) {
      if (!RACES[me.race].gems) return '같은 건물 3채가 모였습니다. E를 누르거나 건물을 눌러 합치세요.';
      if (plan.can('merge', ui.selected)) return '합치기 버튼에 보이는 속성이 새 건물에 남습니다. E를 누르면 합칩니다.';
      return '같은 건물 3채가 모였습니다. 건물을 누르면 합쳤을 때 남을 속성이 보입니다.';
    }
    if (!me.summons) return '소환을 눌러 건물을 뽑으세요.';
    if (me.hand.length && !me.cells.includes(null)) return '빈칸이 없습니다. 보관함의 건물을 같은 건물 위에 놓아 합칠 수 있습니다.';
    if (me.hand.length >= HAND_SIZE) return '보관함이 가득 찼습니다. 건물을 놓아야 더 소환할 수 있습니다.';
    if (me.hand.length && buildings < 3) {
      if (ui.armed < 0) return '보관함에서 카드를 골라 왼쪽 위 내 기지의 빈칸에 놓으세요.';
      return [
        '왼쪽 위 내 기지의 빈칸을 눌러 건물을 놓으세요.',
        '위 줄의 유닛은 위쪽 길로, 아래 줄의 유닛은 아래쪽 길로 나갑니다.',
        '가운데에 가까운 칸의 유닛이 먼저 나가 앞장섭니다.',
      ][buildings];
    }
    if (buildings < 3 && plan.gold >= SUMMON_COST && !me.hand.length) {
      return `건물을 더 지으세요. ${SPAWN_EVERY / TICK_RATE}초마다 모든 건물에서 유닛이 나옵니다.`;
    }
    if (!mines && buildings >= 3 && plan.gold >= MINE_COST && ui.armed < 0) return '광산을 지으면 골드를 따로 벌 수 있습니다. M을 누르고 빈칸을 고르세요.';
    if (mines && !match.miners(side)) {
      const looking = me.cells[ui.selected]?.kind === MINE;
      return looking ? `광부를 고용하세요. 광산 하나에 ${MINERS_PER_MINE}명까지 일합니다.` : '광산을 누르고 광부를 고용하세요.';
    }
    if (buildings > 3 && !ui.peeked && ui.armed < 0 && match.tick < PEEK_UNTIL && match.sides[1 - side].cells.some(Boolean)) {
      return '상대 건물을 누르면 어떤 유닛이 어느 길로 나오는지 볼 수 있습니다.';
    }
    return match.tick >= CRUMBLE_FROM ? '시간이 오래 지나 양쪽 성벽이 저절로 무너지고 있습니다.' : '';
  }
}
