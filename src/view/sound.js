// 소리. 내장한 공격 음원과 실시간 합성음을 같은 Web Audio 경로로 재생한다.
// 같은 유닛의 동시 공격은 하나로 모으고 서로 다른 무기 소리를 구분한다.

import { UNIT_ATTACKS } from './attacks.js';
import { FOLEY } from './foley.js';
import { contactTicks } from './melee.js';
import { CHILL_SPEED, TICK_RATE, TOWER_X, UNITS, WALL } from '../rules/data.js';
import { TRI_BASES } from '../rules/triangle-map.js';
import { BASE_HALF } from './layout.js';

const SOUND_KEY = 'defense-muted';
const SOUND_VOICES = 24; // 동시에 나는 소리는 이보다 많지 않다
const SOUND_SHARE = { ui: SOUND_VOICES, war: 12, mine: 4 }; // 단추 소리가 낄 자리를 늘 남긴다
const SOUND_LEVELS = { menu: 0.12, seek: 0.12, watch: 0.32, play: 0.4, pause: 0.08, over: 0.16 };

// ── 소리의 재료 ────────────────────────────────
// 소리 하나는 겹쳐 내는 층의 목록이다. band가 있으면 잡음을 필터에 통과시킨 소리이고, 없으면 음이다.
//   at 시작(초), from·to 처음과 나중의 높이(Hz), glide 높이가 바뀌는 시간,
//   attack 커지는 시간, hold 머무는 시간, decay 사라지는 시간, gain 크기, wave 파형,
//   low 이보다 높은 소리를 깎는다, tuned 배경과 어긋나지 않게 높이를 흔들지 않는다

const soundNote = (n) => 440 * 2 ** (n / 12); // 라(A4)에서 반음 n개만큼 떨어진 음

// 실로폰: 맑은 음의 첫머리에 막대가 부딪치는 높은 소리를 얹는다
const soundChime = (n, at, gain = 0.2, decay = 0.6) => [
  { from: soundNote(n), at, gain, decay, tuned: true },
  { from: soundNote(n) * 2.76, at, gain: gain * 0.35, decay: 0.07, tuned: true },
];
// 쇠를 두드리는 소리. size가 클수록 무거운 쇠다
const soundClang = (at, gain, size = 1) => [
  { from: 1180 / size, at, wave: 'triangle', gain, decay: 0.15 },
  { from: 1730 / size, at, wave: 'triangle', gain: gain * 0.6, decay: 0.1 },
  { band: 'highpass', from: 2800, at, gain: gain * 0.7, decay: 0.03 },
];
const soundHorn = (n, at, hold, gain = 0.15) => ({
  from: soundNote(n), at, wave: 'sawtooth', low: soundNote(n) * 2.6, attack: 0.025, hold, decay: 0.22, gain, tuned: true,
});
const soundDrum = (at, gain) => ({ from: 125, to: 55, at, wave: 'triangle', glide: 0.12, decay: 0.45, gain });
// 무거운 것이 무너져 땅을 친다. long은 우르르 이어지는 시간이다
const soundCrash = (at, gain, long) => [
  { from: 120, to: 29, at, wave: 'triangle', glide: 0.4 * long, decay: long, gain },
  { band: 'lowpass', from: 1900, to: 150, at, glide: 0.7 * long, decay: long, gain: 1.15 * gain },
];

