// 판의 상태를 그림으로 바꾼다. 유닛, 건물, 효과를 렌더러에 넘기기만 하고 규칙의 상태는 고치지 않는다.
// 좌표는 규칙의 것을 그대로 쓴다(규칙의 y가 화면의 z). 1번 진영에서 볼 때 좌우를 뒤집는 일은 렌더러가 맡는다.

import { MAX_UNITS } from '../rules/battle.js';
import {
  BOMB_PAST, CELLS, CHEST_GOLD, CHEST_WAIT, CHILL_SPEED, COLS, EDGE, ELEMENTS, HALF_DEPTH, HEAL_RANGE, LANE_WIDTH, MINE, RACES,
  RISEN, ROWS, SPAWN_INCOME, TICK_RATE, TOWER, TOWER_HP, TOWER_X, UNITS, WALL, WALL_HP, laneY,
} from '../rules/data.js';
import { FORT_BACK } from './fort.js';
import {
  BASE_BACK, BASE_HALF, BASE_HEIGHT, BASE_SPLIT, CELL_DEPTH, CELL_WIDTH, CLIFF, FIELD_HALF, cellX, cellY,
} from './layout.js';
import { TEAM_COLORS } from './look.js';
import { PLINTH } from './models.js';
import { LOW } from './scenery.js';
import { seededRandom } from './shape.js';

const MAX_CORPSES = 600;
const MAX_PIECES = 1600; // 파편, 불꽃, 연기 조각
const MAX_FLASHES = 200; // 바닥 고리, 빛줄기, 빛기둥은 저마다 이만큼까지
const MAX_HEALS = 40; // 한꺼번에 빛나는 치료
const CORPSE_TIME = 1.1; // 쓰러져서 사라지기까지 걸리는 시간(초)
const HEAL_TIME = 0.7; // 치료하는 빛이 밝아졌다 스러지는 시간(초)
const COIN_TIME = 1.1; // 금화가 솟았다 사라지는 시간(초)
const DROP_TIME = 0.24; // 새 건물이 위에서 떨어지는 시간(초)
const STRIDE = 2.6; // 크기가 1인 유닛이 1만큼 걸을 때 다리가 흔들리는 각도(라디안). 크면 종종걸음을 친다
const LEAVE_TIME = 1; // 새로 나온 유닛이 모두 맵의 끝에서 달려 들어와 제자리에 서기까지 걸리는 시간(초)
const LONG_AGO = -100;
const IDLE_LOOK = { side: -1, hover: -1, selected: -1, placing: null, lifted: -1, foe: -1 };

const GOLD_COLOR = [1, 0.8, 0.27];
const SOUL_COLOR = [0.5, 1, 0.45]; // 언데드의 초록 빛
const SPARK_COLOR = [0.45, 0.93, 1]; // 기계족의 푸른 빛
const HOLY_COLOR = [1, 0.93, 0.6]; // 왕국군의 거룩한 빛
const FIRE_COLOR = [1, 0.58, 0.18];
const ICE_COLOR = [0.66, 0.93, 1];
const STORM_COLOR = [0.95, 1, 0.6]; // 폭풍 정령의 번개
const LEAF_COLOR = [0.6, 1, 0.55];
const SMOKE_COLOR = [0.5, 0.47, 0.48];
const SMOKE_SHADES = [0.36, 0.46, 0.56, 0.66].map((v) => [v, v * 0.95, v * 0.97]); // 한데 뭉쳐 보이지 않게 섞어 쓰는 연기 색
const DUST_COLOR = [0.78, 0.68, 0.5];
const STONE_COLOR = [0.74, 0.71, 0.66];

// 건물을 골랐을 때의 색. ring: 건물에 두르는 고리, guide: 같은 길로 나가는 줄과 길목의 빛, lane: 맵의 끝에서 뻗는 길과 그 진하기
// 상대 건물을 고르면 붉다. 길은 유닛 위에 덧칠하므로, 붉은 유닛에 묻히지 않게 어두운 붉은색으로 칠한다.
const MY_PICK = { ring: [1, 0.92, 0.55], guide: [1, 0.95, 0.7], lane: [1, 0.95, 0.7, 0.55] };
const FOE_PICK = { ring: [1, 0.22, 0.17], guide: [1, 0.22, 0.17], lane: [0.5, 0, 0.06, 0.68] };

// 종족마다 다른 겉모습. 성벽과 탑의 모델은 fort.js에 있다. decor는 기지 둘레에 번갈아 심는 장식이다.
const RACE_LOOK = {
  undead: {
    miner: 'minerBone', decor: ['deadTree', 'tomb'],
    soil: [0.53, 0.47, 0.6], debris: [0.93, 0.89, 0.79], light: SOUL_COLOR,
  },
  machine: {
    miner: 'minerSteel', decor: ['scrap'],
    soil: [0.68, 0.59, 0.47], debris: [0.62, 0.67, 0.72], light: SPARK_COLOR,
  },
  kingdom: {
    miner: 'minerKing', decor: ['banner', 'haystack'],
    soil: [0.77, 0.69, 0.43], debris: [0.8, 0.74, 0.64], light: HOLY_COLOR,
  },
  spirit: {
    miner: 'minerLeaf', decor: ['blossom', 'mushroom', 'blossom', 'flower'],
    soil: [0.47, 0.68, 0.58], debris: [0.6, 0.78, 0.5], light: LEAF_COLOR,
  },
};

// 날아가는 것의 생김새. 유닛의 모델 이름으로 먼저 찾고, 없으면 쏘는 종류(unit.shot)로 찾는다.
// arc: 날아가는 거리에 견준 포물선 높이, w·d: 굵기와 길이, trail: 뒤에 조각을 남긴다, blast: 터질 때의 색
const SHOT_LOOK = {
  arrow: { arc: 0.1, w: 0.08, d: 0.9, color: [0.95, 0.9, 0.76], glow: 0, trail: false },
  bolt: { arc: 0.02, w: 0.11, d: 0.85, color: [1, 0.83, 0.35], glow: 1, trail: false },
  orb: { arc: 0.06, w: 0.36, d: 0.36, color: [0.5, 0.98, 0.42], glow: 1, trail: true, blast: SOUL_COLOR },
  shell: { arc: 0.28, w: 0.32, d: 0.4, color: [0.2, 0.2, 0.24], glow: 0, trail: true, blast: FIRE_COLOR },
  flame: { arc: 0.03, w: 0.46, d: 0.7, color: [1, 0.55, 0.16], glow: 1, trail: true, blast: FIRE_COLOR },
  priest: { arc: 0.06, w: 0.34, d: 0.34, color: HOLY_COLOR, glow: 1, trail: true },
  catapult: { arc: 0.32, w: 0.5, d: 0.5, color: [0.8, 0.74, 0.62], glow: 0, trail: false, blast: DUST_COLOR },
  frostling: { arc: 0.03, w: 0.2, d: 0.8, color: ICE_COLOR, glow: 1, trail: false },
};
const TOWER_SHOT = { arc: 0.02, w: 0.8, d: 2.6, glow: 1, trail: true }; // 탑이 쏘는 것. 색은 종족의 빛을 따른다
const TOWER_LINE = 0.36; // 탑의 꼭대기에서 거기까지 이어지는 빛줄기의 굵기
const shotLook = (unit) => SHOT_LOOK[unit.model] ?? SHOT_LOOK[unit.shot];

// 쏘자마자 닿는 빛줄기. bend가 0이 아니면 번개처럼 꺾인다.
const BEAM_LOOK = {
  tesla: { width: 0.1, bend: 1.6, color: SPARK_COLOR },
  titan: { width: 0.2, bend: 0, color: [1, 0.86, 0.5] },
  crystal: { width: 0.18, bend: 0, color: ICE_COLOR },
  storm: { width: 0.14, bend: 2.2, color: STORM_COLOR },
};

// 건물이 합성 재료에서 물려받은 속성의 보석. 동상에 가리지 않게 받침대 앞에 한 줄로 띄운다.
const GEM_FRONT = 1.7; // 건물 가운데에서 앞으로 나온 거리
const GEM_WAIT = 0.25; // 합성하고 나서 첫 보석이 돋아나기까지 걸리는 시간(초)
const GEM_STEP = 0.14; // 다음 보석이 돋아나기까지 걸리는 시간(초)
const GEM_COLORS = { fire: FIRE_COLOR, ice: ICE_COLOR, wind: STORM_COLOR, earth: LEAF_COLOR };
// 건물의 gems 값마다, 거기에 든 [속성, 건물 가운데에서 옆으로 떨어진 거리]의 목록
const GEM_ROWS = Array.from({ length: 16 }, (_, gems) => {
  const held = Object.keys(ELEMENTS).filter((name) => gems & ELEMENTS[name].bit);
  return held.map((name, k) => [name, (k - (held.length - 1) / 2) * 0.98]);
});

