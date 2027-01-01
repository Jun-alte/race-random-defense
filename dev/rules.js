// 규칙 시험. 어떤 시험을 할지는 주소 뒤에 붙인다.
//   #test=tier                 등급별 건설 제한과 본부 개방, 예약, 봇, 저장 복원
//   #test=sell                 건물 판매와 출전 대기 취소
//   #test=march                아군 성 중앙 통과와 행군 순서
//   #test=assassins            종족별 순간이동, 재사용, 비행·성벽 제한과 저장 복원
//   #test=tactics              유닛 특성, 돌진, 후퇴 사격, 흡혈과 치료
//   #test=formation            열별 순차 출전과 출전 도중 저장 복원
//   #test=flinch               근접·원거리 피격 방향과 실제 위치 유지
//   #test=walls                공중 공격 제한과 성벽 전투
//   #test=same,a=kingdom,b=plant   같은 시작값이면 결과가 같은지. a와 b가 없으면 여덟 종족이 모두 나오게 네 판을 본다
//   #test=round,n=4            같은 레벨 건물끼리 돌아가며 싸우기
//   #test=tune,rounds=16       같은 레벨끼리 비슷해지도록 체력과 공격력을 고친 값 찾기
//   #test=fit,level=0,rounds=5 왕국군과 정령족의 유닛을 언데드와 기계족의 평균에 맞춘 값 찾기. rounds=0이면 재기만 한다
//   #test=match,seed=1,n=4,both=1,a=undead,b=machine,la=1,lb=2,pa=swarm   컴퓨터끼리 한 판
//        la, lb는 BOT_LEVELS의 번호, pa, pb는 고집하는 방법(StubbornBot), A.mines=0은 a의 봇의 설정 하나 바꾸기
//        both=1이면 같은 시작값으로 자리를 바꿔 한 판 더 한다. 결과는 늘 a의 눈으로 적는다
//   #test=speed,seed=1         한 판을 하면서 match.step()이 걸리는 시간
//   #test=map,seed=1,at=2-5-9  몇 분째에 유닛이 어떻게 퍼져 있는지 위에서 본 그림

import { buildingLane } from '../src/rules/board.js';
import { Plan } from '../src/game.js';
import { Battle } from '../src/rules/battle.js';
import { BOT_LEVELS, Bot } from '../src/rules/bot.js';
import {
  BUILD_COST, TIER_COST, requiredTier, COLS, COLUMN_DELAY, ROWS, ROWS_PER_LANE, EDGE, HALF_DEPTH, LANE_WIDTH, LEVEL_NAMES, LEVEL_POWER, MINE, RACES, SPAWN_EVERY, TICK_RATE, TOWER_HP,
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
    mix(me.mineLevel);
    mix(me.tier);
    me.workers.forEach(mix);
    me.cells.forEach((c) => (c ? [c.kind, c.queue].forEach(mix) : mix(-9)));
  }
  return h >>> 0;
}

