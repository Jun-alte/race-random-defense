// 온라인 대전 시험. 가짜 통신(fake-room.js)과 가짜 시계로 여러 사람의 화면을 한 페이지에서 빠르게 돌린다.
// 어떤 시험을 할지는 주소 뒤에 붙인다. 통신은 따로 적지 않으면 지연 40~250ms, 중간 값 10% 건너뜀이다.
//   #test=sync,seed=1,n=4,minutes=5,cuts=3   봇끼리 싸우는 동안 두 화면의 모든 틱이 같은지. cuts는 2~5초 끊기는 횟수
//        min=40,max=250,skip=0.1,slow=0.0003  통신 상태와 화면이 멈칫하는 비율 바꾸기 (다른 시험에도 쓸 수 있다)
//        every=100                            한쪽 화면만 이만큼(ms)마다 그린다. 느린 PC
//   #test=finish,seed=1,n=4                  승부가 날 때까지. 먼저 끝난 쪽은 바로 떠난다
//   #test=hidden                             한쪽이 숨은 탭이라 1초에 한 번만 계산할 때
//   #test=break                              떠남, 창 닫힘, 신호 없음, 긴 끊김, 방이 끝남, 상태가 어긋남
//   #test=junk,n=10                          상대가 이상한 값을 보낼 때
//   #test=lobby,n=40                         2·3·5·8명이 거의 동시에 상대를 기다릴 때

import { Lobby } from '../src/net/lobby.js';
import { Bot } from '../src/rules/bot.js';
import { CELLS, RACES, TICK_RATE, UNITS, UPGRADES } from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { Random } from '../src/rules/random.js';

const out = document.getElementById('out');
const print = (text) => { out.textContent += `${text}\n`; };
const options = Object.fromEntries(location.hash.slice(1).split(',').map((pair) => pair.split('=')));
const option = (name, fallback) => (options[name] === undefined ? fallback : Number(options[name]));
const fixed = (value, digits = 1) => Number(value.toFixed(digits));
const total = (list) => list.reduce((sum, v) => sum + v, 0);
const atRank = (list, rank) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * rank))] ?? 0;
let failures = 0;
const verdict = (good) => {
  if (!good) failures++;
  return good ? '맞음' : '*** 틀림 ***';
};
window.addEventListener('unhandledrejection', ({ reason }) => { print(`*** 처리되지 않은 오류 *** ${reason?.stack ?? reason}`); });

// ---- 가짜 화면 ----

function openNet(seed, more) {
  const random = new Random(seed);
  const luck = new Random(seed + 5000);
  Math.random = () => luck.next(); // 로비가 내는 시작값도 시험마다 같게 한다
  return new window.FakeHub({
    manual: true,
    random: () => random.next(),
    delay: [option('min', 40), option('max', 250)],
    skip: option('skip', 0.1),
    ...more,
  });
}

// 판에 있는 모든 값을 정수 하나로 줄인다
const FULL_FLOAT = new Float64Array(1);
const FULL_BITS = new Int32Array(FULL_FLOAT.buffer);
function fullSum(match) {
  const { battle } = match;
  let sum = match.tick;
  const mix = (value) => {
    sum = Math.imul(sum ^ value, 0x9e3779b1);
    sum ^= sum >>> 13;
  };
  const mixFloat = (value) => {
    [FULL_FLOAT[0]] = [value];
    mix(FULL_BITS[0]);
    mix(FULL_BITS[1]);
  };
  for (const list of Object.values(battle)) {
    if (!ArrayBuffer.isView(list) || list.length < battle.top) continue;
    if (list === battle.newX || list === battle.newY || list === battle.cursor) continue; // 계산하다 남은 값
    const bits = list instanceof Float32Array ? new Int32Array(list.buffer) : list;
    for (let i = 0; i < battle.top; i++) mix(bits[i]);
  }
  for (const shot of battle.shots) for (const v of Object.values(shot)) mixFloat(Number(v));
  mix(battle.nextId);
  battle.free.forEach((slot) => mix(slot));
  for (const me of match.sides) mixFloat(me.hp);
  const text = JSON.stringify([match.sides, match.winner, match.spawnAt]);
  for (let i = 0; i < text.length; i++) mix(text.charCodeAt(i));
  return sum;
}