// 나는 유닛이 떠 있는 높이. 저마다 조금씩 달라야 떼로 날 때 겹쳐 보이지 않는다.
const hoverHeight = (unit, id = 2) => (unit.flying ? 1.1 + unit.size * 0.45 + ((id % 5) - 2) * 0.2 : 0);
const floorAt = (z) => (z < CLIFF ? BASE_HEIGHT : 0); // 그 자리의 땅 높이

const outward = (side) => (side === 0 ? 1 : -1); // 그 진영이 나아가는 쪽
const laneAt = (z) => Math.min(ROWS - 1, Math.max(0, Math.round(z / LANE_WIDTH + (ROWS - 1) / 2))); // 어느 길에 있는지

const ENTER_FROM = EDGE + 6; // 새로 나온 유닛이 달려 들어오기 시작하는 자리. 전장의 바깥이다
const OVER_WALL = 3.2; // 나는 유닛이 성벽을 넘을 때 더 올라가는 높이
const UNDER_GATE = -0.8; // 작은 비행 유닛은 성문 밑으로 지나가서, 떼로 날아도 성벽을 덮지 않는다
const FALL_TIME = 1.5; // 성벽 토막이 뒤로 넘어가 잔해만 남기까지 걸리는 시간(초)
const TOWER_SIZE = 1.2; // 탑 모델의 배율. 지켜야 할 것이 한눈에 보이게 규칙의 자리보다 조금 크게 그린다
const TOWER_TURN = 0.7; // 탑이 바라보는 각도. 카메라와 적의 사이를 본다
const TOWER_TOP = 10.8; // 탑이 쏘는 높이
const TOWER_FRONT = 1.8; // 탑 꼭대기에서 카메라 쪽으로 이만큼 나온 자리에서 쏜다. 한가운데에서 쏘면 탑에 가린다

// 결말에서 진 쪽의 탑이 기울기 시작하는 때와 다 무너지기까지 걸리는 시간, 건물이 불타기 시작하는 때(초).
// 결과 창이 뜨는 2초 안에 탑이 땅에 쓰러지고 기지가 불탄다.
const TIP_AT = 0.7;
const TIP_TIME = 1.7;
const buildingBurnsAt = (cell) => 0.4 + (cell % COLS) * 0.12 + Math.floor(cell / COLS) * 0.06;

// 성벽과 탑의 부서진 정도. 남은 체력의 비율에 따라 온전하고(0), 여기저기 깨졌고(1), 무너지기 직전이다(2).
const wornLevel = (left) => (left > 0.66 ? 0 : left > 0.33 ? 1 : 2);

const PLINTH_SCALE = 0.79; // 받침대 모델(4.3칸)을 칸보다 작게 놓아 이웃과 떨어져 보이게 한다
const LINK_ASIDE = 1.45; // 위아래로 붙은 건물의 연결선은 가운데에서 이만큼 옆에 긋는다

// 새로 놓인 건물의 높이. 위에서 떨어져 한 번 톡 튄다.
function landingHeight(age) {
  if (age < DROP_TIME) return 7 * (1 - (age / DROP_TIME) ** 2);
  const bounce = (age - DROP_TIME) / 0.2;
  return bounce < 1 ? 0.5 * Math.sin(bounce * Math.PI) : 0;
}

// 놓을 자리로 가리킨 칸이나 고른 건물이 있는 줄. 없으면 -1. 광산에서는 유닛이 나가지 않으므로 뺀다.
function focusRow({ hover, selected, placing, lifted }, cells) {
  const choosing = placing !== null || lifted >= 0;
  const cell = choosing ? hover : selected;
  const kind = placing ?? cells[lifted >= 0 ? lifted : selected]?.kind;
  return cell < 0 || kind === MINE ? -1 : Math.floor(cell / COLS);
}

// 가리킨 칸에 그대로 놓았을 때의 건물들. 놓기 전에 연결을 미리 보여 줄 때 쓴다
function arranged(cells, { hover, placing, lifted }) {
  if (hover < 0 || (placing === null && lifted < 0)) return cells;
  const after = [...cells];
  if (lifted >= 0) [after[hover], after[lifted]] = [cells[lifted], cells[hover]];
  else after[hover] ??= { kind: placing };
  return after;
}

export class Scene {
  constructor(renderer) {
    this.renderer = renderer;
    this.facing = new Float32Array(MAX_UNITS); // 자리마다 유닛이 보고 있는 방향
    this.walk = new Float32Array(MAX_UNITS);
    this.bornAt = new Float32Array(MAX_UNITS);
    this.flashAt = new Float32Array(MAX_UNITS); // 맞아서 마지막으로 번쩍인 틱
    this.seen = new Int32Array(MAX_UNITS); // 이 자리에서 마지막으로 그린 유닛의 id
    this.decor = [];
    this.decorFor = '';
    this.reset();
  }

  reset() {
    this.clock = 0; // 게임이 흐른 시간(초). 멈추면 같이 멈춘다.
    this.time = 0; // 화면이 흐른 시간(초)
    this.heard = -1; // 마지막으로 사건을 읽은 틱
    this.loser = -1; // 진 진영. 아직 안 끝났으면 -1
    this.endedAt = 0;
    this.over = 0; // 승패가 난 뒤 흐른 시간(초)
    this.seen.fill(0);
    this.corpses = [];
    this.pieces = [];
    this.rings = [];
    this.pillars = [];
    this.beams = [];
    this.heals = [];
    this.coins = [];
    this.rubble = []; // 무너진 탑의 잔해
    this.wallHitAt = new Float32Array(2 * ROWS).fill(LONG_AGO); // 성벽 토막이 마지막으로 맞은 때
    this.wallDownAt = new Float32Array(2 * ROWS).fill(Infinity); // 토막이 무너진 때. 서 있으면 Infinity
    this.towerHitAt = [LONG_AGO, LONG_AGO]; // 탑이 마지막으로 맞은 때
    this.towerShotAt = [LONG_AGO, LONG_AGO]; // 마지막으로 쏜 때
    this.towerShots = []; // 탑이 쏘아 아직 날아가고 있는 것
    this.enterAt = new Float32Array(2 * ROWS).fill(LONG_AGO); // 길마다 마지막으로 유닛이 들어온 때
    this.musterAt = LONG_AGO; // 마지막으로 모든 건물이 유닛을 내보내기 시작한 때
    this.nextSpawn = 0; // 다음에 유닛이 나올 틱
    this.bonus = [0, 0]; // 다음 틱에 유닛이 나온다면 진영마다 더 벌 골드
    this.homes = null; // 지난 프레임에 칸마다 있던 건물
    this.upgrades = null; // 지난 프레임의 진영마다 올린 업그레이드 단계의 합
    this.built = new WeakMap(); // 건물 → { at 나타난 때, merged 합성으로 나왔는지 }
  }

  absorb(match) {
    const { battle, tick } = match;
    for (const event of battle.events ?? []) {
      if (event.kind === 'die') this.addCorpse(event);
      else if (event.kind === 'burst') this.addBlast(event);
      else if (event.kind === 'rise') this.addRise(event);
      else if (event.kind === 'wall') this.addWallHit(event);
      else if (event.kind === 'tower') this.addTowerHit(event);
      else if (event.kind === 'merge') this.addMerge(event);
      else if (event.kind === 'heal') this.addHeal(event);
      else if (event.kind === 'bomb') this.addBomb(event, RACE_LOOK[match.sides[1 - event.side].race].debris);
      else if (event.kind === 'chest') this.addPrize(event);
    }
    if (battle.events) battle.events.length = 0;

    if (tick === this.heard) return; // 판이 끝나면 같은 틱이 되풀이된다
    this.heard = tick;
    // 유닛이 적으면 한 틱에 다 나와서, 건물에 남은 수(queue)만 보아서는 나온 줄도 모르고 지나간다
    if (match.spawnAt !== this.nextSpawn) {
      if (this.nextSpawn) {
        this.musterAt = this.clock;
        match.sides.forEach(({ cells }, side) => this.addCoins(cells, side, this.bonus[side]));
      }
      this.nextSpawn = match.spawnAt;
    }
    this.bonus = match.sides.map((_, side) => match.income(side) - SPAWN_INCOME);
    this.towerShots = this.towerShots.filter((shot) => {
      if (shot.lands <= tick) this.addTowerBlast(shot, RACE_LOOK[match.sides[shot.side].race].light);
      return shot.lands > tick;
    });
    for (const shot of battle.shots) {
      if (shot.born !== tick) continue;
      if (shot.type === TOWER) {
        this.towerShotAt[shot.side] = this.clock;
        this.towerShots.push(shot);
      } else if (UNITS[shot.type].shot === 'beam') this.addBeam(shot, battle); // 한 틱 만에 닿으므로 잠깐 남겨 둔다
    }
  }

  // ── 사건 → 효과 ──────────────────────────────