// 광부가 광맥을 한 번 칠 때 나는 충격, 마찰, 재질별 비정수 배음.
const MINE_IMPACTS = [
  [ // 돌에 부딪치는 곡괭이와 튀는 돌조각
    { band: 'bandpass', from: 3450, to: 640, glide: 0.046, attack: 0.001, decay: 0.092, gain: 0.61 },
    { from: 206, to: 88, glide: 0.055, wave: 'triangle', decay: 0.14, gain: 0.43 },
    { from: 1580, to: 1490, glide: 0.03, attack: 0.001, decay: 0.136, gain: 0.17 },
    { band: 'highpass', from: 3480, at: 0.036, attack: 0.002, decay: 0.055, gain: 0.16 },
  ],
  [ // 구리 곡괭이의 따뜻하고 긴 울림
    { band: 'bandpass', from: 2480, to: 560, glide: 0.047, attack: 0.001, decay: 0.084, gain: 0.5 },
    { from: 826, to: 802, glide: 0.018, wave: 'triangle', attack: 0.001, decay: 0.22, gain: 0.24 },
    { from: 2117, attack: 0.001, decay: 0.146, gain: 0.12 },
    { from: 173, to: 96, glide: 0.07, decay: 0.126, gain: 0.28 },
  ],
  [ // 강철 절삭날이 맞물린 뒤 짧게 긁히는 소리
    { band: 'highpass', from: 3800, attack: 0.001, decay: 0.047, gain: 0.36 },
    { from: 1822, attack: 0.001, decay: 0.119, gain: 0.17 },
    { from: 264, to: 91, glide: 0.127, wave: 'sawtooth', low: 1240, hold: 0.023, decay: 0.148, gain: 0.28 },
    { band: 'bandpass', from: 880, to: 4280, at: 0.018, attack: 0.016, glide: 0.08, decay: 0.13, gain: 0.35 },
  ],
  [ // 수정 드릴의 회전음 위에 맑은 파편이 울린다
    { band: 'bandpass', from: 4480, to: 1300, glide: 0.06, attack: 0.001, decay: 0.11, gain: 0.43 },
    { from: 163, to: 370, wave: 'sawtooth', low: 1520, glide: 0.1, attack: 0.008, hold: 0.026, decay: 0.118, gain: 0.23 },
    { from: 1397, to: 1378, glide: 0.03, attack: 0.001, decay: 0.268, gain: 0.17 },
    { from: 3679, attack: 0.002, decay: 0.159, gain: 0.072 },
  ],
];

const SOUND_FLIP = [ // rare와 legend의 첫머리
  { band: 'bandpass', from: 1500, to: 4200, glide: 0.08, attack: 0.02, decay: 0.08, gain: 0.55 },
  { band: 'bandpass', from: 2600, to: 1300, at: 0.08, decay: 0.07, gain: 0.4 },
  { from: 330, to: 494, at: 0.1, wave: 'triangle', glide: 0.04, decay: 0.14, gain: 0.3 },
];

