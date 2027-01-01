// 한 팀의 각 기지는 따로 건설·채굴한다. 전투, 성벽, 탑과 폭탄은 두 주장만 관리한다.
import { Match } from './match.js';
import { Bot, BOT_LEVELS } from './bot.js';
import { CHEST_GOLD, RACES, TEAM_TURN_TICKS, UPGRADE_POWER, teamField } from './data.js';

function validTeams(rosters, level) {
  return Number.isInteger(level) && Boolean(BOT_LEVELS[level]) &&
    Array.isArray(rosters) && rosters.length === 2 && rosters.every(team =>
      Array.isArray(team) && (team.length === 2 || team.length === 3) &&
      team.length === rosters[0].length && team.every(race => Object.hasOwn(RACES, race)));
}

// 주장의 Match.save()가 전투 전체를 한 번 저장한다. 팀원은 기지와 난수 상태만 있으면 된다.
function saveTeamBase(base) {
  return {
    ...base, kinds: base.kinds.state, workers: [...base.workers], upgrades: [...base.upgrades],
    walls: [...base.walls], cells: base.cells.map(b => b && { ...b }),
  };
}

export class TeamMatch extends Match {
  constructor(seed, rosters, level = 1) {
    if (!validTeams(rosters, level)) throw new RangeError('팀 구성 또는 난이도를 확인하세요.');
    super(seed, rosters.map(team => team[0]), teamField(rosters[0].length));
    const partners = [];
    for (let i = 1; i < rosters[0].length; i++) {
      partners.push(new Match(seed + i * 0x9e3779b9, rosters.map(team => team[i])));
    }
    this.connectTeams(rosters, level, partners);
  }

  connectTeams(rosters, level, partners) {
    this.rosters = rosters.map(team => [...team]);
    this.level = level;
    this.partners = partners;
    this.bases = this.sides.map((captain, side) => [captain, ...partners.map(pair => pair.sides[side])]);
    this.bots = [new Bot(this, 1, BOT_LEVELS[level])];
    for (const [index, pair] of partners.entries()) {
      pair.seat = index + 1;
      pair.battle = this.battle;
      pair.canBomb = () => false;
      for (let side = 0; side < 2; side++) {
        pair.sides[side].walls = this.sides[side].walls;
        this.bots.push(new Bot(pair, side, BOT_LEVELS[level]));
      }
    }
    // 같은 팀에 언데드가 여럿이어도 처치 횟수는 한 번만 센다.
    this.battle.raises = rosters.map(team => team.some(race => RACES[race].raises));
    this.syncTeams();
  }

  // 협동전에서만 사람과 컴퓨터가 같은 아군 기지를 인계한다.
  // 주장이 나간 경우에도 폭탄은 접속 중인 사람이 직접 사용한다.
  setAllyBot(member, enabled) {
    const seat = member === 0 ? this : this.partners[member - 1];
    const index = this.bots.findIndex(bot => bot.me === seat.sides[0]);
    if (enabled && index < 0) {
      const bot = new Bot(seat, 0, BOT_LEVELS[this.level]);
      bot.defend = () => false;
      this.bots.push(bot);
    } else if (!enabled && index >= 0) this.bots.splice(index, 1);
  }

  get turnTicks() { return TEAM_TURN_TICKS; }
  get nextSeat() { return this.round % this.rosters[0].length; }
  get activeSeat() { return this.round ? (this.round - 1) % this.rosters[0].length : -1; }

  // spawnAt은 양 팀의 다음 교대 시각이다. 개인별 차례는 대기 중인 순서에 따라 다르다.
  nextFor(seat) {
    const n = this.rosters[0].length;
    return this.spawnAt + ((seat - this.nextSeat + n) % n) * this.turnTicks;
  }