  addCorpse({ slot, type, side, x, y, bombed }) {
    const unit = UNITS[type];
    if (this.corpses.length >= MAX_CORPSES) this.corpses.shift();
    const height = hoverHeight(unit, this.seen[slot]);
    this.corpses.push({
      model: unit.model, scale: unit.size, side, x, height, z: y, angle: this.facing[slot], walk: this.walk[slot],
      at: this.clock,
    });
    if (bombed !== undefined) return; // 폭탄의 불길이 대신한다
    this.scatter(unit.size > 1.2 ? 5 : 3, x, height + 0.9 * unit.size, y, RACE_LOOK[unit.race].debris, {
      speed: 2.6, up: 3.2, size: 0.15 * unit.size,
    });
  }

  addBlast({ type, x, y }) {
    const unit = UNITS[type];
    if (!unit.shot) { // 크게 휘두르는 근접 공격은 흙먼지만 내고, 불의 정령이 치면 불똥이 튄다
      if (unit.element === 'fire') {
        this.scatter(3, x, 0.7, y, FIRE_COLOR, { speed: 3, up: 3.6, size: 0.2, life: 0.4, glow: 1 });
      } else {
        this.scatter(3, x, 0.3, y, DUST_COLOR, { speed: 3, up: 2, size: 0.2, life: 0.4 });
      }
      return;
    }
    const color = BEAM_LOOK[unit.model]?.color ?? shotLook(unit).blast;
    this.addRing(x, y, unit.splash * 2.2, color, 0.35);
    this.scatter(6, x, 0.5, y, color, { speed: 4.5, up: 4, size: 0.26, life: 0.45, glow: color === DUST_COLOR ? 0 : 1 });
    if (unit.shot === 'beam') return;
    this.scatter(2, x, 0.6, y, SMOKE_COLOR, { speed: 1.4, up: 2, size: 0.34, life: 0.7, gravity: -1.5 });
  }

  // 둘레의 아군을 치료하는 빛. 여럿이 모여 치료해도 뿌옇게 덮이지 않게, 이미 빛나는 자리 곁에는 더하지 않는다.
  addHeal({ side, x: healer, y }) {
    if (this.heals.length >= MAX_HEALS) return;
    const x = healer - outward(side) * 1.6; // 맞붙은 적까지 밝히지 않게 아군이 선 뒤쪽으로 물린다
    if (this.heals.some((heal) => (heal.x - x) ** 2 + (heal.z - y) ** 2 < 9)) return;
    this.heals.push({ x, z: y, at: this.clock });
    this.scatter(3, x, 1.4, y, HOLY_COLOR, { speed: 0.6, up: 2.8, size: 0.2, life: 0.8, glow: 1, gravity: 0, wide: 3.4 });
  }

  // 더 번 골드만큼의 금화가 건물 위로 솟는다
  addCoins(cells, side, count) {
    const homes = [...cells.keys()].filter((c) => cells[c] && cells[c].kind !== MINE);
    if (!homes.length) return;
    for (let k = 0; k < count; k++) {
      const c = homes[Math.floor(Math.random() * homes.length)];
      this.coins.push({
        side, x: cellX(side, c) + (Math.random() - 0.5) * 2, z: cellY(c) + (Math.random() - 0.5) * 2,
        at: this.clock + 0.1 + k * 0.05,
      });
    }
  }

  addRise({ x, y }) {
    this.addRing(x, y, 2.2, SOUL_COLOR, 0.5);
    this.scatter(5, x, 0.2, y, SOUL_COLOR, { speed: 0.9, up: 2.6, size: 0.14, life: 0.7, glow: 1, gravity: 0 });
  }

  addWallHit({ side, row, x, y }) {
    this.wallHitAt[side * ROWS + row] = this.clock;
    this.scatter(1, x, 1.6, y, FIRE_COLOR, { speed: 2.4, up: 2.4, size: 0.2, life: 0.35, glow: 1 });
  }

  addTowerHit({ side, x, y }) {
    this.towerHitAt[side] = this.clock;
    this.scatter(1, x, 1 + Math.random() * 3, y, FIRE_COLOR, { speed: 3, up: 3, size: 0.24, life: 0.4, glow: 1 });
  }

  // 탑이 쏜 것이 닿았다. 날아가는 시간이 짧으므로, 지나온 길에 빛줄기를 잠깐 남겨 누가 쏘았는지 보인다.
  addTowerBlast({ x0, y0, x1, y1 }, color) {
    this.addRing(x1, y1, 6, color, 0.45);
    this.scatter(11, x1, 0.8, y1, color, { speed: 5, up: 5.5, size: 0.36, life: 0.5, glow: 1 });
    if (this.beams.length >= MAX_FLASHES) return;
    this.beams.push({
      x0, y0: TOWER_TOP, z0: y0 + TOWER_FRONT, x1, y1: 1.2, z1: y1, bend: 0, color, width: TOWER_LINE, at: this.clock, life: 0.35,
    });
  }

  // 폭탄이 우리 쪽 끝에서 가운데까지 차례로 터진다
  addBomb({ side }, debris) {
    const from = -outward(side) * EDGE;
    const long = EDGE + BOMB_PAST;
    const along = 7;
    for (let row = 0; row < ROWS; row++) {
      for (let k = 0; k < along; k++) {
        const x = from + (outward(side) * long * (k + 0.3 + Math.random() * 0.4)) / along;
        const z = laneY(row) + (Math.random() - 0.5) * 3;
        this.addExplosion(x, z, 1.05 + Math.random() * 0.35, debris, (k + Math.random()) * 0.07);
      }
    }
    this.addRing(from + (outward(side) * long) / 2, 0, 1.2 * long, FIRE_COLOR, 0.9);
  }

  // 진영이 골드 상자를 열었다
  addPrize({ side, x, y }) {
    this.addRing(x, y, 9, GOLD_COLOR, 0.7);
    this.addPillar(x, y, 3.4, 13, [0.42, 0.27, 0.05], 0.9, 0);
    this.scatter(24, x, 1.4, y, GOLD_COLOR, { speed: 4, up: 9, size: 0.26, life: 1, glow: 1 });
    for (let k = 0; k < CHEST_GOLD / 3; k++) {
      this.coins.push({
        side, x: x + (Math.random() - 0.5) * 5, z: y + (Math.random() - 0.5) * 3.4, at: this.clock + k * 0.035,
      });
    }
  }

  // 업그레이드를 올린 진영의 탑과 전장에 있는 유닛이 금빛으로 반짝인다
  addUpgrade({ battle }, side) {
    const x = -outward(side) * TOWER_X;
    this.addPillar(x, 0, 6, 16, [0.4, 0.27, 0.06], 1.1, 0);
    this.addRing(x, 0, 20, GOLD_COLOR, 0.8);
    for (let i = 0; i < battle.top; i++) {
      if (!battle.id[i] || battle.side[i] !== side) continue;
      this.scatter(1, battle.x[i], 1.2, battle.y[i], GOLD_COLOR, { speed: 0.5, up: 4, size: 0.2, life: 0.8, glow: 1, gravity: 1 });
    }
  }

  // 성벽 한 토막이 무너진다. 흙먼지는 벽이 부서지는 순간과, 뒤로 넘어가 땅을 치는 순간에 인다.
  addBreach(side, row, debris) {
    const x = -outward(side) * WALL;
    const z = laneY(row);
    this.addRing(x, z, 20, DUST_COLOR, 0.8);
    for (const [along, delay] of [[-2, 0], [2, 0.14]]) this.addExplosion(x, z + along, 0.9, debris, delay);
    for (const along of [-3, -1, 1, 3]) {
      this.scatter(8, x, 2, z + along, debris, { speed: 5, up: 8, size: 0.6, life: 1.1, wide: 1.6 });
      this.scatter(5, x, 0.8, z + along, DUST_COLOR, { speed: 3.4, up: 3, size: 1.3, life: 1, gravity: 1, wide: 2 });
      this.scatter(6, x - outward(side) * 3.5, 0.4, z + along, DUST_COLOR, {
        speed: 5, up: 3, size: 1.5, life: 1.1, gravity: 1, wide: 3, delay: 0.4,
      });
    }
  }

  addMerge({ side, cell }) {
    const x = cellX(side, cell);
    const z = cellY(cell);
    this.addRing(x, z, 8, GOLD_COLOR, 0.6);
    this.scatter(26, x, 1.2, z, GOLD_COLOR, { speed: 4, up: 8, size: 0.24, life: 0.9, glow: 1 });
  }

  // 전설 건물이 나온 자리에 솟는 금빛 기둥
  addLegend(x, z, delay) {
    this.addPillar(x, z, 4.6, 15, [0.42, 0.27, 0.05], 1.7, delay);
    this.addPillar(x, z, 2.2, 21, [0.34, 0.26, 0.1], 1.4, delay);
    this.addRing(x, z, 11, GOLD_COLOR, 0.9, delay);
    this.scatter(40, x, 0.6, z, GOLD_COLOR, { speed: 3, up: 13, size: 0.3, life: 1.3, glow: 1, delay });
  }

