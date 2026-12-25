// 규칙 시험. 어떤 시험을 할지는 주소 뒤에 붙인다.
//   #test=same,a=kingdom,b=spirit   같은 시작값이면 결과가 같은지. a와 b가 없으면 네 종족이 모두 나오게 두 판을 본다
//   #test=round,n=4            같은 레벨 건물끼리 돌아가며 싸우기
//   #test=merge,n=4            합성한 건물이 재료 3채보다 센지
//   #test=tune,rounds=16       같은 레벨끼리 비슷해지도록 체력과 공격력을 고친 값 찾기
//   #test=fit,level=0,rounds=5 왕국군과 정령족의 유닛을 언데드와 기계족의 평균에 맞춘 값 찾기. rounds=0이면 재기만 한다
//   #test=match,seed=1,n=4,both=1,a=undead,b=machine,la=1,lb=2,pa=swarm   컴퓨터끼리 한 판
//        la, lb는 BOT_LEVELS의 번호, pa, pb는 고집하는 방법(StubbornBot), A.mines=0은 a의 봇의 설정 하나 바꾸기
//        both=1이면 같은 시작값으로 자리를 바꿔 한 판 더 한다. 결과는 늘 a의 눈으로 적는다
//   #test=speed,seed=1         한 판을 하면서 match.step()이 걸리는 시간
//   #test=map,seed=1,at=2-5-9  몇 분째에 유닛이 어떻게 퍼져 있는지 위에서 본 그림

import { Battle } from '../src/rules/battle.js';
import { BOT_LEVELS, Bot } from '../src/rules/bot.js';
import {
  COLS, EDGE, HALF_DEPTH, LANE_WIDTH, LEVEL_NAMES, LEVEL_POWER, MINE, RACES, SPAWN_EVERY, TICK_RATE, TOWER_HP,
  TOWER_RADIUS, TOWER_X, UNITS, UNITS_PER_BUILDING, WALL, laneY,
} from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { Random } from '../src/rules/random.js';

const out = document.getElementById('out');
const print = (text) => { out.textContent += `${text}\n`; };
const options = Object.fromEntries(location.hash.slice(1).split(',').map((pair) => pair.split('=')));
const option = (name, fallback) => (options[name] === undefined ? fallback : Number(options[name]));
const round = (value, digits = 2) => Number(value.toFixed(digits));
const percent = (value) => `${Math.round(value * 100)}%`;
const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;
const kindsAt = (level) => Object.values(RACES).flatMap((race) => race.kinds[level]);

// ---- 한 판 ----

// levels는 양쪽 봇의 설정이다
function playMatch(seed, races, levels, { events = false, minutes = 40, watch } = {}) {
  const match = new Match(seed, races);
  if (events) match.battle.events = [];
  // mirror=1이면 양쪽이 똑같은 건물을 뽑는다. 같은 종족끼리 붙여 자리만의 유불리를 본다.
  if (options.mirror) match.sides[1].kinds.state = match.sides[0].kinds.state;
  const bots = [0, 1].map((side) => new (levels[side].plan ? StubbornBot : Bot)(match, side, levels[side]));
  while (match.winner < 0 && match.tick < minutes * 60 * TICK_RATE) {
    for (const bot of bots) bot.step();
    match.step();
    if (events) match.battle.events.length = 0;
    watch?.(match);
  }
  return match;
}

// 판의 상태를 숫자 하나로 줄인다. 하나라도 다르면 값이 달라진다.
function checksum(match) {
  const view = new DataView(new ArrayBuffer(8));
  let h = 2166136261;
  const mix = (value) => {
    view.setFloat64(0, value);
    h = Math.imul(h ^ view.getInt32(0), 16777619);
    h = Math.imul(h ^ view.getInt32(4), 16777619);
  };
  const b = match.battle;
  for (let i = 0; i < b.top; i++) {
    if (b.id[i]) [b.id[i], b.type[i], b.side[i], b.x[i], b.y[i], b.hp[i], b.cool[i], b.target[i], b.haste[i], b.coldUntil[i]].forEach(mix);
  }
  [match.chest, match.chestAt].forEach(mix);
  for (const me of match.sides) {
    [...me.upgrades, me.bombed ? 1 : 0].forEach(mix);
    mix(me.gold);
    mix(me.hp);
    me.walls.forEach(mix);
    mix(me.built);
    me.cells.forEach((c) => (c ? [c.kind, c.queue, c.miners, c.gems].forEach(mix) : mix(-9)));
  }
  return h >>> 0;
}

