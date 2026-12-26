// 광산은 +z 쪽이 출입구다. 보관소의 가운데는 금괴를 쌓을 공간으로 남긴다.
const CRYPT_IVORY = 0xf7e9c9;
const CRYPT_SHADE = 0xc5aa94;
const CRYPT_DARK = 0x24182f;
const CRYPT_STONE = 0x63587c;
const CRYPT_PURPLE = 0x763bb4;
const CRYPT_FIRE = 0x70ffac;
const ROYAL_BLOCK = 0xe8d5aa;
const ROYAL_SLATE = 0x314c7d;
const ROYAL_ROOF = 0xc63936;
const VAULT_GOLD = 0xffc338;

function classicShaft(s, dark, trim) {
  s.box(0, 0.2, 0.82, 1.24, 1.04, 0.82, dark);
  for (const d of [-1, 1]) {
    s.box(d * 0.26, 0.22, 1.62, 0.12, 0.1, 0.88, trim);
    s.prism(6, d * 1.14, 0.2, 1.2, 0.66, 0.56, 0.62, VAULT_GOLD, { top: 0.52 });
    s.prism(6, d * 0.84, 0.2, 1.51, 0.41, 0.31, 0.46, 0xffdf67, { top: 0.68 });
  }
}

function classicTreasure(s) {
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 5 - k; i++) {
      s.box((i - 2 + k / 2) * 0.9, 0.06 + k * 0.48, 1.88, 0.86, 0.48, 1.58,
        (i + k) % 2 ? 0xffdd52 : VAULT_GOLD, { top: 0.78 });
    }
  }
}

function cryptBrazier(s, x, y, z, scale) {
  s.prism(6, x, y, z, 0.48 * scale, 0.22 * scale, 0.48 * scale, CRYPT_DARK, { top: 1.55 });
  s.prism(6, x, y + 0.21 * scale, z, 0.59 * scale, 0.6 * scale, 0.56 * scale, CRYPT_FIRE,
    { top: 0, glow: true, turn: [-14, 0, 0] });
  s.prism(5, x, y + 0.21 * scale, z + 0.1 * scale, 0.36 * scale, 0.39 * scale, 0.35 * scale, 0xe4ffb5,
    { top: 0, glow: true, turn: [16, 0, 0] });
}

export function mineBone(s) {
  s.prism(8, 0, 0, 0, 4.3, 0.22, 4.3, 0xd5cce3, { team: 0.85 });
  s.prism(8, 0, 0.21, -0.36, 3.68, 1.42, 2.92, CRYPT_STONE, { top: 0.84 });
  s.prism(8, 0, 1.61, -0.37, 3.12, 1.02, 2.48, CRYPT_PURPLE, { top: 0.43 });
  classicShaft(s, CRYPT_DARK, CRYPT_SHADE);
  // 턱 아래로 갱도가 열리고 두개골의 양쪽 관자놀이에서 불꽃이 오른다.
  s.prism(8, 0, 1.17, 0.36, 2.48, 0.91, 1.96, CRYPT_IVORY, { top: 0.98 });
  s.prism(8, 0, 2.07, 0.36, 2.43, 0.52, 1.92, CRYPT_IVORY, { top: 0.58 });
  for (const d of [-1, 1]) {
    s.box(d * 0.77, 0.22, 0.88, 0.37, 1.03, 0.88, CRYPT_SHADE, { top: 1.32 });
    s.box(d * 0.76, 0.95, 1.23, 0.52, 0.51, 0.42, CRYPT_IVORY, { top: 1.14 });
    s.box(d * 0.43, 1.55, 1.31, 0.6, 0.49, 0.18, CRYPT_DARK, { turn: [-7, 0, d * 12] });
    s.box(d * 0.46, 1.66, 1.395, 0.27, 0.24, 0.09, CRYPT_FIRE, { glow: true });
    s.prism(6, d * 1.56, 0.22, 0.29, 0.68, 1.32, 0.7, CRYPT_PURPLE, { top: 0.78 });
    cryptBrazier(s, d * 1.56, 1.53, 0.29, 1.08);
    s.box(d * 0.22, 2.46, 0.25, 0.19, 0.16, 0.63, CRYPT_SHADE, { turn: [0, d * 21, 0] });
  }
  s.prism(4, 0, 1.34, 1.35, 0.32, 0.36, 0.17, CRYPT_DARK, { top: 0 });
  for (const x of [-0.42, -0.14, 0.14, 0.42]) s.box(x, 1.01, 1.26, 0.23, 0.27, 0.32, CRYPT_IVORY);
}

