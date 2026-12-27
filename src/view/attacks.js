import { CLASSIC_ATTACKS } from './attacks-classic.js';
import { TECH_ATTACKS } from './attacks-tech.js';
import { WILD_ATTACKS } from './attacks-wild.js';

export const UNIT_ATTACKS = {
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
