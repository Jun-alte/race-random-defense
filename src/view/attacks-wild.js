// 식물족과 몬스터족의 타격음. at은 타격 순간부터 잰 초 단위 지연이다.
export const WILD_ATTACKS = {
  plantUnit0: [ // 새싹병 · 잎 스침과 가는 줄기의 탄성
    { band: 'bandpass', from: 2960, to: 1190, glide: 0.031, attack: 0.002, decay: 0.069, gain: 0.24 },
    { from: 492, to: 199, wave: 'triangle', glide: 0.023, decay: 0.079, gain: 0.15 },
  ],
  plantUnit1: [ // 가시꽃 · 휘어진 줄기가 튕기고 돌이 풍압을 일으킨다.
    { band: 'bandpass', from: 980, to: 260, glide: 0.058, attack: 0.002, decay: 0.105, gain: 0.28 },
    { from: 320, to: 118, wave: 'triangle', glide: 0.07, decay: 0.086, gain: 0.12 },
    { band: 'lowpass', at: 0.024, from: 1560, to: 440, glide: 0.08, decay: 0.13, gain: 0.14 },
  ],
  plantUnit2: [ // 껍질목 · 속 빈 나무토막이 부딪히는 둔탁한 울림
    { from: 258, to: 163, glide: 0.031, wave: 'triangle', decay: 0.14, gain: 0.25 },
    { band: 'lowpass', from: 1910, to: 410, glide: 0.028, decay: 0.093, gain: 0.38 },
    { from: 584, to: 482, at: 0.017, glide: 0.021, decay: 0.063, gain: 0.08 },
  ],
  plantUnit3: [ // 꿀꽃 · 점성 있는 꿀방울이 튀면서 작게 맺히는 소리
    { from: 384, to: 958, glide: 0.052, attack: 0.009, decay: 0.11, gain: 0.12 },
    { from: 742, to: 1680, at: 0.046, glide: 0.03, decay: 0.073, gain: 0.053 },
  ],
  plantUnit4: [ // 덩굴손 · 채찍이 펴지며 끝에서 터지는 파열음
    { band: 'bandpass', from: 760, to: 4250, glide: 0.032, attack: 0.016, decay: 0.087, gain: 0.26 },
    { band: 'highpass', at: 0.03, from: 2330, attack: 0.001, decay: 0.036, gain: 0.18 },
    { from: 626, to: 134, at: 0.031, wave: 'triangle', glide: 0.024, decay: 0.081, gain: 0.13 },
  ],
  plantUnit5: [ // 포자버섯 · 부푼 갓이 터지고 포자 가루가 퍼진다
    { from: 312, to: 74, glide: 0.051, decay: 0.15, gain: 0.22 },
    { band: 'bandpass', from: 530, to: 2160, glide: 0.11, attack: 0.021, decay: 0.202, gain: 0.23 },
    { band: 'highpass', at: 0.058, from: 4470, attack: 0.012, decay: 0.109, gain: 0.054 },
  ],
  plantUnit6: [ // 떡갈수호자 · 단단한 나무가 쩍 갈라진다
    { band: 'bandpass', from: 2410, to: 420, attack: 0.001, glide: 0.051, decay: 0.117, gain: 0.36 },
    { from: 161, to: 88, wave: 'triangle', glide: 0.071, decay: 0.18, gain: 0.31 },
    { band: 'bandpass', at: 0.044, from: 1630, to: 670, glide: 0.025, decay: 0.079, gain: 0.21 },
  ],
  plantUnit7: [ // 연꽃무녀 · 물결 위에 얇게 번지는 유리빛 울림
    { from: 1043, to: 887, glide: 0.107, attack: 0.009, decay: 0.235, gain: 0.076 },
    { from: 2380, to: 2210, glide: 0.067, attack: 0.005, decay: 0.117, gain: 0.033 },
    { band: 'bandpass', from: 806, to: 1960, at: 0.019, glide: 0.083, attack: 0.016, decay: 0.156, gain: 0.103 },
  ],
  plantUnit8: [ // 식충화 · 턱이 맞물린 뒤 끌어당기는 젖은 소리
    { band: 'bandpass', from: 3380, to: 610, attack: 0.001, glide: 0.023, decay: 0.065, gain: 0.33 },
    { from: 243, to: 119, wave: 'triangle', glide: 0.033, decay: 0.12, gain: 0.23 },
    { from: 162, to: 441, at: 0.053, wave: 'sawtooth', low: 720, glide: 0.093, attack: 0.026, decay: 0.138, gain: 0.09 },
  ],
  plantUnit9: [ // 세계수 · 뿌리가 땅을 뒤집고 잔가지가 떨어진다
    { from: 131, to: 41, wave: 'triangle', glide: 0.15, decay: 0.298, gain: 0.44 },
    { band: 'lowpass', from: 1680, to: 187, glide: 0.146, decay: 0.241, gain: 0.45 },
    { band: 'bandpass', at: 0.052, from: 1340, to: 430, glide: 0.046, decay: 0.117, gain: 0.28 },
    { band: 'highpass', at: 0.105, from: 3050, attack: 0.017, decay: 0.161, gain: 0.069 },
  ],

  monsterUnit0: [ // 고블린 · 화약통이 부딪치면서 파열음이 난다.
    { band: 'lowpass', from: 2480, to: 240, glide: 0.046, decay: 0.11, gain: 0.34 },
    { from: 310, to: 85, wave: 'triangle', glide: 0.052, decay: 0.09, gain: 0.15 },
  ],
  monsterUnit1: [ // 독침꾼 · 산성 침을 뱉는 소리와 방울이 터지는 소리
    { band: 'bandpass', from: 610, to: 3710, glide: 0.066, attack: 0.006, decay: 0.12, gain: 0.19 },
    { from: 240, to: 910, wave: 'sine', at: 0.012, glide: 0.055, decay: 0.08, gain: 0.12 },
    { from: 680, to: 195, wave: 'sine', at: 0.061, glide: 0.034, decay: 0.053, gain: 0.09 },
  ],
  monsterUnit2: [ // 오크 · 두꺼운 날이 박히며 낮게 떨린다
    { from: 241, to: 83, glide: 0.058, wave: 'triangle', decay: 0.155, gain: 0.27 },
    { band: 'bandpass', from: 2110, to: 540, glide: 0.051, decay: 0.11, gain: 0.35 },
    { from: 647, to: 578, at: 0.011, glide: 0.041, decay: 0.114, gain: 0.072 },
  ],
  monsterUnit3: [ // 날개임프 · 급강하하는 바람과 발톱 한 쌍
    { band: 'bandpass', from: 4070, to: 790, glide: 0.078, attack: 0.013, decay: 0.139, gain: 0.201 },
    { band: 'highpass', at: 0.024, from: 2790, decay: 0.047, gain: 0.139 },
    { band: 'highpass', at: 0.052, from: 3980, decay: 0.036, gain: 0.108 },
  ],
  monsterUnit4: [ // 트롤 · 무거운 몽둥이가 내려앉는 이중 타격
    { from: 178, to: 61, glide: 0.073, decay: 0.18, gain: 0.35 },
    { band: 'lowpass', from: 1370, to: 349, glide: 0.05, decay: 0.146, gain: 0.4 },
    { from: 130, to: 74, at: 0.065, glide: 0.036, wave: 'triangle', decay: 0.114, gain: 0.196 },
  ],
  monsterUnit5: [ // 부두술사 · 흔들리는 뼈 장식과 낮은 주술의 맥동
    { from: 476, to: 169, glide: 0.104, wave: 'triangle', decay: 0.18, gain: 0.152 },
    { band: 'bandpass', from: 1740, to: 920, glide: 0.023, decay: 0.051, gain: 0.191 },
    { band: 'bandpass', at: 0.04, from: 2730, to: 1210, glide: 0.027, decay: 0.072, gain: 0.136 },
  ],
  monsterUnit6: [ // 늑대인간 · 낮은 으르렁거림 위로 발톱이 스친다
    { from: 139, to: 74, wave: 'sawtooth', low: 602, glide: 0.109, attack: 0.011, decay: 0.173, gain: 0.158 },
    { band: 'bandpass', from: 3430, to: 893, glide: 0.038, decay: 0.083, gain: 0.28 },
    { band: 'bandpass', at: 0.032, from: 1950, to: 590, glide: 0.052, decay: 0.093, gain: 0.2 },
  ],
  monsterUnit7: [ // 외눈거인 · 돌덩이의 충격과 튀어 오르는 파편
    { from: 104, to: 38, glide: 0.119, decay: 0.29, gain: 0.47 },
    { band: 'lowpass', from: 1800, to: 221, glide: 0.097, decay: 0.221, gain: 0.42 },
    { band: 'bandpass', at: 0.074, from: 2725, to: 690, glide: 0.052, decay: 0.09, gain: 0.176 },
    { from: 405, to: 204, at: 0.111, wave: 'triangle', glide: 0.047, decay: 0.078, gain: 0.09 },
  ],
  monsterUnit8: [ // 불도깨비 · 푸른 불길이 부풀고 불티가 튄다
    { band: 'bandpass', from: 381, to: 1835, glide: 0.138, attack: 0.033, decay: 0.23, gain: 0.32 },
    { from: 266, to: 98, glide: 0.087, decay: 0.127, gain: 0.14 },
    { band: 'highpass', at: 0.091, from: 3435, decay: 0.063, gain: 0.109 },
  ],
  monsterUnit9: [ // 마왕 · 낮고 거친 포효와 거대한 칼날의 잔향
    { from: 161, to: 49, wave: 'sawtooth', low: 811, glide: 0.132, attack: 0.008, decay: 0.256, gain: 0.25 },
    { band: 'bandpass', from: 2420, to: 328, glide: 0.086, decay: 0.176, gain: 0.41 },
    { from: 839, to: 612, at: 0.018, wave: 'triangle', glide: 0.106, decay: 0.214, gain: 0.089 },
    { from: 95, to: 39, at: 0.041, glide: 0.114, decay: 0.241, gain: 0.273 },
  ],
};