function testSame() {
  const pairs = options.a ? [[options.a, options.b ?? 'machine']] : [['undead', 'machine'], ['kingdom', 'plant'], ['monster', 'alien'], ['deep', 'dragon']];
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
// kind0~kind3, level2~level4, swarm, greedy, air, row
class StubbornBot extends Bot {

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
      return flyers.length ? this.choose(flyers) : super.wanted();
    }
    return super.wanted();
  }

  rate(cell, amount, kind, at) {
    if (this.plan !== 'row') return super.rate(cell, amount, kind, at);
    return -4 * Math.abs(buildingLane(cell, kind) - (ROWS - 1) / 2);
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
    const weight = UNITS[b.kind].squadSize * LEVEL_POWER[level];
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
    for (const kind of kinds) match.sides[side].cells[bot.bestCell(kind)] = { kind, queue: 0, miners: 0 };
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
  const size = type => UNITS[type].squadSize * (level === 0 ? 4 : 1);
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
    pure: contest([[a, size(a)]], [[b, size(b)]], n),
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
  const size = type => UNITS[type].squadSize * (level === 0 ? 4 : 1);
  const extra = level === 0 ? 4 : 2;
  const pure = refs.map((ref) => contest([[kind, size(kind)]], [[ref, size(ref)]], 1).left);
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
  const news = pick(['kingdom', 'plant']);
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

// 기존의 출전·판매 시험도 실제 명령을 통해 모든 등급을 연다.
function unlockAll(match, side) {
  for (const cost of TIER_COST) {
    const gold = match.sides[side].gold;
    if (!match.command(side, 'tier') || match.sides[side].gold !== gold - cost) throw new Error('등급 개방 실패');
  }
}

function testTier() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  check(TIER_COST.join() === '100,200,300' && BUILD_COST.join() === '20,70,190,400', '등급 비용과 건설 가격');
  const match = new Match(14, ['machine', 'kingdom']);
  for (const side of [0, 1]) {
    const me = match.sides[side];
    const kinds = RACES[me.race].kinds;
    const next = kinds[1][0];
    me.gold = TIER_COST[0] + BUILD_COST[1];
    const plan = new Plan(match, side, [{ action: 'tier' }]);
    check(plan.tier === 1 && plan.gold === BUILD_COST[1] && plan.can('build', next, 0), '개방 대기 중 건설 예약');
    check(!plan.can('tier') && plan.short('tier') === TIER_COST[1] - BUILD_COST[1], '개방 예약 비용 중복 사용');
    const spent = new Plan(match, side, [{ action: 'tier' }, { action: 'build', a: next, b: 0 }]);
    check(spent.gold === 0 && spent.soon.cells[0]?.kind === next && !spent.can('build', next, 1), '예약 순서 또는 골드 오류');
    check(me.tier === 0 && !me.cells[0] && me.gold === 170, '예약이 실제 판에 적용됨');
    me.gold = 1000;
    const bot = new StubbornBot(match, side, { plan: 'level4', mines: 0, arms: 0 });
    for (let step = 1; step <= 3; step++) {
      check(bot.act() && me.tier === step && me.built === 0, '봇의 등급 개방 순서');
    }
    check(bot.act() && me.gold === 0 && me.cells.some(b => b?.kind === kinds[3][0]), '봇의 최고 등급 구매');
  }

  for (const [race, { kinds, name }] of Object.entries(RACES)) {
    const game = new Match(13, [race, race]);
    const me = game.sides[0];
    for (let tier = 0; tier <= 3; tier++) {
      check(me.tier === tier && game.sides[1].tier === 0, name + ' 진영별 등급 오류');
      me.gold = 100000;
      const plan = new Plan(game, 0, []);
      const foreign = RACES[race === 'machine' ? 'alien' : 'machine'].kinds[0][0];
      check(!plan.can('build', foreign, 0) && !game.command(0, 'build', foreign, 0), name + ' 타 종족 건설 허용');
      kinds.flat().forEach((kind, cell) => {
        check(requiredTier(kind) === UNITS[kind].level, name + ' 등급 불일치');
        const allowed = UNITS[kind].level <= tier;
        const before = me.gold;
        check(plan.can('build', kind, cell) === allowed, name + ' 건설 가능 여부');
        check(game.command(0, 'build', kind, cell) === allowed, name + ' 등급 제한');
        if (allowed) check(game.command(0, 'sell', cell), name + ' 판매 실패');
        else check(me.gold === before && me.cells[cell] === null && me.built === 0, name + ' 잠금 건설 후 상태 변경');
      });
      me.gold = BUILD_COST[tier] - 1;
      const kind = kinds[tier][0];
      check(!new Plan(game, 0, []).can('build', kind, 0) && !game.command(0, 'build', kind, 0), name + ' 건설 비용 미달');
      const restored = Match.restore(game.save());
      check(restored?.sides[0].tier === tier && restored.sides[1].tier === 0, name + ' 건물 없는 판의 등급 복원');
      const cost = TIER_COST[tier];
      if (cost === undefined) {
        const gold = me.gold;
        check(!new Plan(game, 0, []).can('tier') && !game.command(0, 'tier') && me.gold === gold, '최고 등급 초과');
        break;
      }
      me.gold = cost - 1;
      check(!new Plan(game, 0, []).can('tier') && !game.command(0, 'tier') && me.gold === cost - 1 && me.tier === tier, '부족한 골드로 개방');
      me.gold = cost;
      check(new Plan(game, 0, []).can('tier') && game.command(0, 'tier') && me.gold === 0, '정확한 개방 비용');
    }
  }
  const old = match.save();
  for (const side of old.sides) delete side.tier;
  check(Match.restore(old)?.sides.every(me => me.tier === 3), '이전 저장의 최고 보유 등급 복원');
  for (const invalid of [-1, 0.5, 4]) {
    const broken = match.save();
    broken.sides[0].tier = invalid;
    check(Match.restore(broken) === null, '잘못된 등급을 허용함');
  }
  print('여덟 종족 등급 제한, 단계별 비용, 예약, 봇 구매 및 저장 복원 통과');
}

