// 근접 딜러의 적 유닛 대상 특성. 공격 횟수는 1부터 세며, 돌진은 이동 단계에서 처리한다.
export const BRAWLERS = {
  deepUnit2: { name:'피 냄새', text:'체력이 40% 이하인 적에게 공격력 +30%.', targetBelow:0.4, bonus:0.30 },
  deepUnit9: {
    name: '심연의 난타', text: '두 번째 공격마다 주 대상 반경 5 안의 가까운 다른 지상 적 최대 3명을 공격력의 55%로 한 번씩 추가 타격합니다.',
    every: 2, tentacles: { radius: 5, count: 3, share: 0.55 },
  },
  dragonUnit2: { name:'용창 연격', text:'세 번째 공격마다 공격력 +40%.', every:3, bonus:0.40 },
  dragonUnit4: { name:'낙하 일격', text:'착지 후 첫 교전의 첫 공격이 35% 강해집니다.', first:true, bonus:0.35 },
  dragonUnit7: { name:'흑염 분쇄', text:'세 번째 공격마다 착지한 흑룡의 공격력 +40%.', every:3, bonus:0.40 },
  skeleton: { name: '뼈 가르기', text: '세 번째 공격마다 공격력 +30%.', every: 3, bonus: 0.30 },
  bat: { name: '갈증', text: '자신의 체력이 절반 이하면 흡혈률 +20%p.', selfBelow: 0.5, drain: 0.20 },
  ghoul: { name: '광란', text: '네 번째 공격마다 공격력 +40%.', every: 4, bonus: 0.40, dash: 3 },
  knight: { name: '죽음의 선고', text: '체력이 30% 이하인 적에게 공격력 +30%.', targetBelow: 0.30, bonus: 0.30, dash: 4 },

  sawbot: { name: '과열 톱날', text: '다섯 번째 공격마다 공격력 +60%.', every: 5, bonus: 0.60 },

  militia: { name: '결사 항전', text: '자신의 체력이 40% 이하면 공격력 +25%.', selfBelow: 0.40, bonus: 0.25 },
  pikeman: { name: '저지 찌르기', text: '세 번째 공격마다 적을 느리게 합니다.', every: 3, chill: true },
  falcon: { name: '급강하', text: '첫 공격의 공격력 +35%.', first: true, bonus: 0.35, dash: 5 },

  plantUnit0: { name: '양분 흡수', text: '두 번째 공격마다 피해의 20%를 흡수합니다.', every: 2, drain: 0.20 },
  plantUnit4: { name: '휘감기', text: '네 번째 공격마다 적을 느리게 합니다.', every: 4, chill: true },
  plantUnit8: { name: '포식', text: '체력이 절반 이하인 적을 공격하면 흡혈률 +20%p.', targetBelow: 0.5, drain: 0.20 },

  monsterUnit0: { name: '약점 찌르기', text: '체력이 35% 이하인 적에게 공격력 +30%.', targetBelow: 0.35, bonus: 0.30 },
  monsterUnit3: { name: '기습', text: '체력이 80% 이상인 적에게 공격력 +25%.', targetAbove: 0.80, bonus: 0.25 },
  monsterUnit6: { name: '피의 본능', text: '자신의 체력이 절반 이하면 공격력 +15%, 흡혈률 +10%p.', selfBelow: 0.5, bonus: 0.15, drain: 0.10, dash: 4 },

  alienUnit0: { name: '차원 절단', text: '첫 공격으로 적을 느리게 합니다.', first: true, chill: true, dash: 3 },
  alienUnit4: { name: '표적 분석', text: '세 번째 공격마다 공격력 +25%.', every: 3, bonus: 0.25, dash: 4 },
};

export function brawlerAttack(b, i, t, atk, hitNo, units) {
  const unit = units[b.type[i]];
  // 일어난 해골병은 해골병사와 모델이 같지만 생산 건물이 없다.
  const trait = unit.building && BRAWLERS[unit.model];
  if (!trait || (trait.first && hitNo !== 1) || (trait.every && hitNo % trait.every !== 0)
    || (trait.selfBelow && b.hp[i] > b.maxHp[i] * trait.selfBelow)
    || (trait.targetBelow && b.hp[t] > b.maxHp[t] * trait.targetBelow)
    || (trait.targetAbove && b.hp[t] < b.maxHp[t] * trait.targetAbove)) {
    return { atk, chill: false, drain: 0, active: false };
  }
  return {
    atk: atk * (1 + (trait.bonus ?? 0)),
    chill: trait.chill ?? false,
    drain: trait.drain ?? 0,
    tentacles: trait.tentacles,
    active: true,
  };
}