// main.js처럼 시간을 모아서 advance를 부르는 화면. 자기 봇의 조작만 보내고, 틱마다 판 전체의 값을 적어 둔다
class FakeScreen {
  constructor(net, seat, { seed = 1, every = 16.7, bot = true, onTick } = {}) {
    this.net = net;
    this.duel = seat.duel;
    this.random = new Random(seed);
    this.every = every;
    this.onTick = onTick;
    this.sums = [];
    this.asked = []; // 보낸 조작의 시각
    this.waits = []; // 조작을 보낸 뒤 적용될 때까지 걸린 시간
    this.refused = 0; // 보냈는데 적용되지 못한 조작
    this.stops = []; // 상대의 값이 늦어서 멈춘 시간 (한 화면보다 짧은 것은 보이지 않으므로 뺀다)
    this.delays = []; // 틱마다의 지연
    this.states = new Set();
    this.debt = 0;
    this.last = net.now();
    this.stopped = false;

    const { duel } = this;
    const { match, me } = duel;
    const screen = this;
    match.command = function command(side, ...order) {
      const done = Match.prototype.command.call(this, side, ...order);
      if (this === match && side === me) {
        screen.waits.push(net.now() - screen.asked.shift());
        if (!done) screen.refused++;
      }
      return done;
    };
    const chair = Object.create(match, { command: { value: (side, ...order) => this.order(...order) } });
    this.bot = bot ? new Bot(chair, me) : null;
    this.frame();
  }

  order(...order) {
    const sent = this.duel.command(...order);
    if (sent) this.asked.push(this.net.now());
    return sent;
  }

  frame() {
    if (this.stopped) return;
    const now = this.net.now();
    this.debt += (Math.min(250, now - this.last) * TICK_RATE) / 1000;
    this.last = now;
    const { stalledAt } = this.duel;
    const made = this.duel.advance(Math.min(8, Math.floor(this.debt)), () => this.tick());
    if (made && stalledAt >= 0 && now - stalledAt > 20) this.stops.push(now - stalledAt);
    this.debt = Math.max(0, this.debt - made); // 숨은 탭에서는 바란 것보다 많이 계산한다
    if (this.debt >= 1) this.debt = 0;
    this.states.add(this.duel.state);
    const slow = this.random.next() < option('slow', 0.0003) ? 100 + this.random.next() * 300 : 0; // 가끔 화면이 멈칫한다
    this.net.later(() => this.frame(), this.every * (0.9 + this.random.next() * 0.2) + slow);
  }

  tick() {
    const { duel, random } = this;
    this.sums.push(fullSum(duel.match));
    this.delays.push(duel.delay * 50);
    this.onTick?.(duel);
    if (!this.bot || duel.match.winner >= 0) return;
    if (!duel.busy) this.bot.step();
    if (random.next() < 0.01) {
      // 앞의 조작이 적용되기 전에 여러 조작을 한꺼번에 한다. 안 되는 조작도 섞는다
      const cell = () => random.int(CELLS + 2);
      for (let k = 0; k < 4; k++) this.order('build', random.int(UNITS.length + 2), cell());
      for (let k = 0; k < 2; k++) {
        this.order('upgrade', random.int(UPGRADES.length + 1));
        this.order('move', cell(), cell());
        this.order('bomb');
      }
      this.order('move', cell(), cell());
      this.order('hire', 0);
      this.order('deepen', 0);
      this.order('sell', cell());
    }
  }
}

function openSeat(net, race, onDuel) {
  const tab = net.open();
  const seat = { tab, race, duel: null, duels: 0, changes: 0 };
  seat.lobby = new Lobby(tab.room, {
    onChange: () => { seat.changes++; },
    onDuel: (duel) => {
      seat.duel = duel;
      seat.duels++;
      onDuel?.(seat);
    },
  }, net);
  return seat;
}

// 두 사람을 로비에서 만나게 한다
async function meetUp(net, races, hp = Infinity) {
  const seats = races.map((race) => openSeat(net, race, ({ duel }) => {
    for (const side of duel.match.sides) side.hp = hp;
  }));
  for (const seat of seats) seat.lobby.seek(seat.race);
  for (let i = 0; i < 300 && !seats.every((seat) => seat.duel); i++) await net.run(100);
  if (!seats.every((seat) => seat.duel)) throw new Error('로비에서 만나지 못했다');
  return seats;
}

const racesFor = (seed) => [['undead', 'machine'], ['kingdom', 'plant'], ['monster', 'alien'], ['machine', 'kingdom']][seed % 4];

