// 접촉 시점, 전진 거리, 옆걸음, 회전각, 도약 높이, 동작 유형.
// 거리는 모델 크기에 비례한다. 비행 유닛의 음수 높이는 급강하다.
const MELEE_MOVES = {
  deepUnit0:    [0.39,0.17, 0.09,-0.38,0.03,'bite'],
  deepUnit2:    [0.32,0.28,-0.11, 0.75,0.04,'slash'],
  deepUnit5:    [0.58,0.24, 0.01, 0.06,0.05,'push'],
  deepUnit7:    [0.51,0.36, 0.05, 0.05,0.10,'bite'],
  deepUnit9:    [0.47,0.18, 0.09,-0.47,0.25,'slam'],
  deepUnit10:   [0.26,0.38,-0.16, 0.68,0.13,'slash'],
  dragonUnit0:  [0.45,0.22, 0.06, 0.08,0.03,'bite'],
  dragonUnit2:  [0.32,0.39, 0.05,-0.08,0.04,'push'],
  dragonUnit4:  [0.39,0.37,-0.02, 0.14,0.22,'leap'],
  dragonUnit5:  [0.58,0.18, 0.13, 0.45,0.07,'slam'],
  dragonUnit7:  [0.48,0.29, 0.03,-0.49,0.26,'slam'],
  dragonUnit10: [0.24,0.43,-0.07, 0.70,0.06,'slash'],
  undeadAssassin:  [0.28, 0.39, -0.19, -0.53, 0.17, 'slash'],
  machineAssassin: [0.21, 0.32,  0.04,  0.12, 0.01, 'push'],
  kingdomAssassin: [0.26, 0.36,  0.18,  0.42, 0.05, 'slash'],
  plantAssassin:   [0.31, 0.37, -0.16, -0.27, 0.29, 'leap'],
  monsterAssassin: [0.24, 0.44,  0.12,  0.55, 0.20, 'leap'],
  alienAssassin:   [0.22, 0.32, -0.23, -0.64, 0.09, 'slash'],
  skeleton:     [0.28, 0.24,  0.06,  0.46,  0.03, 'slash'],
  zombie:       [0.39, 0.36,  0.00,  0.00,  0.00, 'bite'],
  bat:          [0.32, 0.40,  0.16,  0.26, -0.92, 'dive'],
  ghoul:        [0.26, 0.36, -0.12, -0.58,  0.15, 'leap'],
  guard:        [0.34, 0.21, -0.05, -0.26,  0.00, 'push'],
  golem:        [0.48, 0.17,  0.04,  0.32,  0.12, 'slam'],
  knight:       [0.40, 0.23, -0.08, -0.74,  0.04, 'slash'],

  trooper:      [0.24, 0.18,  0.05,  0.36,  0.03, 'push'],
  bulwark:      [0.39, 0.24,  0.00,  0.08,  0.00, 'push'],
  sawbot:       [0.31, 0.24,  0.09,  0.93,  0.01, 'slash'],
  walker:       [0.42, 0.15, -0.06, -0.18,  0.16, 'slam'],

  militia:      [0.31, 0.26,  0.00,  0.00,  0.03, 'push'],
  pikeman:      [0.25, 0.39,  0.00,  0.00,  0.01, 'push'],
  falcon:       [0.39, 0.48, -0.12, -0.30, -1.30, 'dive'],
  swordsman:    [0.28, 0.26, -0.08, -0.54,  0.02, 'slash'],
  cavalry:      [0.29, 0.38,  0.00,  0.00,  0.03, 'push'],
  paladin:      [0.44, 0.20, -0.05, -0.40,  0.18, 'slam'],

  plantUnit0:   [0.30, 0.25,  0.07,  0.28,  0.20, 'leap'],
  plantUnit2:   [0.40, 0.13, -0.03, -0.29,  0.00, 'push'],
  plantUnit4:   [0.26, 0.27,  0.12,  0.82,  0.04, 'slash'],
  plantUnit6:   [0.45, 0.11,  0.03,  0.26,  0.06, 'slam'],
  plantUnit8:   [0.23, 0.32, -0.06, -0.17,  0.05, 'push'],
  plantUnit9:   [0.50, 0.07,  0.00, -0.21,  0.03, 'slam'],

  monsterUnit0: [0.22, 0.30, -0.16, -0.42,  0.07, 'slash'],
  monsterUnit2: [0.38, 0.23,  0.10,  0.63,  0.04, 'slash'],
  monsterUnit3: [0.29, 0.35,  0.24,  0.52, -0.76, 'dive'],
  monsterUnit4: [0.43, 0.25, -0.08, -0.37,  0.16, 'slam'],
  monsterUnit6: [0.28, 0.42,  0.13,  0.51,  0.23, 'leap'],
  monsterUnit7: [0.51, 0.19,  0.06,  0.22,  0.22, 'slam'],
  monsterUnit9: [0.41, 0.19, -0.07, -0.88,  0.08, 'slash'],

  alienUnit0:   [0.21, 0.36,  0.18,  0.49,  0.02, 'slash'],
  alienUnit2:   [0.33, 0.19, -0.02, -0.12,  0.02, 'push'],
  alienUnit4:   [0.25, 0.35, -0.15, -0.31,  0.12, 'leap'],
  alienUnit7:   [0.36, 0.34,  0.00,  0.09,  0.32, 'slam'],
};

