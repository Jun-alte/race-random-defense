import { reefCoral, reefShell, forgeWing, forgeEgg } from './reef-forge.js';
// 성벽과 탑의 모델. 종족마다 모양이 다르고, 부서진 정도(worn)마다 따로 만든다.
//   wall-종족-worn  길 하나에 서는 성벽 한 토막. x가 길의 너비 방향이고 앞(+z)이 적 쪽이다
//   post-종족       성벽의 양 끝을 마무리하는 망루의 절반. z = 0에서 +z로 뻗는다
//   ruin-종족       토막이 무너지고 남은 잔해. 유닛이 밟고 지나가므로 납작하다
//   tower-종족-worn 지켜야 할 탑. worn이 3이면 무너지고 남은 밑동이다
// worn 0은 온전하고, 1은 여기저기 깨졌고, 2는 무너지기 직전이다.
// 카메라가 앞쪽 위에서 내려다보므로 윗면이 가장 잘 보인다. 그래서 진영 색은 지붕처럼 위를 보는 곳에 넓게 입힌다.

import { LANE_WIDTH } from '../rules/data.js';
import { machineGear } from './models-machine.js';
import { GROVE_PUFF } from './models-grove.js';
import { boneSkull } from './models-undead.js';
import { SPIN, STILL, Shape, seededRandom } from './shape.js';

export const FORT_BACK = 0.5; // 성벽은 규칙의 자리보다 이만큼 뒤에 선다. 그래야 앞에서 막힌 적이 벽에 파묻히지 않는다
const SLAB = 1.05; // 망루 사이를 잇는 다리 한 칸의 길이. 여섯 칸이 문 위를 지난다

// 종족의 색. bright 성벽의 총안, stone·deep 돌의 밝은 색과 짙은 색, dark 벽 속과 테두리, dye 진영 색을 입힐 바탕,
// trim·shade 장식, glow·hot 빛, door 문짝
const FORT_COLORS = {
  deep: {
    bright: 0xd2fff7, stone: 0x41a5a4, deep: 0x276274, dark: 0x233352, dye: 0xecfffa, trim: 0x6fffe4, shade: 0x683ca4,
    gold: 0xffb29f, glow: 0xe9afff, hot: 0xffedff, door: 0x4a3c73,
  },
  dragon: {
    bright: 0xe08361, stone: 0x76404a, deep: 0x422637, dark: 0x231b2b, dye: 0xffe3ca, trim: 0xffbc40, shade: 0xd84331,
    gold: 0xffcb54, glow: 0xff5821, hot: 0xffcf59, door: 0x752634,
  },
  monster: {
    bright: 0xffe0aa, stone: 0x995343, deep: 0x623638, dark: 0x33212b, dye: 0xffdebb, trim: 0xffac47, shade: 0xc56a32,
    gold: 0xffbc42, glow: 0xff7622, hot: 0xffdb62, door: 0x75322d,
  },
  alien: {
    bright: 0xe2ffff, stone: 0x61729d, deep: 0x39416b, dark: 0x171c41, dye: 0xe0f5ff, trim: 0x60eadc, shade: 0x6696cc,
    gold: 0x85ffff, glow: 0x52ffff, hot: 0xd8ffff, door: 0x252953,
  },
  undead: {
    bright: 0xfff6de, stone: 0xaaa2ba, deep: 0x837a96, dark: 0x3a3046, dye: 0xe6e1ee, trim: 0xf2e9d3, shade: 0xd9cba8,
    gold: 0xf4c24c, glow: 0x86f562, hot: 0xc9ff9a, door: 0x6d5a72,
  },
  machine: {
    bright: 0xf1f7fb, stone: 0xa9b4bd, deep: 0x717d88, dark: 0x30373f, dye: 0xd6dde2, trim: 0xdca93a, shade: 0xcb733f,
    gold: 0xf8cb45, glow: 0x86ecff, hot: 0xd9f9ff, door: 0x8d989f,
  },
  kingdom: {
    bright: 0xfff4d8, stone: 0xe6d8b6, deep: 0xbda67b, dark: 0x5f4e36, dye: 0xf6f0e6, trim: 0xd8c699, shade: 0xc99257,
    gold: 0xf9c73f, glow: 0xfff0a0, hot: 0xffe07a, door: 0x966239,
  },
  plant: {
    bright: 0xf6f4e6, stone: 0xbfb8a2, deep: 0x958e7a, dark: 0x4a4436, dye: 0xe6ecdc, trim: 0x7fb14a, shade: 0xa8d95e,
    gold: 0xf8cb45, glow: 0xffefb4, hot: 0xfff9e0, door: 0xa57a4f,
  },
};

// 가운데를 둘러싼 자리 [x, z]. 앞(+z)이 0도이고, turn의 y 각도와 같은 쪽으로 돈다.
function ringAt(degree, radius) {
  const a = (degree * Math.PI) / 180;
  return [Math.sin(a) * radius, Math.cos(a) * radius];
}

