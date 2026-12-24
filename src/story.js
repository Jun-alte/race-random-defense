// 판이 어떻게 흘러갔는지 적어 둔다. 결과 화면이 이것으로 양쪽을 견주어 보여 준다. 규칙은 이것을 모른다.
// 모든 짝은 [0번 진영, 1번 진영]이다. 이어하기에 함께 저장하므로 JSON으로 바꿀 수 있는 값만 둔다.

import { RISEN, SPAWN_EVERY, TICK_RATE, UNITS } from './rules/data.js';

// 전장의 유닛 수를 적는 간격. 유닛이 나오는 간격과 같아야 늘 같은 때를 견주게 되어 선이 톱니처럼 흔들리지 않는다
export const STORY_EVERY = SPAWN_EVERY;

export class Story {
  constructor(match, kept = {}) {
    this.from = match.tick - (match.tick % STORY_EVERY); // 적기 시작한 때
    this.crowds = []; // 그때부터 STORY_EVERY마다 전장에 있던 유닛 수
    this.slain = [0, 0]; // 쓰러뜨린 적. 일어난 해골병은 세지 않는다
    this.merged = [0, 0]; // 합친 횟수
    this.best = [0, 0]; // 가진 적이 있는 가장 높은 레벨
    this.miners = [0, 0]; // 가장 많았을 때의 광부
    this.chests = [0, 0]; // 가져간 골드 상자
    Object.assign(this, kept);
  }

  // 틱마다, 사건이 지워지기 전에 부른다
  note(match) {
    if (match.tick % STORY_EVERY === 0 || !this.crowds.length) this.crowds.push([...match.battle.counts]);
    if (match.tick % TICK_RATE === 0) {
      match.sides.forEach(({ cells }, side) => {
        for (const b of cells) this.best[side] = Math.max(this.best[side], UNITS[b?.kind]?.level ?? 0);
        this.miners[side] = Math.max(this.miners[side], match.miners(side));
      });
    }
    for (const { kind, side, type } of match.battle.events ?? []) {
      if (kind === 'die' && type !== RISEN) this.slain[1 - side]++;
      else if (kind === 'merge') this.merged[side]++;
      else if (kind === 'chest') this.chests[side]++;
    }
  }

  // 진영마다 지금까지 내보낸 유닛: 쓰러진 유닛과 아직 서 있는 유닛
  sent({ battle }) {
    const sent = [this.slain[1], this.slain[0]];
    for (let i = 0; i < battle.top; i++) if (battle.id[i] && battle.type[i] !== RISEN) sent[battle.side[i]]++;
    return sent;
  }
}