const SOUND_CUES = {
  pick: [
    { from: 620, to: 740, wave: 'triangle', glide: 0.03, decay: 0.09, gain: 0.34 },
    { band: 'bandpass', from: 3200, decay: 0.025, gain: 0.2 },
  ],
  rare: [...SOUND_FLIP, ...soundChime(15, 0.14, 0.2), ...soundChime(19, 0.23, 0.2), ...soundChime(22, 0.32, 0.22, 0.9)],
  legend: [
    ...SOUND_FLIP,
    { from: soundNote(-21), at: 0.1, wave: 'triangle', attack: 0.35, decay: 1.4, gain: 0.26, tuned: true },
    ...[3, 7, 10, 15, 19, 22, 27].flatMap((n, k) => soundChime(n, 0.12 + k * 0.08, 0.13 + k * 0.012, 0.5 + k * 0.12)),
    { band: 'highpass', from: 7000, at: 0.35, attack: 0.35, decay: 0.9, gain: 0.05 },
  ],
  place: [
    { from: 200, to: 72, glide: 0.09, decay: 0.2, gain: 0.6 },
    { band: 'lowpass', from: 1100, to: 300, decay: 0.09, gain: 0.5 },
    { from: 260, to: 210, at: 0.09, wave: 'triangle', decay: 0.07, gain: 0.2 },
  ],
  move: [
    { band: 'bandpass', from: 500, to: 1200, attack: 0.04, decay: 0.1, gain: 0.5 },
    { from: 180, to: 85, at: 0.11, glide: 0.07, decay: 0.14, gain: 0.45 },
  ],
  mine: [
    ...soundClang(0, 0.2, 0.6),
    ...soundClang(0.17, 0.22, 0.65),
    { from: 150, to: 60, at: 0.3, glide: 0.1, decay: 0.25, gain: 0.5 },
    { band: 'lowpass', from: 900, to: 220, at: 0.3, glide: 0.3, decay: 0.38, gain: 0.55 },
  ],
  hire: [
    ...soundClang(0, 0.24, 0.58),
    { from: soundNote(19), at: 0.13, wave: 'triangle', decay: 0.07, gain: 0.18 },
    { from: soundNote(24), at: 0.2, wave: 'triangle', decay: 0.3, gain: 0.2 },
  ],
  upgrade: [
    ...soundClang(0, 0.24, 0.8), ...soundClang(0.13, 0.28, 0.7),
    { from: soundNote(-5), to: soundNote(7), at: 0.24, wave: 'triangle', glide: 0.2, decay: 0.45, gain: 0.2, tuned: true },
    ...soundChime(7, 0.4, 0.17, 0.6), ...soundChime(14, 0.47, 0.17, 0.8),
  ],
  deny: [
    { from: 165, to: 118, wave: 'square', low: 560, glide: 0.07, decay: 0.12, gain: 0.34 },
    { from: 138, to: 98, at: 0.1, wave: 'square', low: 460, glide: 0.07, decay: 0.15, gain: 0.34 },
  ],
  start: [
    soundDrum(0, 0.4), soundHorn(-2, 0, 0.05), soundDrum(0.16, 0.4), soundHorn(-2, 0.16, 0.03),
    soundDrum(0.32, 0.6), soundHorn(3, 0.32, 0.5), soundHorn(-2, 0.32, 0.5, 0.1), soundHorn(-9, 0.32, 0.5, 0.1),
  ],
  win: [
    soundDrum(0, 0.4), soundHorn(-2, 0, 0.05), soundHorn(3, 0.17, 0.05), soundHorn(7, 0.34, 0.05),
    soundDrum(0.51, 0.5), soundHorn(10, 0.51, 0.24), soundHorn(3, 0.51, 0.24, 0.1), soundHorn(7, 0.92, 0.08),
    soundDrum(1.12, 0.6), soundHorn(10, 1.12, 0.95), soundHorn(7, 1.12, 0.95, 0.1), soundHorn(-9, 1.12, 0.95, 0.1),
    ...[15, 19, 22, 27].flatMap((n, k) => soundChime(n, 1.2 + k * 0.11, 0.1, 0.9)),
  ],
  lose: [
    soundHorn(0, 0, 0.3, 0.13), soundHorn(-2, 0.48, 0.3, 0.13), soundHorn(-4, 0.96, 0.3, 0.13),
    soundDrum(1.46, 0.45), soundHorn(-5, 1.46, 0.8, 0.14), soundHorn(-17, 1.46, 0.8, 0.14),
    { from: soundNote(-29), at: 1.46, wave: 'triangle', attack: 0.1, hold: 0.5, decay: 0.6, gain: 0.3, tuned: true },
  ],
};
// 단추 소리끼리 비슷한 크기로 들리게 곱한다. dev/sound.html에서 잰 값으로 정했다.
const SOUND_TRIM = {
  pick: 1.55, rare: 0.8, legend: 0.75, place: 0.85, move: 1.1,
  mine: 1.2, hire: 1.35, upgrade: 0.85, deny: 1.25, start: 0.95, win: 0.88, lose: 1,
};