// 빛나는 불꽃이나 결정. 면마다 색을 번갈아 칠해서, 그늘이 지지 않아도 모가 보인다. low와 high는 아래와 위의 지름이다.
function facets(s, sides, x, y, z, low, high, h, colors) {
  const loop = (up, wide) => Array.from({ length: sides }, (_, k) => {
    const [dx, dz] = ringAt((k * 360) / sides, wide / 2);
    return [x + dx, up, z + dz];
  });
  const [below, above] = [loop(y, low), loop(y + h, high)];
  for (let k = 0; k < sides; k++) {
    const n = (k + 1) % sides;
    s.face([below[k], below[n], above[n], above[k]], colors[k % colors.length], 2);
  }
  if (high) s.face(above, colors[0], 2);
}

// ── 성벽 ──────────────────────────────────────

// 망루는 길과 길의 경계에 서고, 토막마다 절반씩 가진다. 이웃 토막의 절반과 만나면 온전한 여덟모 망루가 된다.
// place는 [at, flip]이다. at(d, e)는 자른 면에서 d만큼 들어오고 그 면을 따라 e만큼 간 자리의 [x, z],
// flip은 그 자리가 거울처럼 뒤집혀서 면의 앞뒤를 바꿔야 하는지다.
const laneEnd = (way) => [(d, e) => [way * (LANE_WIDTH / 2 - d), e - FORT_BACK], way > 0];
const OUTER_END = [(d, e) => [-e, d], false];

// rings는 밑에서부터 [높이, 가운데에서 면까지의 거리, 바로 아래 띠의 색, 칠, 꼭대기 면의 색]의 목록이다.
// 성문을 지나는 유닛과 겹치지 않으려면 거리가 1.3을 넘지 않아야 한다(유닛의 키보다 높은 곳은 넘어도 된다).
function halfTower(s, [at, flip], core, rings) {
  const loops = rings.map(([y, a]) => {
    const t = a * Math.tan(Math.PI / 8);
    return [[0, a], [t, a], [a, t], [a, -t], [t, -a], [0, -a]].map(([d, e]) => {
      const [x, z] = at(d, e);
      return [x, y, z];
    });
  });
  for (let k = 1; k < rings.length; k++) {
    const [low, high] = [loops[k - 1], loops[k]];
    const [, , color, paint = 0] = rings[k];
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      const cut = i === 5 && paint < 2; // 이웃 토막과 맞닿는 면. 이웃이 무너지면 벽 속이 드러난다
      const quad = flip ? [low[n], low[i], high[i], high[n]] : [low[i], low[n], high[n], high[i]];
      s.face(quad, cut ? core : color, cut ? 0 : paint);
    }
  }
  const [, wide, color, paint = 0, cap = color] = rings[rings.length - 1];
  const top = [...loops[rings.length - 1]];
  if (wide) s.face(flip ? top.reverse() : top, cap, cap === color ? paint : 0);
}

// 망루 위에서 바깥으로 기울어 솟은 뿔
function spike(s, [at], d, e, y, wide, high, color, lean) {
  const [x, z] = at(d, e);
  const [cx, cz] = at(0, 0);
  const k = lean / Math.hypot(d, e);
  s.prism(4, x, y, z, wide, high, wide, color, { top: 0, turn: [(z - cz) * k, 0, (cx - x) * k] });
}

// 다리 한 칸의 바탕. 위에서 보면 짙은 테두리 안에 밝은 총안이 두 줄로 이어져서, 같은 색 유닛에 둘러싸여도 성벽이 한 줄로 보인다.
function battlement(s, { bright, dark }, x, y, bare) {
  s.box(x, y, -FORT_BACK, SLAB, 0.4, 2.8, dark);
  for (const way of [-1, 1]) {
    const z = way * 1.02 - FORT_BACK;
    s.box(x, y + 0.4, z, SLAB, 0.3, 0.46, bright);
    if (!bare || way < 0) s.box(x, y + 0.7, z, 0.6, 0.42, 0.46, bright);
  }
}

