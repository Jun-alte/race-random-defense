import { PLAYABLE_RACES, canPickRace } from './picks.js';
import { Random } from './random.js';
import { Match } from './match.js';
import { TeamMatch } from './team.js';

// 정해 둔 종족을 양 팀에서 먼저 제외한 다음 빈 자리만 추첨한다.
// 친구끼리 같은 종족을 직접 고른 경우에는 그 선택을 유지한다.
function coopRosters(seed, players, coop) {
  if (!Array.isArray(players) || players.length !== 2 || ![2, 3].includes(coop.size)) {
    throw new RangeError('협동전은 두 사람이 2대2 또는 3대3으로 진행합니다.');
  }
  const allies = players.map(player => player.race);
  if (coop.size === 3) allies.push(coop.ally ?? '');
  const enemies = Array.from({ length: coop.size }, (_, i) => coop.enemies?.[i] ?? '');
  const fixed = new Set([...allies, ...enemies]);
  for (const race of fixed) {
    if (race !== '' && !canPickRace(race)) throw new RangeError('현재 선택할 수 없는 종족입니다.');
  }
  const pool = PLAYABLE_RACES.filter(race => !fixed.has(race));
  const random = new Random(seed);
  return [allies, enemies].map(team => team.map(race =>
    race === '' ? pool.splice(random.int(pool.length), 1)[0] : race));
}

// 두 사람 다 아군은 0번이다. 자기 기지만 바꿔 보여 주고 팀 명단과 전투는 공유한다.
function coopView(arena, player) {
  const { match } = arena;
  const view = Object.create(match);
  view.sides = [match.bases[0][player], match.sides[1]];
  view.coopSeat = player;
  view.coopAlive = arena.alive;
  view.canBomb = function (side) {
    if (side === 0 && !arena.controlsBomb(player)) return false;
    return Match.prototype.canBomb.call(this, side);
  };
  view.command = function (side, action, a, b) {
    if (side !== 0 || !arena.alive[player]) return false;
    if (this === view) return arena.command(player, action, a, b);
    // Plan이 만든 trial에서 미리 실행한 명령은 기지 사본에만 반영한다.
    return Match.prototype.command.call(this, side, action, a, b);
  };
  return view;
}

export class CoopArena {
  constructor(seed, players, coop) {
    this.match = new TeamMatch(seed, coopRosters(seed, players, coop), coop.level);
    this.match.setAllyBot(1, false);
    this.alive = [true, true];
    this.views = [coopView(this, 0), coopView(this, 1)];
  }

  get tick() { return this.match.tick; }
  get winner() { return this.match.winner; }

  view(player) { return this.views[player] ?? null; }

  controlsBomb(player) {
    return this.alive[player] && (player === 0 || !this.alive[0]);
  }

  command(player, action, a, b) {
    if (this.winner >= 0 || !Number.isInteger(player) || !this.alive[player]) return false;
    if (action === 'bomb') {
      // 조작권이 친구에게 넘어가도 예약은 원래 주장의 기지에 한 번만 남긴다.
      if (!this.controlsBomb(player) || !this.match.command(0, 'bomb')) return false;
      this.match.syncTeams();
      return true;
    }
    const seat = player === 0 ? this.match : this.match.partners[0];
    return seat.command(0, action, a, b);
  }

  forfeit(player) {
    if (this.winner >= 0 || !Number.isInteger(player) || !this.alive[player]) return false;
    this.alive[player] = false;
    if (this.alive[1 - player]) this.match.setAllyBot(player, true);
    else {
      this.match.winner = 1;
      this.match.syncTeams();
    }
    return true;
  }

  step() { this.match.step(); }
}
