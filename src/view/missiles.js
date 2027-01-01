// 발사체의 진행 방향을 기준으로 앞·오른쪽·위에 부품을 놓는다.
// 외형과 비행 곡선은 무기에 맞추고 명중 시점과 피해량은 전투 규칙에서 정한다.
const ivory = [1, 0.93, 0.72];
const iron = [0.21, 0.24, 0.31];
const steel = [0.74, 0.84, 0.94];
const brass = [1, 0.68, 0.18];
const white = [0.93, 1, 1];

const missile = (arc, color, trail = false, blast = color, muzzle = 0) => ({ arc, color, trail, blast, muzzle });
export const MISSILES = {
  kingdomCaster: missile(0.04, [0.22, 0.73, 1], true, [0.85, 1, 1]),
  monsterCaster: missile(0, [1, 0.49, 0.06], false, [1, 0.88, 0.26]),
  deepUnit1: missile(0.085, [0.29,1,0.92], false, [0.51,0.95,1], 1.12),
  deepUnit4: missile(0.32, [0.81,0.31,1],true,[0.37,1,0.88]),
  deepUnit6: missile(0.015, [0.37,0.77,1]),
  archer: missile(0.055, [0.21, 1, 0.61], false, [0.67, 1, 0.91], 1.73),
  gunner: missile(0.006, [1, 0.39, 0.06], false, brass, 2.08),
  drone: missile(0.045, [0.2, 0.92, 1]),
  mortar: missile(0.34, [1, 0.31, 0.06], true, [1, 0.58, 0.12]),
  tank: missile(0.055, [1, 0.79, 0.24], true, [1, 0.36, 0.07]),
  bowman: missile(0.18, brass),
  crossbow: missile(0.025, [0.61, 0.8, 1]),
  plantUnit1: missile(0.34, [0.72, 0.91, 0.28], false, [0.85, 0.68, 0.41], 0.51),
  monsterUnit1: missile(0.11, [0.71, 1, 0.07], false, [0.3, 1, 0.16], 1.08),
  alienUnit5: missile(0.008, [0.23, 1, 0.87]),
};

export function drawMissile(model, part, p, time) {
  const { color } = MISSILES[model];
  switch (model) {
    case 'deepUnit1': // 산호 작살. 뒷깃부터 갈고리까지 한 자루로 날아간다.
      part(-0.14,0,0,0.135,0.135,2.59,[0.49,0.23,0.12]);
      part(0.77,0,0,0.22,0.22,0.28,brass);
      part(1.07,0,0,0.33,0.22,0.52,ivory);
      part(1.44,0,0,0.15,0.13,0.29,color,1);
      for (const d of [-1,1]) {
        part(0.96,d*0.25,0,0.16,0.13,0.44,color,1);
        part(-1.24,0,d*0.13,0.12,0.17,0.53,[1,0.24,0.1]);
      }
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
    case 'archer': { // 두개골 아래턱과 눈구멍, 뒤로 타오르는 혼불
      part(0.09,0,0.05,0.73,0.58,0.65,ivory);
      part(0.22,0,-0.28,0.45,0.21,0.41,ivory);
      for (const d of [-1,1]) {
        part(0.41,d*0.17,0.04,0.19,0.19,0.07,iron);
        part(0.44,d*0.17,0.04,0.09,0.09,0.06,color,1);
        part(-0.42,d*0.19,0.13+0.12*Math.sin(p*19+d),0.22,0.21,0.77,color,1);
      }
      break;
    }
    case 'gunner': { // 한 번의 사격을 짧은 삼연발로 표현한다.
      const spread = Math.sin(Math.PI*p);
      for (let i=0; i<3; i++) {
        const back=i*0.78*spread, off=(i-1)*0.23*spread;
        part(0.14-back,off,0,0.26,0.26,0.48,brass);
        part(-0.25-back,off,0,0.13,0.13,0.46,color,1);
      }
      break;
    }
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
    case 'plantUnit1': { // 공중에서 구르는 각진 바위. 이끼가 표면과 함께 돈다.
      const roll = p * Math.PI*3, c = Math.cos(roll), s = Math.sin(roll);
      part(0,0,0,0.88,0.83,0.87,[0.42,0.34,0.3],0,roll);
      part(0.1*s,0.09,0.1*c,0.86,0.74,0.99,[0.61,0.55,0.48],0,roll+0.75);
      part(-0.47*s,0,0.47*c,0.73,0.21,0.53,[0.43,0.73,0.08],0,roll);
      part(0.26*c,0.41,-0.26*s,0.24,0.33,0.38,[0.29,0.51,0.03],0,roll);
      break;
    }
    case 'monsterUnit1': { // 산성 침방울은 날아가면서 늘어지고 작은 방울로 갈라진다.
      const pulse = 0.64 + 0.09*Math.sin(19*p);
      part(0.08,0,0,pulse,pulse*0.87,0.85,[0.19,0.63,0.02],0,0.71);
      part(0.14,0,0.06,pulse*0.84,pulse*0.71,0.78,color,1);
      part(0.23,-0.12,0.29,0.15,0.13,0.23,white,1);
      for (let i=1;i<=3;i++) {
        const r = 0.42-i*0.08;
        part(-i*(0.27+0.14*p),0.12*Math.sin(12*p+i),-0.05*i*i*p,r,r,1.45*r,color,1);
      }
      break;
    }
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