function testSame() {
  const pairs = options.a ? [[options.a, options.b ?? 'machine']] : [['undead', 'machine'], ['kingdom', 'spirit']];
  for (const races of pairs) {
    const run = (events) => {
      const sums = [];
      const match = playMatch(option('seed', 7), races, [BOT_LEVELS[1], BOT_LEVELS[2]], {
        events,
        minutes: option('minutes', 12),
        watch: (m) => { if (m.tick % 200 === 0) sums.push(checksum(m)); },
      });
      return { sums, tick: match.tick, winner: match.winner };
    };
    const [a, b, c] = [run(false), run(false), run(true)];
    const equal = (p, q) => JSON.stringify(p) === JSON.stringify(q);
    print(`${races.join(' 대 ')}: ${round(a.tick / TICK_RATE / 60, 1)}분을 10초마다 비교 (${a.sums.length}번), 승자 ${a.winner}`);
    print(`  두 번 돌린 결과: ${equal(a, b) ? '같음' : '다름'}, 사건을 모을 때와 안 모을 때: ${equal(a, c) ? '같음' : '다름'}`);
  }
}

// 한 가지만 고집하는 사람. 어느 하나가 정답이 되지 않는지 본다
//   kind0~kind3 1레벨 건물 하나만 짓고 합성하기, level2~level4 그 레벨의 건물만 제값에 사기,
//   swarm 1레벨만 짓고 합성하지 않기, top1~top2 그 레벨까지만 합성하기, greedy 무엇보다 광산과 광부 먼저,
//   air 나는 유닛만 짓고 합성하지 않기, row 모든 건물을 가운데 줄에
class StubbornBot extends Bot {
  ripe(kind) {
    if (this.plan === 'swarm' || this.plan === 'air') return false;
    return !(this.plan.startsWith('top') && UNITS[kind].level >= Number(this.plan.at(-1))) && super.ripe(kind);
  }

  // greedy는 군대가 얼마나 되든 광산과 광부부터 산다. 업그레이드는 다른 봇처럼 진짜 군대를 보고 산다
  invest() {
    this.rushing = this.plan === 'greedy';
    const done = super.invest();
    this.rushing = false;
    return done;
  }

  army() {
    return this.rushing ? Infinity : super.army();
  }

  wanted() {
    const { kinds } = RACES[this.me.race];
    const number = Number(this.plan.at(-1));
    if (this.plan.startsWith('kind')) return kinds[0][number];
    if (this.plan.startsWith('level')) return this.choose(kinds[number - 1]);
    if (this.plan === 'swarm') return this.choose(kinds[0]);
    if (this.plan === 'air') {
      // 1레벨 셋마다 하나는 높은 레벨의 나는 유닛으로 산다
      const flyers = kinds.flat().filter((kind) => UNITS[kind].flying);
      return flyers[this.me.built % 4 === 3 ? 1 + this.roll(flyers.length - 1, 5) : 0];
    }
    return super.wanted();
  }

  rate(cell, amount) {
    if (this.plan !== 'row') return super.rate(cell, amount);
    return -4 * Math.abs(Math.floor(cell / COLS) - (ROWS - 1) / 2);
  }
}

