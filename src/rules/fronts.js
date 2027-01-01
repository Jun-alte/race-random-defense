// 한 방 안에서 각 두 사람 사이의 전투는 동시에 진행된다. 플레이어 번호는
// 끝까지 고정되고, 화면에 보일 때만 각 전선의 0번/1번 진영으로 바뀐다.
import { Match } from './match.js';
import { RACES, TOWER_HP, GUARDIAN_HP, CRUMBLE_FROM, CRUMBLE_TIME } from './data.js';

class FrontMatch extends Match {
  constructor(seed, players, races, bases) {
    super(seed, players.map(p => races[p]));
    this.players = players;
    this.bases = players.map(p => bases[p]);
    this.battle.events = [];
  }

  // 전선마다 성벽이 따로 있다. 한 곳이라도 뚫리면 모든 전선에 한 번 쓸 수 있다.
  canBomb(side) {
    const me = this.sides[side];
    return super.canBomb(side) || (!me.bombed && this.bases[side].breached);
  }

  // 모든 전선이 출전을 시작하기 전에 정한 값. 어느 전선을 먼저 계산해도 같다.
  musterBonus(side) {
    return this.bases[side].bonus;
  }

  updateBase(side) {
    const base = this.bases[side];
    base.breached ||= this.sides[side].walls.some(hp => hp <= 0);
    base.bonus = Math.max(base.bonus, super.musterBonus(side));
  }

  // 공격으로 입은 피해만 합한다. 자연 붕괴는 한 전선에서만 반영한다.
  wreck(me, side) {
    const base = this.bases[side];
    const hurt = me.guardianHp > 0 ? 0 : this.battle.towerHurt[side];
    base.guardianHurt += this.battle.guardianHurt[side];
    base.towerHurt += hurt; // 여러 전선이 동시에 때린 탑의 초과 피해를 비율대로 나눈다.
    super.wreck(me, side);
    if (base.hp === null) base.hp = me.hp;
    else base.hp -= hurt;
  }
}

export class Fronts {
  constructor(seed, races) {
    if (!Array.isArray(races) || races.length < 2 || races.length > 4 ||
        races.some(race => typeof race !== 'string' || !Object.hasOwn(RACES, race))) {
      throw new Error('종족을 선택한 2~4명이 필요합니다.');
    }
    this.tick = 0;
    this.winner = -1;
    this.alive = races.map(() => true);
    this.hp = races.map(() => TOWER_HP);
    this.leaving = new Set();
    this.bases = races.map(() => ({ hp: null, towerHurt: 0, guardianHp: GUARDIAN_HP, guardianHurt: 0, gold: 0, breached: false, bonus: 0 }));
    this.views = races.map(() => []);
    this.matches = [];
    for (let p = 0; p < races.length; p++) {
      for (let q = p + 1; q < races.length; q++) {
        const match = new FrontMatch(seed, [p, q], races, this.bases);
        match.frontReach = (side, past) => this.reach(match.players[side], past);
        this.matches.push(match);
        this.views[p][q] = { match, me: 0 };
        this.views[q][p] = { match, me: 1 };
      }
    }
  }

  view(player, enemy) {
    if (!Number.isInteger(player) || !Number.isInteger(enemy)) return null;
    return this.views[player]?.[enemy] ?? null;
  }

  reach(player, past) {
    if (!this.alive[player]) return 0;
    let count = 0;
    for (const view of this.views[player]) {
      if (view && view.match.winner < 0) count += view.match.battle.reach(view.me, past);
    }
    return count;
  }

  // 배치, 광산, 연구, 잔고는 모든 전선에서 같다. 출전 대기열만 전선별로
  // 달라질 수 있어 한 전선의 건물 객체를 다른 전선에 그대로 넘기지는 않는다.
  command(player, action, a = 0, b = 0) {
    if (this.winner >= 0 || !Number.isInteger(player) || !this.alive[player] ||
        this.leaving.has(player) || !Number.isInteger(a) || !Number.isInteger(b)) return false;
    let applied = false;
    for (const view of this.views[player]) {
      if (!view || view.match.winner >= 0) continue;
      if (!view.match.command(view.me, action, a, b)) return false;
      applied = true;
    }
    return applied;
  }

  forfeit(player) {
    if (this.winner >= 0 || !Number.isInteger(player) || !this.alive[player] || this.leaving.has(player)) return false;
    this.leaving.add(player);
    return true;
  }

  step() {
    if (this.winner >= 0) return;
    this.tick++;
    for (const base of this.bases) {
      base.hp = null;
      base.towerHurt = 0;
      base.guardianHurt = 0;
      base.gold = 0;
    }
    for (const match of this.matches) {
      // 화면에서 사건을 소비하지 않은 전선도 이전 틱의 효과를 쌓지 않는다.
      match.battle.events.length = 0;
      if (match.winner >= 0) continue;
      match.step();
      // 광부와 정기 수입은 동일하고 왕국군 보너스도 공통이다. 전선별 차이는
      // 상자뿐이므로 가장 큰 잔고를 취하면 한 틱에 한 번만 보상이 들어온다.
      for (let side = 0; side < 2; side++) {
        const base = match.bases[side];
        base.gold = Math.max(base.gold, match.sides[side].gold);
      }
    }

    const players = [];
    for (let p = 0; p < this.alive.length; p++) {
      if (!this.alive[p]) continue;
      players.push(p);
      const base = this.bases[p];
      this.hp[p] = this.leaving.has(p) ? 0 : base.hp;
      base.guardianHp = Math.max(0, base.guardianHp - base.guardianHurt);
      base.breached = false;
      base.bonus = 0;
      for (const view of this.views[p]) {
        if (!view || view.match.tick !== this.tick) continue;
        const me = view.match.sides[view.me];
        me.hp = this.hp[p];
        if (me.guardianHp > 0 && !base.guardianHp) {
          const { battle } = view.match;
          battle.events.push({ kind: 'guardianDown', side: view.me, ...battle.guardianPosts[view.me] });
        }
        me.guardianHp = base.guardianHp;
        me.gold = base.gold;
      }
    }

    // 같은 틱에 전멸하면 1:1의 판정 기준을 남은 전선 전체에 적용한다.
    let survivors = players.filter(p => this.hp[p] > 0);
    if (!survivors.length || this.tick >= CRUMBLE_FROM + CRUMBLE_TIME) {
      const score = p => {
        let walls = 0;
        let units = 0;
        for (const view of this.views[p]) {
          if (!view || view.match.tick !== this.tick) continue;
          for (const hp of view.match.sides[view.me].walls) walls += hp;
          units += view.match.battle.counts[view.me];
        }
        return { p, quit: Number(this.leaving.has(p)), hp: this.hp[p], walls, units };
      };
      const ranked = players.map(score).sort((a, b) =>
        a.quit - b.quit || b.hp - a.hp || this.bases[b.p].guardianHp - this.bases[a.p].guardianHp || b.walls - a.walls || b.units - a.units || a.p - b.p);
      survivors = [ranked[0].p];
    }
    for (const p of players) this.alive[p] = survivors.includes(p);
    if (survivors.length === 1) this.winner = survivors[0];
    this.leaving.clear();

    for (const match of this.matches) {
      if (match.tick !== this.tick) continue;
      const [p, q] = match.players;
      if (!this.alive[p] || !this.alive[q]) {
        match.winner = this.alive[p] ? 0 : this.alive[q] ? 1 : match.better();
        continue;
      }
      match.updateBase(0);
      match.updateBase(1);
    }
  }
}
