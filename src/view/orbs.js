// 마법 투사체의 궤적, 잔광과 충돌 색상. 모형은 진행 방향을 기준으로 그린다.
export const ORBS = {
  undeadInterceptor: { color: [0.69, 1.00, 0.53], blast: [0.89, 1.00, 0.88], arc: 0.026, trail: false, muzzle: 0.85 },
  undeadWing: { color: [0.57, 0.95, 0.25], blast: [0.89, 1.00, 0.88], arc: 0.12, trail: true, muzzle: 0.85 },
  machineWing: { color: [1.00, 0.51, 0.24], blast: [1.00, 0.88, 0.68], arc: 0.12, trail: true, muzzle: 0.85 },
  kingdomInterceptor: { color: [1.00, 0.86, 0.38], blast: [1.00, 0.97, 0.80], arc: 0.026, trail: false, muzzle: 0.85 },
  kingdomWing: { color: [1.00, 0.83, 0.38], blast: [1.00, 0.97, 0.80], arc: 0.12, trail: true, muzzle: 0.85 },
  plantInterceptor: { color: [0.77, 1.00, 0.30], blast: [1.00, 0.94, 0.59], arc: 0.026, trail: false, muzzle: 0.85 },
  plantWing: { color: [0.95, 0.42, 0.85], blast: [1.00, 0.94, 0.59], arc: 0.12, trail: true, muzzle: 0.85 },
  monsterInterceptor: { color: [1.00, 0.41, 0.20], blast: [1.00, 0.93, 0.79], arc: 0.026, trail: false, muzzle: 0.85 },
  deepInterceptor: { color: [0.23, 1.00, 1.00], blast: [0.83, 1.00, 1.00], arc: 0.026, trail: false, muzzle: 0.85 },
  deepWing: { color: [0.35, 0.83, 0.93], blast: [0.83, 1.00, 1.00], arc: 0.12, trail: true, muzzle: 0.85 },
  dragonWing: { color: [1.00, 0.34, 0.09], blast: [1.00, 0.92, 0.77], arc: 0.12, trail: true, muzzle: 0.85 },
  undeadCaster: { arc: 0.25, color: [0.12, 1, 0.69], blast: [0.76, 1, 0.94] },
  plantCaster: { arc: 0.14, color: [0.55, 0.93, 0.12], blast: [1, 0.22, 0.42] },
  deepCaster: { arc: 0.07, color: [0.06, 0.86, 0.96], blast: [0.75, 1, 1] },
  dragonCaster: { arc: 0.32, color: [1, 0.19, 0.02], blast: [1, 0.79, 0.12] },
  deepUnit3: { arc:0.15, color:[0.9,0.46,1], blast:[0.5,1,1], trail:false },
  deepUnit8: { arc:0.1, color:[0.14,0.84,1], blast:[0.86,1,1], trail:true },
  dragonUnit1: { arc:0.06, color:[1,0.3,0.05], blast:[1,0.79,0.21], trail:true },
  dragonUnit3: { arc:0.16, color:[0.73,0.91,1], blast:[0.9,1,1], trail:false },
  dragonUnit8: { arc:0.1, color:[1,0.83,0.23], blast:[1,1,0.72], trail:true },
  dragonUnit9: { arc:0.02, color:[1,0.22,0.03], blast:[1,0.83,0.29], trail:true },
  warlock: { arc: 0.13, color: [0.49, 1, 0.2], blast: [0.72, 1, 0.32], trail: true },
  wraith: { arc: 0.01, color: [0.22, 1, 0.84], blast: [0.7, 1, 0.92], trail: true },
  priest: { arc: 0.09, color: [1, 0.79, 0.16], blast: [1, 0.96, 0.62], trail: false },
  mage: { arc: 0.06, color: [1, 0.32, 0.05], blast: [1, 0.73, 0.12], trail: true },
  plantUnit3: { arc: 0.16, color: [1, 0.62, 0.04], blast: [1, 0.92, 0.36], trail: false },
  plantUnit5: { arc: 0.24, color: [0.62, 0.87, 0.19], blast: [0.81, 1, 0.27], trail: true },
  plantUnit7: { arc: 0.12, color: [1, 0.39, 0.69], blast: [1, 0.86, 0.96], trail: true },
  monsterUnit5: { arc: 0.08, color: [0.74, 0.2, 1], blast: [1, 0.37, 0.91], trail: true },
  monsterUnit8: { arc: 0.11, color: [0.2, 0.45, 1], blast: [0.27, 0.95, 1], trail: true },
  alienUnit3: { arc: 0.01, color: [0.09, 1, 0.65], blast: [0.85, 1, 0.99], trail: false },
  alienUnit6: { arc: 0.14, color: [0.52, 0.18, 1], blast: [0.88, 0.54, 1], trail: true },
};