function testMatch() {
  const races = [options.a ?? 'undead', options.b ?? 'machine'];
  const levels = ['a', 'b'].map((name) => {
    const bot = { ...BOT_LEVELS[option(`l${name}`, 1)], plan: options[`p${name}`] };
    for (const key of Object.keys(options)) {
      if (key.startsWith(`${name.toUpperCase()}.`)) bot[key.slice(2)] = option(key);
    }
    return bot;
  });
  const both = Boolean(options.both);
  for (let k = 0; k < option('n', 1) * (both ? 2 : 1); k++) {
    const seed = option('seed', 1) + (both ? Math.floor(k / 2) : k);
    const left = both ? k % 2 : 0; // 왼쪽에 있는 것. 0이면 a, 1이면 b
    const turn = (list) => (left ? [...list].reverse() : [...list]);
    const log = [];
    const boards = [];
    let peak = 0;
    let used = []; // 6분에 쓰고 있는 칸 수
    let links = []; // 6분에 건물마다 옆에 붙은 건물 수의 평균
    let breach = 0; // 성벽이 처음 뚫린 때 (분)
    const blows = [0, 0]; // 땅으로 다니는 유닛과 나는 유닛이 탑에 준 피해
    const match = playMatch(seed, turn(races), turn(levels), {
      minutes: option('minutes', 26),
      watch: (m) => {
        const { counts } = m.battle;
        const minute = m.tick / TICK_RATE / 60;
        if (m.tick === 1) countBlows(m.battle, blows);
        peak = Math.max(peak, counts[0] + counts[1]);
        if (!breach && m.sides.some((me) => me.walls.some((hp) => hp <= 0))) breach = round(minute, 1);
        if (minute === 6) {
          used = turn(m.sides).map((me) => me.cells.filter(Boolean).length);
          links = turn([0, 1]).map((side) => averageLinks(m, side));
          if (options.log > 1) turn(m.sides).forEach((me) => boards.push(...boardRows(me)));
        }
        if (options.log && Number.isInteger(minute)) {
          const holes = (me) => me.walls.filter((hp) => hp <= 0).length;
          log.push([turn(counts), turn(m.sides).map((me) => round(me.hp / TOWER_HP)), turn(m.sides).map(holes)]);
        }
      },
    });
    const sides = turn(match.sides);
    print(`R ${JSON.stringify({
      seed,
      a: races[0],
      b: races[1],
      left,
      winner: match.winner < 0 ? -1 : match.winner ^ left, // 0이면 a, 1이면 b, -1이면 끝나지 않음
      gap: round((sides[0].hp - sides[1].hp) / TOWER_HP), // a가 크게 이길수록 1에 가깝다
      minutes: round(match.tick / TICK_RATE / 60, 1),
      breach,
      walls: match.winner < 0 ? -1 : match.sides[1 - match.winner].walls.filter((hp) => hp > 0).length, // 진 쪽에 남은 성벽 토막
      flown: round(blows[1] / (blows[0] + blows[1] || 1)), // 탑이 받은 피해 가운데 나는 유닛의 몫
      built: sides.map((me) => me.built),
      ups: sides.map((me) => me.upgrades.join('-')),
      bombed: sides.map((me) => me.bombed),
      peak,
      used,
      links,
      levels: sides.map((me) => {
        const n = [0, 0, 0, 0];
        for (const c of me.cells) if (c && c.kind !== MINE) n[UNITS[c.kind].level]++;
        return n.join('-');
      }),
      log: options.log ? log : undefined,
    })}`);
    boards.forEach((line) => print(line));
  }
}

// 탑이 받는 피해를 땅으로 다니는 유닛과 나는 유닛의 몫으로 나누어 센다
function countBlows(battle, blows) {
  const sum = () => battle.towerHurt[0] + battle.towerHurt[1] + battle.shots.reduce((all, s) => all + (s.target < 0 && Math.abs(s.x1) > WALL + 5 ? s.atk : 0), 0);
  for (const name of ['strike', 'strikeTower']) {
    battle[name] = function count(i, ...rest) {
      const before = sum();
      Battle.prototype[name].call(this, i, ...rest);
      blows[UNITS[this.type[i]].flying ? 1 : 0] += sum() - before;
    };
  }
}

// 센 건물일수록 무겁게 본, 옆에 붙은 건물 수의 평균
function averageLinks(match, side) {
  let total = 0;
  let linked = 0;
  match.sides[side].cells.forEach((b, c) => {
    if (!b || b.kind === MINE) return;
    const { level } = UNITS[b.kind];
    const weight = UNITS_PER_BUILDING[level] * LEVEL_POWER[level];
    total += weight;
    linked += weight * match.neighbors(side, c);
  });
  return round(linked / total);
}

