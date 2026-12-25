// 게임의 시작점. 시간을 흐르게 하고, 마우스와 키보드 조작을 규칙의 명령으로 바꾼다.

import { LocalGame, Plan } from './game.js';
import { Lobby } from './net/lobby.js';
import { BOT_LEVELS, Bot, fillBases } from './rules/bot.js';
import {
  CELLS, COLS, ELEMENTS, HALF_DEPTH, MINE, MINERS_PER_MINE, RACES, TICK_RATE, TOWER_HP, UNITS,
  UPGRADE_COST, WALL_HP,
} from './rules/data.js';
import { Match } from './rules/match.js';
import { Story } from './story.js';
import { Camera } from './view/camera.js';
import { Follow } from './view/follow.js';
import { ARM_KEYS, CARD_KEYS, Hud } from './view/hud.js';
import { BASE_FRONT, BASE_HEIGHT, cellAt, cellX, cellY } from './view/layout.js';
import { projectPoint } from './view/matrix.js';
import { Renderer } from './view/renderer.js';
import { Scene } from './view/scene.js';
import { Sound } from './view/sound.js';

function runDefense() {
  const MAX_STEPS = 8; // 한 프레임에 계산하는 틱의 한도
  const ENOUGH_FPS = 120; // 1초에 이만큼 그리면 충분하다
  const AWAY_FPS = 60; // 다른 창을 쓰는 동안에는 이만큼만 그린다
  const STILL_FPS = 30; // 멈춰 두었을 때
  const LATE_SECONDS = 360; // #late-종족으로 열 때 미리 진행해 두는 시간
  const ENDING_TIME = 2000; // 탑이 무너지는 모습을 보여 주는 시간 (ms)
  const SPEEDS = [1, 2, 4];
  const SIDE_KEYS = { KeyA: -1, ArrowLeft: -1, KeyD: 1, ArrowRight: 1 }; // 전장을 좌우로 옮겨 보는 자판의 자리
  const SCROLL_SPEED = 0.6; // 그때 1초에 화면 폭의 이만큼 움직인다
  const RIM = 12; // 포인터를 전장의 좌우 끝에서 이만큼(픽셀) 안에 두어도 움직인다
  const RIM_WAIT = 200; // 스쳐 지나갈 때는 움직이지 않게 기다리는 시간 (ms)
  const PENDING = '앞서 한 조작이 적용되고 있습니다.'; // 온라인에서 보낸 조작을 기다리는 동안 같은 것을 또 하려 할 때
  const NORMAL = 1; // 처음에 골라 두는 상대 (BOT_LEVELS의 번호)
  const ONLINE = BOT_LEVELS.length; // 상대 고르개에서 온라인의 번호
  const RIVAL_KEY = 'defense-rival';
  const SAVE_KEY = 'defense-save';
  const KNOWN_KEY = 'defense-taught';
  const RECORD_KEY = 'defense-record';

  const canvas = document.getElementById('view');
  let renderer;
  try {
    renderer = new Renderer(canvas);
  } catch (error) {
    console.error(error);
    document.body.dataset.mode = 'broken';
    return;
  }
  const scene = new Scene(renderer);
  const camera = new Camera();
  const follow = new Follow();
  const sound = new Sound();

  // placing: 지으려고 카드에서 고른 건물의 종류(광산은 MINE). 없으면 null
  // selected: 고른 내 건물의 칸, foe: 보고 있는 상대 건물의 칸, hover: 포인터가 가리키는 칸, lifted: 끌고 있는 건물의 칸. 없으면 -1
  // proven: 고른 카드로 하나를 지었는지. 그 뒤로는 정보 창을 비워 업그레이드가 보이게 한다, peeked: 이 판에서 상대 건물을 눌러 봤는지
  // looked: 이 판에서 전장을 옮겨 봤는지
  const ui = { placing: null, proven: false, selected: -1, foe: -1, hover: -1, lifted: -1, peeked: false, looked: false };
  let mode = 'menu'; // menu 메뉴, watch 구경, seek 상대를 기다림, play 하는 중, pause 멈춤, over 결과
  let game; // LocalGame이나 Duel
  let match; // game.match
  let online = false;
  let sent = []; // 보냈지만 아직 적용되지 않은 내 조작
  let watched = null; // 보고 있는 상대 건물
  let race = Object.keys(RACES)[0];
  let onShow = []; // 메뉴 뒤에서 싸우는 두 종족
  let level = NORMAL; // 지금 겨루는 컴퓨터의 난이도
  let speed = 1;
  let pace = 1; // 컴퓨터와 하는 판에서 고른 배속. 다음 판도 이 빠르기로 시작한다
  let debt = 0; // 아직 계산하지 않은 시간 (틱, 1보다 작다)
  let resting = false; // 상대를 기다리느라 다음 틱을 계산하지 못했는지
  let clock = 0; // 화면에 그린 시각 (틱, 소수)
  let story; // 이번 판이 흘러온 모습
  let ending = ''; // win, lose, left 상대가 나감, broken 계산이 어긋남. 아직 안 끝났으면 빈 글
  let endsAt = 0; // 결과를 보여 줄 때
  let record = null; // 이번 판까지 쌓은 전적
  let press = null; // 누르고 있는 포인터가 하려는 일
  const sideKeys = new Set(); // 누르고 있는 SIDE_KEYS의 자판
  let rim = { way: 0, since: 0 }; // 포인터가 전장의 왼쪽(-1)이나 오른쪽(1) 끝에 있는지와 거기 닿은 때

  // 저장소가 막힌 곳에서도 게임은 되어야 한다
  const recall = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const remember = (key, text) => {
    try {
      if (text === null) localStorage.removeItem(key);
      else localStorage.setItem(key, text);
    } catch { /* 다음에 열 때 이어지지 않을 뿐이다 */ }
  };

  let saved = recall(SAVE_KEY); // 저장한 판의 JSON. 저장소가 막혀 있어도 이 창에서는 이어할 수 있다
  let kept = null; // 메뉴에서 이어할 수 있는 판
  let saveEvery = 10000; // 저장하는 간격 (ms)
  let saveAt = 0;

  const known = new Set(recall(KNOWN_KEY)?.split(',')); // 고유 규칙을 알려 준 종족
  const records = {}; // '종족 난이도' → { wins, losses, fastest 가장 빨리 이긴 판의 틱 수 }
  let rival = Number(recall(RIVAL_KEY) ?? NORMAL); // 상대 고르개에서 마지막으로 고른 번호
  let room; // claude.ai가 이어 주는 방. 쓸 수 없으면 null, 아직 모르면 undefined
  let lobby = null;

  const hud = new Hud(renderer, {
    start: startMatch,
    again: () => (online ? seek() : startLocal(level)),
    changeLevel(next) {
      chooseRival(next);
      startLocal(next);
    },
    restart: () => startLocal(level),
    resumeSaved,
    chooseRival,
    stopSeeking,
    pause,
    resume: () => setMode('play'),
    openMenu,
    showMenu: () => setMode('menu'),
    watch: () => setMode('watch'),
    openCodex: () => hud.openCodex(race),
    openRules: () => hud.openCodex(),
    toggleSound,
    toggleCard,
    pressCard,
    useSelected,
    upgrade: (which) => order('upgrade', which),
    dropBomb,
    pressMap,
    toFight,
    changeSpeed: () => {
      speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
      pace = speed;
    },
  });

  // ---- 판의 시작과 끝 ----

  const newSeed = () => Math.floor(Math.random() * 2 ** 32);
  const mine = () => match.sides[game.me];
  const theirs = () => match.sides[1 - game.me];

  function setMode(next) {
    if (mode === 'watch' || next === 'watch') follow.on = true; // 구경하면서 옮겨 본 화면은 드나들 때 싸움으로 돌아간다
    mode = next;
    hud.setMode(next);
    layout();
  }

  function layout() {
    const { top, bottom } = hud.insets();
    renderer.resize(innerWidth, innerHeight);
    camera.fit(innerWidth, innerHeight, top, bottom);
    // 안내 글은 기지의 맨 앞줄과 전장 사이의 한가운데에 띄운다. 확대했어도 처음 화면에서의 자리다.
    const [, above] = projectPoint(camera.whole, 0, BASE_HEIGHT, BASE_FRONT);
    const [, below] = projectPoint(camera.whole, 0, 0, -HALF_DEPTH);
    hud.placeNote(((2 - above - below) / 4) * innerHeight);
    hud.placeMap(((1 - projectPoint(camera.whole, 0, 0, 0)[1]) / 2) * innerHeight);
  }

  // told: 이어하는 판이면 그때까지의 흐름
  function begin(next, nextMode, told) {
    game?.close();
    game = next;
    match = game.match;
    match.battle.events = [];
    online = !(game instanceof LocalGame);
    sent = [];
    speed = nextMode === 'play' && !online ? pace : 1;
    debt = 0;
    resting = false;
    clock = match.tick;
    story = new Story(match, told);
    ending = '';
    saveAt = performance.now() + saveEvery;
    camera.zoom = 1;
    follow.reset();
    Object.assign(ui, { peeked: false, looked: false });
    cancel();
    scene.reset();
    hud.showLesson(null);
    hud.setOnline(online);
    setMode(nextMode);
    if (nextMode === 'play') sound.play('start');
  }

  // 처음 해 보는 종족이면 고유 규칙을 한 번 알려 준다. 맨 처음에는 이기는 방법도 함께 알려 준다
  function teach() {
    if (known.has(race)) return;
    known.add(race);
    remember(KNOWN_KEY, [...known].join());
    hud.showLesson(race, known.size === 1);
  }

  // 메뉴 뒤에서는 대규모 전투가 돈다. 이미 한창 싸우는 장면부터 보여 주되, 페이지가 늦게 뜨지 않게 0.2초까지만 앞당긴다.
  function openMenu() {
    save(); // 하던 판은 메뉴에서 이어할 수 있다
    kept = readSave();
    if (!kept) forget(); // 규칙이 바뀌어 되살릴 수 없는 판은 버린다
    hud.showSaved(kept && { race: kept.race, seconds: kept.match.tick / TICK_RATE });
    showRivals();
    const shuffled = Object.keys(RACES).sort(() => Math.random() - 0.5);
    onShow = shuffled.sort((a, b) => onShow.includes(a) - onShow.includes(b)).slice(0, 2); // 방금 본 종족은 뒤로 미룬다
    const show = new Match(newSeed(), onShow);
    fillBases(show, 80);
    const started = performance.now();
    while (show.tick < 900 && performance.now() - started < 200) show.step();
    begin(new LocalGame(show), 'menu');
  }

  // 종족을 고르면 상대 고르개에서 고른 상대와 시작한다
  function startMatch(chosen) {
    race = chosen;
    if (opponent() === ONLINE) seek();
    else startLocal(opponent());
  }

  function startLocal(against, late = 0) {
    level = against;
    const races = Object.keys(RACES);
    const both = [race, races[Math.floor(Math.random() * races.length)]];
    const next = late ? grownMatch(both, late) : new Match(newSeed(), both);
    begin(new LocalGame(next, new Bot(next, 1, BOT_LEVELS[level])), 'play');
    if (!late) teach();
  }

  // 시험용: 양쪽 봇이 이만큼 키운 판. 기지만 가져와서 빈 전장에서 새로 싸움을 붙인다.
  function grownMatch(races, seconds) {
    const grown = new Match(newSeed(), races);
    const players = [0, 1].map((side) => new Bot(grown, side, BOT_LEVELS[level]));
    while (grown.tick < seconds * TICK_RATE) {
      for (const bot of players) bot.step();
      for (const base of grown.sides) { // 다 키우기 전에 끝나지 않게 한다
        base.hp = TOWER_HP;
        base.walls.fill(WALL_HP);
      }
      grown.step();
    }
    const next = new Match(newSeed(), races);
    next.tick = grown.tick;
    next.spawnAt = next.tick + 1;
    next.sides.forEach((base, side) => {
      const { gold, cells, built, upgrades } = grown.sides[side];
      Object.assign(base, { gold, cells, built, upgrades });
    });
    for (let i = 0; i < 12 * TICK_RATE; i++) next.step();
    return next;
  }

  // 승패를 가린다. 결과 창은 탑이 무너지는 모습을 보여 준 다음에 띄운다.
  function judge(now) {
    if (!ending) {
      if (match.winner >= 0) ending = match.winner === game.me ? 'win' : 'lose';
      else if (game.state === 'left') {
        ending = 'left';
        match.winner = game.me; // 장면에서도 상대의 탑이 무너진다
      } else if (game.state === 'broken') ending = 'broken';
      if (!ending) return;
      cancel(); // 더는 조작할 수 없으므로 들고 있던 것을 놓는다
      endsAt = ending === 'broken' ? now : now + ENDING_TIME;
      record = online ? null : keepRecord(ending === 'win'); // 결과 창이 뜨기 전에 창을 닫아도 전적에 남는다
      if (!online) forget();
    }
    if (now < endsAt) return;
    hud.showResult({ ending, rival: online ? ONLINE : level, match, me: game.me, story, record });
    setMode('over');
    if (ending !== 'broken') sound.play(ending === 'lose' ? 'lose' : 'win');
  }

  // 다른 창에서 그사이에 쌓은 전적까지 읽는다. 저장소가 막힌 곳에서는 이 창의 것만 남는다
  function readRecords() {
    try {
      Object.assign(records, JSON.parse(recall(RECORD_KEY)));
    } catch { /* 읽을 수 없는 전적은 버린다 */ }
  }

  // 컴퓨터와 한 판의 전적을 종족과 난이도마다 쌓고, 이번 짝의 것을 돌려준다
  function keepRecord(won) {
    readRecords();
    const key = `${race} ${level}`;
    const entry = { wins: 0, losses: 0, ...records[key] };
    const before = entry.fastest; // 아직 이긴 적이 없으면 undefined
    if (won) {
      entry.wins++;
      entry.fastest = Math.min(before ?? Infinity, match.tick);
    } else {
      entry.losses++;
    }
    records[key] = entry;
    remember(RECORD_KEY, JSON.stringify(records));
    return { ...entry, quickest: won && match.tick < before }; // 처음 이긴 판은 견줄 것이 없어서 거짓이다
  }

  // ---- 이어하기 ----

  // 컴퓨터와 하는 판만 저장한다
  function save() {
    if (online || ending || (mode !== 'play' && mode !== 'pause')) return;
    const from = performance.now();
    saved = JSON.stringify({ race, level, story, match: match.save() });
    remember(SAVE_KEY, saved);
    const to = performance.now();
    if (to - from > 5) saveEvery = Math.min(60000, saveEvery * 2); // 화면이 끊기지 않게 드물게 저장한다
    saveAt = to + saveEvery;
  }

  function forget() {
    saved = null;
    remember(SAVE_KEY, null);
  }

  // 저장한 판이 없거나 지금 규칙과 맞지 않으면 null
  function readSave() {
    try {
      const data = JSON.parse(saved);
      const restored = data && BOT_LEVELS[data.level] ? Match.restore(data.match) : null;
      return restored && { ...data, match: restored };
    } catch {
      return null;
    }
  }

  function resumeSaved() {
    ({ race, level } = kept);
    begin(new LocalGame(kept.match, new Bot(kept.match, 1, BOT_LEVELS[level])), 'play', kept.story);
  }

  // ---- 상대 고르기와 온라인 ----

  // 온라인을 골라 두었어도 연결되지 않은 곳에서는 '보통'과 붙는다
  function opponent() {
    return (rival === ONLINE && lobby) || BOT_LEVELS[rival] ? rival : NORMAL;
  }

  function showRivals() {
    readRecords();
    hud.showRivals({
      chosen: opponent(),
      ready: room === undefined ? undefined : room !== null,
      linked: Boolean(room?.connected()),
      here: lobby?.here ?? 0,
      waiting: lobby?.waiting ?? 0,
      records: Object.fromEntries(Object.keys(RACES).map((name) => [name, records[`${name} ${opponent()}`]])),
    });
  }

  function chooseRival(choice) {
    rival = choice;
    remember(RIVAL_KEY, String(choice));
    showRivals();
    sound.play('pick');
  }

  // 온라인 대전은 claude.ai에 게시한 페이지에서만 된다. 답이 늦을 수 있으므로 기다리지 않고 메뉴부터 띄운다.
  async function connect() {
    try {
      room = await window.claude?.use('room') ?? null;
    } catch {
      room = null;
    }
    if (room) {
      lobby = new Lobby(room, { onChange: showRivals, onDuel });
      room.onConnection(showRivals, showRivals);
    }
    showRivals();
    if (mode === 'menu') layout();
  }

  function seek() {
    if (mode !== 'menu') openMenu(); // 결과 화면에서 다시 찾을 때도 메뉴의 전투를 뒤에 깐다
    keepPulse();
    setMode('seek');
    lobby.seek(race);
  }

  function stopSeeking() {
    lobby.cancel();
    setMode('menu');
  }

  function onDuel(duel) {
    if (mode !== 'seek') return duel.close();
    begin(duel, 'play');
    teach();
  }

  // ---- 조작 ----

  const plan = () => new Plan(match, game.me, sent);

  // 한 번에 하나만 고른다. 적지 않은 것은 풀린다
  function pick({ placing = null, selected = -1, foe = -1 } = {}) {
    Object.assign(ui, { placing, proven: false, selected, foe, lifted: -1 });
    watched = theirs().cells[foe] ?? null;
  }

  // 고르거나 끌고 있는 것이 있는지
  const picked = () => ui.placing !== null || ui.selected >= 0 || ui.foe >= 0 || ui.lifted >= 0;

  function choose(what) {
    pick(what);
    hud.forgive();
    sound.play('pick');
  }

  function cancel() {
    press = null;
    ui.hover = -1;
    canvas.style.cursor = '';
    pick();
  }

  // 할 수 없는 조작임을 소리와 붉은 안내 글로 알린다. reason은 카드와 상관없는 조작의 까닭이다. 없으면 들고 있는 카드를 짓지 못한 것이다
  function deny(reason = '') {
    sound.play('deny');
    hud.refuse(reason, !reason);
    return false;
  }

  // 카드와 상관없는 조작을 하지 못한 까닭. 카드를 짓지 못한 것은 빈 글이다
  function whyNot(ahead, action, a) {
    if (action === 'build' || action === 'mine') return '';
    if (action === 'bomb') return ahead.bombed ? '폭탄은 한 판에 한 번만 쓸 수 있습니다.' : '폭탄은 우리 성벽이 뚫리거나 탑의 체력이 절반 아래로 내려가야 쓸 수 있습니다.';
    if (action === 'upgrade' && ahead.upgrades[a] === UPGRADE_COST.length) return '이미 끝까지 올렸습니다.';
    const short = ahead.short(action, a);
    return short > 0 ? `골드가 ${short} 모자랍니다.` : PENDING;
  }

  // 조작을 보내고, 보냈는지를 돌려준다
  function order(action, a, b) {
    if (mode !== 'play' || match.winner >= 0) return false;
    const kind = action === 'build' ? a : mine().cells[a]?.kind; // 쓰이는 건물의 종류
    const ahead = plan();
    if (!ahead.can(action, a, b) || !game.command(action, a, b)) return deny(whyNot(ahead, action, a));
    sent.push({ action, a, b, kind });
    hud.forgive();
    settle();
    return true;
  }

  // 적용된 조작을 마무리한다. 컴퓨터와 하는 판에서는 보내자마자, 온라인에서는 0.2~0.5초 뒤다.
  function settle() {
    while (sent.length > game.busy) finishOrder(sent.shift());
    if (ui.foe >= 0 && theirs().cells[ui.foe] !== watched) pick(); // 보고 있던 상대 건물이 합쳐지거나 옮겨졌다
  }

  function finishOrder({ action, a, b }) {
    if (action === 'bomb') return; // 터지는 소리는 전장에서 난다
    if (action === 'upgrade') return sound.play('upgrade');
    const at = action === 'build' || action === 'move' ? b : a; // 조작한 건물이 있는 칸
    const level = UNITS[mine().cells[at]?.kind]?.level;
    const made = action === 'build' || action === 'merge';
    if (made && level >= 2) sound.play(level === 3 ? 'legend' : 'rare');
    else sound.play(action === 'build' ? 'place' : action);
    // 그사이에 다른 것을 고르지 않았으면 결과를 보여 준다. 지은 건물은 무엇인지 이미 알고 있다
    if (action !== 'build' && !picked()) pick({ selected: at });
  }

  // 한 번뿐이므로, 쓰러뜨릴 적이 없을 때 잘못 누른 것은 쓰지 않는다
  function dropBomb() {
    if (mode !== 'play' || match.winner >= 0) return;
    if (plan().can('bomb') && !match.battle.reach(game.me)) deny('아직 우리 쪽으로 들어온 적이 없습니다.');
    else order('bomb');
  }

  function pause() {
    if (mode !== 'play' || online || match.winner >= 0) return;
    cancel();
    setMode('pause');
  }

  // 골드가 모자라도 고를 수 있다. 정보를 보거나 모일 때까지 들고 기다린다
  function toggleCard(kind) {
    if (ui.placing === kind) pick();
    else choose({ placing: kind });
  }

  function toggleSound() {
    sound.muted = !sound.muted;
    hud.showSound(sound.muted);
    sound.play('pick');
  }

  // 눌린 자리를 기억한다. 6픽셀 넘게 움직이면 끄는 것으로 본다.
  function hold(type, e, more) {
    press = { type, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, ...more };
  }

  // 누르고 있는 건물을 들어 옮기기 시작한다
  function lift() {
    pick();
    press.type = 'building';
    ui.lifted = press.cell;
  }

  // 카드를 누르면 고르고, 그대로 끌고 가서 지을 수도 있다
  function pressCard(kind, e) {
    hold('card', e, { again: ui.placing === kind });
    if (ui.placing !== kind) choose({ placing: kind });
  }

  // 고른 건물을 이 칸에 짓는다. 카드는 고른 채로 두어 이어서 지을 수 있다.
  // 끌어다 지은 것은 하나로 끝내고, 광산은 바로 광부를 고용할 수 있게 지은 것을 골라 둔다.
  function buildAt(cell, dragged) {
    const { placing } = ui;
    if (placing === null) return; // 끄는 동안 자판으로 카드를 내려놓았다
    const once = dragged || placing === MINE;
    if (once) pick();
    const done = placing === MINE ? order('mine', cell) : order('build', placing, cell);
    if (once && !done) pick({ placing });
    if (!once && done) ui.proven = true;
    if (!done && (mine().cells[cell] || plan().cells.has(cell))) hud.refuse('빈칸에만 지을 수 있습니다.');
  }

  // E로 합칠 칸. 고른 건물이 먼저고, 없으면 속성이 가장 많이 남는 곳이다. 그것도 같으면 컴퓨터처럼 유닛이 적게 나가는 줄에 합친다.
  // 칸 번호대로 고르면 센 건물이 모두 맨 윗줄에 모여서 아래쪽 길이 뚫린다. 합칠 것이 없으면 undefined
  function mergeCell() {
    const ahead = plan();
    if (ahead.can('merge', ui.selected)) return ui.selected;
    const kept = (cell) => {
      const { gems } = match.materials(game.me, cell);
      return Object.values(ELEMENTS).filter(({ bit }) => gems & bit).length;
    };
    const guide = new Bot(match, game.me);
    const cells = [...Array(CELLS).keys()].filter((cell) => ahead.can('merge', cell));
    return cells.sort((a, b) => kept(b) - kept(a) || guide.rateMerge(b) - guide.rateMerge(a))[0];
  }

  function mergeAt(cell, from = cell) {
    pick();
    order('merge', cell, from);
  }

  // 정보 창의 버튼: 광산이면 광부를 뽑고, 아니면 합친다
  function useSelected() {
    const building = mine().cells[ui.selected];
    if (building?.kind === MINE) order('hire', ui.selected);
    else if (building) mergeAt(ui.selected);
  }

  // E: 광부를 더 뽑을 수 있는 광산을 골라 두었으면 광부를 뽑고, 아니면 합친다
  function useKey() {
    const building = mine().cells[ui.selected];
    if (building?.kind === MINE && plan().miners(ui.selected) < MINERS_PER_MINE) return useSelected();
    const cell = mergeCell();
    if (cell === undefined) deny(sent.some(({ action }) => action === 'merge') ? PENDING : '합칠 수 있는 건물이 없습니다. 같은 건물 3채를 먼저 지으세요.');
    else mergeAt(cell);
  }

  // 상대 건물의 정보를 본다. 보고 있던 건물이나 빈 곳이면 닫는다
  function peek(cell) {
    if (cell < 0 || cell === ui.foe) return pick();
    ui.peeked = true;
    choose({ foe: cell });
  }

  function dropBuilding(from, to) {
    const { cells } = mine();
    pick();
    if (to < 0 || to === from) return;
    if (cells[to] && cells[to].kind === cells[from]?.kind && match.canMerge(game.me, to)) mergeAt(to, from);
    else order('move', from, to);
  }

  // ---- 전장을 좌우로 옮겨 보기 ----

  // 사람이 옮겼으므로, 돌아가라고 할 때까지 싸움을 따라가지 않는다
  function lookAround() {
    follow.on = false;
    ui.looked = true;
  }

  function nudge(pixels) {
    camera.nudge(pixels);
    lookAround();
  }

  // 확대를 풀고 싸움을 다시 따라간다
  function toFight() {
    camera.zoom = 1;
    camera.compose();
    follow.on = true;
    rim.since = Infinity; // 포인터가 아직 창의 끝에 있으면 곧바로 다시 밀린다. 한 번 벗어났다가 올 때까지 기다린다
  }

  // 작은 지도를 누르거나 끈다
  function pressMap(e) {
    if (e.button !== 0) return;
    hold('map', e);
    lookOnMap(e);
  }

  function lookOnMap(e) {
    camera.center(hud.mapX(e.clientX));
    lookAround();
  }

  // 자판을 누르고 있거나 포인터를 전장의 끝에 대고 있으면 그쪽으로 옮기고, 아니면 싸움을 따라간다
  function moveView(now, seconds) {
    const pushed = rim.way && !press && now - rim.since > RIM_WAIT ? rim.way : 0;
    const way = Math.sign([...sideKeys].reduce((sum, code) => sum + SIDE_KEYS[code], pushed));
    if (way && canLook()) nudge(way * innerWidth * SCROLL_SPEED * seconds);
    follow.step(camera, match, game.me, seconds);
  }

  const canLook = () => mode === 'play' || mode === 'watch';

  // ---- 포인터가 가리키는 칸 ----

  // 내 기지는 늘 화면 왼쪽에 있다. 내가 1번 진영이면 좌우를 뒤집어 보므로 x의 부호가 규칙과 반대다.
  // 아래 셋은 side를 적지 않으면 내 기지에서 찾는다.
  const mirrored = (x) => (game.me ? -x : x);
  const onScreen = (cell, height, side = game.me) => camera.toScreen(mirrored(cellX(side, cell)), cellY(cell), BASE_HEIGHT + height);

  // 언덕 바닥에서 본 기지의 칸. 기지 밖이면 -1
  function groundCell(px, py, side = game.me) {
    const { x, y } = camera.ground(px, py, BASE_HEIGHT);
    return cellAt(side, mirrored(x), y);
  }

  // 포인터 아래에 보이는 건물의 칸. 건물은 키가 커서 바닥만 보면 뒤 칸을 누른 것이 된다.
  function buildingCell(px, py, side = game.me) {
    const { cells } = match.sides[side];
    for (let cell = CELLS - 1; cell >= 0; cell--) { // 아래 줄의 건물이 위 줄을 가리므로 아래 줄부터 본다
      if (!cells[cell]) continue;
      const foot = onScreen(cell, 0.35, side);
      const head = onScreen(cell, 2.7, side);
      const reach = (foot.y - head.y) * 0.55; // 건물 반지름
      const near = Math.min(foot.y, Math.max(head.y, py));
      const along = foot.x + ((head.x - foot.x) * (foot.y - near)) / (foot.y - head.y);
      if (Math.hypot(px - along, py - near) <= reach) return cell;
    }
    const cell = groundCell(px, py, side);
    return cells[cell] ? cell : -1;
  }

  // 카드에서 고른 건물을 지을 빈칸. 고른 것이 없거나 찬 칸이면 -1
  function openCell(px, py) {
    const cell = ui.placing === null ? -1 : groundCell(px, py);
    return mine().cells[cell] === null ? cell : -1;
  }

  const overField = (e) => document.elementFromPoint(e.clientX, e.clientY) === canvas;

  function point(e) {
    ui.hover = -1;
    let foe = -1;
    const inside = overField(e);
    const field = inside && canLook() && camera.onField(e.clientX, e.clientY);
    const way = !field || e.pointerType !== 'mouse' ? 0 : e.clientX < RIM ? -1 : e.clientX >= innerWidth - RIM ? 1 : 0;
    // 전장을 끌다가 닿은 끝이면, 놓은 뒤에 끌던 것과 반대로 밀리지 않게 한 번 벗어났다가 올 때까지 기다린다
    if (way !== rim.way) rim = { way, since: press ? Infinity : performance.now() };
    if (mode === 'play' && inside) {
      const spot = [e.clientX, e.clientY];
      if (ui.lifted >= 0) {
        ui.hover = groundCell(...spot);
      } else {
        const open = openCell(...spot);
        ui.hover = open >= 0 ? open : buildingCell(...spot);
        foe = buildingCell(...spot, 1 - game.me);
      }
    }
    const dragging = ui.lifted >= 0 || (press?.moved && press.field);
    canvas.style.cursor = dragging ? 'grabbing' : ui.hover >= 0 || foe >= 0 ? 'pointer' : field ? 'grab' : '';
  }

  // 손가락을 여럿 대면 첫 손가락만 따른다. 섞이면 한 손가락으로 든 건물을 다른 손가락이 빼앗는다
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
    addEventListener(type, (e) => { if (!e.isPrimary) e.stopImmediatePropagation(); }, true);
  }

  // 건물은 키가 커서 뒤의 빈칸을 가린다. 카드를 들고 거기를 누르면 빈칸에 짓는 것이 먼저고, 그대로 끌고 나가면 건물을 옮긴다
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const cell = mode === 'play' ? buildingCell(e.clientX, e.clientY) : -1;
    const open = mode === 'play' && openCell(e.clientX, e.clientY) >= 0;
    hold(cell >= 0 && !open ? 'building' : 'ground', e, { cell, field: cell < 0 && canLook() && camera.onField(e.clientX, e.clientY) });
  });

  addEventListener('pointermove', (e) => {
    if (press && !e.buttons) { // 창 밖에서 단추를 뗐다
      press = null;
      ui.lifted = -1;
    }
    if (press) {
      if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) {
        press.moved = true;
        if (press.type === 'building') lift();
      }
      if (press.type === 'ground' && press.cell >= 0) {
        if (!stays(press, e)) lift();
      } else if (press.moved && press.field) {
        camera.drag(press.lastX, press.lastY, e.clientX, e.clientY);
        lookAround();
      } else if (press.moved && press.type === 'ground') camera.pan(e.clientX - press.lastX, e.clientY - press.lastY);
      else if (press.type === 'map') lookOnMap(e);
      press.lastX = e.clientX;
      press.lastY = e.clientY;
    }
    point(e);
  });

  // 누른 채로 조금 미끄러졌을 뿐인지. 옮기거나 끌려고 한 것이 아니므로 누른 것으로 본다.
  // 작은 창에서는 칸도 작으므로, 옆 칸으로 옮기는 것까지 막지 않게 칸의 절반까지만 봐준다
  function slipped(from, e) {
    const [one, next] = [onScreen(0, 0), onScreen(COLS, 0)]; // 위아래로 붙은 두 칸
    const most = Math.min(20, Math.hypot(next.x - one.x, next.y - one.y) / 2);
    return Math.hypot(e.clientX - from.x, e.clientY - from.y) < most;
  }

  // 빈칸을 누르고 있는 것으로 볼지. 조금 미끄러졌거나, 눌렀던 빈칸 안에 아직 있다
  function stays(from, e) {
    const open = openCell(e.clientX, e.clientY);
    return slipped(from, e) || (open >= 0 && open === openCell(from.x, from.y));
  }

  addEventListener('pointerup', (e) => {
    const done = press;
    if (!done || e.button !== 0) return;
    press = null;
    if (mode === 'play' && done.type !== 'map') {
      const inField = overField(e);
      const cell = inField ? groundCell(e.clientX, e.clientY) : -1;
      if (done.type === 'card') {
        if (done.again && (!done.moved || (!inField && slipped(done, e)))) pick();
        else if (done.moved && cell >= 0) buildAt(cell, true);
      } else if (done.type === 'building') {
        if (done.moved && ui.lifted < 0) return point(e); // 끄는 동안 자판으로 다른 것을 골랐다
        if (done.moved && !slipped(done, e)) dropBuilding(done.cell, cell);
        else if (ui.selected === done.cell && !done.moved) pick();
        else choose({ selected: done.cell });
      } else if (inField) {
        const open = openCell(e.clientX, e.clientY);
        // 전장은 늘 끌리지만, 기지는 확대했을 때 빈 땅을 눌러야 끌린다. 끌리지 않는 곳에서는 자리를 벗어나지만 않으면 누른 것이다
        const held = !done.field && (camera.zoom === 1 || done.cell >= 0) && stays(done, e);
        if (done.moved && !held) return point(e);
        const foe = buildingCell(e.clientX, e.clientY, 1 - game.me);
        if (open >= 0) buildAt(open, false);
        else if (foe >= 0 || ui.placing === null) peek(foe); // 카드를 들고 빈 땅을 눌러도 카드는 그대로 둔다
      }
    }
    point(e);
  });

  addEventListener('pointercancel', cancel);
  addEventListener('contextmenu', (e) => {
    if (mode !== 'play') return;
    e.preventDefault();
    cancel();
  });
  // 옆으로 굴리면(터치패드나 Shift) 전장을 옆으로 옮긴다
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && canLook()) nudge(e.deltaX);
    else camera.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
  }, { passive: false });

  const leaveRim = () => { rim = { way: 0, since: 0 }; };
  addEventListener('keyup', (e) => {
    if (e.key === 'Meta') sideKeys.clear(); // 맥에서는 Cmd를 누른 동안 뗀 자판을 알려 주지 않는다
    else sideKeys.delete(e.code);
  });
  addEventListener('blur', () => {
    sideKeys.clear();
    leaveRim();
  });
  document.documentElement.addEventListener('pointerleave', leaveRim);
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
      if (hud.closeCodex()) return;
      if (mode === 'watch') return setMode('menu');
      if (mode === 'seek') return stopSeeking();
      if (mode === 'pause') return setMode('play');
    }
    // 한글 자판에서도 되도록 글자가 아니라 자판의 자리(code)를 본다. 숫자판의 숫자도 된다
    if (canLook() && SIDE_KEYS[e.code]) sideKeys.add(e.code);
    else if (canLook() && e.code === 'KeyS') toFight();
    if (mode !== 'play') return;
    const card = Object.keys(CARD_KEYS).indexOf(e.code.replace('Numpad', 'Digit'));
    if (card >= 0) {
      const kind = RACES[mine().race].kinds.flat()[card];
      if (kind !== undefined) toggleCard(kind);
    } else if (e.code === 'KeyM') {
      toggleCard(MINE);
    } else if (ARM_KEYS[e.code]) {
      order('upgrade', Object.keys(ARM_KEYS).indexOf(e.code));
    } else if (e.code === 'KeyB') {
      dropBomb();
    } else if (e.code === 'KeyE') {
      useKey();
    } else if (e.code === 'Escape') {
      // 고른 것이 있으면 취소하고, 없으면 멈춘다
      if (picked()) cancel();
      else pause();
    }
  });

  renderer.onRestore = () => {
    layout();
    hud.repaint();
  };
  addEventListener('resize', layout);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) save();
  });
  // 브라우저는 무언가를 누른 뒤에야 소리를 허락한다. 터치는 손가락을 뗄 때 허락된다.
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => sound.unlock(), true);

  // ---- 시간 ----

  let lastFrame = performance.now();
  let countFrom = lastFrame;
  let frames = 0;
  let fps = 60;
  let lastBeat = lastFrame; // 모니터가 마지막으로 화면을 바꾼 때
  let gaps = []; // 화면이 바뀌는 간격 (ms)
  let usual = 16; // 그중 보통의 간격
  let beats = 0;

  // 빠른 모니터에서는 건너뛰며 그려서 PC의 부담을 줄인다. 멈춰 두거나 다른 게임을 하는 동안에는 더 드물게 그린다.
  function skip(now) {
    gaps.push(now - lastBeat);
    lastBeat = now;
    if (gaps.length === 60) {
      usual = Math.max(4, gaps.sort((a, b) => a - b)[20]); // 가끔 늦거나 이른 것에 흔들리지 않는다
      gaps = [];
    }
    const enough = mode === 'pause' ? STILL_FPS : document.hasFocus() ? ENOUGH_FPS : AWAY_FPS;
    beats = (beats + 1) % Math.max(1, Math.floor(1000 / usual / enough + 0.05));
    return beats !== 0;
  }

  function onTick() {
    settle();
    if (mode === 'play') story.note(match);
    hud.hear(match, game.me);
    sound.absorb(match);
    scene.absorb(match);
  }

  // 시간을 흐르게 한다. 계산하지 못한 시간은 버린다. 그래서 느린 PC에서도 화면이 멈추지 않고, 온라인에서는 상대와 걸음이 맞는다.
  function pass(seconds, most) {
    debt += seconds * TICK_RATE * speed;
    const want = Math.min(most, Math.floor(debt));
    const made = game.advance(want, onTick);
    if (want) resting = made < want;
    debt = resting && want ? 0 : Math.max(0, debt - made) % 1;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    if (skip(now)) return;
    const passed = Math.min(0.25, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    frames++;
    if (now - countFrom >= 500) {
      fps = Math.round((frames * 1000) / (now - countFrom));
      countFrom = now;
      frames = 0;
    }

    if (mode !== 'pause') pass(passed, MAX_STEPS);
    if (mode === 'play') {
      judge(now);
      if (now >= saveAt) save();
    }

    const before = clock;
    const part = resting || match.winner >= 0 ? 1 : debt;
    clock = match.tick + part;

    moveView(now, passed);
    // 그림을 새로 만들 때 같은 캔버스를 쓸 수 있으므로 장면보다 먼저 부른다
    const ahead = plan();
    hud.update({
      match, me: game.me, plan: ahead, mode, ui, speed, fps, camera,
      fight: follow.on && camera.zoom === 1 ? null : follow.spot,
      waiting: [...ahead.cells].map((cell) => onScreen(cell, 1)),
      stalled: game.state === 'wait',
    });
    sound.update({ match, mode, speed, me: game.me, slide: camera.slide });
    scene.draw(match, camera, {
      time: now / 1000,
      part,
      ticks: Math.max(0, clock - before),
      look: {
        side: game.me,
        hover: ahead.cells.has(ui.hover) ? -1 : ui.hover, // 적용을 기다리는 칸에는 놓을 수 없다
        selected: ui.selected,
        foe: ui.foe, // 상대 기지의 칸
        placing: ui.placing,
        lifted: ui.lifted,
        aiming: hud.aiming && !ahead.bombed, // 폭탄이 닿는 곳
      },
      me: game.me,
    });
  }

  // 창이 가려지면 requestAnimationFrame이 멈춘다. 온라인에서는 상대가 기다리지 않게 계산만 이어 가고, 상대를 찾는 일도 멈추지 않는다.
  function pulse() {
    const now = performance.now();
    if (now - lastFrame < 400) return;
    if (mode === 'seek') lobby.look();
    if (!online) return;
    pass(Math.min(5, (now - lastFrame) / 1000), 5 * TICK_RATE);
    lastFrame = now;
  }

  // 오래 가려진 창에서는 브라우저가 setInterval을 1분에 한 번으로 줄여서 판이 끊긴다. 따로 도는 Worker의 시계는 줄이지 않으므로 함께 쓴다
  let pacer = null;
  function keepPulse() {
    if (pacer) return;
    setInterval(pulse, 500);
    try {
      pacer = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 500);'], { type: 'text/javascript' })));
      pacer.onmessage = pulse;
    } catch {
      pacer = 'none'; // Worker를 막아 둔 곳
    }
  }

  // 시험할 때 콘솔에서 상태를 본다
  window.defense = {
    game: () => game, match: () => match, mode: () => mode, story: () => story, ui, camera, follow, renderer, scene, sound, start: startMatch,
  };

  hud.showSound(sound.muted);
  const [, late, chosen] = /^#(late-)?(\w+)$/.exec(location.hash) ?? [];
  if (RACES[chosen]) {
    race = chosen;
    startLocal(opponent(), late ? LATE_SECONDS : 0);
  } else {
    openMenu();
  }
  connect();
  requestAnimationFrame(frame);

  // claude.ai에 새 판이 올라오면 열려 있던 페이지도 저절로 새로 열린다. 컴퓨터와 하던 판은 멈춘 채로 이어서 연다.
  const hot = window.claude?.hot;
  hot?.snapshot?.(() => {
    save();
    return { playing: !online && !ending && (mode === 'play' || mode === 'pause') };
  });
  hot?.ready?.((last) => {
    if (!last?.playing || !kept || mode !== 'menu') return;
    resumeSaved();
    setMode('pause');
  });
}

runDefense();