// 종족마다 다른 성벽
//   deckY, arch  다리의 높이와 가운데가 솟은 정도
//   post         망루의 띠(halfTower의 rings). body는 지붕 아래의 몸, head는 지붕, waist는 허리가 부러졌을 때의 끝이다
//   top          지붕 위에 얹는 것
//   walk         다리 한 칸의 두 총안 사이에 놓는 것. bare면 떨어져 나간 칸이다
//   crest        다리 가운데의 장식. 온전할 때만 있다
const FORT_WALLS = {
  undead: {
    deckY: 2.9,
    arch: 0.5,
    post({ bright, stone, deep, dark, dye }) {
      return {
        body: [[0, 1.3], [0.6, 1.3, deep], [0.6, 1.14, deep], [3.5, 1.02, stone], [3.5, 1.42, bright], [3.9, 1.5, bright]],
        head: [[3.9, 1.1, dye, 1], [4.4, 1.16, dye, 1]],
        waist: [2.2, 1.06, stone, 0, dark],
      };
    },
    top(s, place, { trim, glow, hot }) {
      halfTower(s, place, glow, [[4.4, 0.66], [4.9, 0.86, hot, 2], [6.3, 0, glow, 2]]);
      for (const e of [-0.92, 0.92]) spike(s, place, 0.92, e, 3.9, 0.42, 1.7, trim, 24);
    },
    walk(s, { trim, shade, dye }, x, y, bare) { // 등뼈와 갈비뼈
      s.box(x, y + 0.4, -FORT_BACK, SLAB, 0.06, 1.56, dye, { team: 1 });
      s.box(x, y + 0.46, -FORT_BACK, 0.24, 0.24, 1.56, trim);
      s.box(x, y + 0.46, -FORT_BACK, 0.66, 0.42, 0.6, trim);
      s.box(x, y + 0.46, -FORT_BACK, SLAB, 0.24, 0.34, shade);
      if (!bare) s.prism(4, x, y + 0.8, -FORT_BACK, 0.4, 0.6, 0.4, trim, { top: 0 });
    },
    crest(s, { glow }, y) {
      boneSkull(s, y + 0.5, 0.1 - FORT_BACK, 2, { eye: glow, glow: true });
    },
  },

  machine: {
    deckY: 3,
    arch: 0,
    post({ bright, stone, dark, dye }) {
      return {
        body: [[0, 1.3], [0.5, 1.3, dark], [0.5, 1.16, dark], [3.4, 1.16, stone], [3.4, 1.42, bright], [3.8, 1.5, bright]],
        head: [[3.8, 1.14, dye, 1], [4.5, 0.98, dye, 1]],
        waist: [2.1, 1.16, stone, 0, dark],
      };
    },
    top(s, place, { trim, glow, hot }) {
      halfTower(s, place, trim, [[4.5, 0.72], [4.8, 0.72, trim], [4.8, 0.56, trim], [5.6, 0.4, glow, 2, hot]]);
    },
    walk(s, { stone, dye }, x, y, bare) { // 철교의 침목과 레일
      s.box(x, y + 0.4, -FORT_BACK, 0.4, 0.1, 1.5, stone);
      for (const way of [-1, 1]) {
        if (!bare || way < 0) s.box(x, y + 0.4, way * 0.5 - FORT_BACK, SLAB, 0.24, 0.36, dye, { team: 1 });
      }
    },
    crest(s, { trim, deep }, y) {
      s.prism(8, 0, y + 0.4, -FORT_BACK, 0.7, 0.8, 0.7, deep);
      s.bind(SPIN, 0, 0, -FORT_BACK);
      machineGear(s, 'y', 0, y + 1.2, -FORT_BACK, 1.8, 0.36, trim);
      s.bind(STILL);
    },
  },

  kingdom: {
    deckY: 3,
    arch: 0,
    post({ bright, stone, deep, dark, dye }) {
      return {
        body: [[0, 1.3], [0.7, 1.3, deep], [0.7, 1.18, deep], [3.5, 1.12, stone], [3.5, 1.42, bright], [4, 1.52, bright]],
        head: [[4, 1.24, dye, 1], [5.9, 0, dye, 1]],
        waist: [2.2, 1.14, stone, 0, dark],
      };
    },
    top(s, place, { gold }) {
      halfTower(s, place, gold, [[5.4, 0.12], [5.7, 0.28, gold], [6.4, 0, gold]]);
    },
    walk(s, { stone, dye }, x, y) { // 돌바닥에 깐 천
      s.box(x, y + 0.4, -FORT_BACK, SLAB, 0.05, 1.56, stone);
      s.box(x, y + 0.45, -FORT_BACK, SLAB, 0.05, 0.94, dye, { team: 1 });
    },
    crest(s, { dye, gold }, y) {
      for (const way of [-1, 1]) {
        s.box(0, y - 0.9, way * 1.46 - FORT_BACK, 1.6, 1.3, 0.1, dye, { team: 1 });
        s.box(0, y + 0.3, way * 1.3 - FORT_BACK, 1.2, 1.1, 0.4, gold);
      }
    },
  },

  plant: {
    deckY: 2.7,
    arch: 0.8,
    post({ bright, stone, deep, dark, dye }) {
      return {
        body: [[0, 1.3], [1.2, 1.24, deep], [1.2, 1.12, deep], [3.2, 1.06, stone], [3.2, 1.4, bright], [3.6, 1.5, bright]],
        head: [[3.6, 1.16, dye, 1], [4.1, 1.1, dye, 1]],
        waist: [2.1, 1.1, stone, 0, dark],
      };
    },
    top(s, place, { trim, shade, glow, hot }) {
      halfTower(s, place, trim, [[4, 1.18], [4.1, 1.18, trim], [4.5, 0.8, shade]]);
      halfTower(s, place, glow, [[4.4, 0.34], [5.1, 0.64, glow, 2], [6.4, 0, hot, 2]]);
    },
    walk(s, { deep, dye, shade, door }, x, y, bare) { // 뿌리로 엮은 구름다리
      s.box(x, y + 0.4, -0.3 - FORT_BACK, SLAB, 0.26, 0.6, door);
      s.box(x, y + 0.4, 0.34 - FORT_BACK, SLAB, 0.2, 0.5, 0x7e5a3d);
      if (Math.abs(x) > 2 || (Math.abs(x) < 1 && x > 0)) s.box(x, y + 0.6, -FORT_BACK, 0.98, 0.12, 1.4, dye, { team: 1 });
      else if (!bare) GROVE_PUFF(s, x, y + 0.4, (x > 0 ? 0.3 : -0.3) - FORT_BACK, 1.3, shade);
      else s.box(x, y + 0.6, -FORT_BACK, 0.7, 0.2, 0.8, deep);
    },
    crest(s, colors, y) {
      const petals = [[-1.9, 0.2, 1.02], [0.1, 0.7, -1.02], [1.3, 0.5, 1.02]];
      for (const [x, up, z] of petals) s.prism(6, x, y + 0.7 + up / 2, z - FORT_BACK, 0.7, 0.36, 0.7, 0xff9dbb, { top: 0.5 });
    },
  },
};