// 두 화면이 모두 계산한 틱까지 견주어, 처음으로 다른 틱을 돌려준다. 모두 같으면 -1
function firstDifference([a, b]) {
  const shared = Math.min(a.sums.length, b.sums.length);
  for (let i = 0; i < shared; i++) if (a.sums[i] !== b.sums[i]) return i + 1;
  return -1;
}

function report(net, screens, started) {
  const seconds = (net.now() - started) / 1000;
  const waits = screens.flatMap((s) => s.waits);
  const stops = screens.map((s) => s.stops);
  return `조작 ${screens.map((s) => s.waits.length).join('·')}개 (적용 안 된 것 ${total(screens.map((s) => s.refused))}), ` +
    `적용까지 중간 ${Math.round(atRank(waits, 0.5))}ms 느린 5% ${Math.round(atRank(waits, 0.95))}ms, 지연 평균 ${screens.map((s) => Math.round(total(s.delays) / s.delays.length)).join('·')}ms 끝 ${screens.map((s) => s.duel.delay * 50).join('·')}ms, ` +
    `멈춤 ${stops.map((s) => `${s.length}번 ${fixed(total(s) / 1000)}초`).join(' · ')}, 보내기 한 사람이 1초에 ${fixed(net.sent / 2 / seconds)}번, 가장 큰 값 ${net.largest}바이트`;
}

// ---- 시험 ----

async function testSync() {
  const goal = option('minutes', 5) * 60 * TICK_RATE;
  for (let seed = option('seed', 1); seed < option('seed', 1) + option('n', 1); seed++) {
    const net = openNet(seed);
    const races = racesFor(seed);
    const seats = await meetUp(net, races);
    const started = net.now();
    net.sent = 0;
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, { seed: seed * 10 + i, every: i ? option('every', 16.7) : 16.7 }));
    const random = new Random(seed + 900);
    for (let i = 0; i < option('cuts', 3); i++) {
      const { tab } = seats[random.int(2)];
      net.later(() => tab.cut(2000 + random.next() * 3000), 20000 + random.next() * (goal * 50 - 40000));
    }
    let peak = 0;
    while (screens.some((s) => s.sums.length < goal) && net.now() - started < goal * 75) {
      await net.run(1000);
      peak = Math.max(peak, total(screens[0].duel.match.battle.counts));
    }
    const ticks = screens.map((s) => s.sums.length);
    const wrong = firstDifference(screens);
    const good = wrong < 0 && Math.min(...ticks) >= goal && screens.every((s) => s.duel.state === 'play' && !s.refused);
    print(`시작값 ${seed} ${races.map((r) => RACES[r].name).join(' 대 ')}: ${verdict(good)}. ${ticks.join('·')}틱(${fixed(Math.min(...ticks) / TICK_RATE / 60)}분) 가운데 ` +
      `${wrong < 0 ? '다른 틱 없음' : `${wrong}틱부터 다름`}, 상태 ${screens.map((s) => s.duel.state).join('·')}, 유닛 최대 ${peak}명`);
    print(`    ${report(net, screens, started)}`);
  }
}

async function testFinish() {
  for (let seed = option('seed', 1); seed < option('seed', 1) + option('n', 4); seed++) {
    const net = openNet(seed);
    const seats = await meetUp(net, racesFor(seed), option('hp', 20000));
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, {
      seed: seed * 10 + i,
      onTick: (duel) => { if (duel.match.winner >= 0) duel.close(); },
    }));
    for (let i = 0; i < 900 && screens.some((s) => s.duel.match.winner < 0); i++) await net.run(1000);
    const ends = screens.map(({ duel: { match } }) => `${match.tick}틱에 ${match.winner}번`);
    const good = ends[0] === ends[1] && screens[0].duel.match.winner >= 0 && firstDifference(screens) < 0
      && screens.every((s) => s.duel.state === 'play' || s.duel.state === 'wait');
    print(`시작값 ${seed}: ${verdict(good)}. 두 화면의 승부 ${ends.join(' / ')}, 상태 ${screens.map((s) => s.duel.state).join('·')}`);
  }
}