// 싸움 소리. every 다시 내기까지의 간격(초), full 이만큼 모이면 가장 크게 낸다. 자리가 모자라면 위에 적힌 것부터 낸다.
const SOUND_HITS = Object.entries({
  rival: { every: 0.6, full: 1, layers: [...soundClang(0, 0.07), ...soundChime(10, 0.14, 0.06, 0.8)] }, // 상대가 골드 상자를 열었다
  fall: { every: 3, full: 1, layers: [ // 판이 끝나고 진 쪽의 탑이 터지다가 쓰러진다. 때는 장면(scene.js의 TIP_AT)에 맞춘다
    ...[0, 0.26, 0.52].flatMap((at) => soundCrash(at, 0.85, 0.35)), ...soundCrash(1.24, 1.8, 1.4),
  ] },
  bomb: { every: 0.5, full: 1, layers: [ // 폭탄이 전장을 휩쓴다
    ...soundCrash(0, 1.5, 1.1), ...soundCrash(0.22, 0.9, 0.9), ...soundCrash(0.45, 0.7, 0.8),
  ] },
  breach: { every: 0.3, full: 1, layers: [...soundCrash(0, 0.8, 0.6), ...soundCrash(0.42, 0.9, 0.9)] }, // 성벽 한 토막이 무너진다
  alarm: { every: 1.1, full: 10, layers: [...soundChime(2, 0, 0.22, 0.5), ...soundChime(2, 0.17, 0.19, 0.7)] }, // 내 탑이 맞으면 종이 울린다
  chest: { every: 0.4, full: 1, layers: [ // 우리가 골드 상자를 열었다
    ...soundClang(0, 0.14, 0.58), ...soundChime(12, 0.08, 0.13, 0.4), ...soundChime(19, 0.16, 0.13, 0.5), ...soundChime(24, 0.24, 0.14, 0.8),
  ] },
  home: { every: 0.2, full: 10, layers: [ // 내 성벽이나 탑이 맞는다. 가장 낮고 무겁다
    { from: 90, to: 38, wave: 'triangle', glide: 0.15, decay: 0.42, gain: 0.85 },
    { band: 'lowpass', from: 950, to: 170, glide: 0.2, decay: 0.3, gain: 1 },
  ] },
  gate: { every: 0.2, full: 10, layers: [ // 상대의 성벽이나 탑이 맞는다
    { from: 175, to: 82, glide: 0.08, decay: 0.18, gain: 0.6 },
    { band: 'bandpass', from: 1400, to: 560, decay: 0.12, gain: 0.7 },
  ] },
  blast: { every: 0.15, full: 15, layers: [ // 포탄, 불, 저주가 터진다
    { from: 112, to: 38, glide: 0.18, decay: 0.34, gain: 0.55 },
    { band: 'lowpass', from: 1200, to: 190, glide: 0.22, decay: 0.3, gain: 0.5 },
  ] },
  slam: { every: 0.17, full: 15, layers: [ // 크게 휘두른 근접 공격
    { from: 135, to: 56, decay: 0.17, gain: 0.38 },
    { band: 'lowpass', from: 850, to: 300, decay: 0.1, gain: 0.32 },
  ] },
  shell: { every: 0.17, full: 15, layers: [
    { from: 155, to: 55, glide: 0.1, decay: 0.2, gain: 0.4 },
    { band: 'lowpass', from: 1500, to: 380, decay: 0.12, gain: 0.35 },
  ] },
  die: { every: 0.12, full: 12, layers: [
    { from: 250, to: 92, decay: 0.12, gain: 0.32 },
    { band: 'bandpass', from: 760, to: 320, decay: 0.1, gain: 0.38 },
  ] },
  clash: { every: 0.09, full: 40, layers: [ // 근접 공격이 부딪친다
    { band: 'bandpass', from: 3600, to: 2600, decay: 0.05, gain: 0.3 },
    { band: 'bandpass', from: 850, decay: 0.05, gain: 0.3 },
    { from: 1350, to: 1080, wave: 'triangle', decay: 0.06, gain: 0.07 },
  ] },
  rise: { every: 0.3, full: 6, layers: [ // 해골병이 일어난다
    { from: 330, to: 620, glide: 0.24, attack: 0.05, decay: 0.3, gain: 0.09 },
    { from: 495, to: 930, at: 0.05, glide: 0.24, attack: 0.05, decay: 0.3, gain: 0.05 },
  ] },
  heal: { every: 0.6, full: 8, layers: [ // 둘레의 아군을 치료한다
    { from: 660, to: 880, glide: 0.12, attack: 0.05, decay: 0.4, gain: 0.05 },
    { from: 990, to: 1320, at: 0.07, glide: 0.12, attack: 0.05, decay: 0.34, gain: 0.03 },
  ] },
  orb: { every: 0.16, full: 20, layers: [
    { from: 540, to: 300, glide: 0.16, decay: 0.2, gain: 0.13 },
    { band: 'bandpass', from: 1200, to: 500, glide: 0.14, attack: 0.02, decay: 0.16, gain: 0.14 },
  ] },
  flame: { every: 0.22, full: 25, layers: [
    { band: 'bandpass', from: 480, to: 1300, glide: 0.2, attack: 0.06, decay: 0.26, gain: 0.34 },
  ] },
  beam: { every: 0.18, full: 20, layers: [
    { from: 1300, to: 320, wave: 'sawtooth', low: 2600, glide: 0.1, decay: 0.13, gain: 0.08 },
    { band: 'highpass', from: 4200, decay: 0.07, gain: 0.1 },
  ] },
  bolt: { every: 0.12, full: 25, layers: [
    { band: 'bandpass', from: 2200, to: 900, decay: 0.055, gain: 0.26 },
    { from: 420, to: 180, wave: 'square', low: 1300, decay: 0.06, gain: 0.09 },
  ] },
  arrow: { every: 0.11, full: 25, layers: [{ band: 'highpass', from: 2400, to: 5200, attack: 0.012, decay: 0.08, gain: 0.14 }] },
});

