// 출전 모델과 교전 중 필요한 간격이 같은 배율을 쓴다. 건물 면적과 성문 통과 폭은 별도다.
export const FIELD_MODEL_SIZE = {
  undeadInterceptor: 0.874, undeadWing: 1.194,
  machineInterceptor: 0.937, machineWing: 1.213,
  kingdomInterceptor: 0.964, kingdomWing: 1.156,
  plantInterceptor: 0.891, plantWing: 1.189,
  monsterInterceptor: 0.918, monsterWing: 1.222,
  alienInterceptor: 0.945, alienWing: 1.255,
  deepInterceptor: 0.972, deepWing: 1.288,
  dragonInterceptor: 0.999, dragonWing: 1.295,
  // 1×1 · 20골드
  skeleton: 0.83, archer: 0.70, bat: 0.59, gunner: 0.76, drone: 0.86,
  militia: 0.78, bowman: 0.68, pikeman: 0.82, falcon: 0.63,
  plantUnit0: 0.74, plantUnit1: 0.66, plantUnit3: 0.79,
  monsterUnit0: 0.77, monsterUnit1: 0.69, monsterUnit3: 0.65,
  alienUnit0: 0.72, alienUnit1: 0.67, alienUnit3: 0.85,
  deepUnit1: 0.75, deepUnit2: 0.80, deepUnit3: 0.71,
  dragonUnit1: 0.73, dragonUnit2: 0.81, dragonUnit3: 0.84,

  // 1×1 · 70골드
  ghoul: 1.05, warlock: 0.98, undeadAssassin: 0.90,
  sawbot: 1.04, mortar: 1.11, machineAssassin: 0.94,
  priest: 1.01, crossbow: 0.96, kingdomAssassin: 0.88,
  plantUnit4: 1.03, plantUnit5: 0.97, plantAssassin: 0.91,
  monsterUnit5: 0.99, monsterUnit6: 1.10, monsterAssassin: 0.95,
  alienUnit4: 1.00, alienUnit5: 0.93, alienUnit6: 1.08, alienAssassin: 0.87,
  deepUnit4: 1.06, deepUnit6: 1.02, deepUnit10: 0.92,
  dragonUnit4: 1.09, dragonUnit6: 1.07, dragonUnit10: 0.89,

  // 1×1 · 190골드
  wraith: 1.12, undeadCaster: 1.22, tesla: 1.26, machineCaster: 1.16,
  mage: 1.14, kingdomCaster: 1.24, plantUnit7: 1.19, plantUnit8: 1.28, plantCaster: 1.13,
  monsterUnit8: 1.25, monsterCaster: 1.15, alienUnit8: 1.23, alienCaster: 1.17,
  deepUnit8: 1.18, deepCaster: 1.27, dragonUnit7: 1.29, dragonUnit8: 1.21, dragonCaster: 1.20,

  // 2×2 · 20골드
  zombie: 1.32, trooper: 1.36, bulwark: 1.30, plantUnit2: 1.35,
  monsterUnit2: 1.31, alienUnit2: 1.34, deepUnit0: 1.40, dragonUnit0: 1.33,

  // 2×2 · 70골드
  guard: 1.69, walker: 1.66, swordsman: 1.56, plantUnit6: 1.64,
  monsterUnit4: 1.60, deepUnit5: 1.72, dragonUnit5: 1.59,

  // 2×2 · 190골드
  golem: 1.89, tank: 1.94, cavalry: 1.74, monsterUnit7: 1.78, alienUnit7: 1.82, deepUnit7: 1.86,

  // 3×3 · 전설
  knight: 2.05, titan: 2.38, paladin: 2.14, plantUnit9: 2.51,
  monsterUnit9: 2.32, alienUnit9: 2.59, deepUnit9: 2.45, dragonUnit9: 2.28,
};