async function testHidden() {
  for (let seed = option('seed', 1); seed < option('seed', 1) + option('n', 3); seed++) {
    const net = openNet(seed);
    const seats = await meetUp(net, racesFor(seed));
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, { seed: seed * 10 + i }));
    await net.run(20000);
    const measure = async (name, ms) => {
      for (const s of screens) Object.assign(s, { stops: [], waits: [] });
      const from = screens.map((s) => s.sums.length);
      await net.run(ms);
      print(`  ${name}: 1초에 ${screens.map((s, i) => fixed((s.sums.length - from[i]) / (ms / 1000))).join('·')}틱, 멈춤 ${screens.map((s) => `${s.stops.length}번 ${fixed(total(s.stops) / 1000)}초`).join(' · ')}, ` +
        `적용까지 중간 ${screens.map((s) => Math.round(atRank(s.waits, 0.5))).join('·')}ms, 지연 ${screens.map((s) => s.duel.delay * 50).join('·')}ms`);
    };
    print(`시작값 ${seed}`);
    await measure('둘 다 보고 있음', 30000);
    screens[1].every = 1005;
    seats[1].tab.hide(true);
    await measure('한쪽이 다른 탭을 봄 (처음 10초)', 10000);
    await measure('한쪽이 다른 탭을 봄 (그 뒤 60초)', 60000);
    screens[1].every = 16.7;
    seats[1].tab.hide(false);
    await measure('돌아옴 (처음 10초)', 10000);
    await measure('돌아옴 (그 뒤 30초)', 30000);
    print(`  ${verdict(firstDifference(screens) < 0 && screens.every((s) => s.duel.state === 'play'))}: 두 화면이 ${firstDifference(screens) < 0 ? '같음' : '다름'}`);
  }
}

// 상태가 바뀔 때까지 돌리고 걸린 시간을 돌려준다
async function untilState(net, duel, states, limit = 60000) {
  const from = net.now();
  while (!states.includes(duel.state) && net.now() - from < limit) await net.run(50);
  return net.now() - from;
}

