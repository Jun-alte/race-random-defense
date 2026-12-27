// 발사체의 진행 방향을 기준으로 앞·오른쪽·위에 부품을 놓는다.
// 색과 비행 곡선만 다르며 명중 시점과 피해량은 전투 규칙에서 정한다.
const ivory = [1, 0.93, 0.72];
const iron = [0.21, 0.24, 0.31];
const steel = [0.74, 0.84, 0.94];
const brass = [1, 0.68, 0.18];
const white = [0.93, 1, 1];

const missile = (arc, color, trail = false, blast = color) => ({ arc, color, trail, blast });
export const MISSILES = {
  kingdomCaster: missile(0.04, [0.22, 0.73, 1], true, [0.85, 1, 1]),
  monsterCaster: missile(0, [1, 0.49, 0.06], false, [1, 0.88, 0.26]),
  deepUnit1: missile(0.07, [0.29,1,0.92],true),
  deepUnit4: missile(0.32, [0.81,0.31,1],true,[0.37,1,0.88]),
  deepUnit6: missile(0.015, [0.37,0.77,1]),
  archer: missile(0.09, [0.47, 1, 0.74]),
  gunner: missile(0.012, [1, 0.48, 0.14]),
  drone: missile(0.045, [0.2, 0.92, 1]),
  mortar: missile(0.34, [1, 0.31, 0.06], true, [1, 0.58, 0.12]),
  tank: missile(0.055, [1, 0.79, 0.24], true, [1, 0.36, 0.07]),
  bowman: missile(0.18, brass),
  crossbow: missile(0.025, [0.61, 0.8, 1]),
  plantUnit1: missile(0.13, [1, 0.27, 0.52]),
  monsterUnit1: missile(0.035, [0.68, 1, 0.14], true),
  alienUnit5: missile(0.008, [0.23, 1, 0.87]),
};