  // 불길과 연기와 파편이 한꺼번에 터진다. y는 터지는 높이다.
  addExplosion(x, z, power, debris, delay, y = 1.2) {
    if (y < 2) {
      this.addPillar(x, z, 4.5 * power, 7 * power, [0.95, 0.5, 0.14], 0.35, delay);
      this.addRing(x, z, 8 * power, FIRE_COLOR, 0.45, delay);
    }
    const wide = 2.6;
    const count = (n) => Math.ceil(n * power);
    this.scatter(count(12), x, y, z, FIRE_COLOR, {
      speed: 5 * power, up: 8 * power, size: 0.6 * power, life: 0.6, glow: 1, wide, delay,
    });
    this.scatter(count(7), x, y, z, SMOKE_COLOR, {
      speed: 1.6, up: 6, size: 0.8 * power, life: 1.4, glow: 1, gravity: -2, wide, delay,
    });
    this.scatter(count(8), x, y, z, debris, {
      speed: 5 * power, up: 9 * power, size: 0.5 * power, life: 1.2, wide, delay,
    });
  }

  addRing(x, z, size, color, life, delay = 0) {
    if (this.rings.length < MAX_FLASHES) this.rings.push({ x, z, size, color, life, at: this.clock + delay });
  }

  addPillar(x, z, size, height, color, life, delay) {
    if (this.pillars.length < MAX_FLASHES) this.pillars.push({ x, z, size, height, color, life, at: this.clock + delay });
  }

  // 조각을 사방으로 흩뿌린다. up은 땅에서 잰 높이가 아니라 솟는 빠르기, y는 그 자리의 땅에서 잰 높이다.
  // wide는 흩어져 나오는 자리의 넓이, delay는 나올 때까지 기다리는 시간이다.
  scatter(count, x, y, z, color, { speed, up, size, life = 0.6, glow = 0, gravity = 11, wide = 0, delay = 0 }) {
    const floor = floorAt(z);
    for (let k = 0; k < count && this.pieces.length < MAX_PIECES; k++) {
      const a = Math.random() * 2 * Math.PI;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.pieces.push({
        x: x + (Math.random() - 0.5) * wide, y: floor + y, z: z + (Math.random() - 0.5) * wide, floor,
        vx: Math.cos(a) * v, vy: up * (0.5 + Math.random() * 0.7), vz: Math.sin(a) * v,
        size: size * (0.7 + Math.random() * 0.6), spin: a, color, glow, gravity,
        at: this.clock + delay, life: life * (0.7 + Math.random() * 0.5),
      });
    }
  }

  addBeam(shot, battle) {
    if (this.beams.length >= MAX_FLASHES) return;
    const unit = UNITS[shot.type];
    const alive = shot.target >= 0 && battle.id[shot.target] === shot.targetId;
    const struck = alive ? UNITS[battle.type[shot.target]] : null;
    const { width, bend, color } = BEAM_LOOK[unit.model];
    this.beams.push({
      x0: shot.x0, y0: hoverHeight(unit) + 1.35 * unit.size, z0: shot.y0,
      x1: shot.x1, y1: struck ? hoverHeight(struck, shot.targetId) + 0.8 * struck.size : 1.1, z1: shot.y1,
      bend: (Math.random() - 0.5) * bend, color, width, at: this.clock, life: 0.2,
    });
  }

  // 승패가 난 순간, 진 쪽이 무너지는 차례를 한꺼번에 정해 둔다
  startEnding(match) {
    this.loser = 1 - match.winner;
    this.endedAt = this.clock;
    const side = this.loser;
    const { race, cells } = match.sides[side];
    const { debris } = RACE_LOOK[race];
    this.pieces.splice(0, this.pieces.length - 400); // 터지는 조각이 들어갈 자리를 비운다

    // 탑 곳곳이 터지다가 뒤로 넘어가고, 넘어간 자리를 따라 흙먼지가 일고 잔해가 깔린다
    const x = -outward(side) * TOWER_X;
    for (let k = 0; k < 7; k++) {
      this.addExplosion(x + (Math.random() - 0.5) * 4, 1 + (Math.random() - 0.5) * 3, 0.9, debris, k * 0.13, 1 + ((k * 5) % 8));
    }
    const lands = TIP_AT + 0.33 * TIP_TIME;
    const [dx, dz] = [-Math.sin(TOWER_TURN) * outward(side), -Math.cos(TOWER_TURN)]; // 넘어가는 쪽
    this.addRing(x + dx * 4, dz * 4, 34, DUST_COLOR, 0.9, lands);
    for (let far = 0; far < 12; far += 1.5) {
      this.scatter(9, x + dx * far, 0.6, dz * far, DUST_COLOR, {
        speed: 6.5, up: 4.5, size: 1.7, life: 1.4, gravity: 1.5, wide: 4, delay: lands,
      });
      this.scatter(6, x + dx * far, 1, dz * far, debris, { speed: 6, up: 9, size: 0.8, life: 1.3, wide: 3, delay: lands });
      for (let k = 0; k < 4; k++) {
        const size = 0.7 + Math.random() * 0.9;
        const shade = 0.6 + Math.random() * 0.35;
        this.rubble.push({
          x: x + dx * far + (Math.random() - 0.5) * 4.4, y: size * 0.22, z: dz * far + (Math.random() - 0.5) * 4.4, size,
          yaw: Math.random() * 3, pitch: (Math.random() - 0.5) * 0.9, color: (k % 2 ? debris : STONE_COLOR).map((v) => v * shade),
          at: this.clock + lands + 0.1,
        });
      }
    }
    cells.forEach((building, c) => {
      if (building) this.addExplosion(cellX(side, c), cellY(c), 0.6, debris, buildingBurnsAt(c));
    });
  }

  // 지난 프레임까지 서 있던 성벽 토막이 무너졌는지 체력으로 알아낸다. 처음 그릴 때 이미 무너져 있으면 잔해만 보인다.
  noticeBreaches(match, first) {
    match.sides.forEach(({ race, walls }, side) => {
      walls.forEach((hp, row) => {
        const index = side * ROWS + row;
        if (hp > 0 || this.wallDownAt[index] < Infinity) return;
        this.wallDownAt[index] = first ? LONG_AGO : this.clock;
        if (!first) this.addBreach(side, row, RACE_LOOK[race].debris);
      });
    });
  }

  // 지난 프레임에 없던 건물을 찾는다. 새로 놓은 것은 떨어지고, 합성으로 나온 것은 그 자리에서 부푼다.
  noticeBuildings(match, first) {
    const homes = this.homes ?? [[], []];
    match.sides.forEach(({ cells }, side) => {
      cells.forEach((building, c) => {
        if (!building || this.built.has(building)) return;
        const merged = Boolean(homes[side][c]);
        this.built.set(building, { at: first ? LONG_AGO : this.clock, merged });
        if (first) return;
        const x = cellX(side, c);
        const z = cellY(c);
        const delay = merged ? 0 : DROP_TIME;
        if (!merged) this.scatter(14, x, 0.2, z, DUST_COLOR, { speed: 6, up: 2.4, size: 0.38, life: 0.5, wide: 2.6, delay });
        if (UNITS[building.kind]?.level === 3) this.addLegend(x, z, delay);
        GEM_ROWS[building.gems].forEach(([name, aside], k) => {
          this.scatter(7, x + aside, 1.3, z + GEM_FRONT, GEM_COLORS[name], {
            speed: 1.8, up: 5, size: 0.2, life: 0.6, glow: 1, delay: GEM_WAIT + k * GEM_STEP,
          });
        });
      });
      homes[side] = [...cells];
    });
    this.homes = homes;
  }

  // 새로 올린 업그레이드를 찾는다. first면 처음 그리는 판이라 이미 있던 것이다
  noticeUpgrades(match, first) {
    const upgrades = match.sides.map((me) => me.upgrades.reduce((sum, level) => sum + level, 0));
    upgrades.forEach((sum, side) => {
      if (!first && sum > this.upgrades[side]) this.addUpgrade(match, side);
    });
    this.upgrades = upgrades;
  }

  // ── 그리기 ──────────────────────────────────

  draw(match, camera, { time, part, ticks, look = IDLE_LOOK, me = 0 }) {
    const { renderer } = this;
    const ended = match.winner >= 0;
    // 판이 끝나면 틱이 더 흐르지 않으므로, 결말은 화면의 시간으로 이어 간다
    const passed = ended ? Math.min(0.1, Math.max(0, time - this.time)) : ticks / TICK_RATE;
    this.clock += passed;
    this.time = time;
    if (ended && this.loser < 0) this.startEnding(match);
    this.over = ended ? this.clock - this.endedAt : 0;
    const now = match.tick + part + this.over * TICK_RATE;
    const first = !this.homes; // 판을 처음 그릴 때 이미 있던 건물과 잔해는 그대로 둔다
    this.noticeBreaches(match, first);
    this.noticeBuildings(match, first);
    this.noticeUpgrades(match, first);

    const [left, right] = [match.sides[me].race, match.sides[1 - me].race]; // 화면의 왼쪽과 오른쪽
    renderer.begin(camera, time, me === 1);
    renderer.soil(RACE_LOOK[left].soil, RACE_LOOK[right].soil);
    this.drawDecor(left, right, me === 1);
    for (let side = 0; side < 2; side++) {
      const { cells } = match.sides[side];
      const mine = side === look.side;
      const pick = mine ? MY_PICK : FOE_PICK;
      let looking = IDLE_LOOK;
      // 상대 기지에는 고른 건물만 표시한다. 고른 사이에 합성 재료로 쓰여 사라졌으면 표시도 없어진다.
      if (this.loser < 0) looking = mine ? look : { ...IDLE_LOOK, selected: cells[look.foe] ? look.foe : -1 };
      const focus = focusRow(looking, cells);
      this.drawLanes(match, side, focus, pick);
      this.drawWalls(match, side, passed);
      this.drawTower(match, side, me, passed);
      if (this.loser < 0 && match.canBomb(side)) this.drawBomb(side);
      this.drawBase(match, side, looking, focus, pick, passed);
    }
    this.drawChest(match, now);
    if (look.aiming && this.loser < 0) this.drawAim(look.side);
    this.drawUnits(match, now, part, passed);
    this.drawCorpses();
    this.drawShots(match, now, passed);
    this.drawEffects(passed);
    renderer.end();
  }

