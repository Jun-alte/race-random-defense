// hp와 ally는 각각 자신과 치료 대상의 남은 체력 비율이다.
// 피해·회복 배율은 현재 공격의 정보만으로 결정한다.
export const SUPPORT = {
  deepUnit0: { name:'집게 방어', text:'체력이 절반 이상이면 근접 피해를 15% 덜 받습니다.', guard:(hp,ranged) => !ranged && hp >= 0.5 ? 0.85 : 1 },
  deepUnit3: { name:'발광 파동', text:'체력이 40% 이하인 아군의 회복량 +30%.', heal:(hp,ally) => ally <= 0.4 ? 1.3 : 1 },
  deepUnit5: { name:'철갑 방패', text:'원거리 피해를 18% 덜 받습니다.', guard:(hp,ranged) => ranged ? 0.82 : 1 },
  deepUnit7: { name:'심해의 끈기', text:'체력이 35% 이하면 받는 피해가 25% 감소합니다.', guard:hp => hp <= 0.35 ? 0.75 : 1 },
  dragonUnit0: { name:'바위 비늘', text:'체력이 절반 이상이면 원거리 피해를 18% 덜 받습니다.', guard:(hp,ranged) => ranged && hp >= 0.5 ? 0.82 : 1 },
  dragonUnit3: { name:'백옥의 숨', text:'지상 아군의 회복량 +20%.', heal:(hp,ally,flying) => flying ? 1 : 1.2 },
  dragonUnit5: { name:'용암 갑각', text:'근접 피해를 20% 덜 받습니다.', guard:(hp,ranged) => ranged ? 1 : 0.8 },
  dragonUnit8: { name:'황금 구름', text:'치료 반경이 5.5로 늘어납니다.', healRadius:5.5 },
  guard: { name: '뼈 방패', text: '받는 원거리 피해가 15% 감소합니다.',
    guard: (hp, ranged) => ranged ? 0.85 : 1 },
  golem: { name: '질긴 봉합', text: '체력이 40% 이하면 받는 피해가 16% 감소합니다.',
    guard: hp => hp <= 0.4 ? 0.84 : 1 },
  warlock: { name: '혼의 결속', text: '체력이 35% 이하인 아군을 30% 더 치료합니다.',
    heal: (hp, ally) => ally <= 0.35 ? 1.3 : 1 },

  trooper: { name: '맞물린 톱니', text: '체력이 절반 이상이면 받는 근접 피해가 16% 감소합니다.',
    guard: (hp, ranged) => !ranged && hp >= 0.5 ? 0.84 : 1 },
  bulwark: { name: '복합 장갑', text: '원거리 피해는 12%, 근접 피해는 5% 덜 받습니다.',
    guard: (hp, ranged) => ranged ? 0.88 : 0.95 },
  walker: { name: '증기 완충기', text: '체력이 60% 이하면 받는 근접 피해가 20% 감소합니다.',
    guard: (hp, ranged) => !ranged && hp <= 0.6 ? 0.8 : 1 },
  tank: { name: '경사 장갑', text: '체력이 절반 이상이면 받는 원거리 피해가 22% 감소합니다.',
    guard: (hp, ranged) => ranged && hp >= 0.5 ? 0.78 : 1 },
  drone: { name: '고속 수리', text: '세 번째 공격마다 수리량이 36% 증가합니다.',
    heal: (hp, ally, flying, hitNo) => hitNo % 3 === 0 ? 1.36 : 1 },

  swordsman: { name: '칼날 흘리기', text: '받는 근접 피해가 14% 감소합니다.',
    guard: (hp, ranged) => ranged ? 1 : 0.86 },
  cavalry: { dash: 5, name: '돌격 태세', text: '체력이 75% 이상이면 받는 피해가 22% 감소합니다.',
    guard: hp => hp >= 0.75 ? 0.78 : 1 },
  priest: { name: '평온의 기도', text: '자신의 체력이 70% 이상이면 치료량이 15% 증가합니다.',
    heal: hp => hp >= 0.7 ? 1.15 : 1 },
  paladin: { name: '최후의 맹세', text: '자신의 체력이 절반 이하면 치료량이 25% 증가합니다.',
    heal: hp => hp <= 0.5 ? 1.25 : 1 },

  plantUnit2: { name: '겹껍질', text: '체력이 60% 이상이면 받는 피해가 14% 감소합니다.',
    guard: hp => hp >= 0.6 ? 0.86 : 1 },
  plantUnit6: { name: '뿌리 내리기', text: '체력이 절반 이하면 받는 원거리 피해가 24% 감소합니다.',
    guard: (hp, ranged) => ranged && hp <= 0.5 ? 0.76 : 1 },
  plantUnit9: { name: '나이테', text: '체력을 잃을수록 받는 피해가 최대 18% 감소합니다.',
    guard: hp => 1 - 0.18 * (1 - hp) },
  plantUnit3: { name: '달콤한 꿀', text: '지상 아군을 12% 더 치료합니다.',
    heal: (hp, ally, flying) => flying ? 1 : 1.12 },
  plantUnit7: { name: '연꽃 향기', text: '치료 반경이 4에서 5로 늘어납니다.', healRadius: 5 },

  monsterUnit2: { name: '오크의 투지', text: '체력이 30% 이하면 받는 근접 피해가 25% 감소합니다.',
    guard: (hp, ranged) => !ranged && hp <= 0.3 ? 0.75 : 1 },
  monsterUnit4: { name: '두꺼운 가죽', text: '체력이 65% 이하면 받는 피해가 11% 감소합니다.',
    guard: hp => hp <= 0.65 ? 0.89 : 1 },
  monsterUnit7: { name: '바위 어깨', text: '근접 피해는 12%, 원거리 피해는 4% 덜 받습니다.',
    guard: (hp, ranged) => ranged ? 0.96 : 0.88 },
  monsterUnit9: { name: '마왕의 위엄', text: '체력이 25% 이하면 받는 피해가 24% 감소합니다.',
    guard: hp => hp <= 0.25 ? 0.76 : 1 },
  monsterUnit5: { name: '생명의 저울', text: '자신보다 남은 체력 비율이 낮은 아군을 18% 더 치료합니다.',
    heal: (hp, ally) => ally < hp ? 1.18 : 1 },

  alienUnit2: { name: '초기 보호막', text: '체력이 80% 이상이면 받는 피해가 25% 감소합니다.',
    guard: hp => hp >= 0.8 ? 0.75 : 1 },
  alienUnit7: { name: '적응형 장갑', text: '체력이 절반을 넘으면 원거리, 그 외에는 근접 피해가 16% 감소합니다.',
    guard: (hp, ranged) => (hp > 0.5 ? ranged : !ranged) ? 0.84 : 1 },
  alienUnit3: { name: '공중 정비', text: '비행 아군을 25% 더 치료합니다.',
    heal: (hp, ally, flying) => flying ? 1.25 : 1 },
};

export function supportGuard(model, fraction, ranged) {
  return SUPPORT[model]?.guard?.(fraction, ranged) ?? 1;
}

export function supportHeal(model, fraction, allyFraction, flying, hitNo) {
  return SUPPORT[model]?.heal?.(fraction, allyFraction, flying, hitNo) ?? 1;
}
