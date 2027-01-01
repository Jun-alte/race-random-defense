// 반동 거리, 위아래 움직임, 몸을 트는 각도, 회복 시간(초), 발사점 높이
const RANGED_MOVES = {
  undeadInterceptor: [-0.12, 0.07, 0.17, 0.29, 0.68],
  undeadWing: [-0.22, 0.14, 0.17, 0.43, 0.68],
  machineInterceptor: [-0.12, 0.07, 0.13, 0.29, 0.68],
  machineWing: [-0.22, 0.14, 0.13, 0.43, 0.68],
  kingdomInterceptor: [-0.12, 0.07, 0.09, 0.29, 0.68],
  kingdomWing: [-0.22, 0.14, 0.09, 0.43, 0.68],
  plantInterceptor: [-0.12, 0.07, 0.05, 0.29, 0.68],
  plantWing: [-0.22, 0.14, 0.05, 0.43, 0.68],
  monsterInterceptor: [-0.12, 0.07, 0.01, 0.29, 0.68],
  monsterWing: [-0.22, 0.14, 0.01, 0.43, 0.68],
  alienInterceptor: [-0.12, 0.07, -0.03, 0.29, 0.68],
  alienWing: [-0.22, 0.14, -0.03, 0.43, 0.68],
  deepInterceptor: [-0.12, 0.07, -0.07, 0.29, 0.68],
  deepWing: [-0.22, 0.14, -0.07, 0.43, 0.68],
  dragonInterceptor: [-0.12, 0.07, -0.11, 0.29, 0.68],
  dragonWing: [-0.22, 0.14, -0.11, 0.43, 0.68],
  undeadCaster: [0.11, 0.29, -0.43, 0.66, 1.23],
  machineCaster: [-0.27, 0.04, 0.12, 0.31, 1.32],
  kingdomCaster: [0.19, 0.12, 0.36, 0.46, 1.68],
  plantCaster: [-0.08, 0.23, -0.25, 0.57, 1.83],
  monsterCaster: [0.28, -0.15, 0.13, 0.34, 1.02],
  alienCaster: [-0.21, 0.27, -0.33, 0.44, 1.52],
  deepCaster: [0.16, 0.19, 0.44, 0.58, 2],
  dragonCaster: [-0.14, 0.36, -0.18, 0.67, 2.05],
  deepUnit1: [0.39, 0.14, -0.52, 0.46, 1.72],
  deepUnit3: [0.09, 0.24, 0.41, 0.42, 0.88],
  deepUnit4: [-0.32, 0.08, -0.16, 0.49, 1.19],
  deepUnit6: [0.2, -0.15, 0.13, 0.44, 0.56],
  deepUnit8: [0.12, 0.18, -0.33, 0.46, 1.64],
  dragonUnit1: [0.18, 0.09, 0.15, 0.34, 1.07],
  dragonUnit3: [0.12, 0.2, -0.19, 0.36, 1.35],
  dragonUnit6: [0.13, -0.25, 0.26, 0.49, 1.06],
  dragonUnit8: [0.1, 0.22, 0.36, 0.51, 1.13],
  dragonUnit9: [0.25, -0.17, -0.19, 0.59, 1.45],
  archer: [-0.08, 0, -0.20, 0.35, 1.08], bowman: [-0.12, 0, 0.28, 0.35, 1.16],
  crossbow: [-0.22, 0, 0.06, 0.24, 1.06], gunner: [-0.24, 0, -0.09, 0.27, 1.12],
  tank: [-0.32, 0, 0, 0.44, 1.24], mortar: [-0.18, 0.09, 0, 0.49, 1.55],
  drone: [-0.17, 0.14, 0.15, 0.23, 0.46], tesla: [0.09, 0.07, 0.17, 0.29, 1.41],
  titan: [-0.20, 0, -0.06, 0.47, 1.38], warlock: [0.15, 0.09, -0.31, 0.46, 1.24],
  wraith: [0.27, 0.28, 0.16, 0.44, 1.19], mage: [0.18, 0.05, 0.34, 0.41, 1.05],
  priest: [0.08, 0.12, -0.12, 0.46, 1.26],
  plantUnit1: [0.22, 0.21, 0.04, 0.54, 2.53], plantUnit3: [0.09, 0.20, -0.18, 0.35, 1.21],
  plantUnit5: [-0.09, 0.29, 0.22, 0.5, 1.56], plantUnit7: [0.04, 0.15, 0.43, 0.42, 1.34],
  monsterUnit1: [0.40, 0.06, -0.03, 0.38, 1.54], monsterUnit5: [0.11, 0.15, -0.38, 0.39, 1.33],
  monsterUnit8: [0.21, 0.24, 0.3, 0.46, 1.28],
  alienUnit1: [-0.14, 0, -0.12, 0.2, 1.1], alienUnit3: [0.06, 0.18, 0.27, 0.35, 0.92],
  alienUnit5: [-0.29, -0.18, 0.21, 0.29, 0.56], alienUnit6: [-0.27, 0, 0.14, 0.52, 1.2],
  alienUnit8: [0.09, 0.24, -0.24, 0.43, 1.55], alienUnit9: [-0.12, 0.32, -0.11, 0.56, 0.42],
};

export const shotHeight = (unit) => RANGED_MOVES[unit.model][4] * unit.size;

// 연사 사이의 대기 시간과 발사 직후의 반동을 구분한다.
export function rangedPose(model, elapsed, remaining) {
  const [shift, lift, twist, duration] = RANGED_MOVES[model];
  const bow = model === 'archer' || model === 'bowman';
  const throwing = model === 'deepUnit1' || model === 'plantUnit1' || model === 'monsterUnit1';
  const p = Math.min(1, Math.max(0, elapsed / duration));
  const windup = p === 1 ? Math.max(0, 1 - remaining / (throwing ? 0.33 : bow ? 0.23 : 0.17)) : 0;
  const kick = Math.sin(Math.PI * Math.sqrt(p)) * (1 - p) * 1.55;
  const pull = windup * windup;
  const hit = bow || throwing ? (p < 1 ? -Math.max(0.001, p) : 1 - pull) : 1 - Math.min(1, kick);
  return {
    hit, pull, forward: shift * (kick - 0.45 * pull),
    up: lift * Math.sin(Math.PI * p), turn: twist * (kick - pull),
  };
}