async function testBreak() {
  const start = async (seed) => {
    const net = openNet(seed);
    const seats = await meetUp(net, racesFor(seed));
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, { seed: seed * 10 + i }));
    await net.run(15000);
    return { net, seats, screens, duels: seats.map((seat) => seat.duel) };
  };
  const ended = (screens) => screens.map((s) => s.duel.state).join('·');

  {
    const { net, duels, screens } = await start(1);
    duels[0].close();
    const time = await untilState(net, duels[1], ['left']);
    print(`상대가 판을 떠남: ${verdict(duels[1].state === 'left' && time < 1500)}. ${Math.round(time)}ms 뒤 ${duels[1].state}, 떠난 쪽의 조작 ${duels[0].command('deepen', 0)}`);
    await net.run(5000);
    print(`    방에 남은 사람 ${[...net.rooms.values()].map((room) => room.size).join(', ')} (로비, 둘만의 방), 로비 상태 ${screens.length && duels[0].closed}`);
  }
  {
    const { net, duels, seats } = await start(2);
    seats[0].tab.close();
    const wait = await untilState(net, duels[1], ['wait', 'left']);
    const time = wait + await untilState(net, duels[1], ['left']);
    print(`상대가 창을 닫음: ${verdict(duels[1].state === 'left' && time < 12000)}. ${Math.round(wait)}ms 뒤 wait, ${Math.round(time)}ms 뒤 left`);
  }
  {
    const { net, duels, screens } = await start(3);
    screens[0].stopped = true;
    const time = await untilState(net, duels[1], ['left']);
    print(`방에는 있지만 신호가 없음: ${verdict(duels[1].state === 'left' && time > 19000 && time < 24000)}. ${Math.round(time)}ms 뒤 ${duels[1].state}`);
  }
  {
    const { net, duels, seats } = await start(4);
    seats[0].tab.cut(60000);
    const [mine, other] = await Promise.all([0, 1].map((i) => untilState(net, duels[i], ['left'], 40000)));
    print(`한쪽이 1분 동안 끊김: ${verdict(duels.every((d) => d.state === 'left'))}. 끊긴 쪽 ${Math.round(mine)}ms, 남은 쪽 ${Math.round(other)}ms 뒤 left`);
  }
  {
    let good = 0;
    const times = [];
    for (let seed = 10; seed < 30; seed++) {
      const { net, duels, seats, screens } = await start(seed);
      const before = screens[1].sums.length;
      seats[seed % 2].tab.cut(2000 + (seed - 10) * 160);
      await untilState(net, duels[1], ['wait'], 5000);
      times.push(await untilState(net, duels[1], ['play'], 12000));
      await net.run(5000);
      if (duels.every((d) => d.state === 'play') && screens[1].sums.length > before + 60 && firstDifference(screens) < 0) good++;
    }
    print(`2~5초 끊겼다 이어짐: ${verdict(good === 20)}. 20번 가운데 ${good}번 이어서 계속됨, 멈춘 시간 ${fixed(Math.min(...times) / 1000)}~${fixed(Math.max(...times) / 1000)}초`);
  }
  {
    const { net, duels, seats, screens } = await start(5);
    const name = duels[0].room.name;
    seats[0].tab.lose('upstream_error', name);
    await net.run(1000);
    seats[1].tab.lose('limit_reached', name);
    await net.run(10000);
    const speed = screens[0].sums.length;
    await net.run(10000);
    print(`둘만의 방이 끝나서 다시 들어감: ${verdict(duels.every((d) => d.state === 'play') && screens[0].sums.length - speed > 180 && firstDifference(screens) < 0)}. 상태 ${ended(screens)}`);
  }
  {
    const { net, duels, seats } = await start(6);
    seats[0].tab.lose('revoked');
    await net.run(200);
    const mine = duels[0].state;
    const time = await untilState(net, duels[1], ['left']);
    print(`한쪽의 권한이 사라짐: ${verdict(mine === 'left' && duels[1].state === 'left')}. 그쪽은 바로 ${mine}, 상대는 ${Math.round(time)}ms 뒤 ${duels[1].state}`);
  }
  const damages = {
    '골드 1': ({ match }) => { match.sides[0].gold++; },
    '유닛 하나의 위치': ({ match: { battle } }) => { battle.x[battle.id.findIndex(Boolean)] += 0.001; },
    '유닛 하나의 체력': ({ match: { battle } }) => { battle.hp[battle.id.findIndex(Boolean)] -= 0.01; },
    '탑의 체력': ({ match }) => { match.sides[1].hp = 1e9; },
    '성벽 한 토막': ({ match }) => { match.sides[1].walls[3]--; },
    '건물 하나': ({ match }) => { match.sides[0].cells[23] = { kind: 0, queue: 0, miners: 0 }; },
  };
  for (const [name, damage] of Object.entries(damages)) {
    const { net, duels } = await start(7);
    // 출전은 첫 파도 뒤에도 배치 열에 따라 시차가 있다. 실제 유닛이 생긴 다음 바꾼다.
    if (name.startsWith('유닛')) {
      for (let i=0; i<200 && !duels[1].match.battle.id.some(Boolean); i++) await net.run(100);
      if (!duels[1].match.battle.id.some(Boolean)) throw Error('상태 비교에 필요한 유닛이 없습니다.');
    }
    damage(duels[1]);
    const times = await Promise.all(duels.map((d) => untilState(net, d, ['broken'], 10000)));
    print(`한쪽의 ${name} 고침: ${verdict(duels.every((d) => d.state === 'broken'))}. ${times.map(Math.round).join('·')}ms 뒤 ${duels.map((d) => d.state).join('·')}`);
  }
}