// 기지를 글자로 그린다. 앞은 레벨, 뒤는 유닛 이름의 첫 글자, $$는 광산이다. 왼쪽이 0번 열이다.
function boardRows({ cells }) {
  const text = (b) => (!b ? ' .' : b.kind === MINE ? '$$' : `${UNITS[b.kind].level + 1}${UNITS[b.kind].model[0]}`);
  const rows = [];
  for (let c = 0; c < cells.length; c += COLS) rows.push(cells.slice(c, c + COLS).map(text).join(' '));
  return [...rows, ''];
}

// 유닛 수가 1,000·2,000·3,000명 근처일 때 한 틱을 계산하는 시간
function testSpeed() {
  const groups = [500, 1000, 1500, 2000, 3000, 4000].map((size) => ({ size, times: [] }));
  const match = new Match(option('seed', 1), [options.a ?? 'undead', options.b ?? 'machine']);
  const bots = [0, 1].map((side) => new Bot(match, side));
  for (const me of match.sides) me.hp = Infinity;
  while (match.tick < option('minutes', 25) * 60 * TICK_RATE) {
    for (const bot of bots) bot.step();
    const units = match.battle.counts[0] + match.battle.counts[1];
    const start = performance.now();
    match.step();
    const time = performance.now() - start;
    groups.find((g) => Math.abs(g.size - units) < g.size * 0.12)?.times.push(time);
  }
  for (const { size, times } of groups) {
    if (!times.length) continue;
    times.sort((p, q) => p - q);
    print(`유닛 ${size}명쯤 (${times.length}틱): 평균 ${round(mean(times))}ms, 상위 1% ${round(times[Math.floor(times.length * 0.99)])}ms, 최대 ${round(times.at(-1))}ms`);
  }
}

// 유닛이 겹치지 않고 넓게 맞붙는지 그림과 숫자로 본다. 동그라미는 규칙에서 차지하는 크기다.
function testMap() {
  const match = new Match(option('seed', 1), [options.a ?? 'undead', options.b ?? 'machine']);
  const bots = [0, 1].map((side) => new Bot(match, side));
  const { battle } = match;
  for (const me of match.sides) me.hp = Infinity;
  for (const at of (options.at ?? '2-5-9').split('-').map(Number)) {
    while (match.tick < at * 60 * TICK_RATE) {
      for (const bot of bots) bot.step();
      match.step();
    }
    const canvas = document.createElement('canvas');
    canvas.width = (EDGE + 1) * 2 * 9;
    canvas.height = HALF_DEPTH * 2 * 9;
    canvas.style.display = 'block';
    document.body.append(canvas);
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#dfe3da';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.translate(canvas.width / 2, canvas.height / 2);
    pen.scale(9, 9);
    pen.fillStyle = '#8b8f86';
    match.sides.forEach(({ walls }, side) => {
      const ahead = side === 0 ? -1 : 1;
      walls.forEach((hp, row) => { if (hp > 0) pen.fillRect(ahead * WALL - 0.3, laneY(row) - LANE_WIDTH / 2, 0.6, LANE_WIDTH); });
      pen.beginPath();
      pen.arc(ahead * TOWER_X, 0, TOWER_RADIUS, 0, 7);
      pen.fill();
    });
    const rows = [new Set(), new Set()];
    const overlaps = [];
    for (const fly of [false, true]) {
      const slots = [];
      for (let i = 0; i < battle.top; i++) if (battle.id[i] && UNITS[battle.type[i]].flying === fly) slots.push(i);
      for (const i of slots) {
        const { radius } = UNITS[battle.type[i]];
        pen.beginPath();
        pen.arc(battle.x[i], battle.y[i], radius, 0, 7);
        pen.fillStyle = ['#7a4fc4', '#d07a1e'][battle.side[i]] + (fly ? '66' : 'cc');
        pen.fill();
        if (match.tick - battle.struckAt[i] < 40) rows[battle.side[i]].add(Math.floor((battle.y[i] + HALF_DEPTH) / 2));
        overlaps.push(Math.max(0, ...slots.filter((j) => j !== i).map((j) => {
          const far = Math.sqrt((battle.x[i] - battle.x[j]) ** 2 + (battle.y[i] - battle.y[j]) ** 2);
          return 1 - far / (radius + UNITS[battle.type[j]].radius);
        })));
      }
    }
    print(`${at}분: 유닛 ${battle.counts.join(' 대 ')}, 싸우는 줄 ${rows.map((r) => r.size).join('·')} / ${HALF_DEPTH}, 이웃과 가장 많이 겹친 정도 평균 ${percent(mean(overlaps))}`);
  }
}