// #test=roster — 모든 건물을 직접 짓고 회복이 아군에게만 적용되는지 확인한다.
function testRoster() {
  const keys = Object.keys(RACES);
  if (keys.length !== 8) throw new Error('종족 수');
  for (const race of keys) {
    const match = new Match(42, [race, race]);
    const { kinds, name } = RACES[race];
    const list = kinds.flat();
    const requireRule = (ok) => { if (!ok) throw new Error(name + ' 구성 오류'); };
    requireRule(new Set(list).size === 12 && list.length === 12);
    for (const role of ['탱커', '딜러', '힐러']) requireRule(list.some((k) => UNITS[k].role === role));
    match.sides[0].gold = 10000;
    unlockAll(match, 0);
    list.forEach((kind, index) => {
      const cell = 3 * (Math.floor(index / 4) * COLS + index % 4);
      requireRule(match.command(0, 'build', kind, cell));
      requireRule(Boolean(UNITS[kind].heal) === (UNITS[kind].role === '힐러'));
      if (!UNITS[kind].heal) return;
      const b = new Battle();
      const healer = b.spawn(kind, 0, 0, 0);
      const friend = b.spawn(list[0], 0, 1, 0);
      const enemy = b.spawn(list[0], 1, 2, 0);
      b.hp[friend] = b.hp[enemy] = 10;
      b.fillGrid();
      b.swing(healer, 1);
      b.settle(1);
      requireRule(b.hp[friend] > 10 && b.hp[enemy] === 10);
    });
    for (const cell of [list.length, list.length + 2]) requireRule(match.command(0, 'build', list[0], cell));
    requireRule(!match.command(0, 'merge', 0));
    requireRule(match.command(0, 'move', 0, list.length));
    requireRule(match.sides[0].cells.filter(Boolean).length === list.length + 2);
    print(name + ' 건설·역할·치료·이동 통과');
  }
}