  drawUnits(match, now, part, passed) {
    const { battle: b } = match;
    const { renderer, facing, walk, seen, bornAt, flashAt, clock, time, loser, over } = this;
    const turn = 1 - Math.exp(-14 * passed);
    const stride = loser < 0 ? passed * TICK_RATE * STRIDE : 0; // 판이 끝나면 걸음을 멈춘다
    for (let i = 0; i < b.top; i++) {
      const id = b.id[i];
      if (!id) continue;
      const type = b.type[i];
      const unit = UNITS[type];
      const side = b.side[i];
      const cheering = loser >= 0 && side !== loser;
      const ahead = side === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (seen[i] !== id) {
        seen[i] = id;
        facing[i] = ahead;
        walk[i] = (id * 1.7) % 6.28;
        bornAt[i] = clock;
        flashAt[i] = b.hurtAt[i];
      }
      const dx = b.x[i] - b.oldX[i];
      const dy = b.y[i] - b.oldY[i];
      let x = b.oldX[i] + dx * part;
      let z = b.oldY[i] + dy * part;
      const moved = Math.sqrt(dx * dx + dy * dy);
      walk[i] += (moved * stride) / unit.size;

      // 공격하는 동안에는 적이나 성벽을 보고, 아니면 가는 쪽을 본다. 이기면 화면 쪽을 본다.
      const since = now - b.struckAt[i];
      let want = facing[i];
      if (cheering) {
        want = ((id % 7) - 3) * 0.3;
      } else if (since < unit.period + 4) {
        const t = b.target[i];
        want = t >= 0 && b.id[t] === b.targetId[i] ? Math.atan2(b.x[t] - x, b.y[t] - z) : ahead;
      } else if (moved > 0.05) {
        want = Math.atan2(dx, dy);
      }
      let diff = (want - facing[i]) % (2 * Math.PI);
      if (diff > Math.PI) diff -= 2 * Math.PI;
      else if (diff < -Math.PI) diff += 2 * Math.PI;
      facing[i] += diff * turn;

      const age = clock - bornAt[i];
      let y = 0;
      if (unit.flying) {
        y = hoverHeight(unit, id) + Math.sin(time * 3 + id) * 0.12;
        const off = Math.abs(Math.abs(x) - WALL - FORT_BACK) / 5; // 성벽까지의 거리. 1보다 작으면 넘어가는 중이다
        const row = laneAt(z);
        if (off < 1 && this.wallDownAt[(x < 0 ? 0 : ROWS) + row] === Infinity) {
          const over = unit.size > 1.3 ? 1 : Math.min(1, Math.max(0, Math.abs(z - laneY(row)) - 2)); // 0이면 성문 밑, 1이면 망루 위
          y += (UNDER_GATE + (OVER_WALL - UNDER_GATE) * over) * (1 - off * off) ** 2;
        }
      }
      if (type === RISEN) {
        y = age < 0.5 ? -1.7 * (1 - age * 2) : 0; // 땅에서 솟아오른다
      } else if (age < LEAVE_TIME && Math.abs(x) > EDGE - 4) {
        // 규칙은 전장의 끝에 한 줄로 세우지만, 화면에서는 맵 바깥의 길에서 몇씩 달려 들어와 제자리로 퍼진다
        const out = Math.min(1, (age - (id % 8) * 0.07) / (LEAVE_TIME - 0.5));
        if (out <= 0) continue; // 아직 들어오지 않았다
        const left = (1 - out) ** 2;
        x += left * (-outward(side) * ENTER_FROM - x);
        z += left * 0.6 * (laneY(laneAt(z)) - z);
        walk[i] += passed * 14;
      }
      // 여럿에게 계속 맞아도 0.4초에 한 번만 번쩍인다. 그러지 않으면 앞줄 전체가 뿌옇게 보인다.
      if (b.hurtAt[i] - flashAt[i] >= 8) flashAt[i] = b.hurtAt[i];
      const flash = 1 - (now - flashAt[i]) / 1.5;
      let fall = flash > 0 ? -0.18 * flash : 0;
      const cold = Math.min(1, Math.max(0, (b.coldUntil[i] - now) / 6)); // 풀릴 때는 서서히 제 색으로 돌아온다
      const pace = 1 - (1 - CHILL_SPEED) * cold; // 공격하는 그림도 그만큼 느려진다. 걸음은 움직인 거리를 따른다.
      let hit = Math.min(1, (since * pace) / Math.min(9, unit.period * 0.9));

      if (cheering) { // 제자리에서 뛰며 무기를 흔든다
        y += Math.abs(Math.sin(time * 6.5 + id)) * 0.7 * unit.size;
        hit = (time * 1.4 + id * 0.37) % 1;
      } else if (loser >= 0) { // 진 쪽은 하나둘 쓰러진다
        const down = (over - 0.2 - (id % 13) * 0.12) / CORPSE_TIME;
        if (down >= 1) continue;
        if (down > 0) {
          fall = down;
          y *= Math.max(0, 1 - down * 4);
        }
      }
      renderer.model(unit.model, x, y, z, facing[i], unit.size, side, walk[i], hit, fall, cold);
    }
  }

  drawCorpses() {
    const { clock, renderer } = this;
    let kept = 0;
    for (const corpse of this.corpses) {
      const fall = (clock - corpse.at) / CORPSE_TIME;
      if (fall >= 1) continue;
      this.corpses[kept++] = corpse;
      const y = corpse.height * Math.max(0, 1 - fall * 4); // 날던 유닛은 떨어진다
      renderer.model(
        corpse.model, corpse.x, y, corpse.z, corpse.angle, corpse.scale, corpse.side, corpse.walk, 1, Math.max(0.001, fall),
      );
    }
    this.corpses.length = kept;
  }

  // 두 점을 잇는 가는 막대
  drawLine(x0, y0, z0, x1, y1, z1, width, [r, g, b], glow) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dz = z1 - z0;
    const flat = Math.sqrt(dx * dx + dz * dz);
    this.renderer.cube(
      (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(dx, dz), -Math.atan2(dy, flat),
      width, width, Math.sqrt(flat * flat + dy * dy), r, g, b, glow,
    );
  }

  drawShots(match, now, passed) {
    const { battle } = match;
    for (const shot of battle.shots) {
      const unit = UNITS[shot.type];
      const tower = shot.type === TOWER;
      const style = tower ? TOWER_SHOT : shotLook(unit);
      const p = (now - shot.born) / (shot.lands - shot.born);
      if (!style || p < 0 || p >= 1) continue;
      const alive = shot.target >= 0 && battle.id[shot.target] === shot.targetId;
      const struck = alive ? UNITS[battle.type[shot.target]] : null;
      const y0 = tower ? TOWER_TOP : hoverHeight(unit) + 1.15 * unit.size;
      const z0 = tower ? shot.y0 + TOWER_FRONT : shot.y0;
      const y1 = struck ? hoverHeight(struck, shot.targetId) + 0.8 * struck.size : shot.target < 0 ? 1.8 : 0.9;
      const dx = shot.x1 - shot.x0;
      const dz = shot.y1 - z0;
      const far = Math.sqrt(dx * dx + dz * dz) || 0.01;
      const arc = far * style.arc;
      const x = shot.x0 + dx * p;
      const y = y0 + (y1 - y0) * p + 4 * arc * p * (1 - p);
      const z = z0 + dz * p;
      const climb = y1 - y0 + 4 * arc * (1 - 2 * p);
      const grow = tower ? 1 : 0.8 + 0.2 * unit.size;
      const color = tower ? RACE_LOOK[match.sides[shot.side].race].light : style.color;
      this.renderer.cube(
        x, y, z, Math.atan2(dx, dz), -Math.atan2(climb, far),
        style.w * grow, style.w * grow, style.d * grow, ...color, style.glow,
      );
      if (tower) this.drawLine(shot.x0, y0, z0, x, y, z, TOWER_LINE, color, 1);
      if (style.trail && Math.random() < passed * (tower ? 50 : 12)) {
        const smoke = unit.shot === 'shell';
        this.scatter(1, x, y, z, smoke ? [0.55, 0.52, 0.5] : color, {
          speed: 0.5, up: 0.4, size: style.w * 0.7, life: 0.4, glow: smoke ? 0 : 1, gravity: 0,
        });
      }
    }
  }