// ---- 싸움만 따로 ----

// 양쪽 군대를 마주 세우고 한쪽이 모두 쓰러질 때까지 싸운다. 군대는 [종류, 수]의 목록이다.
// 이긴 쪽에 남은 체력 비율을 돌려준다. 두 번째 군대가 이기면 음수다.
function duel(armies, seed) {
  const battle = new Battle();
  battle.guarded = false;
  const random = new Random(seed);
  const total = [0, 0];
  armies.forEach((army, side) => {
    const units = army.flatMap(([kind, count]) => new Array(count).fill(kind)).sort((p, q) => UNITS[p].range - UNITS[q].range);
    const space = Math.max(...units.map((kind) => UNITS[kind].radius)) * 2.3;
    const line = Math.min(14, Math.floor((HALF_DEPTH * 2 - 2) / space)); // 앞뒤로 한 줄에 서는 수
    units.forEach((kind, k) => {
      const x = 9 + Math.floor(k / line) * space + random.next() * 0.4;
      battle.spawn(kind, side, side === 0 ? -x : x, ((k % line) - (line - 1) / 2) * space + random.next() * 0.4);
      total[side] += UNITS[kind].hp;
    });
  });
  for (let tick = 1; tick < 180 * TICK_RATE && battle.counts[0] && battle.counts[1]; tick++) battle.step(tick);
  const left = [0, 0];
  for (let i = 0; i < battle.top; i++) if (battle.id[i]) left[battle.side[i]] += battle.hp[i];
  return left[0] / total[0] - left[1] / total[1];
}

// 자리를 바꿔 가며 싸운다. win은 a의 승률, left는 남은 체력의 평균이다.
function contest(a, b, n) {
  const results = [];
  for (let k = 1; k <= n; k++) results.push(duel([a, b], k), -duel([b, a], k + 100));
  return { win: mean(results.map((r) => (r > 0 ? 1 : 0))), left: mean(results) };
}

// 실제 판처럼 건물에서 유닛이 나와 걸어가 싸울 때 누가 밀어붙이는지 본다.
// 싸움터에 있는 체력의 비율로 재고, 1이면 앞의 건물들이 완전히 우세하다. 종족 특성은 뺀다.
function siege(boards, seed, waves = 4) {
  const match = new Match(seed, ['undead', 'undead']);
  match.battle.raises = [false, false];
  match.spawnAt = 1;
  boards.forEach((kinds, side) => {
    const bot = new Bot(match, side);
    match.sides[side].hp = Infinity;
    // 다른 종족의 건물도 섞어 놓으므로 build를 거치지 않는다
    for (const kind of kinds) match.sides[side].cells[bot.bestCell(kind)] = { kind, queue: 0, miners: 0, gems: 0 };
  });
  const { battle } = match;
  const shares = [];
  for (let tick = 0; tick < waves * SPAWN_EVERY; tick++) {
    match.step();
    if (tick < (waves * SPAWN_EVERY) / 2 || tick % 10) continue;
    const hp = [0, 0];
    for (let i = 0; i < battle.top; i++) if (battle.id[i]) hp[battle.side[i]] += battle.hp[i];
    shares.push((hp[0] - hp[1]) / (hp[0] + hp[1]));
  }
  return mean(shares);
}