// #test=economy — 수입이 출전 시점과 무관하며, 광부는 고용된 뒤 7초를 채워야 한다.
function testEconomy() {
  const match = new Match(7, ['undead', 'plant']);
  const me = match.sides[0];
  const check = (ok) => { if (!ok) throw new Error('수입 또는 출전 수 오류, 틱 ' + match.tick); };
  check(me.workers.length === 2 && me.cells.every((cell) => !cell));
  const start = me.gold;
  for (let tick = 1; tick <= 70 * TICK_RATE; tick++) {
    match.step();
    check(me.gold === start + 20 * Math.floor(tick / (10 * TICK_RATE)) + 6 * Math.floor(tick / (7 * TICK_RATE)));
  }
  me.gold = 2000;
  match.step();
  for (let i = 0; i < 8; i++) check(match.command(0, 'hire'));
  check(!match.command(0, 'hire') && me.gold === 1840);
  for (const cost of [60, 120, 240]) {
    const gold = me.gold;
    check(match.command(0, 'deepen') && me.gold === gold - cost);
  }
  check(!match.command(0, 'deepen'));
  const before = me.gold;
  for (let k = 0; k < 7 * TICK_RATE - 1; k++) match.step();
  check(me.gold === before + 12);
  const saved = Match.restore(match.save());
  match.step();
  saved.step();
  check(me.gold === before + 60 && saved.sides[0].gold === me.gold);
  unlockAll(match, 0);
  RACES.undead.kinds.forEach((list, i) => check(match.command(0, 'build', list[0], i * ROWS_PER_LANE * COLS)));
  check(me.gold === before + 60 - TIER_COST.reduce((a, b) => a + b, 0) - (20 + 70 + 190 + 400));
  const spawn = match.spawnAt;
  while (match.tick < spawn + 6) match.step();
  const count = [0, 0, 0, 0];
  for (let i = 0; i < match.battle.top; i++) if (match.battle.id[i]) count[UNITS[match.battle.type[i]].level]++;
  check(count.join() === '7,5,3,1');
  const old = match.save();
  for (const b of old.sides[0].cells) if (b) b.queue = 8;
  const restored = Match.restore(old);
  check(restored.sides[0].cells.filter(Boolean).map(b => b.queue).join() === '7,5,3,1');
  print('수입 주기, 고용 상한, 강화, 저장 복원, 출전 수 통과');
}

function testWalls() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const kind = (model) => UNITS.findIndex((unit) => unit.model === model);
  for (const model of ['militia', 'falcon', 'archer']) {
    const battle = new Battle();
    const attacker = battle.spawn(kind(model), 0, -0.5, 0);
    const target = battle.spawn(kind('falcon'), 1, 0.5, 0);
    for (let tick = 1; tick <= TICK_RATE; tick++) {
      battle.step(tick);
      if (model !== 'archer') check(battle.target[attacker] < 0, model + ' 근접 유닛이 공중을 조준함');
    }
    check((battle.hp[target] < battle.maxHp[target]) === (model === 'archer'), model + ' 대공 피해 오류');
  }

  for (const side of [0, 1]) {
    const sign = side === 0 ? 1 : -1;
    for (const model of ['falcon', 'militia']) {
      const match = new Match(7, ['kingdom', 'kingdom']);
      const battle = match.battle;
      const walls = match.sides[1 - side].walls;
      const start = walls[2];
      const i = battle.spawn(kind(model), side, sign * (WALL - 2), laneY(2));
      battle.maxHp[i] = battle.hp[i] = 100000;
      const advance = (seconds) => {
        for (let t = 0; t < seconds * TICK_RATE; t++) match.step();
      };
      advance(4);
      check(sign * battle.x[i] < WALL, model + ' 성벽 통과');
      check(walls[2] < start && walls[2] > 0, model + ' 성벽 공격 실패');
      check(battle.hp[i] < battle.maxHp[i], model + ' 성벽 반격 실패');
      walls.fill(0);
      advance(1.5);
      check(sign * battle.x[i] > WALL, model + ' 파괴된 성벽에 막힘');
      const hp = battle.hp[i];
      advance(1);
      check(battle.hp[i] === hp, '무너진 성벽이 공격함');
    }
  }
  print('근접·원거리 대공, 양쪽 성벽 공격과 파괴 후 통과 검증 완료');
}

