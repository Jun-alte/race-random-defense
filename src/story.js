// 판이 어떻게 흘러갔는지 적어 둔다. 결과 화면이 이것으로 양쪽을 견주어 보여 준다. 규칙은 이것을 모른다.
// 배열에서 진영의 번호가 곧 첨자다. 이어하기에 함께 저장하므로 JSON으로 바꿀 수 있는 값만 둔다.

import { RISEN, SPAWN_EVERY, TICK_RATE, TOWER, UNITS } from './rules/data.js';

// 전장의 유닛 수를 적는 간격. 유닛이 나오는 간격과 같아야 늘 같은 때를 견주게 되어 선이 톱니처럼 흔들리지 않는다
export const STORY_EVERY = SPAWN_EVERY;

// 판정이 끝나기 전의 피해는 잠시만 모은다. 각 공격을 객체로 만들지 않고
// 재사용하는 숫자 배열에 담으며, 저장할 때는 Story.damage의 합계만 남긴다.
class DamageLog {
  constructor(damage) {
    this.damage = damage;
    this.hits = []; // [피격 슬롯, 공격자 종류, 방어 적용 후 피해, 공격 진영] 반복
    this.structures = damage.map(() => []); // 피격 진영별 [성벽 줄(-1은 탑), 공격자 종류, 피해, 공격 진영] 반복
    this.towers = damage.map(() => []);
    this.hp = damage.map(() => 0);
    this.hurt = damage.map(() => 0);
  }

  field(side, type) {
    if (type !== TOWER) return this.damage[side][UNITS[type].name] ??= { units: 0, structures: 0 };
  }

  // 같은 틱에 맞은 피해는 동시에 적용된다. 흡혈까지 반영된 체력에서 실제로
  // 차감되는 양만 비례 배분한다. 탑과 성벽 사격은 총 피격량에만 들어간다.
  settle(battle) {
    const hits = this.hits;
    for (let k = 0; k < hits.length; k += 4) {
      const t = hits[k], hp = battle.hp[t], hurt = battle.hurt[t];
      if (hurt <= 0) continue;
      const lost = hp - Math.max(0, Math.fround(hp - hurt));
      this.field(hits[k + 3], hits[k + 1]).units += lost * (hits[k + 2] / hurt);
    }
    hits.length = 0;
  }

  // 성벽은 전선마다 독립적으로 즉시 정산한다. 공유 탑은 모든 전선의
  // 타격량이 정해진 뒤 계산하므로 마지막 한 틱의 공격만 남겨 둔다.
  wreck(side, me, wallHurt, towerHurt) {
    const pending = this.structures[side], tower = this.towers[side];
    tower.length = 0;
    this.hp[side] = me.hp;
    this.hurt[side] = towerHurt;
    for (let k = 0; k < pending.length; k += 4) {
      const row = pending[k], type = pending[k + 1], amount = pending[k + 2];
      const attacker = pending[k + 3];
      if (row < 0) tower.push(type, amount, attacker);
      else if (wallHurt[row] > 0) {
        this.field(attacker, type).structures += amount * Math.min(1, me.walls[row] / wallHurt[row]);
      }
    }
    pending.length = 0;
  }

  finishTowers(bases) {
    for (let side = 0; side < this.damage.length; side++) {
      const tower = this.towers[side];
      if (!tower.length) continue;
      const total = bases?.[side]?.towerHurt ?? this.hurt[side];
      const scale = total > 0 ? Math.min(1, Math.max(0, this.hp[side]) / total) : 0;
      for (let k = 0; k < tower.length; k += 3) this.field(tower[k + 2], tower[k]).structures += tower[k + 1] * scale;
      tower.length = 0;
    }
  }
}

export class Story {
  constructor(match, kept = {}) {
    this.from = match.tick - (match.tick % STORY_EVERY); // 적기 시작한 때
    this.crowds = []; // 그때부터 STORY_EVERY마다 전장에 있던 유닛 수
    const { sides } = match;
    this.slain = sides.map(() => 0); // 쓰러뜨린 적. 일어난 해골병은 세지 않는다
    this.deeds = sides.map(() => ({})); // 그것을 쓰러뜨린 유닛의 이름마다 센 것. 유닛의 번호는 새 판에서 바뀔 수 있어서 이름으로 적는다
    this.best = sides.map(() => -1); // 가진 적이 있는 가장 높은 레벨. 아직 없으면 -1
    this.miners = sides.map(() => 0); // 가장 많았을 때의 광부
    this.chests = sides.map(() => 0); // 가져간 골드 상자
    this.damage = sides.map(() => ({})); // 출전한 유닛의 이름 → { units, structures }. 옛 저장은 복원 시점부터 센다.
    Object.assign(this, kept);
    // 전장을 떠난 병력(전사·철수). 옛 1대1 저장에는 상대의 처치 수로만 남아 있다.
    this.lost ??= sides.map((_, i) => sides.length === 2 ? this.slain[1 - i] : 0);
    const battle = match.battle;
    battle.damageLog = new DamageLog(this.damage);
    for (let i = 0; i < battle.top; i++) {
      if (battle.id[i]) battle.damageLog.field(battle.side[i], battle.type[i]);
    }
  }

  // 틱마다, 사건이 지워지기 전에 부른다
  note(match) {
    match.battle.damageLog?.finishTowers(match.bases);
    if (match.tick % STORY_EVERY === 0 || !this.crowds.length) this.crowds.push([...match.battle.counts]);
    if (match.tick % TICK_RATE === 0) {
      match.sides.forEach(({ cells }, side) => {
        for (const b of cells) this.best[side] = Math.max(this.best[side], UNITS[b?.kind]?.level ?? -1);
        this.miners[side] = Math.max(this.miners[side], match.sides[side].workers.length);
      });
    }
    for (const { kind, side, type, by, killerSide, bombed, count } of match.battle.events ?? []) {
      if (kind === 'die' && type !== RISEN) {
        this.lost[side]++;
        const killer = killerSide ?? bombed ?? (this.slain.length === 2 ? 1 - side : -1);
        if (!this.deeds[killer] || killer === side) continue;
        const deeds = this.deeds[killer];
        const name = UNITS[by]?.name ?? '폭탄'; // 폭탄에 쓰러지면 때린 유닛이 없다
        this.slain[killer]++;
        deeds[name] = (deeds[name] ?? 0) + 1;
      } else if (kind === 'withdraw') this.lost[side] += count;
      else if (kind === 'chest') this.chests[side]++;
    }
  }

  // 진영마다 적을 가장 많이 쓰러뜨린 것의 이름. 아직 없으면 undefined
  heroes() {
    return this.deeds.map((deeds) => Object.keys(deeds).sort((a, b) => deeds[b] - deeds[a])[0]);
  }

  // 출전 수에는 사망·철수한 유닛과 아직 서 있는 유닛을 모두 포함한다.
  sent({ battle }) {
    const sent = [...this.lost];
    for (let i = 0; i < battle.top; i++) if (battle.id[i] && battle.type[i] !== RISEN) sent[battle.side[i]]++;
    return sent;
  }
}
