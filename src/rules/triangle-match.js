// 한 대전의 세 진영이 하나의 시계와 전장, 상자, 투사체 목록을 공유한다.
import { Match } from './match.js';
import { TriangleBattle } from './triangle-battle.js';
import { CHEST_WAIT, RACES, CRUMBLE_FROM, CRUMBLE_TIME } from './data.js';

export class TriangleMatch extends Match {
  constructor(seed, races) {
    if (!Array.isArray(races) || races.length !== 3 ||
        races.some(race => typeof race !== 'string' || !Object.hasOwn(RACES, race))) {
      throw new Error('세 진영의 종족이 필요합니다.');
    }
    super(seed, races);
    this.players = [0, 1, 2];
    this.battle = new TriangleBattle();
    this.battle.forts = this.sides;
    this.battle.events = [];
    this.battle.raises = races.map(race => Boolean(RACES[race].raises));
    this.alive = this.battle.alive;
    this.leaving = new Set();
  }

  static restore(data) {
    const saved = data?.battle;
    if (data?.sides?.length !== 3 || !Array.isArray(saved?.alive) || saved.alive.length !== 3 ||
        !saved.alive.every(flag => typeof flag === 'boolean') || saved.deployed?.length !== 3 ||
        saved.counts?.length !== 3 || saved.fallen?.length !== 3 ||
        ['goal', 'lane', 'rallied'].some(key => !Array.isArray(saved[key]) ||
          saved[key].length !== saved.units?.id?.length)) return null;
    const match = super.restore(data);
    if (!match) return null;
    match.alive = match.battle.alive;
    // 구버전 변환에서 추가된 빈 속성을 원래 건물과 동일하게 돌려 놓는다.
    for (const base of match.sides) for (const b of base.cells) {
      if (b && b.launchCell === undefined) delete b.launchCell;
    }
    return match;
  }

  command(side, action, a = 0, b = 0) {
    const owner = this.players[side];
    if (!Number.isInteger(side) || !this.alive[owner] || this.leaving.has(owner) ||
        !Number.isInteger(a) || !Number.isInteger(b)) return false;
    return super.command(side, action, a, b);
  }

  forfeit(side) {
    if (this.winner >= 0 || !Number.isInteger(side) || !this.alive[side] || this.leaving.has(side)) return false;
    this.leaving.add(side);
    return true;
  }

  // 기존 5길 중 가운데(2번)가 원점이다. 동시에 도착하면 전투 규칙의 동률 판정을 쓴다.
  offerChest() {
    if (this.chest < 0 && this.tick >= this.chestAt) {
      this.chest = 2;
      this.chestAt = this.tick + CHEST_WAIT;
      return;
    }
    super.offerChest();
  }

  // 모두 같은 틱에 쓰러진 경우에만 1:1의 체력·성벽·병력 순서로 한 명을 남긴다.
  resolve() {
    const active = this.players.filter(p => this.alive[p]);
    let survived = active.filter(p => !this.leaving.has(p) && this.sides[p].hp > 0);
    const timeout = this.tick >= CRUMBLE_FROM + CRUMBLE_TIME;
    if (!survived.length || timeout) {
      const walls = this.sides.map(side => side.walls.reduce((sum, hp) => sum + hp, 0));
      active.sort((a, b) => Number(this.leaving.has(a)) - Number(this.leaving.has(b)) ||
        this.sides[b].hp - this.sides[a].hp || this.sides[b].guardianHp - this.sides[a].guardianHp || walls[b] - walls[a] ||
        this.battle.counts[b] - this.battle.counts[a] || a - b);
      if (timeout && survived.length) {
        this.winner = active.find(p => survived.includes(p));
        return;
      }
      survived = [active[0]];
    }
    for (const p of active) {
      if (survived.includes(p)) continue;
      this.sides[p].hp = 0;
      this.battle.eliminate(p);
    }
    this.leaving.clear();
    if (survived.length === 1) this.winner = survived[0];
  }

  step() {
    if (this.winner >= 0) return;
    this.tick++;
    this.battle.events.length = 0;
    this.battle.beginTick(this.tick);
    if (this.leaving.size) {
      this.resolve();
      if (this.winner >= 0) return;
    }

    // 각 진영이 한 번만 수입을 얻고, 같은 전장으로 건물당 한 부대를 보낸다.
    const spawn = this.tick >= this.spawnAt;
    if (spawn) this.advanceRound();
    for (const side of this.players) {
      if (!this.alive[side]) continue;
      if (spawn) this.muster(side);
      this.collectIncome(side);
      this.release(side);
      this.battle.arms[side] = this.upgraded(side, 0);
      this.battle.vigor[side] = this.upgraded(side, 1);
    }
    for (const side of this.players) {
      if (this.alive[side] && this.sides[side].bombing) this.battle.bomb(side);
      this.sides[side].bombing = false;
    }

    this.battle.step(this.tick, this.sides.map(me => me.walls));
    for (const side of this.players) if (this.alive[side]) this.wreck(this.sides[side], side);
    if (this.tick >= CRUMBLE_FROM + CRUMBLE_TIME || this.sides.some((me, p) => this.alive[p] && me.hp <= 0)) this.resolve();
    if (this.winner < 0) this.offerChest();
  }
}

// 기존 배치 화면과 조작 예약은 0번을 나, 1번을 선택한 상대로 읽는다.
// 전투와 결과 집계에는 원래의 세 진영 번호가 있는 trio를 쓴다.
function triangleView(trio, player, enemy) {
  const players = [player, enemy];
  const battle = trio.battle;
  const view = Object.create(trio);
  const reach = (side, past) => battle.reach(players[side], past);
  Object.assign(view, {
    triangle: true, trio, player, enemy, players,
    sides: players.map(p => trio.sides[p]),
    battle: Object.create(battle),
    frontReach: reach,
  });
  Object.defineProperty(view, 'winner', {
    get: () => trio.winner === player ? 0 : trio.winner >= 0 || !trio.alive[player] ? 1 : -1,
  });
  Object.defineProperties(view.battle, {
    counts: { get: () => players.map(p => battle.counts[p]) },
    reach: { value: reach },
  });
  return { match: view, me: 0 };
}

export class TriangleArena {
  constructor(seed, races) {
    this.attach(new TriangleMatch(seed, races));
  }

  static fromMatch(trio) {
    const arena = Object.create(TriangleArena.prototype);
    arena.attach(trio);
    return arena;
  }

  attach(trio) {
    this.trio = trio;
    this.matches = [trio];
    this.alive = trio.alive;
    this.views = trio.players.map(p => trio.players.map(q => p === q ? null : triangleView(trio, p, q)));
  }

  get tick() { return this.trio.tick; }
  get winner() { return this.trio.winner; }
  get hp() { return this.trio.sides.map(me => me.hp); }

  view(player, enemy) {
    if (!Number.isInteger(player) || !Number.isInteger(enemy)) return null;
    return this.views[player]?.[enemy] ?? null;
  }

  reach(player, past) { return this.alive[player] ? this.trio.battle.reach(player, past) : 0; }
  command(...args) { return this.trio.command(...args); }
  forfeit(player) { return this.trio.forfeit(player); }
  step() { this.trio.step(); }
}