function testSell() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const match = new Match(7, ['undead', 'undead']);
  const cell = 2 * COLS;
  for (const side of [0, 1]) {
    const me = match.sides[side];
    me.gold = 2000;
    unlockAll(match, side);
    RACES.undead.kinds.forEach(([kind], level) => {
      check(match.command(side, 'build', kind, cell), '판매 시험 건설 실패');
      const expected = me.gold + [12, 42, 114, 240][level];
      check(match.command(side, 'sell', cell) && me.cells[cell] === null && me.gold === expected, '건설비 60% 즉시 환급 실패');
      check(!match.command(side, 'sell', cell) && me.gold === expected, '빈칸 중복 환급');
    });
  }
  check(match.command(0, 'build', RACES.undead.kinds[0][0], cell), '출전 시험 건설 실패');
  const first = match.spawnAt;
  while (match.tick < first + 2) match.step();
  const me = match.sides[0];
  const gold = me.gold + 12;
  const ids = Array.from(match.battle.id.slice(0, match.battle.top));
  check(ids.length === 3 && me.cells[cell].queue === 4, '출전 도중 판매 조건 오류');
  check(match.command(0, 'sell', cell), '출전 도중 판매 실패');
  const restored = Match.restore(match.save());
  check(restored, '판매 후 저장 복원 실패');
  for (const game of [match, restored]) {
    check(game.sides[0].cells[cell] === null && game.sides[0].gold === gold, '판매 결과 유지 실패');
    for (let i = 0; i < TICK_RATE; i++) {
      const b = game.battle;
      check(b.counts[0] === 3 && ids.every((id, j) => b.id[j] === id), '판매 후 기존 병력이 사라지거나 대기 병력이 출전함');
      game.step();
    }
  }
  print('양쪽 진영 전 등급 판매, 즉시 60% 환급, 중복 방지, 대기 취소, 기존 병력 및 저장 유지 검증 완료');
}

function testMarch() {
  const match = new Match(7, ['undead', 'undead']);
  const b = match.battle;
  const front = UNITS.findIndex(u => u.model === 'zombie');
  const rear = UNITS.findIndex(u => u.model === 'archer');
  const first = match.spawnAt;
  for (const side of [0, 1]) {
    const cell = 2 * ROWS_PER_LANE * COLS;
    if (!match.command(side, 'build', front, cell) || !match.command(side, 'build', rear, cell + UNITS[front].footprint)) {
      throw new Error('행군 시험 배치 실패');
    }
  }
  const total = 2 * (UNITS[front].squadSize + UNITS[rear].squadSize);
  const centered = [false, false];
  const passed = new Set();
  while (match.tick < first + SPAWN_EVERY - 1) {
    match.step();
    for (const side of [0, 1]) {
      const sign = side ? -1 : 1;
      let lastFront = Infinity, firstRear = -Infinity;
      for (let i = 0; i < b.top; i++) {
        if (!b.id[i] || b.side[i] !== side) continue;
        const x = sign * b.x[i];
        if (b.type[i] === rear) firstRear = Math.max(firstRear, x);
        if (x >= -WALL) {
          passed.add(b.id[i]);
          continue;
        }
        if (Math.abs(b.y[i]) >= LANE_WIDTH / 2) throw new Error('중앙 행군 중 다른 길로 이탈');
        if (x >= -TOWER_X && sign * b.oldX[i] < -TOWER_X && Math.abs(b.y[i]) < 0.01) centered[side] = true;
        if (b.type[i] === front) lastFront = Math.min(lastFront, x);
      }
      if (firstRear > lastFront + 0.0001) throw new Error(`진영 ${side} 후열이 전열을 추월한 틱 ${match.tick}`);
    }
    if (passed.size === total) break;
  }
  if (!centered.every(Boolean)) throw new Error('아군 성 중앙을 통과하지 못함');
  if (passed.size !== total) throw new Error('성문까지 행군하지 못한 유닛이 있음');
  print('양 진영 아군 성 중앙 통과, 성벽까지 전열·후열 순서 유지 검증 완료');
}