  drawEffects(passed) {
    const { renderer, clock, time } = this;
    let kept = 0;
    for (const piece of this.pieces) {
      const age = (clock - piece.at) / piece.life;
      if (age >= 1) continue;
      this.pieces[kept++] = piece;
      if (age < 0) continue; // 아직 나올 때가 아니다
      piece.vy -= piece.gravity * passed;
      piece.x += piece.vx * passed;
      piece.y += piece.vy * passed;
      piece.z += piece.vz * passed;
      // 언덕과 전장은 따로 움직이므로 조각도 절벽을 넘지 않고 되튄다
      if (floorAt(piece.z) !== piece.floor) {
        piece.z = CLIFF + (piece.floor ? -0.05 : 0.05);
        piece.vz *= -0.3;
      }
      const floor = 0.06 + piece.floor;
      if (piece.y < floor) {
        piece.y = floor;
        piece.vx *= 0.8;
        piece.vz *= 0.8;
        piece.vy = Math.abs(piece.vy) * 0.3;
      }
      const size = piece.size * (1 - age * age);
      const spin = piece.spin + age * 6;
      renderer.cube(piece.x, piece.y, piece.z, spin, spin, size, size, size, ...piece.color, piece.glow);
    }
    this.pieces.length = kept;

    for (const { x, y, z, size, yaw, pitch, color, at } of this.rubble) {
      if (clock >= at) renderer.cube(x, y, z, yaw, pitch, size, size * 0.7, size * 1.3, ...color);
    }

    this.rings = this.rings.filter((ring) => clock - ring.at < ring.life);
    for (const { x, z, size, color, at, life } of this.rings) {
      if (clock < at) continue;
      const age = (clock - at) / life;
      const wide = size * (0.35 + 0.65 * Math.sqrt(age));
      renderer.mark('ring', x, z, wide, wide, ...color, 0.85 * (1 - age));
    }

    this.heals = this.heals.filter((heal) => clock - heal.at < HEAL_TIME);
    for (const { x, z, at } of this.heals) {
      const bright = Math.sin(Math.PI * Math.sqrt((clock - at) / HEAL_TIME));
      renderer.mark('glow', x, z, 2 * HEAL_RANGE, 2 * HEAL_RANGE, ...HOLY_COLOR, 0.28 * bright);
    }

    this.coins = this.coins.filter((coin) => clock - coin.at < COIN_TIME);
    for (const { side, x, z, at } of this.coins) {
      if (clock < at) continue;
      const age = (clock - at) / COIN_TIME;
      const size = Math.min(1, age * 8, (1 - age) * 4);
      renderer.model('coin', x, floorAt(z) + 2 + 4.5 * age * (2 - age), z, age * 14 + x, size, side);
    }

    this.pillars = this.pillars.filter((pillar) => clock - pillar.at < pillar.life);
    for (const { x, z, size, height, color, at, life } of this.pillars) {
      if (clock < at) continue;
      const age = (clock - at) / life;
      const wide = size * (1 - 0.5 * age);
      renderer.light(x, floorAt(z), z, time * 0.8, wide, height * Math.min(1, age * 7), wide, ...color, 1 - age * age);
    }

    this.beams = this.beams.filter((beam) => clock - beam.at < 0.8 * beam.life);
    for (const { x0, y0, z0, x1, y1, z1, bend, color, width, at, life } of this.beams) {
      const thick = width * (1 - (clock - at) / life);
      if (!bend) {
        this.drawLine(x0, y0, z0, x1, y1, z1, thick, color, 1);
        continue;
      }
      const mx = (x0 + x1) / 2 + bend * 0.5;
      const my = (y0 + y1) / 2 + Math.abs(bend) * 0.4;
      const mz = (z0 + z1) / 2 - bend;
      this.drawLine(x0, y0, z0, mx, my, mz, thick, color, 1);
      this.drawLine(mx, my, mz, x1, y1, z1, thick, color, 1);
    }
  }

  // ── 성벽과 탑 ────────────────────────────────

  // 유닛이 들어오는 맵의 끝과, 고른 건물의 유닛이 지나갈 길. focus는 그 길의 번호(없으면 -1), pick은 그 색이다.
  drawLanes(match, side, focus, pick) {
    const { renderer, clock, time } = this;
    const { race, cells } = match.sides[side];
    const mustering = clock - this.musterAt < 0.3;
    cells.forEach((building, c) => {
      if (!building || building.kind === MINE || !(building.queue || mustering)) return;
      this.enterAt[side * ROWS + Math.floor(c / COLS)] = clock;
    });
    const entrance = (row, color, power) => {
      const x = -outward(side) * (EDGE - 1.6);
      renderer.mark('disc', x, laneY(row), 11, LANE_WIDTH + 1, ...color, 0.6 * power);
      renderer.mark('ring', x, laneY(row), 6.6, 6.6, ...color, 0.85 * power);
    };
    for (let row = 0; row < ROWS && this.loser < 0; row++) {
      // 유닛이 들어오는 동안 빛나고, 다 들어오면 서서히 어두워진다
      const open = Math.min(1, 1 - (clock - this.enterAt[side * ROWS + row] - 0.7) / 0.5);
      if (open > 0) entrance(row, RACE_LOOK[race].light, open * (0.75 + 0.25 * Math.sin(time * 9 + row)));
      else if (row === focus) entrance(row, pick.guide, 0.8 + 0.1 * Math.sin(time * 4));
    }
    if (focus < 0) return;
    const long = EDGE - 2;
    renderer.mark('lane', outward(side) * (long / 2 - EDGE), laneY(focus), outward(side) * long, LANE_WIDTH - 0.6, ...pick.lane);
  }

  // 전장 한가운데의 골드 상자. 자물쇠가 풀릴 때까지 바닥의 금빛이 차오르고, 풀리면 뚜껑이 열리고 빛기둥이 선다.
  // 유닛에 둘러싸여도 어디 있는지 보이게 금화를 높이 띄우고 둘레를 밝힌다
  drawChest(match, now) {
    if (match.chest < 0) return;
    const { renderer, time } = this;
    const z = laneY(match.chest);
    const open = match.tick >= match.chestAt;
    const age = now - match.chestAt + CHEST_WAIT; // 나타난 뒤로 흐른 틱
    const full = Math.min(1, age / CHEST_WAIT);
    renderer.mark('ring', 0, z, 8, 8, ...GOLD_COLOR, 0.95);
    renderer.mark('disc', 0, z, 9 * full, 9 * full, ...GOLD_COLOR, open ? 0.75 + 0.2 * Math.sin(time * 6) : 0.55);
    if (open) renderer.light(0, 0, z, time * 0.8, 2.6, 13, 2.6, 0.42, 0.28, 0.07, 0.8 + 0.15 * Math.sin(time * 6));
    const y = landingHeight(age / TICK_RATE) + (open ? 0.25 + 0.2 * Math.sin(time * 6) : 0);
    renderer.model(open ? 'chestOpen' : 'chest', 0, y, z, 0.25, 1.55, 0);
    renderer.model('coin', 0, y + 4.2 + 0.25 * Math.sin(time * 3), z, time * 2.4, 2, 0);
    renderer.mark('glow', 0, z, 10, 10, ...GOLD_COLOR, 0.25 + 0.05 * Math.sin(time * 3));
    // 두 기지 사이에도 같은 금화를 띄워서, 어느 줄의 유닛이 상자로 가는지 알려 준다
    const row = cellY(match.chest * COLS);
    renderer.mark('glow', 0, row, 9, 7, ...GOLD_COLOR, 0.6 + 0.15 * Math.sin(time * 3));
    renderer.model('coin', 0, BASE_HEIGHT + 1.4 + 0.25 * Math.sin(time * 3), row, time * 2.4, 2.3, 0);
  }

  // 폭탄을 쓸 수 있는 진영의 탑 위에 폭탄이 떠 있다. 상대에게 있는지도 전장만 보고 안다
  drawBomb(side) {
    const { renderer, time } = this;
    const x = -outward(side) * TOWER_X;
    const y = TOWER_TOP + 1.2 + 0.3 * Math.sin(time * 2.4);
    renderer.model('bomb', x, y, 0, 0.5 * Math.sin(time * 1.3), 2.1, side);
    const spark = 0.45 + 0.2 * Math.sin(time * 17);
    renderer.cube(x + 0.95, y + 3.55, 0, time * 5, time * 3, spark, spark, spark, ...FIRE_COLOR, 1);
  }