// 성벽의 망루 절반. broken은 0 온전함, 1 지붕이 날아감, 2 허리가 부러짐
FORT_WALLS.monster = FORT_WALLS.undead;
FORT_WALLS.alien = FORT_WALLS.machine;
FORT_WALLS.deep = {
  ...FORT_WALLS.plant,
  top(s, place, { trim, shade, glow, hot }) {
    halfTower(s, place, trim, [[4, 1.13], [4.32, 1.29, shade], [4.44, 1.32, trim, 2]]);
    halfTower(s, place, glow, [[4.44, 0.43], [5.06, 0.88, glow], [5.79, 0.43, hot, 2], [5.9, 0, hot, 2]]);
  },
  walk(s, { dye, trim }, x, y, bare) {
    s.box(x, y+0.4, -FORT_BACK, SLAB, 0.22, 1.38, dye, { team: 1 });
    s.box(x, y+0.62, -FORT_BACK, SLAB, 0.09, 1.06, trim);
    if (!bare && Math.abs(x) > 1.3) reefCoral(s, x, y+0.7, -FORT_BACK, 0.71);
  },
  crest(s, colors, y) {
    reefShell(s, 0, y+0.62, -FORT_BACK, 1.13);
  },
};
FORT_WALLS.dragon = {
  ...FORT_WALLS.undead,
  walk(s, { shade, glow, dark }, x, y, bare) {
    s.box(x, y+0.4, -FORT_BACK, SLAB, 0.21, 1.36, shade);
    s.box(x, y+0.61, -FORT_BACK, SLAB, 0.1, 1.33, glow, { glow: !bare });
    s.box(x, y+0.71, -FORT_BACK, SLAB, 0.2, 1.36, dark);
    if (!bare) s.prism(5, x, y+0.89, -FORT_BACK, 0.56, 0.74, 0.63, dark, { top: 0.04 });
  },
  crest(s, colors, y) {
    for (const d of [-1, 1]) forgeWing(s, d*0.34, y+0.9, 0.21-FORT_BACK, d, 1.22);
    forgeEgg(s, 0, y+0.83, 0.46-FORT_BACK, 1.02);
  },
};

function wallPost(s, race, place, broken) {
  const colors = FORT_COLORS[race];
  const { post, top } = FORT_WALLS[race];
  const { body, head, waist } = post(colors);
  const [height] = body[5];
  if (broken === 2) halfTower(s, place, colors.dark, [...body.slice(0, 3), waist]);
  else if (broken) halfTower(s, place, colors.dark, [...body, [height, 1.16, colors.bright], [height - 0.3, 1.1, colors.dark]]);
  else {
    halfTower(s, place, colors.dark, [...body, [height, head[0][1], colors.bright], ...head.slice(1)]);
    top(s, place, colors);
  }
}

function fortWall(s, race, worn) {
  const colors = FORT_COLORS[race];
  const { deckY, arch, walk, crest } = FORT_WALLS[race];
  for (const way of [-1, 1]) {
    wallPost(s, race, laneEnd(way), way > 0 ? worn : Math.max(0, worn - 1));
    // 활짝 열려 망루 뒤쪽 모서리에 붙어 있는 문짝
    s.box(way * 3.43, 0, -1.3 - FORT_BACK, 1.8, 2.6, 0.18, colors.door, { turn: [0, way * 45, 0] });
    for (const y of [0.6, 1.8]) s.box(way * 3.43, y, -1.3 - FORT_BACK, 1.84, 0.2, 0.24, colors.gold, { turn: [0, way * 45, 0] });
    s.box(way * 2.8, 2.1, -FORT_BACK, 0.4, 1.2, 1.3, colors.deep, { turn: [0, 0, way * 38] }); // 다리를 받치는 버팀돌
  }
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * SLAB;
    const bend = (x / 3.15) * (Math.PI / 2);
    let y = deckY + arch * Math.cos(bend);
    let slope = (Math.atan((-arch * Math.sin(bend) * Math.PI) / 6.3) * 180) / Math.PI;
    if (worn === 2) { // 가운데가 끊겨 양쪽이 처진다
      if (k === 2 || k === 3) continue;
      if (k === 1 || k === 4) {
        y -= 0.5;
        slope += k === 1 ? -20 : 20;
      }
    }
    const bare = worn > 0 && k % 2 === 1; // 총안과 장식이 떨어져 나간 칸
    s.tilt(x, y, -FORT_BACK, [0, 0, slope], () => {
      battlement(s, colors, x, y, bare);
      walk(s, colors, x, y, bare);
    });
  }
  if (!worn) crest(s, colors, deckY + arch);
}