function testAssassins() {
  const check = (ok, what) => { if (!ok) throw new Error(what); };
  const kind = model => UNITS.findIndex(u => u.model === model);
  const archer = kind('archer');
  for (const [race, { kinds }] of Object.entries(RACES)) {
    const targets = kinds.flat().filter(k => UNITS[k].assassin);
    const a = targets[0];
    check(targets.length === 1 && kinds[1].includes(a), race + ' 암살자 배정');
    check(UNITS[a].role === '딜러' && !UNITS[a].shot && !UNITS[a].flying, race + ' 근접 딜러');
    check(requiredTier(a) === 1 && BUILD_COST[1] === 70 && UNITS_PER_BUILDING[1] === 5, race + ' 암살자 가격과 수');
    for (const side of [0, 1]) {
      const ahead = side ? -1 : 1;
      const m = new Match(10, [race, race]);
      m.sides[side].gold = 170;
      check(!m.command(side, 'build', a, 0) && m.command(side, 'tier') && m.command(side, 'build', a, 0), '티어 제한');
      const b = m.battle;
      b.events = [];
      const i = b.spawn(a, side, 0, 0);
      const tank = b.spawn(kind('zombie'), 1 - side, ahead, 0);
      const air = b.spawn(kind('drone'), 1 - side, ahead * 3, 0);
      b.spawn(archer, side, ahead * 4, 0);
      const victim = b.spawn(archer, 1 - side, ahead * 8, 0);
      m.step();
      const event = b.events.find(e => e.kind === 'blink');
      check(event?.fromX === 0 && event.fromY === 0 && event.side === side && event.type === a, '출발 효과');
      check(event.x === b.oldX[i] && event.y === b.oldY[i] && Math.abs(event.x) > 6, '순간이동 위치');
      check(b.target[i] === victim && b.hp[victim] < b.maxHp[victim] && b.hitNo[i] === 1, '사수 기습');
      check(b.hp[tank] === b.maxHp[tank] && b.hp[air] === b.maxHp[air], '근접·비행 표적 제외');
      const restored = Match.restore(m.save());
      check(restored?.sides[side].cells[0]?.kind === a && restored.battle.moveReady[i] === 1 + 6 * TICK_RATE, '재사용 대기 복원');
      const re = restored.battle;
      re.events = [];
      re.x[i] = 0;
      re.cool[i] = 0;
      re.step(re.moveReady[i] - 1);
      check(!re.events.some(e => e.kind === 'blink'), '재사용 시간 전 발동');
      re.x[i] = 0;
      re.cool[i] = 1; // 앞줄 탱커와 싸우던 도중 공격 대기 시간이 끝나는 순간
      re.step(re.moveReady[i]);
      check(re.events.some(e => e.kind === 'blink'), '재사용 시간 후 미발동');
      const barrier = new Match(7, [race, race]);
      const field = barrier.battle;
      field.events = [];
      const j = field.spawn(a, side, ahead * (WALL - 2), 0);
      field.spawn(archer, 1 - side, ahead * (WALL + 4), 0);
      barrier.step();
      check(!field.moveReady[j] && ahead * field.x[j] < WALL, '성벽 통과');
      barrier.sides[1 - side].walls[2] = 0;
      barrier.step();
      check(field.moveReady[j] && ahead * field.x[j] > WALL, '뚫린 성벽 통과 실패');
      const far = new Battle();
      const k = far.spawn(a, side, 0, 0);
      far.spawn(archer, 1 - side, 8.1, 0);
      far.spawn(kind('drone'), 1 - side, 4, 0);
      far.spawn(kind('pikeman'), 1 - side, 3, 0);
      far.step(1);
      check(!far.moveReady[k], '거리 밖·비행·창병은 기습 불가');
    }
  }
  const legacy = new Match(42, ['undead', 'alien']);
  const risen = UNITS.findIndex(u => u.name === '일어난 해골병');
  const tower = UNITS.findIndex(u => u.name === '탑');
  legacy.battle.spawn(risen, 0, 1, 0);
  legacy.battle.shoot(tower, 1, 3, 0, 0, 1, 0, 20, 1);
  const before = legacy.save();
  before.names = before.names.filter((_, i) => !UNITS[i].assassin);
  before.battle.units.type[0] = before.names.indexOf('일어난 해골병');
  before.battle.shots[0].type = before.names.indexOf('탑');
  const next = Match.restore(before);
  check(next?.battle.type[0] === risen && next.battle.shots[0].type === tower, '암살자 추가 전의 해골병·탑 공격 복원');
  print('8종 암살자 2티어, 사수 기습, 재사용, 저장 복원, 공중과 성벽 제한 통과');
}