const JUNK = [
  1, 'x', true, [], {}, [1, 2, 3], { open: 5 }, { open: 'a', ack: 'b', tick: 'c', log: 'd', sum: 'e', spare: 'f' },
  (v) => ({ ...v, open: v.open + 500 }), // 상대 틱을 앞지르는 값
  (v) => ({ ...v, open: 1e15, tick: 1e15 }),
  (v) => ({ ...v, open: -1 }),
  (v) => ({ ...v, open: v.open + 0.5 }),
  (v) => ({ ...v, open: 0, ack: 0, tick: 0 }), // 뒤로 가는 값
  (v) => ({ ...v, ack: v.ack + 1000 }),
  (v) => ({ ...v, tick: v.tick + 1000 }),
  (v) => ({ ...v, log: null }),
  (v) => ({ ...v, log: [null, 3, 'x'] }),
  (v) => ({ ...v, log: [[v.open - 1]] }),
  (v) => ({ ...v, log: [[v.open - 1, 999999]] }), // 범위를 넘는 칸 번호
  (v) => ({ ...v, log: [[v.open - 1, -5]] }),
  (v) => ({ ...v, log: [[v.open - 1, 'build']] }),
  (v) => ({ ...v, log: [[v.open - 1, { a: 1 }]] }),
  (v) => ({ ...v, log: [[v.open + 3, 0]] }),
  (v) => ({ ...v, log: [[v.open - 1, 0], [v.open - 2, 0]] }),
  (v) => ({ ...v, log: Array.from({ length: 200 }, (_, i) => [i, 1]) }),
  (v) => ({ ...v, sum: null }),
  (v) => ({ ...v, sum: [v.tick + 100, 1] }),
  (v) => ({ ...v, sum: [3, 1] }),
  (v) => ({ ...v, sum: [0, 'x'] }),
  (v) => ({ ...v, spare: 1e9 }),
  (v) => ({ ...v, spare: null }),
  (v) => ({ ...v, lag: 1e9 }),
  (v) => ({ ...v, lag: undefined }),
  (v) => ({ ...v, tick: null, end: { toString: 'left' } }),
];
const LOBBY_JUNK = [
  1, 'x', [], {}, { state: 'seek' }, (v) => ({ ...v, race: 'elf' }), (v) => ({ ...v, race: 'constructor' }), (v) => ({ ...v, race: ['undead'] }),
  (v) => ({ ...v, seed: 'x' }), (v) => ({ ...v, seed: -1 }), (v) => ({ ...v, seed: 1e20 }), (v) => ({ ...v, since: null }), (v) => ({ ...v, since: 'now' }),
  (v) => ({ ...v, state: 'win' }), (v) => ({ ...v, v: 1 }), (v) => ({ ...v, pick: { a: 1 } }), (v) => ({ ...v, pick: 'duel-x' }),
];

async function testJunk() {
  const random = new Random(77);
  const make = (junk, real) => (typeof junk === 'function' ? junk(real) : junk);
  for (let seed = option('seed', 1); seed < option('seed', 1) + option('n', 6); seed++) {
    const net = openNet(seed);
    const seats = await meetUp(net, racesFor(seed));
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, { seed: seed * 10 + i }));
    await net.run(5000);
    // 제대로 된 값 사이사이에 이상한 값을 끼워 넣는다
    let sent = 0;
    for (let i = 0; i < 600; i++) {
      const seat = seats[random.int(2)];
      const view = seat.tab.views.get(seat.duel.room.name);
      const junk = JUNK[random.int(JUNK.length)];
      if (view?.mine.duel) {
        view.presence({ duel: make(junk, view.mine.duel) });
        view.send();
        sent++;
      }
      await net.run(100);
    }
    await net.run(3000);
    const good = firstDifference(screens) < 0 && screens.every((s) => s.duel.state === 'play' && s.sums.length > 900);
    print(`시작값 ${seed}: ${verdict(good)}. 이상한 값 ${sent}개를 섞어도 ${screens.map((s) => s.sums.length).join('·')}틱이 ${firstDifference(screens) < 0 ? '같음' : '다름'}, 상태 ${screens.map((s) => s.duel.state).join('·')}`);

    // 이제부터 이상한 값만 보낸다
    screens[0].stopped = true;
    const view = seats[0].tab.views.get(seats[0].duel.room.name);
    const real = view.mine.duel;
    const spam = () => {
      if (view.over || seats[1].duel.state === 'left') return;
      view.presence({ duel: make(JUNK[random.int(JUNK.length)], real) });
      net.later(spam, 100);
    };
    spam();
    const time = await untilState(net, seats[1].duel, ['left'], 40000);
    print(`    이상한 값만 보내면 ${Math.round(time)}ms 뒤 ${seats[1].duel.state}: ${verdict(seats[1].duel.state === 'left')}`);
  }

  // 모양은 맞지만 거짓인 값: 확정한 틱의 조작을 숨긴다
  {
    const net = openNet(50);
    const seats = await meetUp(net, racesFor(1));
    const screens = seats.map((seat, i) => new FakeScreen(net, seat, { seed: 500 + i }));
    await net.run(5000);
    const view = seats[0].tab.views.get(seats[0].duel.room.name);
    for (let i = 0; i < 1200 && screens.every((s) => s.duel.state === 'play'); i++) {
      if (view.mine.duel.log.length) {
        view.presence({ duel: { ...view.mine.duel, log: [] } });
        view.send();
      }
      await net.run(100);
    }
    await net.run(5000);
    print(`조작을 숨긴 값: ${verdict(screens.every((s) => s.duel.state === 'broken'))}. 두 화면이 달라진 것을 알아채고 ${screens.map((s) => s.duel.state).join('·')}`);
  }

  // 로비에 이상한 값을 적은 사람들이 있어도 나머지는 짝이 된다
  {
    let good = 0;
    const tries = 20;
    for (let k = 0; k < tries; k++) {
      const net = openNet(100 + k);
      const seats = ['undead', 'machine'].map((race) => openSeat(net, race));
      const pests = Array.from({ length: 4 }, () => net.open());
      for (const seat of seats) seat.lobby.seek(seat.race);
      const real = { v: seats[0].tab.views.get('').mine.lobby.v, state: 'seek', race: 'undead', seed: 5, since: 0, pick: null };
      for (let i = 0; i < 150; i++) {
        for (const pest of pests) pest.room.presence({ lobby: make(LOBBY_JUNK[random.int(LOBBY_JUNK.length)], real) }).catch(() => {});
        await net.run(100);
      }
      if (seats.every((seat) => seat.duels === 1) && seats[0].duel.peer === seats[1].tab.label) good++;
    }
    print(`로비의 이상한 값: ${verdict(good === tries)}. ${tries}번 가운데 ${good}번 제대로 짝이 됨`);
  }
}