function fortRuin(s, race) {
  const { bright, stone, deep, dark, dye, trim } = FORT_COLORS[race];
  const random = seededRandom(23);
  for (const way of [-1, 1]) { // 망루가 있던 자리의 밑동
    halfTower(s, laneEnd(way), dark, [[0, 1.3], [0.3, 1.2, deep], [0.3, 0.8, dark], [0.6, 0.7, stone, 0, dark]]);
  }
  for (let k = 0; k < 26; k++) { // 뒤로 넘어지며 흩어진 돌
    const size = 0.5 + random() * 0.9;
    s.box((random() - 0.5) * 7.4, -0.05, 0.9 - random() ** 1.4 * 4.8, size, 0.16 + random() * 0.2, size * (0.6 + random() * 0.4), [
      bright, deep, dye, stone, trim, dark][k % 6], {
      team: k % 6 === 2 ? 1 : 0, turn: [(random() - 0.5) * 14, random() * 180, (random() - 0.5) * 14],
    });
  }
}

// ── 탑 ────────────────────────────────────────

const FORT_TOWERS = {
  // 큰 해골이 초록 불을 이고 있는 첨탑
  undead(s, worn) {
    const { stone, deep, dark, dye, trim, shade, gold, glow, hot } = FORT_COLORS.undead;
    s.prism(8, 0, 1, 0, 4.1, 3.6, 4.1, stone, { top: 0.8 });
    s.prism(8, 0, 4.4, 0, 3.4, 0.5, 3.4, gold, { top: 1.18 });
    for (const a of [0, 90, 180, 270]) { // 길게 늘어뜨린 천
      if (worn && a === 270) continue;
      const [x, z] = ringAt(a, 2.05);
      s.box(x, 1.5, z, 1.5, worn === 2 ? 1.8 : 3, 0.16, dye, { team: 1, turn: [-6.5, a, 0] });
    }
    for (const a of [45, 135, 225, 315]) { // 네 귀퉁이에서 휘어 올라가는 갈비뼈
      const [x, z] = ringAt(a, 2.3);
      s.prism(5, x, 0.8, z, 0.8, 2, 0.8, shade, { top: 0.85, turn: [10, a, 0] });
      if (worn && a === 45) continue;
      const [mx, mz] = ringAt(a, 2.62);
      s.prism(5, mx, 2.7, mz, 0.68, 2, 0.68, trim, { top: 0.8, turn: [-12, a, 0] });
      if (worn === 2 && a === 225) continue;
      const [tx, tz] = ringAt(a, 2.2);
      s.prism(5, tx, 4.5, tz, 0.56, 2, 0.56, trim, { top: 0, turn: [-34, a, 0] });
    }
    const skull = () => {
      boneSkull(s, 4.8, 0.1, 4.4, { eye: glow, glow: true });
      for (const d of [-1, 1]) {
        if (worn && d > 0) s.prism(5, 1.3, 6.8, 0, 0.8, 0.8, 0.8, trim, { top: 0.7, turn: [0, 0, -46] });
        else s.prism(5, d * 1.3, 6.8, 0, 0.8, 2.4, 0.8, trim, { top: 0, turn: [0, 0, d * -46] });
      }
      facets(s, 8, 0, 7.5, 0, 1.5, 2.2, 0.8, [glow, hot]);
      facets(s, 8, 0, 8.3, 0, 2.2, 0, worn === 2 ? 1.2 : 2.3, [glow, hot]);
    };
    if (worn === 2) s.tilt(0, 4.8, 0, [10, 0, 12], skull);
    else skull();
    if (worn) for (const [a, y] of [[22, 1.6], [250, 2.6], [320, 1.4]]) s.box(...scarAt(a, y, 2.02), 0.9, 1.3, 0.12, dark, { turn: [-6, a, 24] });
    s.box(0, 0.9, 2, 1.7, 0.2, 0.9, deep);
  },

  // 전기 구슬을 얹은 발전탑. 허리에서 큰 톱니가 돈다
  machine(s, worn) {
    const { stone, deep, dark, dye, trim, shade, gold, glow, hot } = FORT_COLORS.machine;
    s.prism(8, 0, 0.9, 0, 4.3, 2.5, 4.3, dye, { team: 1, top: 0.94 });
    s.prism(8, 0, 0.9, 0, 4.5, 0.4, 4.5, trim);
    s.prism(8, 0, 3.1, 0, 4.3, 0.4, 4.3, trim);
    for (const a of [0, 90, 180, 270]) { // 둥근 창
      const [x, z] = ringAt(a, 2);
      s.prism(8, x, 2.2, z, 1.3, 0.24, 1.3, deep, { turn: [90, a, 0] });
      s.prism(8, x, 2.2, z, 0.9, 0.32, 0.9, worn === 2 && a > 90 ? dark : 0xfff2b8, { turn: [90, a, 0], glow: !(worn === 2 && a > 90) });
    }
    for (const a of [45, 135, 225, 315]) { // 굴뚝
      const [x, z] = ringAt(a, 2.3);
      const high = worn && a === 45 ? 1.4 : 3.2;
      s.prism(6, x, 0.6, z, 0.8, high, 0.8, shade, { top: 0.86 });
      s.prism(6, x, 0.6 + high, z, 0.86, 0.3, 0.86, dark);
    }
    if (worn < 2) s.bind(SPIN);
    machineGear(s, 'y', 0, 4.2, 0, 3.8, 0.56, trim);
    s.bind(STILL);
    const mast = () => {
      s.prism(8, 0, 3.5, 0, 1.9, 3.8, 1.9, deep, { top: 0.76 });
      for (const [y, wide] of [[5, 3], [5.8, 2.6], [6.6, 2.2]]) {
        if (!(worn && wide === 2.6)) s.prism(8, 0, y, 0, wide, 0.4, wide, shade);
      }
      facets(s, 8, 0, 7.2, 0, 1.2, 2.5, 0.8, [glow, hot]);
      facets(s, 8, 0, 8, 0, 2.5, 2.5, 0.5, [hot, glow]);
      facets(s, 8, 0, 8.5, 0, 2.5, 1, 0.8, [glow, hot]);
      for (const a of [45, 135, 225, 315]) { // 구슬을 감싼 집게
        if (worn && a === 315) continue;
        const [x, z] = ringAt(a, 0.8);
        s.box(x, 6.9, z, 0.36, 1.5, 0.36, stone, { turn: [38, a, 0] });
        const [ux, uz] = ringAt(a, 1.66);
        s.box(ux, 7.9, uz, 0.32, 1.5, 0.32, gold, { top: 0.4, turn: [-24, a, 0] });
      }
      s.prism(5, 0, 9.2, 0, 0.34, 1.5, 0.34, gold, { top: 0 });
    };
    if (worn === 2) s.tilt(0, 3.6, 0, [-7, 0, 11], mast);
    else mast();
    if (worn) for (const [a, y] of [[45, 1.4], [200, 1.8], [290, 1.3]]) s.box(...scarAt(a, y, 2.06), 1, 1.2, 0.14, dark, { turn: [0, a, 20] });
  },

  // 네 귀퉁이에 망루를 세운 성채. 가운데 탑에 큰 고깔 지붕을 얹었다
  kingdom(s, worn) {
    const { stone, deep, dark, dye, trim, shade, gold, glow, door } = FORT_COLORS.kingdom;
    s.box(0, 0.9, 0, 3.4, 3.3, 3.4, stone, { top: 0.97 });
    s.box(0, 4.1, 0, 3.7, 0.4, 3.7, deep);
    s.box(0, 4.5, 0, 3.5, 0.06, 3.5, trim);
    for (const a of [0, 90, 180, 270]) {
      for (const k of [-1, 0, 1]) { // 총안
        if (worn && (a / 90 + k + 1) % 3 === 0) continue;
        const [x, z] = ringAt(a, 1.7);
        const [dx, dz] = ringAt(a + 90, k * 0.8);
        s.box(x + dx, 4.5, z + dz, 0.48, 0.55, 0.36, stone, { turn: [0, a, 0] });
      }
      if (a) {
        const [x, z] = ringAt(a, 1.73);
        s.box(x, 1.7, z, 1.2, 2.3, 0.14, dye, { team: 1, turn: [0, a, 0] });
      }
    }
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [x, z] = [dx * 1.64, dz * 1.64];
      const gone = (worn && dx > 0 && dz > 0) || (worn === 2 && dx < 0 && dz < 0); // 부러진 망루
      s.prism(8, x, 0.6, z, 1.24, gone ? 2.6 : 4.6, 1.24, stone, { top: 0.96 });
      if (gone) {
        s.prism(8, x, 3.2, z, 0.9, 0.12, 0.9, dark);
        continue;
      }
      s.prism(8, x, 5, z, 1.5, 0.3, 1.5, deep);
      s.prism(8, x, 5.3, z, 1.8, 1.7, 1.8, dye, { team: 1, top: 0 });
      s.prism(4, x, 6.8, z, 0.28, 0.6, 0.28, gold, { top: 0 });
    }
    const keep = () => {
      s.prism(8, 0, 4.4, 0, 2.6, 2.6, 2.6, stone, { top: 0.95 });
      for (const a of [0, 90, 180, 270]) {
        const [x, z] = ringAt(a, 1.26);
        s.box(x, 5.3, z, 0.6, 1, 0.16, glow, { glow: true, turn: [0, a, 0] });
      }
      s.prism(8, 0, 6.9, 0, 3, 0.4, 3, gold);
      if (worn === 2) { // 지붕이 반쯤 날아가 서까래만 남았다
        s.prism(8, 0, 7.3, 0, 2.6, 0.1, 2.6, dark);
        for (const a of [100, 145, 190, 235]) {
          const [x, z] = ringAt(a, 1.4);
          s.box(x, 7.2, z, 0.24, 2.2, 0.24, shade, { turn: [-36, a, 0] });
        }
        return;
      }
      s.prism(8, 0, 7.3, 0, 3.6, 2.6, 3.6, dye, { team: 1, top: 0 });
      s.prism(6, 0, 9.5, 0, 0.5, 0.5, 0.5, gold, { top: 0.7 });
      s.box(0, 9.9, 0, 0.12, 1.2, 0.12, door);
      s.box(0.62, 10.4, 0, 1.2, 0.66, 0.1, dye, { team: 1 });
    };
    if (worn === 2) s.tilt(0, 4.4, 0, [6, 0, -9], keep);
    else keep();
    s.box(0, 0.9, 1.72, 1.4, 1.8, 0.2, door); // 성문과 금방패
    s.box(0, 2.9, 1.76, 1.1, 1.1, 0.22, gold);
    if (worn) for (const [a, y] of [[60, 1.4], [330, 3], [290, 2]]) s.box(...scarAt(a, y, 1.86), 0.8, 1.2, 0.14, dark, { turn: [0, Math.round(a / 90) * 90, 22] });
  },

  // 선돌이 둘러선 가운데에 큰 수정이 떠 있다. 네 속성의 결정이 그 둘레를 돈다
  plant(s, worn) {
    const { stone, deep, dark, dye, trim, shade, glow, hot } = FORT_COLORS.plant;
    s.prism(7, 0, 0.8, 0, 4.7, 0.3, 4.7, trim, { top: 0.94 });
    for (let k = 0; k < 5; k++) {
      const a = 36 + k * 72;
      const high = 4.4 + (k % 2) * 0.7;
      const [x, z] = ringAt(a, 2.1);
      const lean = 9;
      const gone = (worn && k === 0) || (worn === 2 && k === 3); // 부러진 선돌
      s.box(x, 0.7, z, 1.3, gone ? 1.8 : high, 0.9, stone, { top: gone ? 0.9 : 0.72, turn: [lean, a, 0] });
      if (gone) continue;
      const [bx, bz] = ringAt(a, 2.1 + 0.29);
      s.box(bx, 2.5, bz, 1.32, 1.1, 0.98, dye, { team: 1, top: 0.92, turn: [lean, a, 0] });
      const [cx, cz] = ringAt(a, 2.1 + Math.sin((lean * Math.PI) / 180) * high);
      s.box(cx, 0.62 + high, cz, 1.16, 0.36, 0.9, shade, { top: 0.6, turn: [lean, a, 0] });
      const [rx, rz] = ringAt(a, 2.1 + 0.62);
      s.box(rx, 1.2, rz, 0.3, 1, 0.12, worn === 2 ? dark : glow, { glow: worn < 2, turn: [lean, a, 0] });
    }
    for (const [a, size] of [[0, 1.4], [72, 1.1], [144, 1.4], [216, 1.2], [288, 1.1]]) {
      const [x, z] = ringAt(a, 2.2);
      GROVE_PUFF(s, x, 0.6, z, size, a % 144 ? trim : shade);
    }
    const jewel = () => {
      facets(s, 6, 0, 1.9, 0, 0.2, 3, 2.9, [0xffd98a, glow, 0xffe6a0]);
      facets(s, 6, 0, 4.8, 0, 3, worn === 2 ? 1.3 : 0, worn === 2 ? 2.2 : 4.2, [glow, hot, 0xffe6a0]);
      if (worn === 2) s.prism(6, 0, 7, 0, 1.3, 0.08, 1.3, dark);
    };
    if (worn === 2) s.tilt(0, 3, 0, [-10, 0, 14], jewel);
    else jewel();
    s.bind(SPIN);
    for (const [a, low, high] of [[0, 0xf8762a, 0xff9426], [90, 0x62b4e4, 0x8fe4ff], [180, 0xa9d683, 0xd4f8a8], [270, 0x7fb14a, 0x62cf52]]) {
      if (worn && a === 180) continue;
      const [x, z] = ringAt(a, 2.6);
      facets(s, 4, x, 5.6, z, 0.1, 0.9, 0.7, [low, high]);
      facets(s, 4, x, 6.3, z, 0.9, 0, 1, [high, low]);
    }
    s.bind(STILL);
    if (worn) for (const a of [180, 252]) s.box(...scarAt(a, 1.2, 2.72), 0.5, 1.2, 0.14, dark, { turn: [9, a, 26] });
    s.prism(7, 0, 1.05, 0, 3, 0.16, 3, deep);
  },
};