  syncTeams() {
    for (let i = 0; i < this.partners.length; i++) {
      const pair = this.partners[i];
      pair.tick = this.tick;
      pair.spawnAt = this.nextFor(pair.seat);
      pair.chest = this.chest;
      pair.chestAt = this.chestAt;
      pair.winner = this.winner;
      for (let side = 0; side < 2; side++) {
        pair.sides[side].hp = this.sides[side].hp;
        pair.sides[side].guardianHp = this.sides[side].guardianHp;
        pair.sides[side].bombed = this.sides[side].bombed;
      }
    }
  }

  upgraded(side, which) {
    const team = this.bases[side];
    let total = 0;
    for (const base of team) total += UPGRADE_POWER[base.upgrades[which]];
    return total / team.length;
  }

  step() {
    if (this.winner >= 0) return;
    for (const bot of this.bots) bot.step();
    super.step();
    this.syncTeams();
  }

  // 출전하지 못한 대기열만 비운다. 이미 전장에 나온 병력과 투사체는 그대로 싸운다.
  clearQueue(seat) {
    for (const team of this.bases) {
      for (const b of team[seat].cells) if (b?.queue) b.queue = 0;
    }
  }

  startWave() {
    if (this.round) this.clearQueue(this.activeSeat);
    this.advanceRound();
    const pair = this.activeSeat === 0 ? this : this.partners[this.activeSeat - 1];
    for (let side = 0; side < 2; side++) pair.muster(side);
  }

  // 기지 경제는 대기 중에도 진행한다. 앞열부터 나오는 간격은 이번 차례의 시작 틱을 기준으로 잰다.
  collectIncome(side) {
    super.collectIncome(side);
    for (const pair of this.partners) {
      pair.tick = this.tick;
      pair.collectIncome(side);
    }
  }

  release(side) {
    const seat = this.activeSeat;
    if (seat === 0) super.release(side);
    else if (seat > 0) this.partners[seat - 1].release(side, this.waveAge);
  }

  offerChest() {
    const waiting = this.chest >= 0 && this.tick >= this.chestAt;
    if (!waiting) return super.offerChest();
    const leftGold = this.sides[0].gold;
    super.offerChest();
    if (this.chest < 0) {
      const side = this.sides[0].gold > leftGold ? 0 : 1;
      for (const pair of this.partners) pair.sides[side].gold += CHEST_GOLD;
    }
  }

  save() {
    return {
      ...super.save(), rosters: this.rosters.map(team => [...team]), level: this.level,
      partners: this.partners.map(pair => pair.sides.map(saveTeamBase)),
    };
  }

  static restore(data) {
    if (!data || !validTeams(data.rosters, data.level) || !Array.isArray(data.partners) ||
        data.partners.length !== data.rosters[0].length - 1) return null;
    // Match.restore의 유닛 번호·칸 위치 변환과 검증을 팀원 기지에도 그대로 적용한다.
    const pairs = [];
    for (const [i, sides] of [data.sides, ...data.partners].entries()) {
      if (!Array.isArray(sides) || sides.length !== 2 ||
          sides.some((base, side) => base?.race !== data.rosters[side][i])) return null;
      const pair = Match.restore({ ...data, sides }, teamField(data.rosters[0].length));
      if (!pair) return null;
      // Match.restore가 아직 출전하지 않은 건물에도 붙이는 빈 키를 걷어낸다.
      for (const base of pair.sides) {
        for (const b of base.cells) if (b && b.launchCell === undefined) delete b.launchCell;
      }
      pairs.push(pair);
    }
    const match = Object.assign(Object.create(TeamMatch.prototype), pairs.shift());
    match.connectTeams(data.rosters, data.level, pairs);
    if (data.round == null && match.round > 0) {
      // 예전 동시 출전 판의 소환은 여기서 마치고, 다음 교대까지 최대 10초만 기다린다.
      for (let seat = 0; seat <= pairs.length; seat++) match.clearQueue(seat);
      match.spawnAt = Math.min(match.spawnAt, match.tick + match.turnTicks);
      match.syncTeams();
    }
    return match;
  }
}
