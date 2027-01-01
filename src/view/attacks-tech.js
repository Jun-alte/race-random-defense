// 근접 공격은 타격, 원거리 공격은 발사 순간을 0초로 삼는다.
// 타격이 몰릴 때도 특징이 남도록 주된 소리를 먼저 배치한다.
const techSweep = (from, to, glide, decay, gain, shape = {}) =>
  ({ from, to, glide, decay, gain, attack: 0.002, ...shape });
const techFriction = (from, to, decay, gain, at = 0, band = 'bandpass') =>
  ({ band, from, to, glide: decay * 0.58, attack: 0.001, decay, gain, at });

export const TECH_ATTACKS = {
  trooper: [ // 톱니병의 굴착음
    techFriction(1940, 730, 0.12, 0.25),
    techSweep(207, 425, 0.072, 0.112, 0.065, { wave: 'sawtooth', low: 1130 }),
    techFriction(3320, 1840, 0.078, 0.17, 0.052),
  ],
  gunner: [ // 삼연장 리벳총의 짧은 연사
    techSweep(580, 156, 0.028, 0.083, 0.14, { wave: 'square', low: 1550 }),
    techFriction(4300, 1270, 0.042, 0.22),
    techFriction(3640, 1120, 0.039, 0.18, 0.046),
    techFriction(4130, 1010, 0.04, 0.16, 0.092),
  ],
  bulwark: [ // 방패 로봇 — 두꺼운 강판이 울리는 충격
    techSweep(202, 88, 0.041, 0.23, 0.29, { wave: 'triangle' }),
    techFriction(1310, 342, 0.122, 0.33),
    techSweep(643, 602, 0.027, 0.18, 0.074),
  ],
  drone: [ // 정찰 드론 — 좌우 포구에서 가볍게 끊어지는 펄스
    techSweep(1428, 568, 0.041, 0.066, 0.095),
    techSweep(1453, 476, 0.036, 0.058, 0.075, { at: 0.044 }),
    techFriction(3900, 6500, 0.061, 0.087, 0, 'highpass'),
  ],
  sawbot: [ // 톱날 로봇 — 회전수가 떨어지며 긁히는 톱날
    techSweep(327, 117, 0.089, 0.122, 0.127, { wave: 'sawtooth', low: 2180, hold: 0.022 }),
    techFriction(1160, 4090, 0.101, 0.215),
    techFriction(2830, 690, 0.064, 0.145, 0.061),
  ],
  mortar: [ // 박격포차 — 포신 안의 공기가 터지고 뒤로 빠지는 소리
    techSweep(274, 83, 0.071, 0.208, 0.38),
    techFriction(1250, 242, 0.176, 0.46, 0, 'lowpass'),
    techSweep(484, 922, 0.126, 0.164, 0.064, { at: 0.027, attack: 0.012 }),
  ],
  walker: [ // 증기 보행병 — 피스톤 충격과 압력 밸브의 배기
    techSweep(157, 65, 0.04, 0.163, 0.33, { wave: 'triangle' }),
    techFriction(1860, 810, 0.069, 0.28),
    techFriction(2680, 5300, 0.218, 0.185, 0.026, 'highpass'),
  ],
  tesla: [ // 전격 로봇 — 공기 중에서 갈라지는 불규칙한 전기 불꽃
    techSweep(2080, 278, 0.044, 0.082, 0.1, { wave: 'sawtooth', low: 3400 }),
    techFriction(5730, 1470, 0.058, 0.22),
    techFriction(3610, 6210, 0.028, 0.17, 0.029),
    techSweep(1108, 172, 0.029, 0.049, 0.069, { at: 0.077, wave: 'square', low: 2020 }),
  ],
  tank: [ // 전차 — 직사포의 저음과 포신 복좌 충격
    techSweep(143, 43, 0.083, 0.306, 0.48, { wave: 'triangle' }),
    techFriction(2980, 185, 0.158, 0.52, 0, 'lowpass'),
    techFriction(5340, 2450, 0.034, 0.218),
    techSweep(322, 122, 0.033, 0.112, 0.176, { at: 0.106, wave: 'square', low: 775 }),
  ],
  titan: [ // 타이탄 — 무거운 구동음 위로 길게 뻗는 열선
    techSweep(684, 106, 0.152, 0.218, 0.182, { wave: 'sawtooth', low: 1630, hold: 0.034 }),
    techSweep(128, 66, 0.098, 0.252, 0.213),
    techFriction(3960, 780, 0.187, 0.236),
  ],

  alienUnit0: [ // 침투병 — 얇은 광날이 스치는 짧은 마찰
    techFriction(1150, 5220, 0.079, 0.25),
    techSweep(886, 167, 0.041, 0.095, 0.162, { at: 0.012, wave: 'triangle' }),
  ],
  alienUnit1: [ // 광선병 — 뾰족하게 떨어지는 펄스 광선
    techSweep(1870, 320, 0.078, 0.119, 0.12, { wave: 'triangle' }),
    techFriction(4650, 1700, 0.05, 0.126),
  ],
  alienUnit2: [ // 방벽병 — 에너지 막에서 서로 엇갈리는 두 공명
    techSweep(338, 134, 0.089, 0.199, 0.18),
    techSweep(163, 359, 0.106, 0.176, 0.119, { attack: 0.009 }),
    techFriction(940, 285, 0.09, 0.31),
  ],
  alienUnit3: [ // 의무봇 — 구체가 떠오르는 부드러운 기포음
    techSweep(340, 1260, 0.08, 0.122, 0.104, { attack: 0.011 }),
    techFriction(750, 1790, 0.119, 0.137),
    techSweep(610, 1640, 0.057, 0.096, 0.044, { at: 0.037, attack: 0.013 }),
  ],
  alienUnit4: [ // 추적자 — 장갑을 가르며 튀는 날카로운 잔향
    techSweep(451, 2135, 0.032, 0.075, 0.128, { wave: 'sawtooth', low: 2380 }),
    techFriction(3400, 870, 0.116, 0.266),
    techSweep(2482, 1980, 0.035, 0.134, 0.045, { at: 0.016 }),
  ],
  alienUnit5: [ // 정찰선 — 양옆으로 갈라졌다 모이는 비행음
    techSweep(1720, 523, 0.087, 0.122, 0.085),
    techSweep(917, 523, 0.075, 0.116, 0.073, { at: 0.012 }),
    techFriction(2170, 5210, 0.063, 0.114),
  ],
  alienUnit6: [ // 중력포 — 낮게 압축되다가 안으로 빨려 드는 공기
    techSweep(228, 39, 0.136, 0.292, 0.312, { hold: 0.031 }),
    techFriction(2600, 146, 0.245, 0.343),
    techSweep(94, 355, 0.115, 0.134, 0.096, { at: 0.048, attack: 0.023, wave: 'triangle' }),
  ],
  alienUnit7: [ // 강습병 — 추진 충격 뒤따라 터지는 짧은 파열음
    techSweep(213, 65, 0.046, 0.171, 0.26, { wave: 'square', low: 632 }),
    techFriction(1470, 335, 0.139, 0.38),
    techFriction(4920, 1130, 0.092, 0.186, 0.05),
  ],
  alienUnit8: [ // 집정관 — 고주파가 교차하는 집속 광선
    techSweep(1570, 353, 0.112, 0.157, 0.103, { wave: 'triangle', hold: 0.022 }),
    techSweep(291, 1936, 0.094, 0.136, 0.092, { attack: 0.012 }),
    techFriction(4190, 1760, 0.102, 0.15),
  ],
  alienUnit9: [ // 모선 — 넓은 궤도 광선 아래에 겹치는 저주파 진동
    techSweep(511, 75, 0.187, 0.257, 0.172, { wave: 'sawtooth', low: 1350, hold: 0.041 }),
    techSweep(537, 82, 0.179, 0.246, 0.154, { wave: 'triangle', hold: 0.032 }),
    techFriction(4760, 490, 0.274, 0.283),
    techSweep(122, 48, 0.125, 0.214, 0.207, { at: 0.047 }),
  ],
};