// 탑의 면에 난 그을린 자국의 자리 [x, y, z]
function scarAt(degree, y, radius) {
  const [x, z] = ringAt(degree, radius);
  return [x, y, z];
}

// 무너지고 남은 밑동. 깨진 벽이 이 빠진 그릇처럼 둘러 있다.
function fortStump(s, { stone, deep, dark, dye, trim }) {
  const random = seededRandom(9);
  s.prism(8, 0, 0.9, 0, 3.8, 0.24, 3.8, dark);
  for (let k = 0; k < 10; k++) {
    const [x, z] = ringAt(k * 36, 1.85);
    s.box(x, 0.7, z, 1.3, 0.7 + random() * 1.7, 0.6, k % 3 ? stone : deep, {
      top: 0.8, turn: [(random() - 0.5) * 22, k * 36, (random() - 0.5) * 16],
    });
  }
  for (let k = 0; k < 16; k++) {
    const [x, z] = ringAt(random() * 360, 1 + random() * 2.3);
    const size = 0.5 + random() * 0.7;
    s.box(x, 0.3 + random() * 0.6, z, size, size * 0.6, size * 0.8, [stone, dye, deep, trim][k % 4], {
      team: k % 4 === 1 ? 1 : 0, turn: [random() * 40, random() * 180, random() * 40],
    });
  }
}