// 화면과 소리가 같은 동작 길이와 타격 시점을 사용한다.
export function swingTicks(unit) {
  return Math.min(unit.model === 'zombie' ? 13 : 9, unit.period * 0.9);
}

export function contactTicks(unit) {
  return (MELEE_MOVES[unit.model]?.[0] ?? 0) * swingTicks(unit);
}

export function meleePose(model, p) {
  if (p >= 1 || !MELEE_MOVES[model]) return { forward: 0, right: 0, up: 0, turn: 0, hit: 1 };
  const [peak, distance, side, angle, height, motion] = MELEE_MOVES[model];
  const strike = p < peak;
  const t = strike ? Math.max(0, p / peak) : (p - peak) / (1 - peak);
  const eased = t * t * (3 - 2 * t);
  const contact = strike ? eased : 1 - eased;
  const arc = 4 * t * (1 - t);
  // 팔 관절의 내려치기가 hit=0.3에서 끝나므로 몸의 접촉과 맞춘다.
  const hit = strike ? 0.3 * eased : 0.3 + 0.7 * eased;
  let forward = distance * contact;
  let right = side * contact;
  let turn = angle * contact;
  let up = height * contact;
  if (motion === 'bite') {
    const tug = strike ? 0 : Math.sin(Math.PI * t) ** 2;
    forward -= strike ? 0.09 * arc : 0.23 * tug;
    turn = strike ? -0.12 * arc : 0.42 * tug;
    right = 0.09 * tug;
  } else if (motion === 'slash') {
    turn += angle * arc * (strike ? -0.55 : 0.20);
    right += side * arc * (strike ? -1 : 0.30);
  } else if (motion === 'push') {
    forward -= strike ? 0.08 * arc : distance * 0.27 * arc;
  } else if (motion === 'slam') {
    up = height * arc * (strike ? 1 : 0.14);
    forward -= strike ? 0.07 * arc : 0;
    turn -= strike ? angle * arc : 0;
  } else if (motion === 'leap') {
    const flight = Math.min(1, p / (peak + 0.22));
    up = height * 4 * flight * (1 - flight);
  } else if (motion === 'dive') {
    up += arc * (strike ? 0.10 : 0.21);
    right += side * arc * (strike ? -0.65 : 0.50);
    turn -= strike ? 0 : angle * arc;
  }
  return { forward, right, up, turn, hit };
}