  // 폭탄이 닿는 곳을 붉게 칠한다
  drawAim(side) {
    const long = EDGE + BOMB_PAST;
    const pulse = 0.55 + 0.12 * Math.sin(this.time * 6);
    for (let row = 0; row < ROWS; row++) {
      this.renderer.mark('zone', outward(side) * (long / 2 - EDGE), laneY(row), outward(side) * long, LANE_WIDTH - 0.3, 0.9, 0.16, 0.06, pulse);
    }
  }

  // 맞는 동안 0과 1 사이를 오가며 깜빡이고, 그치면 0.35초 만에 0이 된다
  heat(hitAt) {
    return Math.max(0, 1 - (this.clock - hitAt) / 0.35) * (0.55 + 0.45 * Math.sin(this.clock * 9));
  }

  drawWalls(match, side, passed) {
    const { renderer, clock } = this;
    const { race, walls } = match.sides[side];
    const x = -outward(side) * WALL;
    const ahead = (outward(side) * Math.PI) / 2;
    walls.forEach((hp, row) => {
      const z = laneY(row);
      const index = side * ROWS + row;
      const fall = (clock - this.wallDownAt[index]) / FALL_TIME; // 0부터 1까지 무너진다
      if (fall > 0.25) renderer.model(`ruin-${race}`, x, 0, z, ahead, 1, side);
      if (fall >= 1) return;
      const down = fall >= 0;
      const worn = down ? 2 : wornLevel(hp / WALL_HP);
      // 맞는 동안 붉게 깜빡여서, 어느 길이 뚫리고 있는지 멀리서도 보인다
      const heat = down ? 0 : this.heat(this.wallHitAt[index]);
      if (heat) renderer.mark('disc', x, z, 9, LANE_WIDTH, 1, 0.12, 0.06, 0.6 * heat);
      renderer.model(`wall-${race}-${worn}`, x, 0, z, ahead, 1, side, 0, 1, down ? Math.max(0.001, fall) : heat ? -1 - 0.35 * heat : 0);
      if (!down) this.smolder(worn, x - outward(side) * FORT_BACK, 3.4, z + (Math.random() - 0.5) * 6.4, passed);
    });
    for (const way of [-1, 1]) {
      renderer.model(`post-${race}`, x - outward(side) * FORT_BACK, 0, way * HALF_DEPTH, way > 0 ? 0 : Math.PI, 1, side);
    }
  }

  drawTower(match, side, me, passed) {
    const { renderer, clock, time } = this;
    const { race, hp } = match.sides[side];
    const { light } = RACE_LOOK[race];
    const x = -outward(side) * TOWER_X;
    const angle = outward(side) * TOWER_TURN;
    const lost = side === this.loser;
    const tip = lost ? (this.over - TIP_AT) / TIP_TIME : -1; // 0부터 1까지 뒤로 넘어가 땅에 묻힌다
    if (tip > 0.3) renderer.model(`tower-${race}-3`, x, 0, 0, angle, TOWER_SIZE, side);
    if (tip >= 1) {
      this.burn(x, 0, passed);
      return;
    }
    const worn = lost ? 2 : wornLevel(hp / TOWER_HP);
    const heat = lost ? 0 : this.heat(this.towerHitAt[side]);
    if (!lost) {
      // 발밑의 고리는 진영 색이고 둘레의 빛은 종족의 빛이다. 유닛에 둘러싸여도 지킬 것이 어디 있는지 보인다.
      renderer.mark('disc', x, 0, 21, 18, ...light, 0.36 + 0.05 * Math.sin(time * 2));
      renderer.mark('ring', x, 0, 10, 10, ...TEAM_COLORS[side === me ? 0 : 1], 0.95);
      renderer.light(x, TOWER_TOP - 1, 0, time * 0.3, 2.2, 8, 2.2, ...light, 0.24);
    }
    if (heat) renderer.mark('disc', x, 0, 15, 14, 1, 0.12, 0.06, 0.7 * heat);
    const shake = lost && tip < 0 ? 0.14 * Math.sin(this.over * 60) : 0;
    const sink = 8 * Math.max(0, tip - 0.5);
    renderer.model(
      `tower-${race}-${worn}`, x + shake, -sink, 0, angle, TOWER_SIZE, side, 0, 1, tip > 0 ? tip : heat ? -1 - 0.35 * heat : 0,
    );
    const shine = 1 - (clock - this.towerShotAt[side]) / 0.22;
    if (shine > 0) { // 쏘는 순간 꼭대기가 별 모양으로 번쩍인다
      for (const yaw of [0, 0.785]) {
        renderer.cube(x, TOWER_TOP, TOWER_FRONT, yaw, yaw, 2.4 * shine, 2.4 * shine, 2.4 * shine, ...light, 1);
      }
    }
    for (let k = 0; k < 2 && tip < 0; k++) {
      this.smolder(worn, x + (Math.random() - 0.5) * 3.4, 3 + Math.random() * 5, 0.5 + Math.random() * 1.8, passed);
    }
  }

  // 부서질수록 연기가 짙어지고, 무너지기 직전에는 불이 붙는다
  smolder(worn, x, y, z, passed) {
    if (!worn) return;
    if (Math.random() < passed * 3 * worn) {
      const shade = SMOKE_SHADES[Math.floor(Math.random() * SMOKE_SHADES.length)];
      this.scatter(1, x, y, z, shade, { speed: 0.6, up: 3.4, size: 0.62, life: 1.5, gravity: -1 });
    }
    if (worn === 2 && Math.random() < passed * 18) {
      this.scatter(1, x, y - 0.5, z, FIRE_COLOR, { speed: 0.6, up: 2.8, size: 0.6, life: 0.6, glow: 1, gravity: -2 });
    }
  }

  // ── 기지 ────────────────────────────────────

  drawBase(match, side, look, focus, pick, passed) {
    const { renderer, time } = this;
    const { race, cells } = match.sides[side];
    const { hover, selected, placing, lifted } = look;
    const choosing = placing !== null || lifted >= 0; // 놓을 자리를 고르는 중
    const bob = Math.sin(time * 5) * 0.12;
    const [w, d] = [CELL_WIDTH - 0.35, CELL_DEPTH - 0.35];
    const mustering = this.clock - this.musterAt < 0.6;

    // 유닛이 같은 길로 나가는 한 줄
    if (focus >= 0) {
      const long = COLS * CELL_WIDTH;
      const middle = -outward(side) * (BASE_SPLIT + long / 2);
      renderer.mark('cell', middle, cellY(focus * COLS), long + 0.5, CELL_DEPTH + 0.1, ...pick.guide, 0.6);
    }

    for (let c = 0; c < CELLS; c++) {
      const building = cells[c];
      const x = cellX(side, c);
      const z = cellY(c);
      if (choosing && (!building || c === hover)) {
        renderer.mark('cell', x, z, w, d, 1, 1, 1, c === hover ? 1 : 0.6 + 0.08 * Math.sin(time * 5));
      } else if (!building) {
        renderer.mark('cell', x, z, w, d, 1, 0.97, 0.92, 0.36);
      } else if (c === hover) {
        renderer.mark('cell', x, z, w, d, 1, 0.97, 0.8, 0.7);
      }
      if (c === selected) renderer.mark('ring', x, z, 5.2, 5.2, ...pick.ring, 1);
      if (!building) continue;

      // 건물을 끌고 있으면 놓았을 때의 자리에 미리 보여 준다. 그 칸에 있던 건물과는 자리를 맞바꾼다.
      let at = c;
      if (lifted >= 0 && hover >= 0) at = c === lifted ? hover : c === hover ? lifted : c;
      const bx = cellX(side, at);
      const bz = cellY(at);
      const burnt = side === this.loser ? this.over - buildingBurnsAt(c) : 0; // 0보다 크면 불타는 중
      const { at: since, merged } = this.built.get(building);
      const age = this.clock - since;
      let y = 0;
      let grow = 1;
      if (c === lifted) y = 1.3 + bob;
      else if (!merged) y = landingHeight(age);
      else if (age < 0.3) grow = 1 + 0.25 * Math.sin((age / 0.3) * Math.PI);
      if ((building.queue || mustering) && building.kind !== MINE && this.loser < 0) {
        grow += 0.06 * Math.abs(Math.sin(time * 14 + c)); // 유닛을 내보내는 동안 들썩인다
      }
      this.drawBuilding(building.kind, race, side, bx, y, bz, grow, Math.min(0.5, Math.max(0, burnt)));
      if (burnt > 0) this.burn(bx, bz, passed);
      else if (building.miners) this.drawMiners(building.miners, race, side, bx, bz);
      else if (building.gems) this.drawGems(building, side, bx, y, bz, age);
      // 합칠 수 있는 건물은 칸이 금빛으로 빛난다. 도는 상자는 뒷줄과 앞쪽의 속성 보석을 가리지 않게 옆에 둔다.
      if (side === look.side && c !== lifted && match.canMerge(side, c)) {
        renderer.mark('cell', bx, bz, w, d, ...GOLD_COLOR, 0.8 + 0.2 * Math.sin(time * 4));
        renderer.cube(bx + 2, BASE_HEIGHT + 0.8 + bob, bz + 0.2, time * 2.4, 0.785, 0.6, 0.6, 0.6, ...GOLD_COLOR, 1);
      }
    }

    // 새로 놓을 건물을 가리키는 빈칸에 미리 보여 준다
    if (placing !== null && hover >= 0 && !cells[hover]) {
      this.drawBuilding(placing, race, side, cellX(side, hover), 0.5 + bob, cellY(hover), 1);
    }
    if (RACES[race].links && side !== this.loser) this.drawLinks(arranged(cells, look), side);
  }

