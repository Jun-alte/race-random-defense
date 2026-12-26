// retreat은 최대 사거리 중 확보하려는 거리의 비율이다.
// 발사 시점의 상태로만 판정한다. 추가 사격은 전투 쪽에서 다른 표적을 찾았을 때만 발사한다.
export const SHOOTERS = {
  undeadCaster: { name: '혼불 개화', text: '표적의 자리에 혼불을 심어 1초 뒤 최대 6명을 공격합니다.', retreat: 0.5 },
  machineCaster: { name: '연쇄 방전', text: '가까운 적을 따라 최대 5명에게 번개가 옮겨 갑니다. 위력은 점차 줄어듭니다.', retreat: 0.43 },
  kingdomCaster: { name: '빙정 부채', text: '얼음 파편 세 갈래가 부채꼴로 퍼지며 최대 6명을 꿰뚫습니다.', retreat: 0.47 },
  plantCaster: { name: '가시꽃 군락', text: '2초 동안 0.5초마다 가시가 솟아 범위 안의 적을 최대 6명씩 공격합니다.', retreat: 0.51 },
  monsterCaster: { name: '대지의 북소리', text: '전방에 세 차례 충격파를 보내 한 번에 최대 6명을 공격합니다.', retreat: 0.36 },
  alienCaster: { name: '공간 절단', text: '두 균열을 잇는 직선 위의 적을 최대 6명까지 관통합니다.', retreat: 0.52 },
  deepCaster: { name: '밀려오는 해일', text: '넓은 파도가 앞으로 나아가며 최대 6명을 한 번씩 덮칩니다.', retreat: 0.44 },
  dragonCaster: { name: '유성 낙하', text: '0.8초 뒤 유성이 떨어져 최대 6명을 공격합니다. 중심부는 공격력의 135% 피해를 줍니다.', retreat: 0.48 },
  deepUnit1: { name:'갈고리 작살', text:'세 발마다 적을 1초간 느리게 합니다.', retreat:0.4, every:3, chill:true },
  deepUnit4: { name:'가시 폭발', text:'네 발마다 폭발 공격력 +45%.', retreat:0.5, every:4, bonus:0.45 },
  deepUnit6: { name:'꼬리 가시', text:'비행 중인 적을 공격할 때 공격력 +25%.', retreat:0.38, air:true, bonus:0.25 },
  deepUnit8: { name:'쌍둥이 해류', text:'세 발마다 두 번째 적에게 공격력 60%의 수압탄을 쏩니다.', retreat:0.45, every:3, extra:0.60 },
  dragonUnit1: { name:'불씨 점화', text:'체력이 80% 이상인 적에게 공격력 +25%.', retreat:0.42, healthy:0.8, bonus:0.25 },
  dragonUnit6: { name:'연쇄 벼락', text:'두 발마다 두 번째 적에게 공격력 35%의 전격을 보냅니다.', retreat:0.36, every:2, extra:0.35 },
  dragonUnit9: { name:'작열하는 숨결', text:'세 번째 화염 숨결마다 공격력 +35%.', retreat:0.48, every:3, bonus:0.35 },
  archer: { name: '갈라진 뼈 화살', text: '세 발마다 다른 적 하나에게 공격력 45%의 화살을 쏩니다.', retreat: 0.48, every: 3, extra: 0.45 },
  wraith: { name: '영혼 수확', text: '체력 35% 이하의 적에게 공격력이 28% 증가합니다.', retreat: 0.41, wounded: 0.35, bonus: 0.28 },

  gunner: { name: '산탄 볼트', text: '사거리의 절반 안에 있는 적에게 공격력이 22% 증가합니다.', retreat: 0.34, near: 0.5, bonus: 0.22 },
  mortar: { name: '고각 포격', text: '사거리의 70% 이상 떨어진 적에게 공격력이 18% 증가합니다.', retreat: 0.56, far: 0.7, bonus: 0.18 },
  tesla: { name: '분기 방전', text: '두 발마다 다른 적 하나에게 공격력 32%의 전격을 보냅니다.', retreat: 0.38, every: 2, extra: 0.32 },
  titan: { name: '노심 과부하', text: '자신의 체력이 절반 이하면 공격력이 20% 증가합니다.', retreat: 0.32, damaged: 0.5, bonus: 0.2 },

  bowman: { name: '원거리 저격', text: '사거리의 75% 이상 떨어진 적에게 공격력이 25% 증가합니다.', retreat: 0.55, far: 0.75, bonus: 0.25 },
  crossbow: { name: '갑옷 파쇄', text: '방어력이 있는 적에게 공격력이 15% 증가합니다.', retreat: 0.43, armored: true, bonus: 0.15 },
  mage: { name: '작열탄', text: '세 번째 불덩이마다 공격력이 35% 증가합니다.', retreat: 0.51, every: 3, bonus: 0.35 },

  plantUnit1: { name: '엉킨 가시', text: '세 발마다 적을 1초간 느리게 합니다.', retreat: 0.48, every: 3, chill: true },
  plantUnit5: { name: '끈적한 포자', text: '사거리의 절반 안을 노리면 포자에 맞은 적이 1초간 느려집니다.', retreat: 0.39, near: 0.5, chill: true },

  monsterUnit1: { name: '맹독 쐐기', text: '체력이 절반 이하인 적에게 공격력이 20% 증가합니다.', retreat: 0.45, wounded: 0.5, bonus: 0.2 },
  monsterUnit8: { name: '첫 불씨', text: '체력 80% 이상의 적에게 공격력이 18% 증가합니다.', retreat: 0.41, healthy: 0.8, bonus: 0.18 },

  alienUnit1: { name: '고밀도 펄스', text: '네 발마다 공격력이 50% 증가합니다.', retreat: 0.46, every: 4, bonus: 0.5 },
  alienUnit5: { name: '공중 요격', text: '비행 유닛을 공격할 때 공격력이 30% 증가합니다.', retreat: 0.39, air: true, bonus: 0.3 },
  alienUnit6: { name: '중력장', text: '두 발마다 폭발에 맞은 적을 1초간 느리게 합니다.', retreat: 0.54, every: 2, chill: true },
  alienUnit8: { name: '집행 선고', text: '체력 25% 이하의 적에게 공격력이 40% 증가합니다.', retreat: 0.43, wounded: 0.25, bonus: 0.4 },
  alienUnit9: { name: '궤도 일제 사격', text: '세 발마다 다른 적 하나에게 공격력 40%의 광선을 쏩니다.', retreat: 0.52, every: 3, extra: 0.4 },
};

export function shooterAttack(b, i, t, atk, hitNo, units = b.units) {
  const unit = units[b.type[i]];
  const skill = SHOOTERS[unit.model];
  const active = Boolean(skill && t >= 0
    && (!skill.every || hitNo % skill.every === 0)
    && (!skill.near || b.gap(i, t) <= unit.range * skill.near)
    && (!skill.far || b.gap(i, t) >= unit.range * skill.far)
    && (!skill.wounded || b.hp[t] <= b.maxHp[t] * skill.wounded)
    && (!skill.healthy || b.hp[t] >= b.maxHp[t] * skill.healthy)
    && (!skill.damaged || b.hp[i] <= b.maxHp[i] * skill.damaged)
    && (!skill.air || (b.airborne?.[t] ?? units[b.type[t]].flying))
    && (!skill.armored || units[b.type[t]].armor > 0));
  return {
    atk: active && skill.bonus ? atk * (1 + skill.bonus) : atk,
    chill: Boolean(active && skill.chill),
    extra: active && skill.extra ? atk * skill.extra : 0,
    active,
  };
}
