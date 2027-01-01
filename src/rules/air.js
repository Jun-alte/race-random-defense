// 공중전 전용 요격대와 지상·공중을 모두 공격할 수 있는 비행대. 기존 유닛 번호 뒤에 등록한다.
export const AIR_ROSTERS = {
  undead: [
    { name: '뼈수리', building: '뼈 둥지', hp: 48, atk: 16, every: 0.85, range: 8, shot: 'orb' },
    { name: '혼불새', building: '망자의 횃대', hp: 58, atk: 30, every: 1.35, range: 7, shot: 'orb' },
  ],
  machine: [
    { name: '요격기', building: '이륙 갑판', hp: 62, atk: 14, every: 0.65, range: 8.5, shot: 'beam' },
    { name: '폭격선', building: '비행 조선소', hp: 83, atk: 37, every: 1.95, range: 8, shot: 'orb', splash: 1.45 },
  ],
  kingdom: [
    { name: '은빛매', building: '매 훈련소', hp: 52, atk: 23, every: 1.05, range: 9, shot: 'orb' },
    { name: '천마기병', building: '구름 마구간', hp: 72, atk: 33, every: 1.35, range: 7.5, shot: 'orb' },
  ],
  plant: [
    { name: '가시벌', building: '가시 벌집', hp: 46, atk: 13, every: 0.6, range: 7.5, shot: 'orb' },
    { name: '포자나방', building: '달빛 고치', hp: 64, atk: 27, every: 1.65, range: 8, shot: 'orb', splash: 1.45 },
  ],
  monster: [
    { name: '불박쥐', building: '불꽃 굴', hp: 50, atk: 19, every: 1, range: 8, shot: 'orb' },
    { name: '폭뢰귀', building: '천둥 절벽', hp: 69, atk: 30, every: 1.5, range: 7, shot: 'beam' },
  ],
  alien: [
    { name: '추격정', building: '공허 항구', hp: 47, atk: 15, every: 0.8, range: 9, shot: 'beam' },
    { name: '분광함', building: '분광 격납고', hp: 62, atk: 26, every: 1.15, range: 8, shot: 'beam' },
  ],
  deep: [
    { name: '비늘치', building: '거품 둥지', hp: 58, atk: 19, every: 0.95, range: 8, shot: 'orb' },
    { name: '해무고래', building: '해무 소용돌이', hp: 86, atk: 34, every: 1.9, range: 7.5, shot: 'orb', splash: 1.45 },
  ],
  dragon: [
    { name: '서리룡', building: '빙하 둥지', hp: 57, atk: 22, every: 1.05, range: 8.5, shot: 'beam' },
    { name: '노을룡', building: '노을 봉우리', hp: 70, atk: 32, every: 1.65, range: 8, shot: 'orb', splash: 1.45 },
  ],
};