export function depotBone(s) {
  s.box(0, 0, -1.9, 5.32, 2.86, 0.82, CRYPT_DARK);
  for (const x of [-2.82, 2.82]) {
    for (const z of [-1.97, 1.97]) {
      s.prism(8, x, 0, z, 1.13, 0.48, 1.13, CRYPT_STONE);
      s.prism(8, x, 0.46, z, 0.78, 2.17, 0.78, CRYPT_PURPLE, { top: 0.75 });
      s.prism(8, x, 2.37, z, 0.72, 0.54, 0.72, CRYPT_SHADE, { top: 1.53 });
      s.prism(8, x, 0.55, z, 0.91, 0.23, 0.91, 0xe2d6fa, { team: 1 });
    }
    cryptBrazier(s, x, 3.07, 1.87, 1.66);
  }
  s.box(0, 2.77, 0, 7.08, 0.33, 5.58, CRYPT_DARK);
  s.prism(8, 0, 3.08, 0, 6.12, 0.8, 5.16, CRYPT_PURPLE, { top: 0.74 });
  s.prism(8, 0, 3.85, 0, 4.64, 0.31, 3.86, CRYPT_STONE, { top: 0.86 });
  // 납골당 지붕에 멀리서도 보이는 해골 문장.
  s.prism(8, 0, 4.13, -0.28, 2.77, 0.29, 2.11, CRYPT_IVORY);
  s.box(0, 4.13, 0.96, 1.42, 0.28, 0.74, CRYPT_IVORY);
  for (const d of [-1, 1]) {
    s.box(d * 0.54, 4.41, -0.25, 0.63, 0.09, 0.68, CRYPT_DARK, { turn: [0, d * 14, 0] });
    s.box(d * 0.54, 4.49, -0.25, 0.26, 0.06, 0.3, CRYPT_FIRE, { glow: true });
    s.box(d * 0.22, 4.4, 1.17, 0.11, 0.08, 0.38, CRYPT_STONE);
  }
  s.box(0, 4.42, 0.41, 0.23, 0.08, 0.24, CRYPT_DARK);
  classicTreasure(s);
}

function royalCrown(s, y, z, scale) {
  s.box(0, y, z, 1.48 * scale, 0.28 * scale, 0.42 * scale, VAULT_GOLD);
  for (const d of [-1, 0, 1]) {
    s.prism(4, d * 0.47 * scale, y + 0.24 * scale, z, 0.49 * scale,
      (d ? 0.43 : 0.66) * scale, 0.43 * scale, 0xffdf63, { top: 0.05, turn: [0, 0, -d * 27] });
    s.box(d * 0.47 * scale, y + 0.05 * scale, z + 0.22 * scale, 0.17 * scale, 0.17 * scale,
      0.06 * scale, d ? 0x167fcc : ROYAL_ROOF);
  }
}

export function mineKing(s) {
  s.prism(8, 0, 0, 0, 4.3, 0.22, 4.3, 0xf2e2c3, { team: 0.84 });
  s.prism(8, 0, 0.21, -0.38, 3.39, 1.13, 2.78, 0xb59b7c, { top: 0.79 });
  s.box(0, 1.19, -0.16, 2.17, 0.43, 2.63, ROYAL_BLOCK);
  s.box(0, 1.58, -0.16, 2.32, 0.19, 2.73, ROYAL_SLATE);
  s.box(0, 1.75, -0.34, 1.74, 0.59, 1.95, ROYAL_ROOF, { top: 0.51 });
  classicShaft(s, 0x251c2a, 0x998267);
  for (const d of [-1, 1]) {
    const x = d * 1.32;
    s.box(d * 0.75, 0.2, 0.91, 0.32, 1.1, 0.84, ROYAL_BLOCK);
    s.prism(8, x, 0.2, 0.17, 1.19, 1.58, 1.23, ROYAL_BLOCK);
    s.prism(8, x, 1.54, 0.17, 1.33, 0.23, 1.31, VAULT_GOLD);
    s.prism(8, x, 1.75, 0.17, 1.39, 0.84, 1.39, ROYAL_ROOF, { top: 0.16 });
    s.prism(6, x, 2.55, 0.17, 0.23, 0.18, 0.22, VAULT_GOLD);
    s.box(x, 0.87, 0.79, 0.27, 0.45, 0.08, ROYAL_SLATE);
    s.box(x + d * 0.59, 0.76, 0.17, 0.08, 0.63, 0.39, 0xffefe2, { team: 1 });
  }
  s.box(0, 1.19, 1.19, 1.96, 0.34, 0.46, ROYAL_BLOCK);
  royalCrown(s, 1.51, 1.09, 1.06);
}

export function depotKing(s) {
  s.box(0, 0, -2.07, 5.63, 2.84, 0.78, ROYAL_SLATE);
  for (const x of [-2.8, 2.8]) for (const z of [-1.98, 1.98]) {
    s.box(x, 0, z, 1.04, 2.93, 1.04, ROYAL_BLOCK);
    s.box(x, 0, z, 1.22, 0.43, 1.22, ROYAL_SLATE);
    s.box(x, 2.3, z, 1.21, 0.46, 1.21, VAULT_GOLD);
    s.box(x, 1.06, z + 0.53, 0.66, 1.3, 0.09, 0xffefcf, { team: 1 });
    s.box(x, 1.31, z + 0.59, 0.22, 0.67, 0.06, VAULT_GOLD);
  }
  s.box(0, 2.75, 0, 7.08, 0.35, 5.58, ROYAL_SLATE);
  s.box(0, 3.08, -0.16, 6.56, 1.14, 4.68, ROYAL_ROOF, { top: 0.56 });
  s.box(0, 4.2, -0.16, 3.75, 0.22, 2.74, VAULT_GOLD);
  s.box(0, 4.39, -0.16, 3.35, 0.14, 2.34, ROYAL_SLATE);
  for (const d of [-1, 1]) {
    for (const x of [-2.88, -1.87, 1.87, 2.88]) s.box(x, 3.08, d * 2.4, 0.67, 0.61, 0.72, ROYAL_BLOCK);
    s.box(d * 3.07, 3.08, 0, 0.77, 0.55, 0.86, ROYAL_BLOCK);
  }
  royalCrown(s, 3.09, 2.36, 1.65);
  classicTreasure(s);
}
