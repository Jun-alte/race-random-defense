// 혼자 하기의 건설과 투자를 결정한다. 상대는 전장에 나타난 유닛만 보고 판단하며,
// 골드·채굴량·출전 수·능력치는 플레이어와 동일하다.
import { buildingLane, fitsAt, occupants } from './board.js';
import {
  BUILD_COST, CELLS, COLS, MINE, MINERS_PER_MINE, MINE_UPGRADES, RACES, RISEN, ROWS, UNITS,
  WALL_HP,
} from './data.js';

function formation({ cells }) {
  const rows = Array.from({length: ROWS}, () => ({ size:0, bows:0, air:0, front:0 }));
  let free = CELLS, bows = 0, air = 0, healers = 0, assassins = 0, elite = 0, legend = 0;
  cells.forEach((b,c) => {
    if (!b || b.kind === MINE) return;
    const u = UNITS[b.kind], row = rows[buildingLane(c, b.kind)];
    free -= u.footprint ** 2;
    row.size++;
    if (u.shot) {
      if (!u.flying) row.bows++;
      bows++;
    } else if (!u.flying) row.front++;
    if (u.flying) { row.air++; air++; }
    if (u.heal) healers++;
    if (u.trait?.blink) assassins++;
    if (u.level === 2) elite++;
    if (u.level === 3) legend++;
  });
  return { rows, free, bows, air, healers, assassins, elite, legend };
}

// 건물 한 채의 병력이 모두 나오면 1로 센다. 1/7씩 더할 때 생기는 반올림 오차를
// 피해 정수로 합산한 뒤, 병종별 대응 기준에 쓰는 건물 수 단위로 되돌린다.
const FORMATION_SCALE = [...new Set(UNITS.map(u => u.squadSize))].reduce((product, count) => product * count, 1);

function enemyFormation(battle, side) {
  const rows = Array.from({ length: ROWS }, () => ({ size: 0, bows: 0, air: 0 }));
  let bows = 0, air = 0, assassins = 0;
  for (let i = 0; i < battle.top; i++) {
    if (!battle.id[i] || battle.side[i] === side || battle.type[i] === RISEN || battle.isHidden(i, side)) continue;
    const unit = UNITS[battle.type[i]];
    const weight = FORMATION_SCALE / unit.squadSize;
    if (unit.assassin) assassins++;
    // 삼각 전장은 실제 출전한 길을, 직선 전장은 현재 병력이 있는 길을 본다.
    const row = rows[battle.lane?.[i] ?? battle.field.rowAt(battle.y[i])];
    row.size += weight;
    if (unit.shot) {
      bows += weight;
      if (!battle.airborne[i]) row.bows += weight;
    }
    if (battle.airborne[i]) {
      row.air += weight;
      air += weight;
    }
  }
  for (const row of rows) {
    row.size /= FORMATION_SCALE;
    row.bows /= FORMATION_SCALE;
    row.air /= FORMATION_SCALE;
  }
  return { rows, bows: bows / FORMATION_SCALE, air: air / FORMATION_SCALE, assassins };
}

// 기지의 앞 열에 탱커를 먼저 보내고 사수와 힐러는 한두 박자 뒤에 도착시킨다.
function tacticalCell(bot, kind, ours, foe) {
  const { match, me, side } = bot;
  const u = UNITS[kind];
  const target = u.shot ? 5 : u.flying || u.trait?.blink ? 4 : u.role === '탱커' ? 0 : 1;
  const at = occupants(me.cells);
  return bot.pick(c => fitsAt(at, kind, c), c => {
    const r = buildingLane(c, kind), row = ours.rows[r], enemy = foe.rows[r];
    const cover = u.shot ? Math.min(2,row.front) - row.bows * 0.4 : row.bows - row.front;
    const danger = 1 - me.walls[r]/WALL_HP;
    const pressure = Math.min(3,enemy.size - row.size);
    const links = RACES[me.race].links ? match.neighbors(side,c,kind,at) : 0;
    const counter = u.trait?.blink ? Math.min(3,enemy.bows)*2.5 : u.shot ? Math.min(3,enemy.air) : 0;
    return -row.size + 0.65*cover + 0.55*pressure + danger*2 + counter + links*0.85
      - Math.abs(c%COLS-target)*0.26 - Math.abs(r-(ROWS-1)/2)*0.12;
  });
}