function testTactics() {
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const close = (a, b) => Math.abs(a - b) < 0.0001;
  const kind = (model) => UNITS.findIndex(u => u.model === model);
  const roster = UNITS.filter(u => u.building);
  check(roster.length === 112 && roster.every(u => u.trait?.name && u.trait.text), '종족 유닛 특성 누락');

  const zombie = kind('zombie'), militia = kind('militia'), archer = kind('archer');
  const dash = new Battle();
  const z = dash.spawn(zombie, 0, 0, 0);
  const t = dash.spawn(militia, 1, 3.5 + UNITS[zombie].radius + UNITS[militia].radius, 0);
  dash.step(8); // 0번 슬롯이 표적을 찾는 틱
  check(dash.target[z] === t && close(dash.x[z], 2 * UNITS[zombie].speed), '좀비 돌진 속도');
  check(dash.moveUntil[z] === 8 + TICK_RATE / 2 && dash.moveReady[z] === 8 + 4 * TICK_RATE, '돌진 시간');

  const bite = new Battle();
  const hungry = bite.spawn(zombie, 0, 0, 0);
  const victim = bite.spawn(militia, 1, 1.1, 0);
  const before = bite.hp[hungry] = 30;
  bite.step(8);
  const dealt = bite.maxHp[victim] - bite.hp[victim];
  check(dealt > 0 && close(bite.hp[hungry] - before, dealt * UNITS[zombie].lifesteal), '좀비 흡혈량');
  const air = new Battle();
  const ground = air.spawn(zombie, 0, 0, 0);
  const bird = air.spawn(kind('falcon'), 1, 1.1, 0);
  air.step(8);
  check(air.target[ground] < 0 && !air.moveReady[ground] && air.hp[bird] === air.maxHp[bird], '공중 유닛에 근접 특성 발동');

  const volley = new Battle();
  const bow = volley.spawn(archer, 0, 0, 0);
  const near = volley.spawn(militia, 1, 2, 0);
  const other = volley.spawn(militia, 1, 3, 1);
  volley.step(8);
  check(volley.x[bow] < 0 && volley.shots.length === 1 && volley.shots[0].target === near, '후퇴 중 첫 발 사격');
  volley.fillGrid();
  for (let n = 2; n <= 6; n++) {
    const start = volley.shots.length;
    volley.strike(bow, near, 8 + (n - 1) * UNITS[archer].period);
    const shots = volley.shots.slice(start);
    check(shots.length === (n % 3 ? 1 : 2), '분열 화살 주기');
    if (n % 3 === 0) check(shots.some(s => s.target === other && close(s.atk, UNITS[archer].atk * 0.45)), '분열 화살 대상과 위력');
  }

  const aid = new Battle();
  const priest = aid.spawn(kind('priest'), 0, 0, 0);
  const ally = aid.spawn(militia, 0, -2, 0);
  aid.spawn(militia, 1, 3, 0);
  aid.hp[ally] = 10;
  aid.step(8);
  check(close(aid.hp[ally] - 10, UNITS[aid.type[priest]].heal * 1.15), '사제 치료량 증가');
  print('112종 특성, 돌진·흡혈·공중 제한·후퇴 사격·분열 화살·치료 검증 완료');
}

