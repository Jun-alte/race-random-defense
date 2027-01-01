// 장갑은 고정 방어력과 별개다. 모델별로 보유 속성, 특화 대상 한 가지, 추가 공격력(%)을 정한다.
// 비행은 유닛의 이동 방식에서 가져오며 공격이 적중할 때 실제 비행 여부를 확인한다.
const MATCHUP_TABLE = {
  // 공중전 전용, 지상·공중 겸용
  undeadInterceptor: ['경장갑 사령', '비행', 20], // 뼈수리
  undeadWing: ['일반 사령', '생체', 12], // 혼불새
  machineInterceptor: ['일반 기계', '비행', 20], // 요격기
  machineWing: ['중장갑 기계', '중장갑', 8], // 폭격선
  kingdomInterceptor: ['경장갑 생체', '비행', 20], // 은빛매
  kingdomWing: ['일반 생체', '경장갑', 12], // 천마기병
  plantInterceptor: ['경장갑 생체', '비행', 20], // 가시벌
  plantWing: ['일반 생체', '생체', 8], // 포자나방
  monsterInterceptor: ['경장갑 생체', '비행', 20], // 불박쥐
  monsterWing: ['일반 생체', '기계', 12], // 폭뢰귀
  alienInterceptor: ['경장갑 기계', '비행', 20], // 추격정
  alienWing: ['일반 기계', '시전자', 12], // 분광함
  deepInterceptor: ['일반 생체', '비행', 20], // 비늘치
  deepWing: ['중장갑 생체', '일반', 8], // 해무고래
  dragonInterceptor: ['일반 생체', '비행', 20], // 서리룡
  dragonWing: ['중장갑 생체', '거대', 8], // 노을룡

  // 언데드
  skeleton: ['일반 사령', '중장갑', 12], // 해골병사
  archer: ['경장갑 사령'], // 해골궁수
  zombie: ['일반 사령'], // 좀비
  bat: ['경장갑 생체', '생체', 8], // 흡혈박쥐
  ghoul: ['일반 사령', '일반', 12], // 구울
  warlock: ['경장갑 사령 시전자', '사령', 12], // 주술사
  guard: ['중장갑 사령'], // 해골 방패병
  undeadAssassin: ['일반 사령', '시전자', 18], // 망령 자객
  wraith: ['일반 사령'], // 망령
  golem: ['중장갑 사령 거대', '경장갑', 8], // 누더기 골렘
  undeadCaster: ['경장갑 사령 시전자', '생체', 6], // 혼등술사
  knight: ['중장갑 사령 거대', '거대', 12], // 죽음의 기사
  risen: ['일반 사령'], // 일어난 해골병

  // 기계족
  trooper: ['중장갑 기계', '중장갑', 10], // 톱니병
  gunner: ['경장갑 기계', '경장갑', 6], // 볼트 사수
  bulwark: ['중장갑 기계'], // 방패 로봇
  drone: ['경장갑 기계'], // 정찰 드론
  sawbot: ['일반 기계', '생체', 10], // 톱날 로봇
  mortar: ['중장갑 기계', '경장갑', 10], // 박격포차
  walker: ['중장갑 기계', '거대', 15], // 증기 보행병
  machineAssassin: ['경장갑 기계', '일반', 14], // 칼날 로봇
  tesla: ['일반 기계', '기계', 15], // 전격 로봇
  tank: ['중장갑 기계 거대', '중장갑', 12], // 전차
  machineCaster: ['일반 기계 시전자', '기계', 12], // 축전술사
  titan: ['중장갑 기계 거대', '거대', 12], // 타이탄

  // 왕국군
  militia: ['일반 생체', '경장갑', 10], // 민병대
  bowman: ['경장갑 생체'], // 장궁병
  pikeman: ['일반 생체', '거대', 18], // 창병
  falcon: ['경장갑 생체', '시전자', 12], // 사냥매
  swordsman: ['중장갑 생체', '일반', 10], // 검사
  priest: ['경장갑 생체 시전자', '사령', 20], // 사제
  crossbow: ['일반 생체', '중장갑', 15], // 석궁병
  kingdomAssassin: ['일반 생체', '시전자', 20], // 왕실 자객
  cavalry: ['중장갑 생체', '경장갑', 12], // 기병
  mage: ['경장갑 생체 시전자', '생체', 6], // 마법사
  kingdomCaster: ['경장갑 생체 시전자', '기계', 15], // 서리현자
  paladin: ['중장갑 생체 시전자 거대', '사령', 15], // 성기사

  // 식물족
  plantUnit0: ['일반 생체', '일반', 10], // 새싹병
  plantUnit1: ['경장갑 생체', '중장갑', 10], // 가시꽃
  plantUnit2: ['중장갑 생체'], // 껍질목
  plantUnit3: ['경장갑 생체'], // 꿀꽃
  plantUnit4: ['일반 생체', '거대', 20], // 덩굴손
  plantUnit5: ['일반 생체', '생체', 8], // 포자버섯
  plantUnit6: ['중장갑 생체', '기계', 15], // 떡갈수호자
  plantAssassin: ['경장갑 생체', '시전자', 18], // 밤가시
  plantUnit7: ['경장갑 생체 시전자', '사령', 15], // 연꽃무녀
  plantUnit8: ['중장갑 생체', '생체', 12], // 식충화
  plantCaster: ['일반 생체 시전자', '경장갑', 8], // 가시꽃술사
  plantUnit9: ['중장갑 생체 거대', '기계', 12], // 세계수

  // 몬스터족
  monsterUnit0: ['경장갑 생체', '기계', 18], // 고블린
  monsterUnit1: ['경장갑 생체', '생체', 6], // 독침꾼
  monsterUnit2: ['중장갑 생체'], // 오크
  monsterUnit3: ['경장갑 생체', '시전자', 12], // 날개임프
  monsterUnit4: ['중장갑 생체', '중장갑', 15], // 트롤
  monsterUnit5: ['경장갑 생체 시전자', '사령', 18], // 부두술사
  monsterUnit6: ['일반 생체', '생체', 10], // 늑대인간
  monsterAssassin: ['일반 생체', '일반', 12], // 검은발톱
  monsterUnit7: ['중장갑 생체 거대', '기계', 15], // 외눈거인
  monsterUnit8: ['일반 생체 시전자', '경장갑', 8], // 불도깨비
  monsterCaster: ['일반 생체 시전자', '중장갑', 10], // 지진 주술사
  monsterUnit9: ['중장갑 생체 거대', '거대', 12], // 마왕

  // 외계인족
  alienUnit0: ['일반 생체', '기계', 18], // 침투병
  alienUnit1: ['경장갑 생체', '중장갑', 8], // 광선병
  alienUnit2: ['중장갑 생체'], // 방벽병
  alienUnit3: ['경장갑 기계'], // 의무봇
  alienUnit4: ['중장갑 기계', '거대', 15], // 추적자
  alienUnit5: ['일반 기계', '비행', 30], // 정찰선
  alienUnit6: ['중장갑 기계', '일반', 10], // 중력포
  alienAssassin: ['경장갑 생체', '시전자', 20], // 공허 사냥꾼
  alienUnit7: ['중장갑 기계', '중장갑', 12], // 강습병
  alienUnit8: ['일반 생체 시전자', '사령', 15], // 집정관
  alienCaster: ['경장갑 생체 시전자', '기계', 12], // 균열술사
  alienUnit9: ['중장갑 기계 거대'], // 모선

  // 심해족
  deepUnit0: ['중장갑 생체', '중장갑', 12], // 집게게
  deepUnit1: ['경장갑 생체', '비행', 16], // 작살 어인
  deepUnit2: ['일반 생체', '경장갑', 10], // 쌍검 상어
  deepUnit3: ['경장갑 생체', '기계', 15], // 해파리
  deepUnit4: ['일반 생체', '일반', 8], // 복어포병
  deepUnit5: ['중장갑 생체'], // 바다거북
  deepUnit6: ['일반 생체', '비행', 25], // 가오리
  deepUnit10: ['경장갑 생체', '시전자', 18], // 먹물 자객
  deepUnit7: ['중장갑 생체 거대', '거대', 15], // 아귀 거인
  deepUnit8: ['일반 생체 시전자', '중장갑', 12], // 해마술사
  deepCaster: ['경장갑 생체 시전자', '사령', 15], // 해일술사
  deepUnit9: ['중장갑 생체 거대', '기계', 12], // 크라켄

  // 용족
  dragonUnit0: ['중장갑 생체'], // 지룡
  dragonUnit1: ['경장갑 생체', '경장갑', 6], // 새끼용
  dragonUnit2: ['일반 생체', '중장갑', 15], // 용인 창병
  dragonUnit3: ['경장갑 생체 시전자', '사령', 18], // 백룡
  dragonUnit4: ['일반 생체', '생체', 8], // 비룡
  dragonUnit5: ['중장갑 생체', '기계', 15], // 용암거북
  dragonUnit6: ['일반 생체', '기계', 15], // 청룡
  dragonUnit10: ['경장갑 생체', '시전자', 18], // 그림자 용
  dragonUnit7: ['중장갑 생체 거대', '거대', 12], // 흑룡
  dragonUnit8: ['경장갑 생체 시전자'], // 금룡
  dragonCaster: ['일반 생체 시전자', '중장갑', 10], // 유성룡
  dragonUnit9: ['중장갑 생체 거대', '생체', 6], // 고룡
};

export function unitMatchup({ model, building, flying }) {
  if (!model) return { tags: [], bonusVs: '', bonusPct: 0 }; // 성벽과 탑의 사격
  // 소환 해골은 해골병사와 모델만 공유한다.
  const key = model === 'skeleton' && !building ? 'risen' : model;
  const [labels, bonusVs = '', bonusPct = 0] = MATCHUP_TABLE[key];
  const tags = labels.split(' ');
  if (flying) tags.push('비행');
  return { tags, bonusVs, bonusPct };
}

export function matchupBonus(attacker, target, airborne = target.flying) {
  if (!attacker.bonusPct || (airborne && !attacker.shot) || (attacker.airOnly && !airborne)) return 0;
  const matches = attacker.bonusVs === '비행' ? airborne : target.tags.includes(attacker.bonusVs);
  return matches ? attacker.bonusPct : 0;
}