export function drawMissile(model, part, p, time) {
  const { color } = MISSILES[model];
  switch (model) {
    case 'deepUnit1': // 갈고리 작살
      part(0,0,0,0.11,0.11,1.45,steel);
      part(0.62,0,0,0.19,0.18,0.51,color,1);
      for (const d of [-1,1]) part(0.4,d*0.16,0,0.11,0.12,0.35,ivory);
      break;
    case 'deepUnit4': // 회전하는 가시 폭탄
      part(0,0,0,0.63,0.61,0.62,color,0.7);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3+time*7;
        part(-0.06,Math.cos(a)*0.4,Math.sin(a)*0.4,0.12,0.13,0.32,ivory);
      }
      break;
    case 'deepUnit6':
      part(0.32,0,0,0.16,0.15,1.19,color,1);
      for(const d of [-1,1]) part(-0.25,d*0.12,0.08*Math.sin(time*15),0.09,0.08,0.83,white,1);
      break;
    case 'archer': // 마디가 있는 뼈 화살과 영혼의 불꽃
      part(0, 0, 0, 0.11, 0.11, 1.14, ivory);
      part(0.47, 0, 0, 0.28, 0.23, 0.18, ivory);
      part(0.65, 0, 0, 0.14, 0.14, 0.26, color, 1);
      part(-0.42, 0, 0, 0.2, 0.2, 0.18, ivory);
      part(-0.69, 0, 0.06 * Math.sin(17 * p), 0.13, 0.13, 0.39, color, 1);
      break;
    case 'gunner': // 황동 탄피와 붉은 예광 꼬리
      part(0.1, 0, 0, 0.22, 0.22, 0.5, brass);
      part(0.41, 0, 0, 0.16, 0.16, 0.17, ivory, 1);
      part(-0.18, 0, 0, 0.26, 0.26, 0.1, iron);
      part(-0.63, 0, 0, 0.1, 0.1, 0.84, color, 1);
      break;
    case 'drone': // 나란히 날아가는 짧은 전기 펄스
      for (const side of [-0.14, 0.14]) {
        part(0.15, side, 0, 0.13, 0.13, 0.33, white, 1);
        part(-0.23, side, 0, 0.09, 0.09, 0.45, color, 1);
      }
      break;
    case 'mortar': // 높은 곡선으로 솟는 박격포탄
      part(0, 0, 0, 0.46, 0.46, 0.54, iron);
      part(0.3, 0, 0, 0.29, 0.29, 0.16, steel);
      part(0.09, 0, 0, 0.49, 0.49, 0.11, color, 1);
      part(-0.35, 0, 0, 0.21, 0.21, 0.21, iron);
      part(-0.46, 0, 0, 0.51, 0.11, 0.2, steel);
      part(-0.46, 0, 0, 0.11, 0.51, 0.2, steel);
      break;
    case 'tank': // 직사 포탄 뒤에 붙는 화염
      part(0.1, 0, 0, 0.34, 0.34, 0.65, steel);
      part(0.52, 0, 0, 0.23, 0.23, 0.19, iron);
      part(-0.19, 0, 0, 0.38, 0.38, 0.15, brass);
      part(-0.42, 0, 0, 0.26, 0.26, 0.32, white, 1);
      part(-0.78, 0, 0, 0.14, 0.14, 0.58 + 0.16 * Math.sin(48 * time), color, 1);
      break;
    case 'bowman': // 긴 화살대, 금빛 촉과 붉은 깃
      part(0, 0, 0, 0.095, 0.095, 1.5, [0.66, 0.37, 0.16]);
      part(0.67, 0, 0, 0.31, 0.13, 0.17, color, 0.7);
      part(0.83, 0, 0, 0.15, 0.11, 0.2, ivory, 1);
      part(-0.63, 0, 0, 0.34, 0.07, 0.32, [0.92, 0.1, 0.09]);
      part(-0.63, 0, 0, 0.07, 0.28, 0.32, ivory);
      break;
    case 'crossbow': // 짧고 넓은 강철 관통촉
      part(-0.15, 0, 0, 0.16, 0.16, 0.83, iron);
      part(0.15, 0, 0, 0.37, 0.2, 0.21, steel);
      part(0.4, 0, 0, 0.19, 0.14, 0.38, color, 1);
      part(-0.47, 0, 0, 0.28, 0.08, 0.26, [0.21, 0.45, 1]);
      break;
    case 'plantUnit1': // 가시를 감싸고 도는 잎
      part(0, 0, 0, 0.23, 0.23, 0.58, [0.32, 0.72, 0.1]);
      part(0.36, 0, 0, 0.16, 0.16, 0.28, color, 0.9);
      part(0.57, 0, 0, 0.08, 0.08, 0.2, ivory, 1);
      for (const r of [-0.16, 0.16]) {
        part(-0.23, r * Math.cos(7 * p), r * Math.sin(7 * p), 0.16, 0.16, 0.39, color, 0.5);
      }
      break;
    case 'monsterUnit1': // 독주머니와 가느다란 침
      part(0.25, 0, 0, 0.1, 0.1, 0.82, color, 1);
      part(-0.08, 0, 0, 0.23, 0.23, 0.22, [0.36, 0.11, 0.49]);
      part(-0.3, 0, 0, 0.3, 0.3, 0.28, color, 0.8);
      part(-0.52, 0, 0, 0.14, 0.14, 0.24, [0.2, 0.66, 0.15]);
      break;
    case 'alienUnit5': { // 표적 앞에서 양쪽 날이 모이는 빛의 쐐기
      const spread = Math.sin(Math.PI * p);
      part(0.39, 0, 0, 0.15, 0.15, 0.46, white, 1);
      for (const side of [-1, 1]) {
        part(0.02, side * 0.14 * spread, 0, 0.14, 0.12, 0.36, color, 1);
        part(-0.36, side * 0.28 * spread, 0, 0.1, 0.09, 0.47, color, 1);
      }
      break;
    }
  }
}