function testFormation() {
  const match = new Match(7, ['undead', 'undead']);
  const spawn = match.spawnAt;
  const kinds = RACES.undead.kinds[0];
  // 같은 줄의 세 건물과 별도 줄의 첫 건물. 종류로 각 출전 순서를 추적한다.
  const slots = [[2, 0], [2, 1], [2, 4], [4, 0]];
  for (const side of [0, 1]) {
    slots.forEach(([row, col], k) => {
      if (!match.command(side, 'build', kinds[k], row * ROWS_PER_LANE * COLS + col)) throw new Error('출전 시험 배치 실패');
    });
  }
  const runs = [match];
  while (match.tick < spawn - 2) match.step();
  for (let elapsed = -1; elapsed <= 50; elapsed++) {
    for (const game of runs) {
      const battle = game.battle;
      const first = battle.top;
      game.step();
      const count = [kinds.map(() => 0), kinds.map(() => 0)];
      for (let i = 0; i < battle.top; i++) {
        if (!battle.id[i]) continue;
        const k = kinds.indexOf(battle.type[i]);
        if (k < 0) throw new Error('예상하지 못한 출전 유닛');
        count[battle.side[i]][k]++;
        if (i >= first && Math.abs(battle.y[i] - laneY(slots[k][0])) > LANE_WIDTH / 2) {
          throw new Error('배치한 줄과 출전한 길이 다름');
        }
      }
      for (const side of [0, 1]) {
        slots.forEach(([row, col], k) => {
          const expected = Math.max(0, Math.min(UNITS[kinds[k]].squadSize, elapsed - col * COLUMN_DELAY + 1));
          if (count[side][k] !== expected) throw new Error(
            `출전 +${elapsed}틱, 진영 ${side}, 줄 ${row}, 열 ${col}에서 ${expected}명 대신 ${count[side][k]}명`);
        });
      }
    }
    if (elapsed === 12) {
      const restored = Match.restore(match.save());
      if (!restored) throw new Error('출전 도중 저장 복원 실패');
      runs.push(restored);
    }
  }
  print('양 진영의 열별 출전 시점, 매 틱 1명, 줄별 동시 출전, 저장 복원 통과');
}

function testFlinch() {
  const kind = (model) => UNITS.findIndex((unit) => unit.model === model);
  for (const side of [0, 1]) {
    const sign = side === 0 ? 1 : -1;
    for (const model of ['militia', 'archer']) {
      const battle = new Battle();
      const scale = model === 'archer' ? 1 : 0.25;
      const i = battle.spawn(kind(model), side, -3 * sign * scale, -4 * scale);
      const t = battle.spawn(kind('militia'), 1 - side, 0, 0);
      battle.strike(i, t, 1);
      const tick = battle.shots[0]?.lands ?? 1;
      if (model === 'archer') battle.x[i] *= -1; // 발사 뒤 움직여도 발사 지점에서 밀려야 한다.
      battle.landShots(tick);
      battle.settle(tick);
      if (battle.hurtAt[t] !== tick || Math.abs(battle.hurtDirectionX[t] - 0.6 * sign) > 1e-5
        || Math.abs(battle.hurtDirectionY[t] - 0.8) > 1e-5 || battle.x[t] !== 0 || battle.y[t] !== 0) {
        throw new Error(model + ' 피격 방향 또는 실제 위치 오류');
      }
    }
  }
  print('양 진영 근접·원거리 피격 방향과 실제 위치 유지 확인');
}

const started = performance.now();
({ assassins: testAssassins, tier: testTier, sell: testSell, march: testMarch, tactics: testTactics, formation: testFormation, flinch: testFlinch, walls: testWalls, economy: testEconomy, roster: testRoster, same: testSame, match: testMatch, round: testRound, tune: testTune, fit: testFit, speed: testSpeed, map: testMap })[options.test ?? 'same']();
print(`걸린 시간 ${round((performance.now() - started) / 1000, 1)}초`);