  // 낮은 받침대 위에 그 건물이 내보내는 유닛을 동상처럼 세운다. 건물은 늘 카메라를 마주 본다. y는 언덕에서 잰 높이다.
  drawBuilding(kind, race, side, x, y, z, grow, fall = 0) {
    const { renderer } = this;
    const scale = PLINTH_SCALE * grow;
    if (kind === MINE) {
      renderer.model('mine', x, BASE_HEIGHT + y, z, 0, scale, side);
      return;
    }
    const { model, level, flying } = UNITS[kind];
    renderer.model(`low-${race}${level}`, x, BASE_HEIGHT + y, z, 0, scale, side);
    // 동상은 되도록 크게 세운다. 한쪽으로만 긴 무기나 날개는 받침대 밖으로 조금 나와도 된다.
    const { width, height, depth } = renderer.size(model);
    const reach = 0.6 * Math.max(width, depth) + 0.4 * Math.min(width, depth);
    const fit = Math.min((3.4 + level * 0.3) / reach, (2.8 + level * 0.2) / height);
    const float = flying && !fall ? 0.35 + Math.sin(this.time * 2 + x + z) * 0.12 : 0;
    const top = BASE_HEIGHT + y + PLINTH[level] * LOW * scale + float;
    renderer.model(model, x, top, z, outward(side) * 0.75, fit * grow, side, 0, 1, fall); // 가운데 쪽으로 비스듬히 선다
  }

  // 물려받은 속성을 받침대 앞에 띄운다. 합성한 순간에는 하나씩 차례로 돋아난다.
  drawGems({ kind, gems }, side, x, y, z, age) {
    const floor = BASE_HEIGHT + y + PLINTH[UNITS[kind].level] * LOW * PLINTH_SCALE;
    GEM_ROWS[gems].forEach(([name, aside], k) => {
      const grown = Math.min(1, (age - GEM_WAIT - k * GEM_STEP) / 0.35);
      if (grown <= 0) return;
      const size = Math.sin(grown * 2.1) / Math.sin(2.1); // 조금 크게 부풀었다가 제 크기가 된다
      const float = 0.45 + 0.08 * Math.sin(this.time * 2.6 + k * 1.3);
      this.renderer.model(ELEMENTS[name].gem, x + aside, floor + float * grown, z + GEM_FRONT, 0, size, side);
    });
  }

  burn(x, z, passed) {
    if (Math.random() < passed * 7) {
      this.scatter(1, x, 2, z, SMOKE_COLOR, { speed: 0.7, up: 5, size: 0.7, life: 1.7, glow: 1, gravity: -2, wide: 2.4 });
    }
    if (Math.random() < passed * 22) {
      this.scatter(1, x, 1.1, z, FIRE_COLOR, { speed: 0.6, up: 3.2, size: 0.55, life: 0.7, glow: 1, gravity: -2, wide: 2.8 });
    }
  }

  // 광부가 광산 앞을 드나들며 금을 나른다
  drawMiners(count, race, side, x, z) {
    const { renderer, time } = this;
    for (let k = 0; k < count; k++) {
      const t = (time * 0.22 + k / count) % 1;
      const out = t < 0.5; // 금을 들고 나오는 중
      const way = out ? t * 2 : 2 - t * 2;
      const mx = x + (k - (count - 1) / 2) * 0.85 * way;
      const mz = z + 0.9 + way * 1.5;
      renderer.model(RACE_LOOK[race].miner, mx, BASE_HEIGHT, mz, out ? 0 : Math.PI, 0.66, side, time * 9 + k);
      if (out) renderer.cube(mx, BASE_HEIGHT + 1.55, mz, time + k, 0.4, 0.3, 0.27, 0.3, ...GOLD_COLOR);
    }
  }

  // 붙어 있는 기계 건물 사이에 빛나는 선을 잇는다. 위아래로 붙은 건물의 가운데는 앞 건물이 가리므로 양옆에 한 줄씩 긋는다
  drawLinks(cells, side) {
    const pulse = 0.15 + 0.04 * Math.sin(this.time * 5);
    const y = BASE_HEIGHT + 0.4;
    const linked = (c) => cells[c] && cells[c].kind !== MINE;
    for (let c = 0; c < CELLS; c++) {
      if (!linked(c)) continue;
      const x = cellX(side, c);
      const z = cellY(c);
      if (c % COLS < COLS - 1 && linked(c + 1)) this.drawLine(x, y, z, cellX(side, c + 1), y, z, pulse, SPARK_COLOR, 1);
      if (c + COLS < CELLS && linked(c + COLS)) {
        for (const aside of [-LINK_ASIDE, LINK_ASIDE]) this.drawLine(x + aside, y, z, x + aside, y, cellY(c + COLS), pulse, SPARK_COLOR, 1);
      }
    }
  }

  // ── 장식 ────────────────────────────────────

  // left와 right는 화면에서 왼쪽과 오른쪽에 있는 종족이다
  drawDecor(left, right, mirrored) {
    const key = `${left} ${right} ${mirrored}`;
    if (this.decorFor !== key) {
      this.decorFor = key;
      this.decor = this.plantDecor([left, right]);
      // 장식은 어느 진영에서 보든 화면의 같은 자리에 있어야 하므로, 렌더러가 뒤집을 만큼 미리 뒤집어 둔다
      if (mirrored) this.decor = this.decor.map(([name, x, z, angle, scale, side]) => [name, -x, z, -angle, scale, 1 - side]);
    }
    for (const [name, x, z, angle, scale, side] of this.decor) {
      this.renderer.model(name, x, floorAt(z), z, angle, scale, side);
    }
  }

  // 전장과 기지를 가리지 않는 바깥쪽에만 심는다
  plantDecor(races) {
    const list = [];
    const random = seededRandom(7);
    const plant = (name, x, z, scale, side = 0) => {
      if (Math.abs(z - CLIFF) < 2.2) z += z < CLIFF ? -2.2 : 2.2; // 절벽에 걸치지 않게 한다
      list.push([name, x, z, random() * 6.28, scale * (0.8 + random() * 0.5), side]);
    };

    // 가로로 way ± reach 안에 count개를 고르게 늘어놓을 때 k번째의 자리
    const along = (k, count, reach) => ((2 * (k + random() * 0.8)) / count - 1) * reach;
    // 길이 숲을 지나 맵으로 들어오므로, 나무는 길과 길 사이에만 선다
    const besideRoad = (z) => {
      const lane = laneY(laneAt(z));
      return Math.abs(z) > HALF_DEPTH || Math.abs(z - lane) > 3 ? z : lane + (z < lane ? -3.6 : 3.6);
    };
    const halfAt = (z) => (z < CLIFF ? BASE_HALF : FIELD_HALF); // 그 자리에서 기지나 전장이 끝나는 곳
    for (let k = 0; k < 82; k++) plant('pine', along(k, 82, BASE_HALF + 38), BASE_BACK - 5 - random() * 20, 1.25); // 언덕 뒤의 숲
    for (let k = 0; k < 43; k++) plant('pine', along(k, 43, FIELD_HALF + 28), HALF_DEPTH + 9 + random() * 9, 1.15); // 앞쪽 숲
    for (const way of [-1, 1]) {
      for (let k = 0; k < 28; k++) {
        const z = besideRoad(BASE_BACK - 2 + k * 2.5 + random() * 2);
        plant('pine', way * (halfAt(z) + 5 + random() * 24), z, 1.2);
      }
    }
    for (let k = 0; k < 27; k++) plant('rock', along(k, 27, EDGE), HALF_DEPTH + 1.7 + random() * 1.6, 0.9);
    for (let k = 0; k < 6; k++) plant('rock', (random() - 0.5) * 1.2, BASE_BACK + 1.5 + k * 3.7, 0.5); // 두 기지 사이
    races.forEach((race, side) => {
      const way = side === 0 ? -1 : 1;
      const { decor } = RACE_LOOK[race];
      const pick = (k) => decor[k % decor.length];
      for (let k = 0; k <= COLS; k++) {
        plant(pick(k), way * (4 + k * CELL_WIDTH + random() * 1.5), BASE_BACK - 1.6 - random() * 1.2, 1, side);
      }
      for (let k = 0; k < 4; k++) plant(pick(k), way * (BASE_HALF + 1.5 + random()), BASE_BACK + 2 + k * 5, 1, side);
      for (let k = 0; k <= ROWS; k++) plant(pick(k), way * (EDGE + 1.6), laneY(k - 0.5), 0.9, side); // 유닛이 들어오는 길목의 양옆
    });
    return list;
  }
}