export class Sound {
  #context = null;
  #clock = null; // 지금 시각(초)을 돌려주는 함수
  #master = null;
  #buses = {};
  #noise = null;
  #foley = new Map();
  #voices = []; // 나고 있거나 곧 날 소리
  #heard = {}; // 싸움 소리의 종류마다 모은 개수와 들릴 자리
  #attacks = new Map();
  #pending = [];
  #heat = 0; // 1초에 오가는 공격의 수
  #mode = '';
  #muted = false;
  #mineReady = 0;
  #me = 0;
  #over = false; // 판이 끝났는지

  constructor() {
    for (const [kind] of SOUND_HITS) this.#heard[kind] = { count: 0, x: 0, next: 0 };
    try {
      this.#muted = localStorage.getItem(SOUND_KEY) === '1';
    } catch { /* 저장소를 쓸 수 없으면 늘 켠 채로 시작한다 */ }
  }

  get muted() {
    return this.#muted;
  }

  set muted(value) {
    this.#muted = Boolean(value);
    this.#master?.gain.setTargetAtTime(this.#muted ? 0 : 1, this.#clock(), 0.02);
    try {
      localStorage.setItem(SOUND_KEY, this.#muted ? '1' : '0');
    } catch { /* 기억하지 못해도 지금은 적용된다 */ }
  }

  // 브라우저는 사용자가 무언가를 누른 뒤에야 소리를 허락한다
  unlock() {
    try {
      if (!this.#context) {
        this.open(new AudioContext({ latencyHint: 'interactive' }));
        document.addEventListener('visibilitychange', () => this.#wake());
      }
      this.#wake();
    } catch { /* 소리를 낼 수 없는 환경이면 조용히 둔다 */ }
  }

  // 창이 가려지면 쉬고, 다시 보이면 이어 간다
  #wake() {
    const change = document.hidden ? this.#context.suspend() : this.#context.resume();
    change.catch(() => {});
  }

  // 소리가 지나갈 길을 만든다. 시험할 때는 화면 없이 그리는 context와 가짜 시계를 넣는다.
  open(context, clock = () => context.currentTime) {
    const level = (value, ...targets) => {
      const node = context.createGain();
      node.gain.value = value;
      for (const target of targets) node.connect(target);
      return node;
    };

    // 큰 소리를 누르고, 그래도 넘치면 끝을 둥글게 깎아서 1을 넘지 않게 한다
    const ceiling = context.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = i / 1024 - 1;
      const over = Math.abs(x) - 0.7;
      return over <= 0 ? x : Math.sign(x) * (0.7 + 0.25 * Math.tanh(over / 0.25));
    });
    ceiling.connect(context.destination);
    const press = context.createDynamicsCompressor();
    press.threshold.value = -16;
    press.knee.value = 12;
    press.ratio.value = 8;
    press.attack.value = 1; // 켜진 직후에는 압축기가 소리를 크게 누른다. 첫 단추 소리가 묻히지 않게 잠깐 늦춘다
    press.attack.setValueAtTime(0.003, context.currentTime + 0.05);
    press.release.value = 0.2;
    press.connect(ceiling);
    const master = level(this.#muted ? 0 : 1, press);

    // 나무로 된 작은 방의 울림. 높은 소리를 깎아서 부드럽다
    const { sampleRate } = context;
    const size = Math.round(sampleRate * 0.9);
    const echo = context.createBuffer(2, size, sampleRate);
    for (let side = 0; side < 2; side++) {
      const data = echo.getChannelData(side);
      let soft = 0;
      for (let i = 0; i < size; i++) {
        soft += (Math.random() * 2 - 1 - soft) * 0.3;
        data[i] = soft * (1 - i / size) ** 4;
      }
    }
    const room = context.createConvolver();
    room.buffer = echo;
    room.connect(master);

    // 24 kHz 모노 PCM16을 이 컨텍스트에서 한 번만 풀어 둔다.
    this.#foley.clear();
    for (const [model, { data }] of Object.entries(FOLEY)) {
      const bytes = atob(data);
      const buffer = context.createBuffer(1, bytes.length / 2, 24000);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const word = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
        samples[i] = (word >= 32768 ? word - 65536 : word) / 32768;
      }
      this.#foley.set(model, buffer);
    }