// 같은 레벨 건물 a와 b를 견준다. pure는 둘만 싸울 때, mixed는 그 레벨 건물이 하나씩 다 있는 판에 a나 b를 더했을 때다.
function compare(level, a, b, n, seed = 1) {
  const extra = level === 0 ? 4 : 2;
  const size = UNITS_PER_BUILDING[level] * (level === 0 ? 4 : 1);
  const mixed = [];
  for (let k = 0; k < n; k++) {
    const random = new Random(seed + k);
    const board = [...kindsAt(level), ...new Array(extra).fill(-1)];
    for (let i = board.length - 1; i > 0; i--) {
      const j = random.int(i + 1);
      [board[i], board[j]] = [board[j], board[i]];
    }
    const [withA, withB] = [a, b].map((kind) => board.map((other) => (other < 0 ? kind : other)));
    mixed.push(siege([withA, withB], seed + k), -siege([withB, withA], seed + k));
  }
  return {
    pure: contest([[a, size]], [[b, size]], n),
    mixed: { win: mean(mixed.map((r) => (r > 0 ? 1 : 0))), left: mean(mixed) },
  };
}

function testRound() {
  for (let level = option('level', 0); level <= option('level', 3); level++) {
    const kinds = kindsAt(level);
    const pairs = new Map();
    kinds.forEach((a, i) => kinds.slice(i + 1).forEach((b) => {
      const { pure, mixed } = compare(level, a, b, option('n', 2));
      const turn = (r) => ({ win: 1 - r.win, left: -r.left });
      pairs.set(`${a},${b}`, { pure, mixed });
      pairs.set(`${b},${a}`, { pure: turn(pure), mixed: turn(mixed) });
    }));
    const rows = kinds.map((a) => {
      const results = kinds.filter((b) => b !== a).map((b) => ({ b, ...pairs.get(`${a},${b}`) }));
      const average = (way, key) => mean(results.map((r) => r[way][key]));
      return { a, results, win: average('pure', 'win'), left: average('pure', 'left'), mixedWin: average('mixed', 'win'), mixedLeft: average('mixed', 'left') };
    });
    print(LEVEL_NAMES[level]);
    for (const row of rows.sort((p, q) => q.win - p.win || q.left - p.left)) {
      print(`  ${UNITS[row.a].name} 둘만 ${percent(row.win)} (남은 체력 ${percent(row.left)}), 섞어서 ${percent(row.mixedWin)} (우세 ${percent(row.mixedLeft)}) | ` +
        row.results.map((r) => `${UNITS[r.b].name} ${percent(r.pure.left)}/${percent(r.mixed.left)}`).join(', '));
    }
  }
}

function testMerge() {
  const n = option('n', 2);
  for (const race of Object.values(RACES)) {
    for (let level = 0; level < 3; level++) {
      const all = [];
      const rows = race.kinds[level].map((low) => {
        const cells = race.kinds[level + 1].map((high) => {
          const r = contest([[high, UNITS_PER_BUILDING[level + 1]]], [[low, UNITS_PER_BUILDING[level] * 3]], n);
          all.push(r);
          return `${UNITS[high].name} ${percent(r.win)}(${percent(r.left)})`;
        });
        return `    ${UNITS[low].name} 3채 상대: ${cells.join(', ')}`;
      });
      print(`${race.name} ${LEVEL_NAMES[level]} 3채 → ${LEVEL_NAMES[level + 1]} 1채: 승률 ${percent(mean(all.map((r) => r.win)))}, 남은 체력 ${percent(mean(all.map((r) => r.left)))}`);
      rows.forEach(print);
    }
  }
}

// 센 유닛은 깎고 약한 유닛은 올리기를 되풀이한다. 레벨 전체의 세기는 그대로 둔다.
function testTune() {
  for (let level = option('level', 0); level <= option('level', 3); level++) {
    const kinds = kindsAt(level);
    let scores = [];
    for (let k = 0; k < option('rounds', 10); k++) {
      scores = kinds.map(() => [0, 0]);
      kinds.forEach((a, i) => kinds.forEach((b, j) => {
        if (i >= j) return;
        const { pure, mixed } = compare(level, a, b, 1, k + 1);
        [pure.left * Math.abs(pure.left), mixed.left].forEach((gap, way) => {
          scores[i][way] += gap / (kinds.length - 1);
          scores[j][way] -= gap / (kinds.length - 1);
        });
      }));
      kinds.forEach((kind, i) => {
        const change = Math.exp(-option('pure', 0.3) * scores[i][0] - option('mixed', 0.3) * scores[i][1]);
        UNITS[kind].hp *= change;
        UNITS[kind].atk *= change;
      });
    }
    print(LEVEL_NAMES[level]);
    kinds.forEach((kind, i) => {
      const unit = UNITS[kind];
      print(`  ${unit.model} hp ${round(unit.hp / LEVEL_POWER[level], 1)} atk ${round(unit.atk / LEVEL_POWER[level], 2)} | 둘만 ${round(scores[i][0])} 섞어서 ${round(scores[i][1])}`);
    });
  }
}

