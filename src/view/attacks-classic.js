// 무기마다 발사 또는 타격 시점에서 시작하는 짧은 효과음. 첫 층만으로도 공격을 구분할 수 있게 한다.
export const CLASSIC_ATTACKS = {
  skeleton: [ // 해골병사 · 뼈가 짧게 두 번 부딪힌다.
    { band: 'bandpass', from: 2810, to: 1380, glide: 0.018, attack: 0.001, decay: 0.058, gain: 0.29 },
    { wave: 'triangle', from: 746, to: 490, glide: 0.023, decay: 0.064, gain: 0.10 },
    { band: 'bandpass', from: 1960, to: 1120, at: 0.039, glide: 0.022, decay: 0.046, gain: 0.17 },
  ],
  archer: [ // 해골궁수 · 마른 활시위와 뼈 화살의 가는 휘파람.
    { wave: 'triangle', from: 610, to: 248, glide: 0.042, attack: 0.001, decay: 0.078, gain: 0.093 },
    { band: 'highpass', from: 3450, to: 6200, at: 0.009, glide: 0.052, attack: 0.009, decay: 0.073, gain: 0.107 },
    { from: 2190, to: 1340, at: 0.016, glide: 0.07, attack: 0.012, decay: 0.095, gain: 0.031 },
  ],
  bat: [ // 흡혈박쥐 · 날갯짓과 짧게 꺾이는 울음.
    { from: 2560, to: 845, glide: 0.039, decay: 0.054, gain: 0.067 },
    { band: 'bandpass', from: 460, to: 1620, glide: 0.055, attack: 0.009, decay: 0.098, gain: 0.21 },
  ],
  ghoul: [ // 구울 · 연달아 긁는 발톱.
    { band: 'bandpass', from: 4430, to: 690, glide: 0.036, attack: 0.002, decay: 0.07, gain: 0.29 },
    { band: 'bandpass', from: 3420, to: 530, at: 0.034, glide: 0.042, decay: 0.073, gain: 0.23 },
  ],
  warlock: [ // 주술사 · 안으로 빨려 들어가는 저주.
    { wave: 'sawtooth', low: 520, from: 106, to: 276, glide: 0.094, attack: 0.018, decay: 0.16, gain: 0.127 },
    { band: 'bandpass', from: 2340, to: 320, glide: 0.12, attack: 0.025, decay: 0.19, gain: 0.23 },
    { from: 319, to: 104, at: 0.06, glide: 0.074, decay: 0.14, gain: 0.094 },
  ],
  guard: [ // 해골 방패병 · 방패 앞면의 둔탁한 울림과 금속 테.
    { from: 217, to: 99, glide: 0.044, attack: 0.001, decay: 0.14, gain: 0.24 },
    { band: 'bandpass', from: 1920, to: 670, glide: 0.04, decay: 0.098, gain: 0.25 },
    { from: 1221, to: 1190, at: 0.006, glide: 0.04, decay: 0.135, gain: 0.055 },
  ],
  wraith: [ // 망령 · 서로 스쳐 지나가는 두 갈래의 바람.
    { band: 'bandpass', from: 510, to: 3070, glide: 0.108, attack: 0.025, decay: 0.185, gain: 0.21 },
    { from: 1390, to: 258, glide: 0.132, attack: 0.016, decay: 0.22, gain: 0.074 },
  ],
  golem: [ // 누더기 골렘 · 육중하게 내려치고 지면이 흔들린다.
    { wave: 'triangle', from: 163, to: 49, glide: 0.079, decay: 0.224, gain: 0.39 },
    { band: 'lowpass', from: 1080, to: 165, glide: 0.081, decay: 0.169, gain: 0.35 },
    { band: 'bandpass', from: 415, to: 233, at: 0.064, glide: 0.067, decay: 0.16, gain: 0.23 },
  ],
  knight: [ // 죽음의 기사 · 넓게 휘두르는 검날과 낮은 망령의 포효.
    { band: 'bandpass', from: 4150, to: 410, glide: 0.087, attack: 0.008, decay: 0.147, gain: 0.36 },
    { wave: 'sawtooth', low: 640, from: 183, to: 71, at: 0.015, glide: 0.147, decay: 0.23, gain: 0.17 },
    { from: 794, to: 685, at: 0.028, glide: 0.076, decay: 0.183, gain: 0.07 },
  ],

  militia: [ // 민병대 · 나무 자루가 부딪히고 쇠스랑 끝이 떨린다.
    { band: 'bandpass', from: 1290, to: 530, glide: 0.022, attack: 0.001, decay: 0.069, gain: 0.31 },
    { from: 351, to: 212, glide: 0.024, decay: 0.075, gain: 0.145 },
    { from: 1835, at: 0.014, decay: 0.077, gain: 0.038 },
  ],
  bowman: [ // 장궁병 · 팽팽한 낮은 시위와 긴 바람 소리.
    { wave: 'triangle', from: 298, to: 110, glide: 0.086, attack: 0.001, decay: 0.135, gain: 0.158 },
    { band: 'bandpass', from: 1280, to: 4900, glide: 0.069, at: 0.007, attack: 0.012, decay: 0.116, gain: 0.175 },
  ],
  pikeman: [ // 창병 · 공기를 가르고 창끝이 날카롭게 박힌다.
    { band: 'bandpass', from: 1260, to: 5630, glide: 0.041, attack: 0.016, decay: 0.078, gain: 0.21 },
    { wave: 'triangle', from: 482, to: 182, at: 0.029, glide: 0.03, decay: 0.079, gain: 0.19 },
    { from: 2325, to: 2040, at: 0.03, glide: 0.038, decay: 0.087, gain: 0.053 },
  ],
  falcon: [ // 사냥매 · 급강하하는 울음과 날개를 접는 바람.
    { from: 1190, to: 1940, glide: 0.053, attack: 0.01, decay: 0.093, gain: 0.072 },
    { band: 'bandpass', from: 3080, to: 510, glide: 0.07, attack: 0.02, decay: 0.14, gain: 0.234 },
    { from: 1810, to: 590, at: 0.043, glide: 0.085, decay: 0.117, gain: 0.054 },
  ],
  swordsman: [ // 검사 · 검끼리 맞닿은 뒤 고음이 남는다.
    { band: 'highpass', from: 3370, to: 1290, glide: 0.041, attack: 0.001, decay: 0.074, gain: 0.162 },
    { from: 1358, to: 1274, glide: 0.049, attack: 0.001, decay: 0.175, gain: 0.088 },
    { from: 2871, at: 0.003, decay: 0.112, gain: 0.041 },
  ],
  priest: [ // 사제 · 부드럽게 퍼지는 기도와 은빛 잔향.
    { from: 671, to: 1135, glide: 0.106, attack: 0.018, decay: 0.213, gain: 0.086 },
    { band: 'highpass', from: 6200, to: 2970, glide: 0.094, attack: 0.027, decay: 0.146, gain: 0.062 },
    { from: 1740, to: 1670, at: 0.015, glide: 0.119, decay: 0.197, gain: 0.038 },
  ],
  crossbow: [ // 석궁병 · 걸쇠가 풀리고 짧고 무거운 쇠뇌가 튀어나간다.
    { band: 'bandpass', from: 3910, to: 770, glide: 0.021, attack: 0.001, decay: 0.048, gain: 0.26 },
    { wave: 'square', low: 1180, from: 375, to: 136, glide: 0.039, at: 0.007, decay: 0.064, gain: 0.088 },
    { band: 'highpass', from: 2560, to: 5500, at: 0.023, glide: 0.036, decay: 0.052, gain: 0.086 },
  ],
  cavalry: [ // 기병 · 연속된 발굽과 돌진 충격.
    { wave: 'triangle', from: 217, to: 82, glide: 0.057, decay: 0.109, gain: 0.26 },
    { band: 'lowpass', from: 2150, to: 460, glide: 0.042, decay: 0.107, gain: 0.36 },
    { wave: 'triangle', from: 186, to: 75, at: 0.068, glide: 0.04, decay: 0.11, gain: 0.208 },
  ],
  mage: [ // 마법사 · 불씨가 붙은 뒤 화염이 뻗는다.
    { band: 'bandpass', from: 352, to: 2430, glide: 0.101, attack: 0.023, decay: 0.174, gain: 0.36 },
    { band: 'highpass', from: 4860, to: 2170, glide: 0.034, decay: 0.072, gain: 0.103 },
    { from: 235, to: 77, glide: 0.115, attack: 0.021, decay: 0.162, gain: 0.173 },
  ],
  paladin: [ // 성기사 · 망치의 낮은 타격과 밝은 금속 울림.
    { from: 178, to: 64, glide: 0.083, decay: 0.198, gain: 0.343 },
    { band: 'bandpass', from: 2710, to: 450, glide: 0.074, decay: 0.132, gain: 0.336 },
    { from: 907, to: 888, glide: 0.072, at: 0.007, decay: 0.248, gain: 0.098 },
    { from: 2073, at: 0.012, decay: 0.173, gain: 0.046 },
  ],
};