// 뿔로 감싼 화로와 공중에 뜬 동력핵
function coreTower(s, worn, race) {
  const { stone, deep, trim, dye, glow } = FORT_COLORS[race];
  const floating = race === 'alien';
  const h = 5.6 - worn * 1.1;
  s.prism(8, 0, 0.8, 0, 4.2, h - 1, 4.2, stone, { top: 0.72 });
  for (const y of [1, h - 1, h]) s.prism(8, 0, y, 0, 4, 0.38, 4, dye, { team: 1 });
  for (let i = 0; i < 6; i++) {
    const x = Math.cos(i * Math.PI / 3), z = Math.sin(i * Math.PI / 3);
    s.prism(5, x * 1.8, 0.8, z * 1.8, 0.85, h, 0.85, deep, { top: 0.7 });
    if (i >= worn) s.prism(5, x * 1.8, h, z * 1.8, 0.64, floating ? 0.4 : 2, 0.64, trim, { top: floating ? 1 : 0 });
  }
  s.prism(8, 0, h + 0.3, 0, 3.2, 0.36, 3.2, deep);
  s.prism(6, 0, h + 0.65, 0, 0.3, 1.2, 0.3, glow, { top: 7, glow: true });
  s.prism(6, 0, h + 1.85, 0, 2.1, 1.5, 2.1, glow, { top: 0, glow: true });
  if (floating) s.prism(12, 0, h + 1.7, 0, 3.6, 0.18, 3.6, trim);
}
FORT_TOWERS.monster = (s, worn) => coreTower(s, worn, 'monster');
FORT_TOWERS.alien = (s, worn) => coreTower(s, worn, 'alien');