const ORB_DARK = [0.1, 0.045, 0.18];
const ORB_LIGHT = [1, 1, 0.96];
const ORB_LEAF = [0.14, 0.48, 0.07];
const ORB_EMBER = [0.91, 0.09, 0.01];

export function drawOrb(model, part, p, time) {
  const { color, blast } = ORBS[model];
  const angle = time * 7 + p * 5;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const swell = Math.sin(p * Math.PI);
  if (model.endsWith('Interceptor')) {
    part(0, 0, 0, 0.14, 0.14, 0.85, color, 1);
    for (const d of [-1, 1]) part(-0.24, d * c * 0.12, d * s * 0.12, 0.09, 0.11, 0.44, blast, 1);
    return;
  }
  if (model.endsWith('Wing')) {
    part(0, 0, 0, 0.42, 0.42, 0.64, color, 1, angle);
    for (let k = 0; k < 3; k++) {
      const a = angle + k * 2.094;
      part(-0.24, 0.27 * Math.cos(a), 0.27 * Math.sin(a), 0.14, 0.14, 0.4, blast, 1);
    }
    return;
  }
  switch (model) {
    case 'deepUnit3':
      part(0,0,0,0.38,0.44,0.39,color,1);
      for(const d of [-1,1]) part(-0.26,d*0.19,s*0.13,0.13,0.13,0.42,blast,1);
      break;
    case 'deepUnit8':
      for(const d of [-1,1]) {
        part(0,d*c*0.21,d*s*0.21,0.32,0.32,0.73,d<0?color:blast,1);
        part(-0.43,d*c*0.12,d*s*0.12,0.19,0.19,0.65,color,1);
      }
      break;
    case 'dragonUnit1':
      part(0.1,0,0,0.71,0.71,0.76,color,1,angle);
      part(0.18,0,0,0.63,0.6,0.82,blast,1,-angle);
      for (let i=0; i<4; i++) {
        const a=angle+i*Math.PI/2, r=0.28+swell*0.17;
        part(-0.44, Math.cos(a)*r, Math.sin(a)*r,0.22,0.29,0.81+0.18*Math.cos(3*a),i%2?color:blast,1);
      }
      break;
    case 'dragonUnit3':
    case 'dragonUnit8': {
      const pieces=model==='dragonUnit3'?3:5;
      part(0,0,0,0.29,0.29,0.47,blast,1);
      for(let i=0;i<pieces;i++){
        const a=angle+Math.PI*2*i/pieces;
        part(-0.05,Math.sin(a)*0.25,Math.cos(a)*0.25,0.12,0.15,0.49,color,1);
      }
      break;
    }
    case 'dragonUnit9': // 누런 불심을 감싸며 퍼지는 고룡의 화염 숨결
      part(0.23,0,0,0.57,0.53,1.34,blast,1);
      for(let k=0;k<8;k++){
        const a=angle*1.65+k*2.4, r=0.44-k*0.04;
        part(0.12-k*0.27,r*Math.cos(a),r*Math.sin(a),r,r,0.85+k*0.06,k%3?color:ORB_EMBER,1);
      }
      break;
    case 'warlock': // 저주 해골과 깜빡이는 두 눈
      part(0, 0, 0.07, 0.53, 0.39, 0.44, color, 0.7);
      part(0.08, 0, -0.18, 0.33, 0.15, 0.25, blast, 0.8);
      for (let k = -1; k <= 1; k += 2) part(0.23, k * 0.13, 0.08, 0.11, 0.11 + s * 0.04, 0.06, ORB_DARK);
      break;
    case 'wraith': // 엇갈리며 흩어지는 혼백
      part(0.1, 0, 0, 0.26, 0.31, 0.78, blast, 1);
      for (let i = 1; i <= 4; i++) {
        const w = 0.26 - i * 0.044;
        part(-0.31 * i, 0.05 * i * c, i * 0.06 * Math.sin(angle - i), w, w, 0.36, color, 1);
      }
      break;
    case 'priest': // 금빛 십자
      part(0, 0, 0, 0.14, 0.14, 0.86, color, 1);
      part(0.1, 0, 0, 0.62, 0.13, 0.15, color, 1);
      part(0.1, 0, 0, 0.13, 0.46 + 0.18 * swell, 0.15, color, 1);
      part(0.1, 0, 0, 0.24, 0.24, 0.24, ORB_LIGHT, 1);
      break;
    case 'mage': // 백열 핵 뒤로 가늘어지는 화염
      part(0.21, 0, 0, 0.43, 0.43, 0.4, blast, 1);
      part(-0.08, 0, 0, 0.56, 0.56, 0.4, color, 1);
      part(-0.47, 0, s * 0.1, 0.33, 0.35, 0.43, ORB_EMBER, 0.9);
      part(-0.83, c * 0.14, 0.13, 0.16, 0.17, 0.32, color, 1);
      part(-0.54, -0.2, -0.15, 0.12, 0.12, 0.26 + 0.12 * c, blast, 1);
      break;
    case 'plantUnit3': // 꿀방울과 작은 물방울
      part(0, 0, 0, 0.37, 0.39, 0.41, color, 0.65);
      part(0.08, -0.09, 0.19, 0.14, 0.08, 0.14, blast, 1);
      part(-0.26, 0, 0, 0.22, 0.22, 0.21, color, 0.7);
      part(-0.5 - 0.12 * swell, 0, 0.06 * s, 0.13, 0.13, 0.13, blast, 1);
      break;
    case 'plantUnit5': // 씨방에서 점점 퍼지는 포자
      part(0, 0, 0, 0.46, 0.46, 0.5, ORB_LEAF);
      part(0.05, 0, 0, 0.51, 0.51, 0.19, color, 0.7);
      for (let i = 0; i < 4; i++) {
        const a = angle + i * Math.PI / 2;
        const r = 0.28 + p * 0.27;
        part(-0.22 - 0.1 * i, r * Math.cos(a), r * Math.sin(a), 0.16, 0.16, 0.16, blast, 1);
      }
      break;
    case 'plantUnit7': // 펼쳐지는 연꽃잎
      part(0.09, 0, 0, 0.24, 0.24, 0.5, blast, 1);
      for (let i = 0; i < 5; i++) {
        const a = angle * 0.4 + i * Math.PI * 0.4;
        const r = 0.15 + 0.16 * swell;
        part(-0.1, r * Math.cos(a), r * Math.sin(a), 0.18, 0.18, 0.41, color, 0.9);
      }
      break;
    case 'monsterUnit5': // 회전하는 주술의 눈
      part(0, 0, 0, 0.5, 0.35, 0.52, color, 0.8);
      part(0, 0, 0, 0.19, 0.4, 0.36, ORB_DARK);
      for (let k = -1; k <= 1; k += 2) part(-0.14, 0.37 * k * c, 0.37 * k * s, 0.14, 0.14, 0.25, blast, 1);
      break;
    case 'monsterUnit8': // 두 갈래로 꼬이는 푸른 도깨비불
      part(0.18, 0, 0, 0.42, 0.42, 0.56, blast, 1);
      for (let k = -1; k <= 1; k += 2) {
        part(-0.22, k * c * 0.2, k * s * 0.2, 0.25, 0.25, 0.46, color, 1);
        part(-0.6, k * s * 0.29, -k * c * 0.29, 0.15, 0.15, 0.31, blast, 1);
      }
      break;
    case 'alienUnit3': // 분리되는 캡슐
      part(0, 0, 0, 0.2, 0.2, 0.76, color, 1);
      for (let k = -1; k <= 1; k += 2) part(k * (0.17 + 0.13 * swell), 0, 0, 0.31, 0.31, 0.17, blast, 1);
      break;
    case 'alienUnit6': // 어두운 핵을 둘러싼 중력 고리
      part(0, 0, 0, 0.54, 0.54, 0.54, ORB_DARK);
      for (let i = 0; i < 6; i++) {
        const a = angle + i * Math.PI / 3;
        const r = 0.4 + 0.14 * swell;
        part(0.2 * Math.sin(a), r * Math.cos(a), r * Math.sin(a), 0.19, 0.19, 0.24, i % 2 ? blast : color, 1);
      }
      break;
  }
}