// 새 유닛 하나를 기준 종족의 유닛들과 견준다. pure는 하나씩 둘만 싸울 때, mixed는 기준 유닛이 하나씩 다 있는 판에
// 새 유닛을 더한 쪽과 기준 유닛을 더한 쪽이 싸울 때다. 승률과 우세를 돌려준다.
function rateUnit(level, kind, refs, seed, times) {
  const size = UNITS_PER_BUILDING[level] * (level === 0 ? 4 : 1);
  const extra = level === 0 ? 4 : 2;
  const pure = refs.map((ref) => contest([[kind, size]], [[ref, size]], 1).left);
  const mixed = [];
  for (let k = 0; k < times; k++) {
    const random = new Random(seed * 100 + k);
    const shuffle = (list) => {
      for (let i = list.length - 1; i > 0; i--) {
        const j = random.int(i + 1);
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    };
    const plain = shuffle([...refs]).slice(0, extra);
    const board = shuffle([...refs, ...plain.map((ref, i) => -1 - i)]);
    const [mine, theirs] = [() => kind, (slot) => plain[-1 - slot]].map((fill) => board.map((v) => (v < 0 ? fill(v) : v)));
    mixed.push((siege([mine, theirs], seed + k) - siege([theirs, mine], seed + k)) / 2);
  }
  const wins = (list) => mean(list.map((v) => (v > 0 ? 1 : 0)));
  return { pure: mean(pure), pureWin: wins(pure), mixed: mean(mixed), mixedWin: wins(mixed) };
}

function testFit() {
  const level = option('level', 0);
  const pick = (races) => races.flatMap((race) => RACES[race].kinds[level]);
  const refs = pick(['undead', 'machine']);
  const news = pick(['kingdom', 'spirit']);
  const rounds = option('rounds', 5);
  const from = news.map((kind) => [UNITS[kind].hp, UNITS[kind].atk]);
  const logs = news.map(() => 0);
  const kept = news.map(() => []); // 뒤쪽 절반의 평균을 써서 우연을 줄인다
  const set = (i, log) => { [UNITS[news[i]].hp, UNITS[news[i]].atk] = from[i].map((v) => v * Math.exp(log)); };
  for (let k = 0; k < rounds; k++) {
    news.forEach((kind, i) => {
      const r = rateUnit(level, kind, refs, k + 1, option('times', 2));
      logs[i] -= (0.25 * r.pure + 0.45 * r.mixed) / (1 + 0.25 * k);
      if (k >= rounds / 2) kept[i].push(logs[i]);
      set(i, logs[i]);
    });
  }
  if (rounds) news.forEach((kind, i) => set(i, mean(kept[i])));
  print(LEVEL_NAMES[level]);
  for (const kind of news) {
    const unit = UNITS[kind];
    const r = rateUnit(level, kind, refs, 50, option('n', 4));
    print(`  ${unit.model} hp ${round(unit.hp / LEVEL_POWER[level], 1)} atk ${round(unit.atk / LEVEL_POWER[level], 2)} | 둘만 ${percent(r.pureWin)} (${percent(r.pure)}) 섞어서 ${percent(r.mixedWin)} (${percent(r.mixed)})`);
  }
}
// undead=1.05처럼 적으면 그 종족의 체력과 공격력에 곱하고 시험한다
for (const unit of UNITS) {
  unit.hp *= option(unit.race, 1);
  unit.atk *= option(unit.race, 1);
}
const started = performance.now();
({ same: testSame, match: testMatch, merge: testMerge, round: testRound, tune: testTune, fit: testFit, speed: testSpeed, map: testMap })[options.test ?? 'same']();
print(`걸린 시간 ${round((performance.now() - started) / 1000, 1)}초`);