function tacticalUnit(bot, ours, foe, hard) {
  const { me } = bot;
  const [line, special, elite, legend] = RACES[me.race].kinds;
  const shooters = line.filter(i => UNITS[i].shot && !UNITS[i].heal);
  const foot = line.filter(i => !UNITS[i].shot && !UNITS[i].flying);
  const shield = foot.find(i => UNITS[i].role === '탱커') ?? foot.at(-1);
  const healer = [...line,...special].find(i => UNITS[i].heal);
  const flier = line.find(i => UNITS[i].flying && !UNITS[i].heal);
  const assassin = special.find(i => UNITS[i].trait?.blink);
  const n = me.built;
  const antiAir = hard && foe.air > 0;
  const target = antiAir ? 0.65 : hard ? 0.48 : 0.36;
  if (!n) return shield;
  const detector = line.find(i => UNITS[i].detection);
  if (foe.assassins && detector !== undefined && !me.cells.some(b => b?.kind === detector)) return detector;
  const interceptor = special.find(i => UNITS[i].airOnly);
  if (antiAir && foe.air >= 2 && me.tier >= 1 && interceptor !== undefined &&
      me.cells.filter(b => b?.kind === interceptor).length < Math.floor(foe.air / 2)) return interceptor;
  if (ours.bows < n*target && n < 12) return bot.choose(shooters);

  // 출전 수가 많은 기본 병력을 갖추기 전에 상위 티어를 기다리지 않는다.
  if (n >= (hard ? 15 : 13) && !ours.assassins && (!antiAir || foe.bows >= 2)) return assassin;
  if (n >= 19 && !ours.healers && healer !== undefined) return healer;
  if (hard && n >= 20 && ours.assassins < Math.min(4,Math.floor(foe.bows/4))) return assassin;
  // 전장에 나온 적이 한 길에 몰리면 첫 3티어로 광역 공격을 준비한다.
  if (n >= 25 && !ours.elite && foe.rows.some(row => row.size >= 2)) return elite.find(i => UNITS[i].caster);
  if (n >= 25 && !ours.elite) return elite.find(i => UNITS[i].splash) ?? bot.choose(elite);
  if (n >= 32 && ours.legend < 1 + Math.floor((n-32)/8)) return legend[0];
  if (n >= 27 && n%5 === 2) return bot.choose(elite);
  if (ours.bows < n*target) return bot.choose(shooters);
  if (flier !== undefined && n >= 3 && foe.bows < n*0.25 && ours.air < n*0.22) return flier;
  if (n >= 9 && healer !== undefined && UNITS[healer].level === 0 && ours.healers < Math.floor(n/9)) return healer;
  if (n >= 17 && n%7 === 3) return bot.choose(special.filter(i => !UNITS[i].airOnly || foe.air > 0));
  return n%3 === 0 ? bot.choose(foot) : shield;
}

export function tacticalOrder(bot) {
  const { me, match, side } = bot;
  const hard = bot.strategy === 2;
  const command = (action,a,b) => match.command(side,action,a,b);
  const n = me.built, workers = me.workers.length;
  // 어려움은 첫 출전 전부터 채굴 인력을 늘리고, 병력을 확보할 때마다 추가로 투자한다.
  if (bot.mines && workers < MINERS_PER_MINE && workers < (hard ? 6 + n : 4 + Math.floor(n*0.8))) {
    return command('hire');
  }
  if (bot.mines && MINE_UPGRADES[me.mineLevel] && n >= (hard ? [5,10,18] : [7,14,23])[me.mineLevel]) {
    return command('deepen');
  }
  // 상위 건물도 투자한 병력에 반영해 한정된 배치 칸에서도 강화 비용을 모은다.
  const upgrade = bot.arm();
  if (upgrade !== undefined) return upgrade;
  if (me.gold < BUILD_COST[0]) return false;
  const ours = formation(me), foe = enemyFormation(match.battle, side);
  // 꽉 찬 기지에서 한 칸을 비웠다면 같은 면적의 상위 병종을 산다.
  // 3×3 자리가 없을 때 전설을 기다리며 기본 건물을 사고팔지 않는다.
  const replace = ours.free <= 1 && me.tier >= 2;
  const kind = replace ? RACES[me.race].kinds[2].find(k => UNITS[k].caster) : tacticalUnit(bot,ours,foe,hard);
  if (me.tier < UNITS[kind].level) return command('tier');
  if (me.gold < BUILD_COST[UNITS[kind].level]) return false;
  const cell = hard ? tacticalCell(bot,kind,ours,foe) : bot.bestCell(kind);
  if (cell >= 0) return command('build',kind,cell);
  if (ours.free) return bot.fillGap();
  if (!replace) return false;
  const spare = me.cells.findIndex(b => b && !b.queue && UNITS[b.kind]?.level === 0 && UNITS[b.kind].footprint === 1);
  return spare >= 0 && command('sell',spare);
}