    this.#noise = context.createBuffer(1, sampleRate, sampleRate);
    const hiss = this.#noise.getChannelData(0);
    for (let i = 0; i < hiss.length; i++) hiss[i] = Math.random() * 2 - 1;

    this.#buses = {
      ui: level(0.62, master, level(0.22, room)),
      war: level(0, master, level(0.12, room)),
      mine: level(0.46, master, level(0.14, room)),
    };
    this.#master = master;
    this.#clock = clock;
    this.#context = context;
  }

  // 멈춘 context에 만든 소리는 깨어날 때 한꺼번에 나므로, 들을 수 없을 때는 만들지 않는다
  get #awake() {
    return this.#context !== null && !this.#muted && !document.hidden;
  }

  // later초 뒤에 나고 있을 소리의 수
  voicesAt(later = 0) {
    const time = this.#clock() + later;
    return this.#voices.filter((voice) => voice.from <= time && time < voice.till).length;
  }

  // 싸움의 크기 0~1. 200명쯤이 맞붙으면 0.5, 1,000명쯤이면 0.9다
  get heat() {
    return Math.sqrt(Math.min(1, this.#heat / 130));
  }

  // 같은 순간에 여러 광부가 내려쳐도 한 번만 울린다.
  mineStrike(level, volume = 1, pan = 0) {
    const layers = MINE_IMPACTS[level];
    if (!layers || !this.#awake || !(volume > 0)) return;
    const now = this.#clock();
    if (now < this.#mineReady) return;
    this.#mineReady = now + 0.14;
    const bend = 0.95 + Math.random() * 0.1;
    const gain = Math.min(1, volume);
    for (const layer of layers) this.#sing('mine', layer, { gain, bend, pan });
  }

  play(name) {
    const layers = SOUND_CUES[name];
    if (!layers || !this.#awake) return;
    const bend = 0.96 + Math.random() * 0.08; // 연달아 눌러도 똑같이 들리지 않게 한다
    for (const layer of layers) this.#sing('ui', layer, { bend, gain: SOUND_TRIM[name] });
  }

  #hear(kind, x) {
    const heard = this.#heard[kind];
    heard.count++;
    if (Math.random() * heard.count < 1) heard.x = x; // 모은 것 가운데 아무 하나의 자리에서 들린다
  }

  // 미리 듣기 전용 컨텍스트에서만 호출한다. 저장된 게임 음소거 설정은 건드리지 않는다.
  previewAttack(model) {
    this.#master.gain.value = 1;
    this.#buses.war.gain.value = 0.55;
    this.#weapon(model, 0, 1, 1, 0);
  }

  #weapon(model, at, bend, gain, pan) {
    const buffer = this.#foley.get(model);
    if (!buffer) {
      for (const layer of UNIT_ATTACKS[model]) this.#sing('war', layer, { at, bend, gain, pan });
      return;
    }

    // 원거리와 미리 듣기는 처음부터 재생한다. 근접은 준비음 길이를 빼 타격점을 맞춘다.
    const now = this.#clock();
    const lead = at > 0 ? FOLEY[model].peak : 0;
    const start = now + Math.max(0, at - lead / bend);
    const offset = Math.max(0, lead - at * bend);
    const till = start + (buffer.duration - offset) / bend;
    if (!this.#reserve('war', now, start, till)) return;
    const source = this.#context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = bend;
    const amp = this.#context.createGain();
    if (offset > 0) {
      // 빠른 배속에서 준비음을 건너뛰면 절단 지점의 잡음을 없앤다.
      amp.gain.setValueAtTime(0, start);
      amp.gain.linearRampToValueAtTime(gain, start + Math.min(at, 0.002));
    } else amp.gain.value = gain;
    source.connect(amp);
    this.#route(amp, 'war', pan);
    source.start(start, offset);
  }

  #hearAttack(unit, x, delay = 0) {
    const model = unit.model;
    if (!UNIT_ATTACKS[model] && !this.#foley.has(model)) {
      this.#hear(unit.shot ?? 'clash', x); // 탑과 성벽의 쇠뇌
      return;
    }
    let group = this.#attacks.get(model);
    if (!group) {
      group = { model, count: 0, next: 0, x: 0, delay: 0 };
      this.#attacks.set(model, group);
    }
    if (!group.count) this.#pending.push(group);
    if (Math.random() * ++group.count < 1) {
      group.x = x;
      group.delay = delay;
    }
  }

  #playAttacks(now, speed, me, slide, slow) {
    if (!this.#pending.length) return;
    // 한 틱에 여러 종류가 발사되면 최근 덜 들린 종류부터 처리한다. 밀린 소리를 나중에 내지 않는다.
    this.#pending.sort((a, b) => a.next - b.next);
    for (const group of this.#pending) {
      const { model, count, x, delay } = group;
      group.count = 0;
      if (now < group.next) continue;
      const pan = Math.max(-0.9, Math.min(0.9, 0.9 * ((me ? -x : x) - slide) / BASE_HALF));
      const gain = Math.min(1, 0.56 + 0.11 * Math.log2(count)) * (1 - Math.abs(pan) * 0.24);
      const bend = 0.95 + Math.random() * 0.1;
      const at = delay / (TICK_RATE * Math.max(0.25, speed));
      this.#weapon(model, at, bend, gain, pan);
      group.next = now + (model === 'zombie' ? 0.19 : 0.11) * slow;
    }
    this.#pending.length = 0;
  }

  absorb(match) {
    if (!this.#awake) return;
    const { battle, tick } = match;
    const soundAt = owner => match.sides.length === 3 ? TRI_BASES[owner].x : (owner * 2 - 1) * WALL;
    for (const event of battle.events ?? []) {
      if (event.kind === 'die') this.#hear('die', event.x);
      else if (event.kind === 'burst') this.#hear(UNITS[event.type].shot ? 'blast' : 'slam', event.x);
      else if (event.kind === 'rise') this.#hear('rise', event.x);
      else if (event.kind === 'heal') this.#hear('heal', event.x);
      else if (event.kind === 'wall' || event.kind === 'tower') {
        const mine = event.side === this.#me;
        this.#hear(mine ? 'home' : 'gate', event.x);
        if (mine && event.kind === 'tower') this.#hear('alarm', event.x);
      } else if (event.kind === 'bomb') this.#hear('bomb', soundAt(event.side));
      else if (event.kind === 'chest') this.#hear(event.side === this.#me ? 'chest' : 'rival', event.x);
      else if (event.kind === 'breach') this.#hear('breach', soundAt(event.side));
    }
    const { shots, id, type, x, struckAt } = battle;
    // 새로 쏜 것은 늘 목록의 끝에 있다
    for (let k = shots.length - 1; k >= 0 && shots[k].born === tick; k--) this.#hearAttack(UNITS[shots[k].type], shots[k].x0);
    let strikes = 0;
    for (let i = 0; i < battle.top; i++) {
      if (struckAt[i] !== tick || !id[i]) continue;
      strikes++;
      const unit = UNITS[type[i]];
      if (!unit.shot) {
        const cold = Math.min(1, Math.max(0, ((battle.coldUntil?.[i] ?? tick) - tick) / 6));
        this.#hearAttack(unit, x[i], contactTicks(unit) / (1 - (1 - CHILL_SPEED) * cold));
      }
    }
    this.#heat += (strikes * TICK_RATE - this.#heat) * 0.06;
  }

  // me는 내 진영이다. 1이면 화면처럼 좌우를 바꿔서 내 기지가 왼쪽에서 들린다. slide는 화면의 가운데에 온 전장의 x다
  update({ match, mode, speed = 1, me = 0, slide = 0 }) {
    this.#me = match.triangle ? match.player : me;
    if (!this.#awake) return;
    const now = this.#clock();
    if (mode !== this.#mode) {
      this.#mode = mode;
      const war = SOUND_LEVELS[mode] ?? SOUND_LEVELS.play;
      this.#buses.war.gain.setTargetAtTime(war, now, 0.25);
    }

    const over = match.winner >= 0;
    if (over && !this.#over) this.#hear('fall', (1 - 2 * match.winner) * TOWER_X);
    this.#over = over;

    const slow = 1 + (speed - 1) * 0.4; // 배속에서는 같은 시간에 더 많은 일이 일어나므로 소리 사이를 벌린다
    this.#playAttacks(now, speed, me, slide, slow);
    for (const [kind, { every, full, layers }] of SOUND_HITS) {
      const heard = this.#heard[kind];
      if (!heard.count || now < heard.next) continue;
      const gain = 0.3 + 0.7 * Math.min(1, Math.log2(1 + heard.count) / Math.log2(1 + full * slow));
      const pan = Math.max(-0.9, Math.min(0.9, (0.9 * ((me === 1 ? -heard.x : heard.x) - slide)) / BASE_HALF));
      const at = Math.random() * 0.03;
      const bend = 0.92 + Math.random() * 0.16;
      for (const layer of layers) this.#sing('war', layer, { at, bend, gain, pan });
      heard.count = 0;
      heard.next = now + every * slow * (0.8 + Math.random() * 0.5);
    }
  }

  // 층 하나를 낸다. 자리가 없으면 내지 않는다.
  #sing(group, layer, { at: late = 0, bend = 1, gain: loud = 1, pan = 0 } = {}) {
    const {
      at = 0, band, from, to = from, glide = 0.08, attack = 0.004, hold = 0, decay = 0.1, gain = 0.2, wave = 'sine', low = 0, tuned,
    } = layer;
    const context = this.#context;
    const now = this.#clock();
    const start = now + late + at;
    const fade = start + attack + hold;
    const till = fade + decay;
    if (!this.#reserve(group, now, start, till)) return;

    const pitch = tuned ? 1 : bend;
    const slide = (param) => {
      param.setValueAtTime(from * pitch, start);
      if (to !== from) param.exponentialRampToValueAtTime(to * pitch, start + glide);
    };
    const filter = band || low ? context.createBiquadFilter() : null;
    let source;
    if (band) {
      source = context.createBufferSource();
      source.buffer = this.#noise;
      source.loop = true;
      filter.type = band;
      filter.Q.value = band === 'bandpass' ? 1.1 : 0.7;
      slide(filter.frequency);
    } else {
      source = context.createOscillator();
      source.type = wave;
      slide(source.frequency);
      if (filter) filter.frequency.value = low;
    }

    const amp = context.createGain();
    amp.gain.setValueAtTime(0, start);
    amp.gain.linearRampToValueAtTime(gain * loud, start + attack);
    if (hold) amp.gain.setValueAtTime(gain * loud, fade);
    amp.gain.exponentialRampToValueAtTime(0.0001, till);

    const signal = filter ? source.connect(filter) : source;
    signal.connect(amp);
    this.#route(amp, group, pan);
    if (band) source.start(start, Math.random());
    else source.start(start);
    source.stop(till);
  }

  #route(end, group, pan) {
    if (Math.abs(pan) > 0.02) {
      const panner = this.#context.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      end = end.connect(panner);
    }
    end.connect(this.#buses[group]);
  }

  // from부터 till까지 겹치는 소리를 세어 자리가 있으면 맡아 둔다
  #reserve(group, now, from, till) {
    let kept = 0;
    let all = 0;
    let same = 0;
    for (const voice of this.#voices) {
      if (voice.till <= now) continue;
      this.#voices[kept++] = voice;
      if (voice.till <= from || till <= voice.from) continue;
      all++;
      if (voice.group === group) same++;
    }
    this.#voices.length = kept;
    if (all >= SOUND_VOICES || same >= SOUND_SHARE[group]) return false;
    this.#voices.push({ group, from, till });
    return true;
  }
}
