import { CLASSIC_ATTACKS } from './attacks-classic.js';
import { TECH_ATTACKS } from './attacks-tech.js';
import { WILD_ATTACKS } from './attacks-wild.js';

export const UNIT_ATTACKS = {
  undeadInterceptor: [
    { from: 1040, to: 240, wave: 'triangle', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 3000, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  undeadWing: [
    { from: 490, to: 95, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 3000, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  machineInterceptor: [
    { from: 1092, to: 262, wave: 'sine', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 3211, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  machineWing: [
    { from: 517, to: 104, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 3211, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  kingdomInterceptor: [
    { from: 1144, to: 284, wave: 'triangle', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 3422, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  kingdomWing: [
    { from: 544, to: 113, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 3422, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  plantInterceptor: [
    { from: 1196, to: 306, wave: 'triangle', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 3633, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  plantWing: [
    { from: 571, to: 122, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 3633, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  monsterInterceptor: [
    { from: 1248, to: 328, wave: 'triangle', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 3844, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  monsterWing: [
    { from: 598, to: 131, wave: 'sine', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 3844, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  alienInterceptor: [
    { from: 1300, to: 350, wave: 'sine', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 4055, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  alienWing: [
    { from: 625, to: 140, wave: 'sine', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 4055, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  deepInterceptor: [
    { from: 1352, to: 372, wave: 'triangle', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 4266, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  deepWing: [
    { from: 652, to: 149, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 4266, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  dragonInterceptor: [
    { from: 1404, to: 394, wave: 'sine', attack: 0.004, glide: 0.074, decay: 0.1, gain: 0.20 },
    { band: 'bandpass', from: 4477, to: 890, attack: 0.004, glide: 0.09, decay: 0.095, gain: 0.36 },
  ],
  dragonWing: [
    { from: 679, to: 158, wave: 'triangle', attack: 0.004, glide: 0.13, decay: 0.17, gain: 0.20 },
    { band: 'bandpass', from: 4477, to: 275, attack: 0.004, glide: 0.09, decay: 0.19, gain: 0.36 },
  ],
  ...CLASSIC_ATTACKS, ...TECH_ATTACKS, ...WILD_ATTACKS,
  // 좀비가 턱을 닫고 살점을 당긴다. 이가 맞부딪치는 소리, 낮은 턱 울림, 두 번의 젖은 마찰음.
  zombie: [
    { band: 'bandpass', from: 3950, to: 1120, attack: 0.001, glide: 0.024, hold: 0.006, decay: 0.054, gain: 0.32 },
    { band: 'lowpass', from: 1480, to: 245, at: 0.006, attack: 0.002, glide: 0.091, hold: 0.012, decay: 0.152, gain: 0.61 },
    { from: 238, to: 72, wave: 'triangle', at: 0.008, glide: 0.055, decay: 0.104, gain: 0.16 },
    { band: 'bandpass', from: 870, to: 3240, at: 0.046, attack: 0.012, glide: 0.032, decay: 0.068, gain: 0.26 },
    { band: 'bandpass', from: 1920, to: 475, at: 0.102, attack: 0.004, glide: 0.078, hold: 0.013, decay: 0.138, gain: 0.33 },
  ],
};