// 산호 첨탑과 용란의 둥지. 무너질수록 기둥과 장식이 한쪽부터 사라진다.
for (const race of ['deep', 'dragon']) FORT_TOWERS[race] = (s, worn) => {
  const { stone, deep, dye, trim, shade, glow } = FORT_COLORS[race];
  const reef = race === 'deep', h = 5.6 - worn*1.1;
  s.prism(8, 0, 0.88, 0, 4.22, h-0.88, 4.22, stone, { top: 0.7 });
  for (const y of [1.12, h-0.72]) s.prism(8, 0, y, 0, 4.16, 0.37, 4.16, dye, { team: 1 });
  for (let i = 0; i < 8; i++) {
    const [x, z] = ringAt(i*45, 1.83);
    s.prism(5, x, 0.81, z, 0.94, h-0.98, 0.94, deep, { top: 0.64 });
    if (i >= worn) s.prism(5, x, h-0.46, z, 0.72, 0.96, 0.72, trim, { top: reef ? 0.56 : 0.03 });
  }
  s.prism(8, 0, h-0.34, 0, 3.52, 0.35, 3.52, shade, { top: 1.14 });
  s.prism(8, 0, h, 0, 3.56, 0.15, 3.56, glow, { glow: true });
  for (const d of [-1, 1]) if (!worn || (worn === 1 && d < 0)) {
    if (reef) reefCoral(s, d*1.67, h-0.24, 0.54, 1.15);
    else forgeWing(s, d*0.86, h+0.14, -0.42, d, 2.04);
  }
  if (reef) reefShell(s, 0, h+0.13, 0, 1.91-worn*0.26);
  else forgeEgg(s, 0, h+0.13, 0, 1.82-worn*0.28);
};

function fortTower(s, race, worn) {
  const colors = FORT_COLORS[race];
  s.prism(8, 0, 0, 0, 5.4, 0.45, 5.4, colors.deep); // 계단
  s.prism(8, 0, 0.45, 0, 4.9, 0.45, 4.9, colors.stone);
  if (worn < 3) FORT_TOWERS[race](s, worn);
  else fortStump(s, colors);
}

const FORT_PARTS = {
  wall: fortWall,
  ruin: fortRuin,
  post: (s, race) => wallPost(s, race, OUTER_END, 0),
  tower: fortTower,
};

// name의 앞부분이 성벽이나 탑이면 그 모델을, 아니면 null을 돌려준다
export function buildFort(name) {
  const [part, race, worn] = name.split('-');
  if (!FORT_PARTS[part]) return null;
  const shape = new Shape();
  FORT_PARTS[part](shape, race, Number(worn));
  return shape.finish();
}

// 종족마다 있는 성벽과 탑의 이름. 모델을 한눈에 보는 페이지에 쓴다.
export const fortNames = (race) => [
  ...[0, 1, 2].map((worn) => `wall-${race}-${worn}`), `ruin-${race}`, `post-${race}`,
  ...[0, 1, 2, 3].map((worn) => `tower-${race}-${worn}`),
];