// 짝이 바르게 지어졌는지. 틀렸으면 까닭을 돌려준다
function wrongPairs(seats) {
  const byLabel = new Map(seats.map((seat) => [seat.tab.label, seat]));
  for (const seat of seats) {
    if (seat.duels > 1) return '한 사람이 판을 두 번 시작함';
    if (!seat.duel) continue;
    const other = byLabel.get(seat.duel.peer);
    if (!other?.duel || other.duel.peer !== seat.tab.label) return '한쪽만 시작함';
    if (seat.duel.me + other.duel.me !== 1) return '진영 번호가 겹침';
    if (JSON.stringify(seat.duel.match.sides) !== JSON.stringify(other.duel.match.sides)) return '시작 상태가 다름';
    if (seat.duel.match.sides[seat.duel.me].race !== seat.race) return '고른 종족이 다름';
  }
  return '';
}

async function testLobby() {
  const names = Object.keys(RACES);
  const tries = option('n', 40);
  // 거의 동시에 연 사람들이 거의 동시에 기다린다
  for (const count of [2, 3, 5, 8]) {
    const times = [];
    const problems = [];
    for (let k = 0; k < tries; k++) {
      const net = openNet(k * 10 + count);
      const random = new Random(k * 10 + count + 3);
      const seats = [];
      const begun = new Map();
      for (let i = 0; i < count; i++) {
        await net.run(random.int(400));
        const seat = openSeat(net, names[random.int(names.length)], (s) => {
          if (seats.length === count) times.push(net.now() - begun.get(s)); // 남았다가 나중에 온 사람과 만난 것은 뺀다
        });
        seats.push(seat);
        net.later(() => {
          begun.set(seat, net.now());
          seat.lobby.seek(seat.race);
        }, random.int(1500));
      }
      await net.run(20000);
      const paired = seats.filter((seat) => seat.duel);
      const alone = seats.filter((seat) => !seat.duel);
      let problem = wrongPairs(seats);
      if (!problem && paired.length !== count - (count % 2)) problem = `짝이 된 사람 ${paired.length}명`;
      if (!problem && !alone.every(({ lobby }) => lobby.card.state === 'seek' && lobby.waiting === 0)) problem = '남은 사람이 기다리지 않음';
      if (!problem && !seats.every(({ lobby }) => lobby.here === count - 1)) problem = '여기 있는 사람 수가 틀림';
      if (!problem && alone.length) {
        // 나중에 온 사람은 남아 있던 사람과 짝이 된다
        const late = openSeat(net, 'undead');
        seats.push(late);
        await net.run(2000);
        late.lobby.seek('undead');
        await net.run(10000);
        problem = wrongPairs(seats) || (late.duel && alone[0].duel ? '' : '나중에 온 사람과 짝이 되지 않음');
      }
      if (problem) problems.push(`${k}: ${problem}`);
    }
    print(`${count}명: ${verdict(!problems.length)}. ${tries}번 가운데 ${tries - problems.length}번 맞음, 기다린 시간 중간 ${fixed(atRank(times, 0.5) / 1000)}초 느린 5% ${fixed(atRank(times, 0.95) / 1000)}초 최대 ${fixed(Math.max(...times) / 1000)}초 ${problems.slice(0, 5).join(', ')}`);
  }

  // 여섯 명 가운데 한 명은 아무 때나 그만두고, 한 명은 창을 닫고, 한 명은 찾는 중이라고 적어 둔 채 대답하지 않는다
  {
    const problems = [];
    for (let k = 0; k < tries; k++) {
      const net = openNet(k + 7000);
      const random = new Random(k + 8000);
      const seats = Array.from({ length: 5 }, () => openSeat(net, names[random.int(names.length)]));
      for (const seat of seats) net.later(() => seat.lobby.seek(seat.race), random.int(1500));
      const [quitter, closer] = seats;
      net.later(() => quitter.lobby.cancel(), 1500 + random.int(2500));
      net.later(() => closer.tab.close(), 1500 + random.int(2500));
      const dead = net.open();
      net.later(() => {
        dead.room.presence({ lobby: { ...seats[2].tab.views.get('').mine.lobby, seed: 123, since: random.int(2) ? 0 : 1e15, pick: null } });
      }, 1600);
      await net.run(45000);
      // 떠난 사람과 이미 시작했던 사람은 혼자 남았어도 정상이다
      const gone = [quitter, closer];
      const rest = seats.filter((seat) => !gone.includes(seat));
      const honest = rest.filter((seat) => !seat.duel || !gone.some((g) => g.tab.label === seat.duel.peer));
      let problem = wrongPairs(honest);
      const waiting = honest.filter((seat) => !seat.duel);
      if (!problem && waiting.length > 1) problem = `${waiting.length}명이 서로 두고 기다림`;
      if (!problem && !quitter.duel && quitter.lobby.card.state !== 'idle') problem = '그만둔 사람이 아직 찾고 있음';
      if (problem) problems.push(`${k}: ${problem}`);
    }
    print(`그만두거나 닫거나 대답 없는 사람이 섞임: ${verdict(!problems.length)}. ${tries}번 가운데 ${tries - problems.length}번 맞음 ${problems.slice(0, 5).join(', ')}`);
  }

  // 규칙이 다른 페이지와는 짝이 되지 않는다. 판이 끝나면 다시 찾을 수 있다
  {
    const net = openNet(9000);
    const [a, b] = [openSeat(net, 'undead'), openSeat(net, 'machine')];
    const old = net.open();
    a.lobby.seek('undead');
    await net.run(1500);
    old.room.presence({ lobby: { ...a.tab.views.get('').mine.lobby, v: 12345, seed: 9, since: 0 } });
    await net.run(8000);
    print(`규칙이 다른 페이지: ${verdict(!a.duel && a.lobby.waiting === 0 && a.lobby.here === 2 && a.lobby.card.pick === null)}. 여기 ${a.lobby.here}명, 기다리는 사람 ${a.lobby.waiting}명`);
    b.lobby.seek('machine');
    await net.run(6000);
    const first = [a.duel, b.duel];
    const waiting = b.lobby.waiting;
    first.forEach((duel) => duel.close());
    await net.run(500);
    const idle = [a, b].map((seat) => seat.lobby.card.state).join('·');
    for (const seat of [a, b]) {
      seat.duel = null;
      seat.lobby.seek(seat.race);
    }
    await net.run(6000);
    const again = [a, b].every((seat) => seat.duel && !first.includes(seat.duel)) && a.duel.room.name !== first[0].room.name;
    const screens = [a, b].map((seat, i) => new FakeScreen(net, seat, { seed: i }));
    await net.run(20000);
    print(`한 판 더: ${verdict(waiting === 0 && idle === 'idle·idle' && again && firstDifference(screens) < 0 && screens[0].sums.length > 300)}. 끝난 뒤 ${idle}, 새 판에서 ${screens[0].sums.length}틱 같음`);
  }
}

const started = performance.now();
const tests = { sync: testSync, finish: testFinish, hidden: testHidden, break: testBreak, junk: testJunk, lobby: testLobby };
try {
  if (UNITS.length === 0) throw new Error('유닛이 없다');
  await tests[options.test ?? 'sync']();
} catch (error) {
  failures++;
  print(`*** 오류 *** ${error.stack}`);
}
print(`${failures ? `틀린 것 ${failures}개` : '모두 맞음'}, 걸린 시간 ${fixed((performance.now() - started) / 1000)}초`);
