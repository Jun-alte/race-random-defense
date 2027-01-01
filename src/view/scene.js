// 판의 상태를 그림으로 바꾼다. 유닛, 건물, 효과를 렌더러에 넘기기만 하고 규칙의 상태는 고치지 않는다.
// 좌표는 규칙의 것을 그대로 쓴다(규칙의 y가 화면의 z). 1번 진영에서 볼 때 좌우를 뒤집는 일은 렌더러가 맡는다.

import { adjacentBuildings, buildingLane, fitsAt, moveTargets, occupants, spanOf } from '../rules/board.js';
import { MAX_UNITS } from '../rules/battle.js';
import { TRI_X, TRI_BASES, TRI_BOMB_RADIUS, triPoint, triWall } from '../rules/triangle-map.js';
import {
  BOMB_PAST, DUEL_FIELD, CELLS, CHEST_GOLD, CHEST_WAIT, CHILL_SPEED, COLS, COLUMN_DELAY, EDGE, HALF_DEPTH, HEAL_RANGE, LANE_WIDTH, MINE, RACES,
  RISEN, ROWS, ROWS_PER_LANE, MINER_PERIOD, TICK_RATE, TOWER, TOWER_HP, GUARDIAN_HP, TOWER_X, UNIT_LIFETIME, UNITS, WALL, WALL_HP, laneY,
} from '../rules/data.js';
import { drawMineUpgrade } from './mine-upgrades.js';
import { FIELD_UNITS, LegendEffects, drawLegendUnit } from './legends.js';
import { drawCloseFx } from './close-fx.js';
import { drawVolleyFx, drawRayFx } from './volley-fx.js';
import { drawCasterShot, addCasterHit } from './caster-fx.js';
import { ImpactFx } from './impact-fx.js';
import { meleePose, swingTicks } from './melee.js';
import { rangedPose, shotHeight } from './ranged.js';
import { MISSILES, drawMissile } from './missiles.js';
import { ORBS, drawOrb } from './orbs.js';
import { RAY_STYLES, drawRay } from './rays.js';
import { FORT_BACK } from './fort.js';
import { drawBoardTrim, drawBrazier, drawWoodline, drawWard } from './bastion.js';
import { drawShipRail } from './starship.js';
import {
  BASE_BACK, BASE_HALF, BASE_HEIGHT, BASE_SPLIT, CELL_DEPTH, CELL_WIDTH, CLIFF, FIELD_HALF, HALL_X, YARD_X, YARD_Z, YARD_DEPTH, baseLaneY, cellX, cellY,
} from './layout.js';
import { TEAM_COLORS } from './look.js';
import { PLINTH } from './models.js';
import { guardianFor } from './guardian.js';
import { drawGuardianShot, guardianScale } from './guardian-fx.js';
import { LOW } from './scenery.js';
import { seededRandom } from './shape.js';

const MAX_CORPSES = 600;
const MAX_PIECES = 1600; // 파편, 불꽃, 연기 조각
const MAX_FLASHES = 200; // 바닥 고리, 빛줄기, 빛기둥은 저마다 이만큼까지
const MAX_BLINKS = 48; // 동시에 남아 있는 순간이동 잔상
const MAX_HEALS = 40; // 한꺼번에 빛나는 치료
const CORPSE_TIME = 1.1; // 쓰러져서 사라지기까지 걸리는 시간(초)
const HEAL_TIME = 0.7; // 치료하는 빛이 밝아졌다 스러지는 시간(초)
const COIN_TIME = 1.1; // 금화가 솟았다 사라지는 시간(초)
const DROP_TIME = 0.24; // 새 건물이 위에서 떨어지는 시간(초)
const STRIDE = 2.6; // 크기가 1인 유닛이 1만큼 걸을 때 다리가 흔들리는 각도(라디안). 크면 종종걸음을 친다
const LEAVE_TIME = 0.34; // 새로 나온 유닛이 모두 맵의 끝에서 달려 들어와 제자리에 서기까지 걸리는 시간(초)
const LONG_AGO = -100;
const IDLE_LOOK = { side: -1, hover: -1, selected: -1, placing: null, lifted: -1 };

const GOLD_COLOR = [1, 0.8, 0.27];
const SOUL_COLOR = [0.5, 1, 0.45]; // 언데드의 초록 빛
const SPARK_COLOR = [0.45, 0.93, 1]; // 기계족의 푸른 빛
const HOLY_COLOR = [1, 0.93, 0.6]; // 왕국군의 거룩한 빛
const FIRE_COLOR = [1, 0.58, 0.18];
const LEAF_COLOR = [0.6, 1, 0.55];
const SMOKE_COLOR = [0.5, 0.47, 0.48];
const SMOKE_SHADES = [0.36, 0.46, 0.56, 0.66].map((v) => [v, v * 0.95, v * 0.97]); // 한데 뭉쳐 보이지 않게 섞어 쓰는 연기 색
const DUST_COLOR = [0.78, 0.68, 0.5];
const STONE_COLOR = [0.74, 0.71, 0.66];

// 건물을 골랐을 때의 색. ring: 건물에 두르는 고리, guide: 같은 길로 나가는 줄과 길목의 빛, lane: 맵의 끝에서 뻗는 길과 그 진하기
const MY_PICK = { ring: [1, 0.92, 0.55], guide: [1, 0.95, 0.7], lane: [1, 0.95, 0.7, 0.55] };

// 종족마다 다른 겉모습. 성벽과 탑의 모델은 fort.js에 있다. decor는 기지 둘레에 번갈아 심는 장식이다.
const RACE_LOOK = {
  deep: {
    miner: 'minerPearl', decor: ['coralFan', 'pearlShell'],
    soil: [0.19,0.62,0.62], debris: [1,0.45,0.51], light: [0.5,1,0.94],
  },
  dragon: {
    miner: 'minerEmber', decor: ['magmaSpire', 'dragonEgg'],
    soil: [0.46,0.25,0.29], debris: [0.85,0.32,0.18], light: [1,0.65,0.22],
  },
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
  monster: {
    miner: 'minerHorn', decor: ['rock', 'monsterTotem'],
    soil: [0.76, 0.48, 0.33], debris: [0.8, 0.44, 0.24], light: FIRE_COLOR,
  },
  alien: {
    miner: 'minerOrbit', decor: ['alienBeacon'],
    soil: [0.38, 0.56, 0.68], debris: [0.5, 0.84, 0.93], light: SPARK_COLOR,
  },
  plant: {
    miner: 'minerLeaf', decor: ['blossom', 'mushroom', 'blossom', 'flower'],
    soil: [0.47, 0.68, 0.58], debris: [0.6, 0.78, 0.5], light: LEAF_COLOR,
  },
};

// 유닛별 투사체와 성벽·탑의 사격
const SHOT_LOOK = { ...MISSILES, ...ORBS, ...RAY_STYLES };
const WALL_SHOT = { arc: 0.08, w: 0.48, d: 1.6, glow: 1, trail: true };
const TOWER_SHOT = { arc: 0.02, w: 0.8, d: 2.6, glow: 1, trail: true }; // 탑이 쏘는 것. 색은 종족의 빛을 따른다
const TOWER_LINE = 0.36; // 탑의 꼭대기에서 거기까지 이어지는 빛줄기의 굵기
// 나는 유닛이 떠 있는 높이. 저마다 조금씩 달라야 떼로 날 때 겹쳐 보이지 않는다.
const hoverHeight = (unit, id = 2) => (unit.flying ? 1.1 + unit.size * 0.45 + ((id % 5) - 2) * 0.2 : 0);
const floorAt = (z) => (z < CLIFF ? BASE_HEIGHT : 0); // 그 자리의 땅 높이

const outward = (side) => (side === 0 ? 1 : -1); // 그 진영이 나아가는 쪽
const laneAt = (z) => Math.min(ROWS - 1, Math.max(0, Math.round(z / LANE_WIDTH + (ROWS - 1) / 2))); // 어느 길에 있는지

const ENTER_FROM = EDGE + 6; // 새로 나온 유닛이 달려 들어오기 시작하는 자리. 전장의 바깥이다
const UNDER_GATE = -0.8; // 작은 비행 유닛은 성문 밑으로 지나가서, 떼로 날아도 성벽을 덮지 않는다
const FALL_TIME = 1.5; // 성벽 토막이 뒤로 넘어가 잔해만 남기까지 걸리는 시간(초)
const TRI_TOWER_SCALE = 0.81;
const TRI_GATE_SCALE = 4 / LANE_WIDTH;
const TOWER_SIZE = 1.2; // 탑 모델의 배율. 지켜야 할 것이 한눈에 보이게 규칙의 자리보다 조금 크게 그린다
const TOWER_TURN = 0.7; // 탑이 바라보는 각도. 카메라와 적의 사이를 본다
const TOWER_TOP = 10.8; // 탑이 쏘는 높이
const TOWER_FRONT = 1.8; // 탑 꼭대기에서 카메라 쪽으로 이만큼 나온 자리에서 쏜다. 한가운데에서 쏘면 탑에 가린다

// 결말에서 진 쪽의 탑이 기울기 시작하는 때와 다 무너지기까지 걸리는 시간, 건물이 불타기 시작하는 때(초).
// 결과 창이 뜨는 2초 안에 탑이 땅에 쓰러지고 기지가 불탄다.
const TIP_AT = 0.7;
const TIP_TIME = 1.7;
const buildingBurnsAt = (cell) => 0.4 + (cell % COLS) * 0.09 + Math.floor(cell / COLS) * 0.03;

// 성벽과 탑의 부서진 정도. 남은 체력의 비율에 따라 온전하고(0), 여기저기 깨졌고(1), 무너지기 직전이다(2).
const wornLevel = (left) => (left > 0.66 ? 0 : left > 0.33 ? 1 : 2);

const PLINTH_SCALE = 0.79; // 받침대 모델(4.3칸)을 칸보다 작게 놓아 이웃과 떨어져 보이게 한다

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
  return cell < 0 || kind == null || kind === MINE ? -1 : buildingLane(cell, kind);
}

// 미리보기, 연결선, 밀물은 실제 건설·이동과 같은 배치를 사용한다.
function arranged(cells, at, { hover, placing, lifted, blocked }) {
  if (hover < 0 || (placing === null && lifted < 0)) return cells;
  if (lifted >= 0) {
    const move = moveTargets(cells, at, lifted, hover, blocked);
    if (!move) return cells;
    const after = cells.slice();
    after[move.from] = cells[move.to];
    after[move.to] = cells[move.from];
    return after;
  }
  if (!fitsAt(at, placing, hover, blocked)) return cells;
  const after = cells.slice();
  after[hover] = { kind: placing, ghost: true };
  return after;
}

export class Scene {
  constructor(renderer) {
    this.renderer = renderer;
    this.fxMode = 2;
    this.detail = 2;
    this.facing = new Float32Array(MAX_UNITS); // 자리마다 유닛이 보고 있는 방향
    this.altitude = new Float32Array(MAX_UNITS);
    this.walk = new Float32Array(MAX_UNITS);
    this.bornAt = new Float32Array(MAX_UNITS);
    this.flashAt = new Float32Array(MAX_UNITS); // 맞아서 마지막으로 번쩍인 틱
    this.seen = new Int32Array(MAX_UNITS); // 이 자리에서 마지막으로 그린 유닛의 id
    this.recoilAt = new Float32Array(MAX_UNITS);
    this.recoilX = new Float32Array(MAX_UNITS);
    this.recoilZ = new Float32Array(MAX_UNITS);
    this.reset();
  }

  reset() {
    this.field = DUEL_FIELD;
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
    this.legendEffects = new LegendEffects();
    this.impacts = new ImpactFx();
    this.tentacles = [];
    this.detail = this.fxMode;
    this.frameCost = 0;
    this.fxCamera = null;
    this.blinks = [];
    this.heals = [];
    this.coins = [];
    this.rubble = []; // 무너진 탑의 잔해
    this.wallHitAt = new Float32Array(3 * ROWS).fill(LONG_AGO); // 성벽 토막이 마지막으로 맞은 때
    this.wallDownAt = new Float32Array(3 * ROWS).fill(Infinity); // 토막이 무너진 때. 서 있으면 Infinity
    this.towerHitAt = [LONG_AGO, LONG_AGO, LONG_AGO]; // 탑이 마지막으로 맞은 때
    this.guardianShotAt = [LONG_AGO, LONG_AGO, LONG_AGO];
    this.guardianAim = [0, 0, 0];
    this.towerShotAt = [LONG_AGO, LONG_AGO, LONG_AGO]; // 마지막으로 쏜 때
    this.trioDown = [Infinity, Infinity, Infinity];
    this.towerShots = []; // 탑이 쏘아 아직 날아가고 있는 것
    this.enterAt = new Float32Array(3 * ROWS).fill(LONG_AGO); // 길마다 마지막으로 유닛이 들어온 때
    this.nextSpawn = 0; // 다음에 유닛이 나올 틱
    this.owner = null; // 개인전 및 삼각 전장의 실제 플레이어 번호
    this.bonus = 0;
    this.upgrades = 0;
    this.decorCache = new Map(); // 화면에 함께 그리는 진영의 장식
    this.built = new WeakMap(); // 건물 → 나타난 때
  }

  fxVisible(x,z) {
    const camera = this.fxCamera;
    return !camera || (camera.view === 'battle' && camera.unitVisible(this.fxMirrored ? -x : x,z));
  }

  absorb(match) {
    const { battle, tick } = match;
    this.field = battle.field ?? DUEL_FIELD;
    const three = match.sides.length === 3;
    this.legendEffects.read(battle.events, this.clock);
    for (const event of battle.events ?? []) {
      if (event.kind === 'tentacle') {
        if(this.tentacles.length < 72) this.tentacles.push({ ...event, at:this.clock });
        this.impacts.push(this.clock,event.tx,0.6,event.ty,[0.12,0.82,1],2.1,'blast');
      }
      else if (event.kind === 'guardianDown') {
        const { x, y, radius } = event;
        const tint = guardianFor(match, event.side).color;
        this.addRing(x, y, radius * 3.6, GOLD_COLOR, 0.65);
        this.scatter(26, x, radius, y, tint, { speed: 5, up: 6, size: 0.53, life: 0.87, glow: 1 });
      }
      else if (event.kind === 'die') this.addCorpse(event);
      else if (event.kind === 'burst') this.addBlast(event);
      else if (event.kind === 'castHit') addCasterHit(this, event, SHOT_LOOK[UNITS[event.type].model]);
      else if (event.kind === 'impact') {
        const source = FIELD_UNITS[event.type];
        const style = SHOT_LOOK[source.model];
        const target = FIELD_UNITS[event.victim];
        const height = (target.landing ? 0 : hoverHeight(target, event.id)) + 0.8 * target.size;
        const stone = source.model === 'plantUnit1', acid = source.model === 'monsterUnit1';
        this.impacts.push(this.clock,event.x,height,event.y,style.blast ?? style.color,1.24*source.size);
        if (stone || acid) {
          this.scatter(6,event.x,height,event.y,stone ? DUST_COLOR : style.color,{
            speed: stone ? 4.3 : 3.2, up: 3.6, size: stone ? 0.28 : 0.2, life: 0.36, glow: stone ? 0 : 1, gravity: 18,
          });
          if (acid) this.addRing(event.x,event.y,1.36,style.color,0.23);
        } else {
          this.scatter(3, event.x, height, event.y, style.blast ?? style.color, {
            speed: 2.6, up: 1.7, size: 0.16, life: 0.23, glow: 1, gravity: 5,
          });
        }
      }
      else if (event.kind === 'rise') this.addRise(event);
      else if (event.kind === 'wall') this.addWallHit(event);
      else if (event.kind === 'tower') this.addTowerHit(event);
      else if (event.kind === 'heal') this.addHeal(event, three);
      else if (event.kind === 'blink') this.addBlink(event, match.sides[event.side].race);
      else if (event.kind === 'dash') {
        this.scatter(4, event.x, 0.3, event.y, DUST_COLOR, { speed: 2.8, up: 1.5, size: 0.22, life: 0.28 });
      } else if (event.kind === 'skill' || event.kind === 'guard' || event.kind === 'drain') {
        const unit = FIELD_UNITS[event.type];
        const tint = event.kind === 'guard' && unit.race === 'deep' ? RACE_LOOK.deep.light : event.kind === 'guard' ? SPARK_COLOR : event.kind === 'drain' ? LEAF_COLOR : GOLD_COLOR;
        this.impacts.push(this.clock,event.x,event.kind === 'guard'?1.1:0.8,event.y,
          event.kind==='skill'?RACE_LOOK[unit.race].light:tint,unit.size*(event.kind==='skill'?2.3:1.38),'cast');
        this.scatter(3, event.x, hoverHeight(unit) + 1.25 * unit.size, event.y, tint,
          { speed: 2.1, up: 2.5, size: 0.18, life: 0.29, glow: 1, gravity: 4 });
      }
      else if (event.kind === 'bomb') {
        if (three) this.addTriBomb(event.side);
        else this.addBomb(event, RACE_LOOK[match.sides[1 - event.side].race].debris);
      }
      else if (event.kind === 'chest') this.addPrize(event);
    }
    if (battle.events) battle.events.length = 0;

    if (tick === this.heard) return; // 판이 끝나면 같은 틱이 되풀이된다
    this.heard = tick;
    // 유닛이 적으면 한 틱에 다 나와서, 건물에 남은 수(queue)만 보아서는 나온 줄도 모르고 지나간다
    const owner = this.owner;
    if (owner != null && match.spawnAt !== this.nextSpawn && this.nextSpawn && this.bonus > 0 &&
        (!match.rosters || match.activeSeat === (match.coopSeat ?? 0))) {
      this.addCoins(match.sides[owner].cells, three ? 0 : owner, this.bonus);
    }
    this.nextSpawn = match.spawnAt;
    if (owner != null) this.bonus = match.musterBonus(owner);
    this.towerShots = this.towerShots.filter((shot) => {
      if (shot.lands <= tick) this.addTowerBlast(shot, RACE_LOOK[match.sides[shot.side].race].light, three);
      return shot.lands > tick;
    });
    for (const shot of battle.shots) {
      if (shot.born !== tick || shot.caster) continue;
      if (shot.guardianShot) {
        this.guardianShotAt[shot.side] = this.clock;
        this.guardianAim[shot.side] = Math.atan2(shot.x1-shot.x0, shot.y1-shot.y0);
      } else if (shot.type === TOWER && !shot.fromWall) {
        this.towerShotAt[shot.side] = this.clock;
        this.towerShots.push(shot);
      } else if (UNITS[shot.type].shot === 'beam') this.addBeam(shot, battle); // 한 틱 만에 닿으므로 잠깐 남겨 둔다
    }
  }

  // ── 사건 → 효과 ──────────────────────────────

  // 종족의 칼날 빛은 잔상을, 진영 표식은 도착 위치를 알려 준다.
  addBlink({ side, x, y, fromX, fromY }, race) {
    const tint = race === 'alien' ? [0.78, 0.43, 1] : RACE_LOOK[race].light;
    this.impacts.push(this.clock,x,0.92,y,tint,2.35,'cast');
    this.addRing(fromX, fromY, 2.12, tint, 0.23);
    this.scatter(3, fromX, 1.04, fromY, tint, { speed: 1.8, up: 1.5, size: 0.17, life: 0.21, glow: 1 });
    this.scatter(5, x, 0.61, y, tint, { speed: 3.5, up: 3.7, size: 0.19, life: 0.34, glow: 1 });
    if (this.blinks.length < MAX_BLINKS) {
      this.blinks.push({ fromX, fromY, x, y, side, tint, at: this.clock, yaw: Math.atan2(x - fromX, y - fromY) });
    }
  }

  addCorpse({ slot, type, side, x, y, bombed }) {
    const unit = FIELD_UNITS[type];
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
    const unit = FIELD_UNITS[type];
    const flash = SHOT_LOOK[unit.model];
    this.impacts.push(this.clock,x,0.72,y,flash?.blast ?? flash?.color ?? RACE_LOOK[unit.race].light,
      Math.min(4.6,Math.max(1.7,unit.splash*0.93)), 'blast');
    if (!unit.shot) {
      this.scatter(3, x, 0.3, y, DUST_COLOR, { speed: 3, up: 2, size: 0.2, life: 0.4 });
      return;
    }
    const style = SHOT_LOOK[unit.model];
    const color = style.blast ?? style.color;
    this.addRing(x, y, unit.splash * 2.2, color, 0.35);
    this.scatter(6, x, 0.5, y, color, { speed: 4.5, up: 4, size: 0.26, life: 0.45, glow: color === DUST_COLOR ? 0 : 1 });
    if (unit.shot === 'beam') return;
    if (unit.model === 'alienUnit6') this.addRing(x, y, unit.splash * 1.5, style.color, 0.24, 0.08);
    if (ORBS[unit.model]) {
      this.scatter(4, x, 0.7, y, style.color, { speed: 1.8, up: 3, size: 0.2, life: 0.48, gravity: 3, glow: 1 });
      return;
    }
    this.scatter(2, x, 0.6, y, SMOKE_COLOR, { speed: 1.4, up: 2, size: 0.34, life: 0.7, gravity: -1.5 });
  }

  // 둘레의 아군을 치료하는 빛. 여럿이 모여 치료해도 뿌옇게 덮이지 않게, 이미 빛나는 자리 곁에는 더하지 않는다.
  addHeal({ side, x: healer, y, radius = HEAL_RANGE }, three) {
    if (this.heals.length >= MAX_HEALS) return;
    const x = three ? healer : healer - outward(side) * 1.6; // 세 방향에서 싸울 때는 시전자 중심으로 그린다
    if (this.heals.some((heal) => (heal.x - x) ** 2 + (heal.z - y) ** 2 < 9)) return;
    this.heals.push({ x, z: y, at: this.clock, radius });
    this.impacts.push(this.clock,x,0.55,y,LEAF_COLOR,1.62*radius,'heal');
    this.scatter(3, x, 1.4, y, LEAF_COLOR, { speed: 0.6, up: 2.8, size: 0.2, life: 0.8, glow: 1, gravity: 0, wide: 3.4 });
  }

  // 더 번 골드만큼의 금화가 건물 위로 솟는다
  addCoins(cells, side, count) {
    const homes = [...cells.keys()].filter((c) => cells[c] && cells[c].kind !== MINE);
    if (!homes.length) return;
    for (let k = 0; k < count; k++) {
      const c = homes[Math.floor(Math.random() * homes.length)];
      this.coins.push({
        side, base: true, x: cellX(side, c, spanOf(cells[c].kind)) + (Math.random() - 0.5) * 2, z: cellY(c, spanOf(cells[c].kind)) + (Math.random() - 0.5) * 2,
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
    this.impacts.push(this.clock,x,1.6,y,FIRE_COLOR,1.64,'blast');
    this.scatter(1, x, 1.6, y, FIRE_COLOR, { speed: 2.4, up: 2.4, size: 0.2, life: 0.35, glow: 1 });
  }

  addTowerHit({ side, x, y }) {
    this.towerHitAt[side] = this.clock;
    this.impacts.push(this.clock,x,2.15,y,FIRE_COLOR,1.97,'blast');
    this.scatter(1, x, 1 + Math.random() * 3, y, FIRE_COLOR, { speed: 3, up: 3, size: 0.24, life: 0.4, glow: 1 });
  }

  // 탑이 쏜 것이 닿았다. 날아가는 시간이 짧으므로, 지나온 길에 빛줄기를 잠깐 남겨 누가 쏘았는지 보인다.
  addTowerBlast({ x0, y0, x1, y1 }, color, three) {
    this.impacts.push(this.clock,x1,0.87,y1,color,2.2,'blast');
    this.addRing(x1, y1, 6, color, 0.45);
    this.scatter(11, x1, 0.8, y1, color, { speed: 5, up: 5.5, size: 0.36, life: 0.5, glow: 1 });
    if (this.beams.length >= MAX_FLASHES) return;
    this.beams.push({
      x0, y0: TOWER_TOP * (three ? TRI_TOWER_SCALE : 1), z0: y0 + (three ? 0 : TOWER_FRONT), x1, y1: 1.2, z1: y1, bend: 0, color, width: TOWER_LINE, at: this.clock, life: 0.35,
    });
  }

  addTriBomb(side) {
    const { x, y } = TRI_BASES[side];
    this.addRing(x, y, 2 * TRI_BOMB_RADIUS, FIRE_COLOR, 0.72);
    for (let band = 1; band <= 3; band++) {
      const radius = band * TRI_BOMB_RADIUS / 3.5;
      for (let k = 0; k < 5 * band; k++) {
        const angle = (k + 0.5 * band) * Math.PI * 2 / (5 * band);
        const px = x + radius * Math.sin(angle), py = y + radius * Math.cos(angle);
        if (Math.abs(px) < 40 && Math.abs(py) < HALF_DEPTH) {
          this.addExplosion(px, py, 0.86, STONE_COLOR, 0.105 * band + Math.random() * 0.05);
        }
      }
    }
  }

  // 폭탄이 우리 쪽 끝에서 가운데까지 차례로 터진다
  addBomb({ side }, debris) {
    const from = -outward(side) * EDGE;
    const long = EDGE + BOMB_PAST;
    const along = 7;
    for (let row = 0; row < ROWS; row++) {
      for (let k = 0; k < along; k++) {
        const x = from + (outward(side) * long * (k + 0.3 + Math.random() * 0.4)) / along;
        const z = this.field.laneY(row) + (Math.random() - 0.5) * 3 * this.field.scale;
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
    const { x, y: z } = battle.faceX ? TRI_BASES[side] : { x: -outward(side) * TOWER_X, y: 0 };
    this.addPillar(x, z, 6, 16, [0.4, 0.27, 0.06], 1.1, 0);
    this.addRing(x, z, 20, GOLD_COLOR, 0.8);
    for (let i = 0; i < battle.top; i++) {
      if (!battle.id[i] || battle.side[i] !== side) continue;
      this.scatter(1, battle.x[i], 1.2, battle.y[i], GOLD_COLOR, { speed: 0.5, up: 4, size: 0.2, life: 0.8, glow: 1, gravity: 1 });
    }
  }

  // 성벽 한 토막이 무너진다. 흙먼지는 벽이 부서지는 순간과, 뒤로 넘어가 땅을 치는 순간에 인다.
  addBreach(side, row, debris) {
    const x = -outward(side) * WALL;
    const z = this.field.laneY(row);
    this.addRing(x, z, 20, DUST_COLOR, 0.8);
    for (const [along, delay] of [[-2, 0], [2, 0.14]]) this.addExplosion(x, z + along * this.field.scale, 0.9, debris, delay);
    for (const along of [-3, -1, 1, 3]) {
      this.scatter(8, x, 2, z + along * this.field.scale, debris, { speed: 5, up: 8, size: 0.6, life: 1.1, wide: 1.6 });
      this.scatter(5, x, 0.8, z + along * this.field.scale, DUST_COLOR, { speed: 3.4, up: 3, size: 1.3, life: 1, gravity: 1, wide: 2 });
      this.scatter(6, x - outward(side) * 3.5, 0.4, z + along * this.field.scale, DUST_COLOR, {
        speed: 5, up: 3, size: 1.5, life: 1.1, gravity: 1, wide: 3, delay: 0.4,
      });
    }
  }

  // 전설 건물이 나온 자리에 솟는 금빛 기둥
  addLegend(x, z, delay) {
    this.addPillar(x, z, 4.6, 15, [0.42, 0.27, 0.05], 1.7, delay, true);
    this.addPillar(x, z, 2.2, 21, [0.34, 0.26, 0.1], 1.4, delay, true);
    this.addRing(x, z, 11, GOLD_COLOR, 0.9, delay, true);
    this.scatter(40, x, 0.6, z, GOLD_COLOR, { speed: 3, up: 13, size: 0.3, life: 1.3, glow: 1, delay, base: true });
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

  addRing(x, z, size, color, life, delay = 0, base = false) {
    if (this.rings.length < MAX_FLASHES) this.rings.push({ x, z, size, color, life, base, at: this.clock + delay });
  }

  addPillar(x, z, size, height, color, life, delay, base = false) {
    if (this.pillars.length < MAX_FLASHES) this.pillars.push({ x, z, size, height, color, life, base, at: this.clock + delay });
  }

  // 조각을 사방으로 흩뿌린다. up은 땅에서 잰 높이가 아니라 솟는 빠르기, y는 그 자리의 땅에서 잰 높이다.
  // wide는 흩어져 나오는 자리의 넓이, delay는 나올 때까지 기다리는 시간이다.
  scatter(count, x, y, z, color, { speed, up, size, life = 0.6, glow = 0, gravity = 11, wide = 0, delay = 0, base = false }) {
    const floor = this.field.scale > 1 ? (base ? BASE_HEIGHT : 0) : floorAt(z);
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
    const unit = FIELD_UNITS[shot.type];
    const alive = shot.target >= 0 && battle.id[shot.target] === shot.targetId;
    const struck = alive ? FIELD_UNITS[battle.type[shot.target]] : null;
    this.beams.push({
      x0: shot.x0, y0: hoverHeight(unit) + shotHeight(unit), z0: shot.y0,
      x1: shot.x1, y1: struck ? (struck.landing && !battle.airborne[shot.target] ? 0 : hoverHeight(struck, shot.targetId)) + 0.8 * struck.size : 1.1, z1: shot.y1,
      model: unit.model, ...RAY_STYLES[unit.model], skill: this.legendEffects.empowered(shot), at: this.clock,
    });
  }

  // 승패가 난 순간, 진 쪽이 무너지는 차례를 한꺼번에 정해 둔다
  startEnding(match) {
    this.loser = 1 - match.winner;
    this.endedAt = this.clock;
    const side = this.loser;
    const { debris } = RACE_LOOK[match.sides[side].race];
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
  }

  // 지난 프레임까지 서 있던 성벽 토막이 무너졌는지 체력으로 알아낸다. 처음 그릴 때 이미 무너져 있으면 잔해만 보인다.
  noticeBreaches(match, first) {
    match.sides.forEach(({ race, walls }, side) => {
      walls.forEach((hp, row) => {
        const index = side * ROWS + row;
        if (hp > 0 || this.wallDownAt[index] < Infinity) return;
        this.wallDownAt[index] = first ? LONG_AGO : this.clock;
        if (first) return;
        if (match.sides.length === 3) {
          const point = triWall(side, row);
          this.addExplosion(point.x, point.y, 0.62, RACE_LOOK[race].debris, 0);
        } else this.addBreach(side, row, RACE_LOOK[race].debris);
      });
    });
  }

  // 상대의 건설·강화는 화면에 알리지 않는다. 삼각 전장에서도 내 배치판의 좌표는 항상 0번이다.
  noticeHome(match, side, first) {
    const { cells, upgrades } = match.sides[side];
    cells.forEach((building, c) => {
      if (!building || this.built.has(building)) return;
      this.built.set(building, first ? LONG_AGO : this.clock);
      if (first) return;
      const x = cellX(side, c, spanOf(building.kind));
      const z = cellY(c, spanOf(building.kind));
      this.scatter(14, x, 0.2, z, DUST_COLOR, { speed: 6, up: 2.4, size: 0.38, life: 0.5, wide: 2.6, delay: DROP_TIME, base: true });
      if (UNITS[building.kind]?.level === 3) this.addLegend(x, z, DROP_TIME);
    });
    const sum = upgrades.reduce((total, level) => total + level, 0);
    if (!first && sum > this.upgrades) this.addUpgrade(match.trio ?? match, this.owner);
    this.upgrades = sum;
  }

  // ── 그리기 ──────────────────────────────────

  draw(match, camera, { time, part, ticks, look = IDLE_LOOK, me = 0, mineSound = null }) {
    const { renderer } = this;
    this.field = match.battle?.field ?? camera.field ?? DUEL_FIELD;
    const first = this.owner == null;
    this.owner = match.triangle ? match.player : me;
    this.hoveredEnemy = -1;
    const ended = match.winner >= 0;
    // 판이 끝나면 틱이 더 흐르지 않으므로, 결말은 화면의 시간으로 이어 간다
    const passed = ended ? Math.min(0.1, Math.max(0, time - this.time)) : ticks / TICK_RATE;
    this.fxCamera = camera;
    this.fxMirrored = me === 1 && !match.triangle;
    const dt = time - this.time;
    if(dt>0) this.frameCost += 0.08*(Math.min(dt,0.22)-this.frameCost);
    // 1회성 프레임 지연과 효과 단계의 잦은 전환을 피한다. 전투 틱과 명령 전송 주기는 그대로 둔다.
    const count=(match.trio ?? match).battle?.counts;
    const total=count ? count.reduce((sum,n)=>sum+n,0) : 0;
    const load=this.frameCost;
    this.detail = Math.min(this.fxMode, total>1400 || load>(this.detail===0?0.053:0.075) ? 0 :
      total>660 || load>(this.detail<2?0.028:0.041) ? 1 : 2);
    this.clock += passed;
    this.time = time;
    this.noticeHome(match, match.triangle ? 0 : me, first);
    this.noticeBreaches(match.trio ?? match, first);
    if (match.triangle) {
      this.drawTrio(match, camera, passed, part, ticks, look, mineSound, first);
      return;
    }
    // 시간 판정으로 패배한 진영의 성은 무너지지 않는다.
    if (ended && this.loser < 0 && match.sides[1 - match.winner]?.hp <= 0) this.startEnding(match);
    this.over = ended && this.loser >= 0 ? this.clock - this.endedAt : 0;
    const now = match.tick + part + this.over * TICK_RATE;
    const left = match.sides[me].race;
    renderer.begin(camera, time, me === 1);
    if (camera.view === 'home') {
      const base = look.preview ?? match.sides[me];
      this.drawHome(match, base, me, look, passed, now, ticks, camera, mineSound);
    } else {
      const right = match.sides[1 - me].race;
      renderer.soil(RACE_LOOK[left].soil, RACE_LOOK[right].soil);
      if (camera.deck) {
        drawShipRail(renderer, camera, this.field.halfDepth, me === 1, time);
      } else {
        if (this.field.scale > 1) this.drawWideBorder(match.sides[0].race, match.sides[1].race);
        else this.drawDecor(left, right, me === 1);
        drawWoodline(renderer,camera,this.field.halfDepth,me === 1);
      }
      for (let side = 0; side < 2; side++) {
        const focus = side === me && this.loser < 0 ? focusRow(look, match.sides[me].cells) : -1;
        this.drawLanes(match, side, focus, MY_PICK);
        this.drawWalls(match, side, passed);
        this.drawTower(match, side, me, passed);
        this.drawGuardian(match, side, side === me ? 0 : 1);
        if (this.loser < 0 && match.canBomb(side)) this.drawBomb(side);
      }
      this.drawChest(match, now);
      if (look.aiming && this.loser < 0) this.drawAim(look.side);
      this.drawUnits(match, now, part, passed, camera, me === 1, look.inspect);
      this.drawCorpses();
      this.drawShots(match, now, passed);
      this.drawBlinks(camera, me === 1);
    }
    this.drawEffects(passed);
    renderer.end();
  }

  // 공통 전장에서는 내 배치판만 따로 표시한다.
  drawTrio(match, camera, passed, part, ticks, look, mineSound, first) {
    const { renderer, time } = this;
    const { trio, player, enemy } = match;
    const now = trio.tick + part;
    renderer.begin(camera, time, false);
    if (camera.view === 'home') {
      const base = look.preview ?? match.sides[0];
      this.drawHome(match, base, 0, look, passed, now, ticks, camera, mineSound);
    } else {
      const [left, right] = match.sides.map(base => base.race);
      renderer.soil(RACE_LOOK[left].soil, RACE_LOOK[right].soil);
      if (camera.deck) drawShipRail(renderer, camera, HALF_DEPTH, false, time);
      else this.drawTrioBorder(trio);
      for (let side = 0; side < 3; side++) {
        this.drawTrioFort(trio, side, player, enemy, passed, first);
        this.drawGuardian(trio, side, side);
      }
      this.drawChest(trio, now);
      if (look.aiming && trio.alive[player]) {
        const { x, y } = TRI_BASES[player];
        const size = TRI_BOMB_RADIUS * 2;
        renderer.mark('ring', x, y, size, size, ...FIRE_COLOR, 0.64 + 0.13 * Math.sin(time * 6));
        renderer.mark('glow', x, y, size, size, 1, 0.14, 0.05, 0.55);
      }
      this.drawUnits(trio, now, part, passed, camera, false, look.inspect);
      this.drawCorpses();
      this.drawShots(trio, now, passed);
      this.drawBlinks(camera, false);
    }
    this.drawEffects(passed);
    renderer.end();
  }

  drawTrioBorder(trio) {
    if (!this.triDecor) {
      const random = seededRandom(1357);
      this.triDecor = [];
      const plant = (name, x, z, scale) => this.triDecor.push([name, x, 0, z, random() * 6.28, scale, 0]);
      for (const way of [-1, 1]) {
        for (let k = 0; k < 42; k++) {
          const z = -HALF_DEPTH + k * (HALF_DEPTH * 2 + 4) / 41;
          const x = way * (TRI_X + 2.4 + random() * 7);
          plant('pine', x, z, 0.85 + random() * 0.87);
          if (k % 3 === 0) plant('rock', way * (TRI_X + 0.65 + random()), z, 0.43 + random() * 0.41);
        }
      }
      for (let k = 0; k < 40; k++) {
        const x = (TRI_X + 1) * (2*k/39-1);
        plant('pine', x, HALF_DEPTH + 5 + random() * 4, 0.68 + random() * 0.53);
        plant(k % 4 === 0 ? 'pine' : 'rock', x, -HALF_DEPTH - 1.18, 0.55 + random() * 0.63);
      }
    }
    for (const piece of this.triDecor) this.renderer.model(...piece);
    for (let side = 0; side < 3; side++) {
      const { decor } = RACE_LOOK[trio.sides[side].race];
      for (const way of [-1, 1]) {
        const p = triPoint(side, -3.45, way * 5.55);
        this.renderer.model(decor[way < 0 ? 0 : 1] ?? decor[0], p.x, 0, p.y, way * 0.6, 0.72, side);
      }
    }
  }

  drawTrioFort(trio, side, player, enemy, passed, first) {
    const { renderer, clock, time } = this;
    const { race, hp, walls } = trio.sides[side];
    const { light, debris } = RACE_LOOK[race];
    const { x, y: z, dx, dy } = TRI_BASES[side];
    const angle = Math.atan2(dx, dy);
    const lost = !trio.alive[side] || hp <= 0;
    if (lost && this.trioDown[side] === Infinity) {
      this.trioDown[side] = first ? LONG_AGO : clock;
      if (!first) {
        for (let k = 0; k < 6; k++) {
          this.addExplosion(x + Math.cos(k * 2.3) * 1.6, z + Math.sin(k * 2.3) * 1.6,
            0.85, debris, 0.115 * k, 1 + k);
        }
        this.addRing(x, z, 13, DUST_COLOR, 0.64, 0.6);
      }
    }
    // 소환 지점은 실제 배치 행에 맞춘다. 여러 유닛이 잇따라 나와도 행당 원 하나만 유지한다.
    if (!lost) {
      for (let row = 0; row < ROWS; row++) {
        const pulse = 1 - (clock - this.enterAt[side * ROWS + row]) / 0.6;
        if (pulse <= 0) continue;
        const spot = triPoint(side, 4.2, (row - 2) * 4);
        renderer.mark('ring', spot.x, spot.y, 3.45, 3.45, ...TEAM_COLORS[side], 0.8 * pulse);
        renderer.mark('disc', spot.x, spot.y, 3.1, 3.1, ...light, 0.6 * pulse);
      }
    }
    // 행마다 성벽 한 조각을 독립적으로 무너뜨린다. 진영이 탈락한 뒤에는 잔해만 남는다.
    walls.forEach((wallHp, row) => {
      const point = triWall(side, row);
      const index = side * ROWS + row;
      const fall = (clock - Math.min(this.wallDownAt[index], this.trioDown[side])) / FALL_TIME;
      if (fall > 0.24) renderer.model('ruin-' + race, point.x, 0, point.y, angle, TRI_GATE_SCALE, side);
      if (fall >= 1) return;
      const level = fall >= 0 ? 2 : wornLevel(wallHp / WALL_HP);
      const heat = this.heat(this.wallHitAt[index]);
      renderer.model('wall-' + race + '-' + level, point.x, 0, point.y, angle, TRI_GATE_SCALE, side,
        0, 1, fall >= 0 ? Math.max(0.001, fall) : heat ? -1 - 0.35 * heat : 0);
      if (heat) renderer.mark('disc', point.x, point.y, 5, 5, 1, 0.12, 0.06, 0.6 * heat);
      if (fall < 0) this.smolder(level, point.x, 1.46, point.y, passed * 0.4);
    });
    const elapsed = clock - this.trioDown[side];
    const tip = (elapsed - 0.38) / 1.05;
    const scale = TOWER_SIZE * TRI_TOWER_SCALE;
    if (tip > 0.3) renderer.model('tower-' + race + '-3', x, 0, z, angle, scale, side);
    if (tip >= 1) {
      if (elapsed < 10) this.burn(x, z, passed);
      return;
    }
    const heat = lost ? 0 : this.heat(this.towerHitAt[side]);
    const shake = lost && tip < 0 ? 0.13 * Math.sin(elapsed * 54) : 0;
    const worn = lost ? 2 : wornLevel(hp / TOWER_HP);
    renderer.model('tower-' + race + '-' + worn, x + shake, -6 * Math.max(0, tip - 0.5), z,
      0.44 * angle, scale, side, 0, 1, tip > 0 ? tip : heat ? -1 - 0.37 * heat : 0);
    if (lost) return;
    const top = TOWER_TOP * TRI_TOWER_SCALE;
    renderer.mark('disc', x, z, 14, 14, ...light, 0.4);
    renderer.mark('sigil', x, z, 10, 10, ...TEAM_COLORS[side], 0.97);
    if (trio.sides[side].guardianHp > 0) drawWard(renderer,x,z,0.61,side,TEAM_COLORS[side],time,this.detail);
    if (heat) renderer.mark('disc', x, z, 12, 12, 1, 0.12, 0.06, 0.71 * heat);
    this.smolder(worn, x + 0.6, 3.5, z, passed);
    // 탑 너머의 진영색을 작은 표식으로 반복한다. 내 쪽은 흰색, 비교 중인 상대는 금색이다.
    const flag = side === player ? [1, 1, 0.93] : side === enemy ? GOLD_COLOR : TEAM_COLORS[side];
    const marker = top + 0.87 + 0.14 * Math.sin(time * 2.8 + side);
    const shine = 1 - (clock - this.towerShotAt[side]) / 0.22;
    if (shine > 0) renderer.cube(x, top, z, time * 11, 0.7, 2 * shine, 2 * shine, 2 * shine, ...light, 1);
    if (trio.canBomb(side)) {
      renderer.model('bomb', x, marker, z, 0.5 * Math.sin(time * 1.3), 1.44, side);
      renderer.cube(x + 0.66, marker + 2.43, z, time * 5, time * 3, 0.32, 0.32, 0.32, ...FIRE_COLOR, 1);
    } else {
      this.drawLine(x - 0.56, marker + 0.48, z, x, marker, z, 0.19, flag, 1);
      this.drawLine(x + 0.56, marker + 0.48, z, x, marker, z, 0.19, flag, 1);
    }
  }

  drawUnits(match, now, part, passed, camera, mirrored, pointer) {
    let closest = Infinity;
    const { battle: b } = match;
    const { renderer, facing, walk, seen, bornAt, flashAt, clock, time, loser, over } = this;
    const turn = 1 - Math.exp(-14 * passed);
    const stride = loser < 0 ? passed * TICK_RATE * STRIDE : 0; // 판이 끝나면 걸음을 멈춘다
    for (let i = 0; i < b.top; i++) {
      const id = b.id[i];
      if (!id) continue;
      const type = b.type[i];
      const unit = FIELD_UNITS[type];
      const side = b.side[i];
      const cheering = loser >= 0 && side !== loser;
      const cloaked = unit.assassin && match.winner < 0 && b.stealthAt[i] <= b.tick;
      if (cloaked && b.isHidden(i, this.owner)) continue;
      const ahead = b.faceX ? Math.atan2(b.faceX[i], b.faceY[i]) : side === 0 ? Math.PI / 2 : -Math.PI / 2;
      if (seen[i] !== id) {
        seen[i] = id;
        facing[i] = ahead;
        walk[i] = (id * 1.7) % 6.28;
        bornAt[i] = clock;
        // 건물이나 대기열을 조회하지 않고 실제 전장에 합류한 유닛만 길목에 빛을 낸다.
        if (type !== RISEN && b.expires[i] - UNIT_LIFETIME >= match.tick - 4 && (b.faceX || Math.abs(b.x[i]) > EDGE - 4)) {
          const row = b.faceX ? b.lane[i] : this.field.rowAt(b.y[i]);
          this.enterAt[side * ROWS + row] = clock;
        }
        flashAt[i] = b.hurtAt[i];
        this.recoilAt[i] = -1000;
        this.altitude[i] = b.airborne[i];
      }
      const dx = b.x[i] - b.oldX[i];
      const dy = b.y[i] - b.oldY[i];
      let x = b.oldX[i] + dx * part;
      let z = b.oldY[i] + dy * part;
      const moved = Math.sqrt(dx * dx + dy * dy);
      walk[i] += (moved * stride) / unit.size;

      // 밀려난 방향으로 몸을 돌리지 않는다. 목표도 같은 시각의 위치를 바라본다.
      const since = now - b.struckAt[i];
      const t = b.target[i];
      let want = ahead;
      if (cheering) {
        want = ((id % 7) - 3) * 0.3;
      } else if (t >= 0 && b.id[t] === b.targetId[i] && !b.isHidden(t, side)) {
        const tx = b.oldX[t] + (b.x[t] - b.oldX[t]) * part - x;
        const tz = b.oldY[t] + (b.y[t] - b.oldY[t]) * part - z;
        want = tx * tx + tz * tz > 0.01 ? Math.atan2(tx, tz) : facing[i];
      } else if (!b.faceX) {
        const forward = side === 0 ? 1 : -1;
        if (forward * x > WALL) {
          const goal = b.hasGuardian(1 - side) ? b.guardianPosts[1 - side].x : forward * TOWER_X;
          want = Math.atan2(goal - x, -z);
        } else {
          want -= Math.atan(0.82 * b.flank[i]);
        }
      }
      let diff = (want - facing[i]) % (2 * Math.PI);
      if (diff > Math.PI) diff -= 2 * Math.PI;
      else if (diff < -Math.PI) diff += 2 * Math.PI;
      // 적 뒤에 착지한 암살자는 첫 타격부터 목표를 정면으로 본다.
      const landed = unit.assassin && b.moveReady[i] === match.tick + unit.trait.cooldown;
      facing[i] += diff * (landed ? 1 : turn);

      const age = clock - bornAt[i];
      let y = 0;
      if (unit.flying) {
        if (unit.landing) {
          const delta = Math.min(1,passed * (b.airborne[i] ? 3.8 : 6.8));
          const height = this.altitude[i];
          this.altitude[i] = b.airborne[i] ? Math.min(1,height+delta) : Math.max(0,height-delta);
          if (height && !this.altitude[i] && camera.view === 'battle') {
            this.addRing(x,z,2.8*unit.size,RACE_LOOK.dragon.light,0.25);
            this.scatter(4,x,0.18,z,DUST_COLOR,{speed:3.6,up:1.8,size:0.2,life:0.26});
          }
        }
        const lift = unit.landing ? this.altitude[i] : 1;
        y = (hoverHeight(unit, id) + Math.sin(time * 3 + id) * 0.12) * lift;
        if (!b.faceX) {
          const off = Math.abs(Math.abs(x) - WALL - FORT_BACK) / 5; // 성벽까지의 거리. 1보다 작으면 넘어가는 중이다
          const row = this.field.rowAt(z);
          if (off < 1 && side === (x < 0 ? 0 : 1) && this.wallDownAt[(x < 0 ? 0 : ROWS) + row] === Infinity) {
            y += lift * UNDER_GATE * (1 - off * off) ** 2;
          }
        }
      }
      if (type === RISEN) {
        y = age < 0.5 ? -1.7 * (1 - age * 2) : 0; // 땅에서 솟아오른다
      } else if (age < LEAVE_TIME && Math.abs(x) > EDGE - 4) {
        // 실제 출전 순서대로 달려 들어온다. 유닛 번호에 따른 지연은 두지 않는다.
        const out = Math.min(1, age / LEAVE_TIME);
        if (out <= 0) continue; // 아직 들어오지 않았다
        const left = (1 - out) ** 2;
        x += left * (-outward(side) * ENTER_FROM - x);
        // 팀전의 병렬 출전 위치는 입장 연출에서도 좁히지 않는다.
        if (this.field.scale === 1) z += left * 0.6 * (laneY(laneAt(z)) - z);
        walk[i] += passed * 14;
      }
      // 여럿에게 계속 맞아도 0.4초에 한 번만 번쩍인다. 그러지 않으면 앞줄 전체가 뿌옇게 보인다.
      if (b.hurtAt[i] - flashAt[i] >= 8) flashAt[i] = b.hurtAt[i];
      const flash = 1 - (now - flashAt[i]) / 1.5;
      let fall = flash > 0 ? -0.18 * flash : 0;
      const cold = Math.min(1, Math.max(0, (b.coldUntil[i] - now) / 6)); // 풀릴 때는 서서히 제 색으로 돌아온다
      const pace = 1 - (1 - CHILL_SPEED) * cold; // 공격하는 그림도 그만큼 느려진다. 걸음은 움직인 거리를 따른다.
      let hit = Math.min(1, (since * pace) / swingTicks(unit));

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
      let angle = facing[i];
      if (loser < 0 && (hit < 1 || (unit.shot && since <= unit.period + 6))) {
        const remaining = b.cool[i] > 0 && moved < 0.05 ? Math.max(0, b.cool[i] - part) / (TICK_RATE * pace) : Infinity;
        const pose = unit.shot
          ? rangedPose(unit.model, since * pace / TICK_RATE, remaining)
          : meleePose(unit.model, Math.max(0, hit));
        const sin = Math.sin(angle), cos = Math.cos(angle);
        const right = pose.right ?? 0;
        x += (sin * pose.forward + cos * right) * unit.size;
        z += (cos * pose.forward - sin * right) * unit.size;
        y += pose.up * unit.size;
        angle += pose.turn;
        hit = pose.hit;
        if (unit.level !== 3 && pose.pull > 0 && (unit.caster || ORBS[unit.model] || unit.shot === 'beam')) {
          const tint = SHOT_LOOK[unit.model].color;
          const size = (0.08 + 0.28 * pose.pull) * unit.size;
          const reach = unit.size * 0.72;
          renderer.cube(x + sin * reach, y + shotHeight(unit), z + cos * reach, clock * 12, clock * 8, size, size, size, ...tint, 1);
        }
      }
      if (unit.trait?.dash && b.moveUntil[i] > now && moved > 0.05) {
        const scale = Math.min(2.6, moved * 3.4) / moved;
        const height = y + unit.size * 0.65;
        this.drawLine(x - dx * scale, height, z - dy * scale, x, height, z, 0.09, HOLY_COLOR, 1);
        if (unit.model === 'zombie') hit = 0.14;
      }
      // 연타 중에도 첫 반동을 마칠 수 있게 방향과 시작 시점을 잠깐 유지한다.
      if (b.hurtAt[i] - this.recoilAt[i] >= 4) {
        this.recoilAt[i] = b.hurtAt[i];
        this.recoilX[i] = b.hurtDirectionX[i];
        this.recoilZ[i] = b.hurtDirectionY[i];
      }
      const hurt = (now - this.recoilAt[i]) / (0.25 * TICK_RATE);
      let tiltX = 0, tiltZ = 0;
      if (hurt >= 0 && hurt < 1 && loser < 0) {
        const weight = unit.role === '탱커' ? 0.56 : unit.flying ? 1.18 : 1;
        const recoil = Math.sin(hurt * 4.7) * (1 - hurt) * weight;
        tiltX = this.recoilX[i] * recoil * 0.32;
        tiltZ = this.recoilZ[i] * recoil * 0.32;
        const shift = (unit.flying ? 1.2 : 0.48) * unit.size;
        x += tiltX * shift;
        z += tiltZ * shift;
        if (unit.flying) y += recoil * unit.size * 0.24;
      }
      // 화면 밖에서도 걸음·반동·공격은 이어 간다. 마지막에 모델 등록만 생략한다.
      if (camera.view === 'battle' && camera.unitVisible(mirrored ? -x : x, z)) {
        // 실제 그릴 적만 검사한다. 비행 높이와 피격 반동, 화면 반전과 확대를 모두 적용한 위치다.
        if (pointer && side !== this.owner && match.winner < 0) {
          const screenX = mirrored ? -x : x;
          const size = renderer.size(unit.model);
          const center = camera.toScreen(screenX, z, y + unit.size * size.height * 0.48);
          const edge = camera.toScreen(screenX + unit.size, z, y + unit.size * size.height * 0.48);
          const scale = Math.abs(edge.x - center.x);
          const radius = Math.max(8, scale * Math.max(0.85, Math.min(1.6, (size.width + size.depth) / 4)));
          const d = (pointer.x - center.x) ** 2 + (pointer.y - center.y) ** 2;
          if (d <= radius * radius && d < closest) {
            closest = d;
            this.hoveredEnemy = type;
          }
        }
        if (b.tide[i] && loser < 0) {
          const wide = 1.68*unit.size;
          renderer.mark('ring',x,z,wide,wide,0.28,1,0.96,0.71);
          const a = time*2.4+id, pearl = unit.size*0.15;
          renderer.cube(x+Math.cos(a)*wide*0.46,y+unit.size,z+Math.sin(a)*wide*0.46,a,0.79,pearl,pearl,pearl,0.62,1,0.96,1);
        }
        if (unit.level === 3 && loser < 0 && match.winner < 0) {
          const phase = since * pace / swingTicks(unit);
          const charge = moved < 0.06 && since < unit.period + 7 && b.cool[i] > 0
            ? Math.max(0, 1 - (b.cool[i] - part) / (6 * pace)) : 0;
          drawLegendUnit(renderer, unit, x, y, z, angle, phase, time, side, charge, this, b, i);
        } else if (loser < 0 && match.winner < 0 && !unit.shot && since >= 0) {
          const phase=since*pace/swingTicks(unit);
          if(phase<1.3) drawCloseFx(this,unit,x,y,z,angle,phase,id,this.detail);
        }
        if (hurt >= 0 && hurt < 0.72 && loser < 0) {
          const r=unit.size*(1.26+hurt);
          renderer.flare?.(x,y+unit.size*0.96,z,r,r*0.74,id*1.51,HOLY_COLOR,
            (0.72-hurt)*(this.fxMode===0?0.21:0.81));
        }
        // 탐지기의 청록색 마름모와 발각된 암살자의 금색 표식을 구분한다.
        const height = y + unit.size * 2.45 + 0.15;
        if (unit.detection && match.winner < 0) {
          renderer.cube(x, height, z, time, 0.785, 0.18, 0.22, 0.22, 0.14, 0.97, 1, 1);
        }
        if (cloaked) {
          const spotted = b.concealedFrom[i] !== (((1 << b.counts.length) - 1) ^ (1 << side));
          const tint = spotted ? GOLD_COLOR : [0.79, 0.47, 1];
          renderer.mark('ring', x, z, unit.size*1.86, unit.size*1.86, ...tint, 0.86);
          if (spotted) {
            renderer.cube(x, height, z, 0, 0, 0.17, 0.45, 0.17, ...GOLD_COLOR, 1);
            renderer.cube(x, height-0.41, z, 0, 0, 0.17, 0.17, 0.17, ...GOLD_COLOR, 1);
          }
        }
        renderer.model(unit.model, x, y, z, angle, unit.size, side, walk[i], hit, fall, cold, tiltX, tiltZ, cloaked && side === this.owner);
      }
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
    let casts = 0;
    for (const shot of battle.shots) {
      const unit = FIELD_UNITS[shot.type];
      const tower = shot.type === TOWER;
      if (unit.shot === 'beam' && !shot.caster) continue;
      const style = shot.fromWall ? WALL_SHOT : tower ? TOWER_SHOT : SHOT_LOOK[unit.model];
      const p = (now - shot.born) / (shot.lands - shot.born);
      if (!style || p < 0 || p >= 1) continue;
      const alive = shot.target >= 0 && battle.id[shot.target] === shot.targetId;
      const struck = alive ? FIELD_UNITS[battle.type[shot.target]] : null;
      const y1 = shot.guardianTarget != null ? guardianFor(match, shot.guardianTarget).height * guardianScale(battle)
        : struck ? (struck.landing && !battle.airborne[shot.target] ? 0 : hoverHeight(struck, shot.targetId)) + 0.8 * struck.size
        : shot.target < 0 ? 1.8 : 0.9;
      if (shot.guardianShot) {
        if (this.fxVisible(shot.x0, shot.y0) || this.fxVisible(shot.x1, shot.y1)) {
          drawGuardianShot(this, guardianFor(match, shot.side), shot, p, y1, guardianScale(battle), this.guardianAngle(match, shot.side));
        }
        continue;
      }
      const y0 = shot.fromWall ? 5.4 * (battle.faceX ? TRI_GATE_SCALE : 1)
        : tower ? TOWER_TOP * (battle.faceX ? TRI_TOWER_SCALE : 1) : hoverHeight(unit) + shotHeight(unit);
      const z0 = tower && !shot.fromWall && !battle.faceX ? shot.y0 + TOWER_FRONT : shot.y0;
      if (shot.caster) {
        if (!this.fxVisible(shot.x0, z0) && !this.fxVisible(shot.x1, shot.y1)) continue;
        // 대규모 난전에서는 부가 입자만 줄이고 각 기술의 궤적과 범위는 유지한다.
        casts++;
        const detail = Math.min(this.detail, casts > 48 ? 0 : casts > 24 ? 1 : 2);
        drawCasterShot(this, shot, p, y0, y1, style, detail);
        continue;
      }
      // 발사점만 손이나 총구로 옮긴다. 가까운 표적을 지나쳐 시작하지 않게 한다.
      const range = Math.hypot(shot.x1 - shot.x0, shot.y1 - z0);
      const offset = style.muzzle ? Math.min(0.45, style.muzzle * unit.size / (range || 1)) : 0;
      const x0 = shot.x0 + (shot.x1 - shot.x0) * offset;
      const startZ = z0 + (shot.y1 - z0) * offset;
      const dx = shot.x1 - x0;
      const dz = shot.y1 - startZ;
      const far = range * (1 - offset) || 0.01;
      const arc = far * style.arc;
      const x = x0 + dx * p;
      const y = y0 + (y1 - y0) * p + 4 * arc * p * (1 - p);
      const z = startZ + dz * p;
      if (!this.fxVisible(x,z) && !this.fxVisible(shot.x0,z0)) continue;
      const climb = y1 - y0 + 4 * arc * (1 - 2 * p);
      const grow = tower ? 1 : 0.8 + 0.2 * unit.size;
      const color = tower ? RACE_LOOK[match.sides[shot.side].race].light : style.color;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(climb, far);
      const lightSize = tower ? 1.43 : unit.level===3 ? 2.64 : unit.model === 'plantUnit1' ? 0.29 : 0.94*grow;
      this.renderer.flare?.(x,y,z,lightSize*1.49,lightSize,0,color,this.fxMode===0?0.26:0.78);
      if(p<0.44 && this.fxMode) {
        const s=1.9*lightSize*(1-p);
        this.renderer.flare?.(x0,y0,startZ,s*1.62,s,0,color,(1-p*2.27)*0.95);
      }
      if(!tower && unit.level!==3) drawVolleyFx(this,unit,shot,style,color,p,y0,startZ,y1,x,y,z,this.detail,x0);
      if (tower) {
        this.renderer.cube(x, y, z, yaw, pitch, style.w, style.w, style.d, ...color, style.glow);
        this.drawLine(shot.x0, y0, z0, x, y, z, shot.fromWall ? 0.14 : TOWER_LINE, color, 1);
      } else {
        // 포물선의 접선에 맞춰 화살촉, 날개, 마법 구체 등의 각 부분을 함께 회전한다.
        const sx = Math.sin(yaw), cz = Math.cos(yaw);
        const rise = -Math.sin(pitch), flat = Math.cos(pitch);
        const part = (forward, right, up, w, h, d, tint, glow = 0, roll = 0) => {
          const along = forward * flat - up * rise;
          this.renderer.cube(
            x + (along * sx + right * cz) * grow, y + (forward * rise + up * flat) * grow,
            z + (along * cz - right * sx) * grow, yaw, pitch + roll, w * grow, h * grow, d * grow, ...tint, glow,
          );
        };
        const draw = MISSILES[unit.model] ? drawMissile : drawOrb;
        draw(unit.model, part, p, this.clock);
      }
      if (style.trail && Math.random() < passed * (tower ? 50 : 12)) {
        const smoke = unit.model === 'tank' || unit.model === 'mortar';
        this.scatter(1, x, y, z, smoke ? [0.55, 0.52, 0.5] : color, {
          speed: 0.5, up: 0.4, size: tower ? style.w * 0.7 : smoke ? 0.24 : 0.14, life: 0.4, glow: smoke ? 0 : 1, gravity: 0,
        });
      }
    }
  }

  drawBlinks(camera, mirrored) {
    let kept = 0;
    for (const blink of this.blinks) {
      const age = (this.clock - blink.at) / 0.39;
      if (age >= 1) continue;
      this.blinks[kept++] = blink;
      const { x, y, side, fromX, fromY, tint, yaw } = blink;
      if (camera.view !== 'battle') continue;
      if (!camera.unitVisible(mirrored ? -x : x, y) && !camera.unitVisible(mirrored ? -fromX : fromX, fromY)) continue;
      const squad = TEAM_COLORS[mirrored ? 1 - side : side];
      const ring = 1.26 + Math.sqrt(age) * 1.74;
      this.renderer.mark('ring', x, y, ring, ring, ...squad, 0.95 * (1 - age));
      this.renderer.mark('glow', x, y, 2.35, 2.35, ...tint, 0.35 * (1 - age));
      // 양쪽 날의 섬광이 출발점부터 차례로 사라지고 도착점에서 교차한다.
      const progress = Math.min(1, age * 1.8);
      const nx = Math.cos(yaw), nz = -Math.sin(yaw);
      for (const d of [-1, 1]) {
        if (progress < 1) {
          const start = progress * progress;
          const tail = d * 0.36 * (1 - start);
          this.drawLine(fromX + (x - fromX) * start + nx * tail, 1.01 + d * 0.22,
            fromY + (y - fromY) * start + nz * tail, x, 1.05, y, 0.085 * (1 - progress), tint, 1);
        }
        const size = (1 - age) * (0.81 + 0.48 * Math.sin(Math.PI * age));
        this.drawLine(x - nx * size, 1.23 - d * size, y - nz * size,
          x + nx * size, 1.23 + d * size, y + nz * size, 0.135 * size, tint, 1);
      }
    }
    this.blinks.length = kept;
  }

  drawTentacles() {
    let kept=0;
    for(const arm of this.tentacles) {
      const t=(this.clock-arm.at)/0.54;
      if(t>=1) continue;
      this.tentacles[kept++]=arm;
      const {x,y:z,tx,ty:tz}=arm;
      if(!this.fxVisible(x,z) && !this.fxVisible(tx,tz)) continue;
      const count=5+3*this.detail, reach=Math.min(1,0.3+t*6,2.2-2.2*t);
      const dx=tx-x,dz=tz-z,bend=0.22*Math.sin(tx*2+tz);
      let ax=x,ay=1.21,az=z;
      for(let j=1;j<=count;j++) {
        const p=reach*j/count, arc=Math.sin(Math.PI*p);
        const bx=x+dx*p-dz*bend*arc,bz=z+dz*p+dx*bend*arc;
        const by=1.21-0.67*p+arc*(1.8+1.15*Math.sin(t*6+p*2));
        const size=(0.54-0.31*p)*Math.min(1,(1-t)*4);
        this.drawLine(ax,ay,az,bx,by,bz,size,[0.34,0.065,0.65],0.36);
        this.drawLine(ax,ay+size*0.48,az,bx,by+size*0.48,bz,size*0.43,[0.12,0.96,1],1);
        if(j%2===0 && this.detail) this.renderer.flare?.(bx,by,bz,size*1.6,size*1.6,0,[0.37,0.7,1],0.72);
        ax=bx;ay=by;az=bz;
      }
    }
    this.tentacles.length=kept;
  }

  drawEffects(passed) {
    const { renderer, clock, time } = this;
    // 넓은 전장은 언덕과 같은 z좌표를 쓰므로 효과도 발생한 화면에서만 보인다.
    const wideField = this.field.scale > 1;
    const baseView = this.fxCamera?.view !== 'battle';
    const hideField = wideField && baseView;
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
      if ((!wideField || piece.floor) && floorAt(piece.z) !== piece.floor) {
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
      if (wideField && Boolean(piece.floor) !== baseView) continue;
      const size = piece.size * (1 - age * age);
      const spin = piece.spin + age * 6;
      renderer.cube(piece.x, piece.y, piece.z, spin, spin, size, size, size, ...piece.color, piece.glow);
    }
    this.pieces.length = kept;

    for (const { x, y, z, size, yaw, pitch, color, at } of this.rubble) {
      if (!hideField && clock >= at) renderer.cube(x, y, z, yaw, pitch, size, size * 0.7, size * 1.3, ...color);
    }

    this.rings = this.rings.filter((ring) => clock - ring.at < ring.life);
    for (const { x, z, size, color, at, life, base } of this.rings) {
      if (clock < at || (wideField && base !== baseView)) continue;
      const age = (clock - at) / life;
      const wide = size * (0.35 + 0.65 * Math.sqrt(age));
      renderer.mark('ring', x, z, wide, wide, ...color, 0.85 * (1 - age));
    }

    this.heals = this.heals.filter((heal) => clock - heal.at < HEAL_TIME);
    for (const { x, z, at, radius } of this.heals) {
      if (hideField) continue;
      const bright = Math.sin(Math.PI * Math.sqrt((clock - at) / HEAL_TIME));
      renderer.mark('glow', x, z, 2 * radius, 2 * radius, ...LEAF_COLOR, 0.28 * bright);
    }

    this.coins = this.coins.filter((coin) => clock - coin.at < COIN_TIME);
    for (const { side, x, z, at, base = false } of this.coins) {
      if (clock < at || (wideField && base !== baseView)) continue;
      const age = (clock - at) / COIN_TIME;
      const size = Math.min(1, age * 8, (1 - age) * 4);
      renderer.model('coin', x, (base ? BASE_HEIGHT : 0) + 2 + 4.5 * age * (2 - age), z, age * 14 + x, size, side);
    }

    this.pillars = this.pillars.filter((pillar) => clock - pillar.at < pillar.life);
    for (const { x, z, size, height, color, at, life, base } of this.pillars) {
      if (clock < at || (wideField && base !== baseView)) continue;
      const age = (clock - at) / life;
      const wide = size * (1 - 0.5 * age);
      renderer.light(x, base ? BASE_HEIGHT : 0, z, time * 0.8, wide, height * Math.min(1, age * 7), wide, ...color, 1 - age * age);
    }

    this.drawTentacles();
    if (!hideField) this.legendEffects.draw(this);
    this.impacts.draw(this);
    this.beams = this.beams.filter((beam) => clock - beam.at < beam.life);
    for (const beam of this.beams) {
      const age = (clock - beam.at) / beam.life;
      if(!this.fxVisible(beam.x0,beam.z0) && !this.fxVisible(beam.x1,beam.z1)) continue;
      if (beam.model) {
        // 광선 아래 갑판에만 빛이 번진다. 그림자와 유닛은 이 위에 그린다.
        if (this.fxCamera?.deck && this.detail && !baseView) {
          const dx = beam.x1-beam.x0, dz = beam.z1-beam.z0;
          const steps = Math.min(8,Math.ceil(Math.hypot(dx,dz)/1.3));
          for (let j=0; j<steps; j++) {
            const t = (j+0.5)/steps;
            renderer.mark('disc',beam.x0+t*dx,beam.z0+t*dz,3.8,4.6,...beam.color,0.31*(1-age));
          }
        }
        drawRay(this, beam, age);
        drawRayFx(this,beam,age,this.detail);
        this.renderer.flare?.(beam.x1,beam.y1,beam.z1,2.1,1.45,0,beam.color,(1-age)*0.87);
      }
      else this.drawLine(beam.x0, beam.y0, beam.z0, beam.x1, beam.y1, beam.z1, beam.width * (1 - age), beam.color, 1);
    }
  }

  // ── 성벽과 탑 ────────────────────────────────

  // 유닛이 들어오는 맵의 끝과, 고른 건물의 유닛이 지나갈 길. focus는 그 길의 번호(없으면 -1), pick은 그 색이다.
  drawLanes(match, side, focus, pick) {
    const { renderer, clock, time } = this;
    const race = match.rosters?.[side][match.activeSeat] ?? match.sides[side].race;
    const entrance = (row, color, power) => {
      const x = -outward(side) * (EDGE - 1.6);
      renderer.mark('disc', x, this.field.laneY(row), 11, this.field.laneWidth + 1, ...color, 0.6 * power);
      renderer.mark('ring', x, this.field.laneY(row), 6.6, 6.6 * this.field.scale, ...color, 0.85 * power);
    };
    for (let row = 0; row < ROWS && this.loser < 0; row++) {
      // 유닛이 들어오는 동안 빛나고, 다 들어오면 서서히 어두워진다
      const open = Math.min(1, 1 - (clock - this.enterAt[side * ROWS + row] - 0.7) / 0.5);
      if (open > 0) entrance(row, RACE_LOOK[race].light, open * (0.75 + 0.25 * Math.sin(time * 9 + row)));
      else if (row === focus) entrance(row, pick.guide, 0.8 + 0.1 * Math.sin(time * 4));
    }
    if (focus < 0) return;
    const long = EDGE - 2;
    renderer.mark('lane', outward(side) * (long / 2 - EDGE), this.field.laneY(focus), outward(side) * long, this.field.laneWidth - 0.6, ...pick.lane);
  }

  // 전장 한가운데의 골드 상자. 자물쇠가 풀릴 때까지 바닥의 금빛이 차오르고, 풀리면 뚜껑이 열리고 빛기둥이 선다.
  // 유닛에 둘러싸여도 어디 있는지 보이게 금화를 높이 띄우고 둘레를 밝힌다
  drawChest(match, now) {
    if (match.chest < 0) return;
    const { renderer, time } = this;
    const z = match.sides.length === 3 ? 0 : this.field.laneY(match.chest);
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
  }

  drawChestMarker(match) {
    if (match.chest < 0) return;
    const { renderer, time } = this;
    // 두 기지 사이에도 같은 금화를 띄워서, 어느 줄의 유닛이 상자로 가는지 알려 준다
    const row = baseLaneY(match.chest);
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
      this.renderer.mark('zone', outward(side) * (long / 2 - EDGE), this.field.laneY(row), outward(side) * long, this.field.laneWidth - 0.3, 0.9, 0.16, 0.06, pulse);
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
      const z = this.field.laneY(row);
      const index = side * ROWS + row;
      const fall = (clock - this.wallDownAt[index]) / FALL_TIME; // 0부터 1까지 무너진다
      if (fall > 0.25) renderer.model(`ruin-${race}`, x, 0, z, ahead, 1, side);
      if (fall >= 1) return;
      const down = fall >= 0;
      const worn = down ? 2 : wornLevel(hp / WALL_HP);
      // 맞는 동안 붉게 깜빡여서, 어느 길이 뚫리고 있는지 멀리서도 보인다
      const heat = down ? 0 : this.heat(this.wallHitAt[index]);
      if (heat) renderer.mark('disc', x, z, 9, this.field.laneWidth, 1, 0.12, 0.06, 0.6 * heat);
      renderer.model(`wall-${race}-${worn}`, x, 0, z, ahead, 1, side, 0, 1, down ? Math.max(0.001, fall) : heat ? -1 - 0.35 * heat : 0);
      // 성문 양끝은 통로에서 비켜 둔다. 무너질 때는 화로도 사라진다.
      if (!down && worn < 2 && this.fxCamera.unitVisible(this.fxMirrored ? -x : x, z)) {
        for (const way of [-1,1]) {
          const ledge = z + way * 2.75 * this.field.scale;
          drawBrazier(renderer, x + outward(side) * 0.42, 3.28, ledge, 0.86, this.time+index+way+1, this.detail);
        }
      }
      if (!down) this.smolder(worn, x - outward(side) * FORT_BACK, 3.4, z + (Math.random() - 0.5) * 6.4 * this.field.scale, passed);
    });
    for (const way of [-1, 1]) {
      renderer.model(`post-${race}`, x - outward(side) * FORT_BACK, 0, way * this.field.halfDepth, way > 0 ? 0 : Math.PI, 1, side);
    }
  }

  guardianAngle(match, side) {
    const tri = match.battle.faceX ? TRI_BASES[side] : null;
    const idle = tri ? Math.atan2(tri.dx, tri.dy) : outward(side) * 0.68;
    const age = this.clock - this.guardianShotAt[side];
    if (age >= 1.15) return idle;
    const delta = this.guardianAim[side] - idle;
    const weight = Math.min(1, age / 0.08, (1.15 - age) / 0.63);
    return idle + Math.atan2(Math.sin(delta), Math.cos(delta)) * weight;
  }

  drawGuardian(match, side, colorSide) {
    const { renderer, clock } = this;
    const { guardianHp, hp } = match.sides[side];
    if (!(guardianHp > 0) || hp <= 0) return;
    const { x, y: z, radius } = match.battle.guardianPosts[side];
    const guard = guardianFor(match, side);
    const angle = this.guardianAngle(match, side);
    const scale = guardianScale(match.battle);
    const hit = Math.min(1, (clock - this.guardianShotAt[side]) / 0.54);
    const pulse = Math.sin(clock * 3 + side) * 0.5 + 0.5;
    const wide = radius * 2.6;
    renderer.mark('disc', x, z, wide, wide, 0.13, 0.11, 0.21, 0.6);
    renderer.mark('sigil', x, z, wide * 1.38, wide * 1.38, ...TEAM_COLORS[colorSide], 0.97);
    const rise = (guard.float ?? 0) * scale * (0.5 + pulse);
    renderer.model(guard.model, x, rise, z, angle, scale, side, side * 1.7, hit, 0, 0,
      0.016 * (pulse - 0.5) - 0.058 * Math.sin(Math.PI * hit));
    if (this.fxMode && hit < 0.55) {
      renderer.flare?.(x, rise + guard.height * scale, z, 2.6 * scale, 2.1 * scale, 0, guard.color, 1.2 - 2 * hit);
    }
    const width = 4.05 * scale, filled = width * guardianHp / GUARDIAN_HP;
    const height = 6.65 * scale;
    renderer.cube(x, height, z, 0, 0, width + 0.22 * scale, 0.29 * scale, 0.39 * scale, 0.11, 0.09, 0.17);
    renderer.cube(x + (filled - width) / 2, height + 0.04 * scale, z + 0.05 * scale, 0, 0,
      filled, 0.24 * scale, 0.34 * scale, 1, 0.79, 0.17, 1);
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
      const tint = TEAM_COLORS[side === me ? 0 : 1];
      renderer.mark('sigil', x, 0, 15.6, 15.6, ...tint, 0.98);
      if (match.sides[side].guardianHp > 0) drawWard(renderer,x,0,1,side,tint,time,this.detail);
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

  drawHome(match, base, side, look, passed, now, ticks, camera, mineSound, seat = match.coopSeat ?? 0) {
    const { race, cells } = base;
    this.renderer.soil(RACE_LOOK[race].soil, RACE_LOOK[race].soil);
    this.drawDecor(race, race, side === 1);
    const waveAge = match.rosters && match.activeSeat !== seat ? -1 : match.waveAge;
    drawBoardTrim(this.renderer,side,this.time,this.detail);
    this.drawBase(base, side, look, focusRow(look, cells), MY_PICK, passed, waveAge);
    this.drawMine(base, side, now, ticks, camera, side, mineSound);
    if (!match.triangle) this.drawChestMarker(match);
  }

  // 같은 전장의 아군만 별도 창에 그린다. 입력·예측 배치·광산 소리와 일회성 입자는 내 기지에서만 처리한다.
  drawAlly(match, seat, camera, rect, part = 0) {
    if (!match.rosters || camera.view !== 'home' || !Number.isInteger(seat) || seat === (match.coopSeat ?? 0)) return;
    const base = match.bases[0][seat];
    if (!base || !rect || rect.width <= 0 || rect.height <= 0) return;
    this.renderer.begin(camera, this.time, false);
    this.drawHome(match, base, 0, IDLE_LOOK, 0, match.tick + part, 0, camera, null, seat);
    this.renderer.end(rect);
  }

  drawBase(base, side, look, focus, pick, passed, waveAge) {
    const { renderer, time } = this;
    const { race, cells } = base;
    const { hover, selected, placing, lifted } = look;
    const choosing = placing !== null || lifted >= 0; // 놓을 자리를 고르는 중
    const bob = Math.sin(time * 5) * 0.12;
    const at = occupants(cells);
    const preview = arranged(cells, at, look);
    const valid = preview !== cells;
    const whole = COLS * CELL_WIDTH;
    const middle = -outward(side) * (BASE_SPLIT + whole / 2);
    const laneDepth = ROWS_PER_LANE * CELL_DEPTH;
    const target = valid && lifted >= 0 ? preview.indexOf(cells[lifted]) : hover;
    if (choosing && target >= 0) focus = buildingLane(target, placing ?? cells[lifted]?.kind);

    // 두 행씩 같은 색으로 묶고 길 사이의 간격을 넓힌다.
    for (let c = 0; c < CELLS; c++) {
      const row = Math.floor(c / COLS);
      const tint = (buildingLane(c) % 2 ? -0.035 : 0.035) + ((c + row) % 2 ? 0.012 : -0.012);
      const z = cellY(c) + (row % ROWS_PER_LANE ? -0.065 : 0.065);
      renderer.mark('slab', cellX(side, c), z, CELL_WIDTH - 0.07, CELL_DEPTH - 0.20,
        0.385 + tint, 0.478 + tint, 0.49 + tint, 0.97);
    }
    if (RACES[race].tide && side !== this.loser) {
      const roles = Array.from({ length: ROWS }, () => new Set());
      preview.forEach((b, c) => {
        if (b && b.kind !== MINE) roles[buildingLane(c, b.kind)].add(UNITS[b.kind].role);
      });
      roles.forEach((set, row) => {
        if (set.size < 2) return;
        const lane = baseLaneY(row);
        renderer.mark('cell', middle, lane, whole, laneDepth, 0.01, 0.78, 0.78, 0.42);
        for (const dir of [-1, 1]) renderer.mark('cell', middle, lane + dir * laneDepth * 0.47,
          whole, 0.14, 0.38, 1, 0.95, 0.86);
      });
    }
    if (focus >= 0) renderer.mark('cell', middle, baseLaneY(focus), whole + 0.4, laneDepth, ...pick.guide, 0.55);

    const outline = (c, n, tint, alpha) => renderer.mark('cell', cellX(side, c, n), cellY(c, n),
      CELL_WIDTH * n - 0.13, CELL_DEPTH * n - 0.15, ...tint, alpha);
    for (let c = 0; c < CELLS; c++) {
      const building = preview[c];
      if (!building) continue;
      const n = spanOf(building.kind);
      const bx = cellX(side, c, n), bz = cellY(c, n);
      const held = building.ghost || building === cells[lifted];
      if (n > 1) outline(c, n, n === 3 ? [1, 0.69, 0.14] : [0.22, 0.38, 0.43], 0.86);
      if (c === selected || (!choosing && c === hover)) {
        outline(c, n, c === selected ? pick.ring : [1, 0.97, 0.8], 1);
      }
      const burnt = side === this.loser ? this.over - buildingBurnsAt(c) : 0;
      const age = this.clock - (this.built.get(building) ?? LONG_AGO);
      const y = held ? 0.52 + bob : landingHeight(age);
      let grow = 1;
      const launchAge = waveAge - (building.launchCell % COLS) * COLUMN_DELAY;
      if (launchAge >= 0 && (building.queue || launchAge < 9) && building.kind !== MINE && this.loser < 0) {
        grow += 0.06 * Math.abs(Math.sin(time * 14 + c));
      }
      this.drawBuilding(building.kind, race, side, bx, y, bz, grow, Math.min(0.5, Math.max(0, burnt)));
      if (burnt > 0) this.burn(bx, bz, passed);
    }
    if (choosing && target >= 0) {
      const span = spanOf(placing ?? cells[lifted]?.kind);
      outline(target, span, valid ? [0.22, 1, 0.54] : [1, 0.16, 0.10], 1);
    }
    if (RACES[race].links && side !== this.loser) this.drawLinks(preview, side);
  }

  // 낮은 받침대 위에 그 건물이 내보내는 유닛을 동상처럼 세운다. 건물은 늘 카메라를 마주 본다. y는 언덕에서 잰 높이다.
  drawBuilding(kind, race, side, x, y, z, grow, fall = 0) {
    const { renderer } = this;
    const span = spanOf(kind);
    const scale = PLINTH_SCALE * grow * (span === 3 ? 2.27 : span === 2 ? 1.54 : 0.76);
    if (kind === MINE) {
      renderer.model('mine', x, BASE_HEIGHT + y, z, 0, scale, side);
      return;
    }
    const { model, level, flying } = UNITS[kind];
    renderer.model(`low-${race}${level}`, x, BASE_HEIGHT + y, z, 0, scale, side);
    // 동상은 되도록 크게 세운다. 한쪽으로만 긴 무기나 날개는 받침대 밖으로 조금 나와도 된다.
    const { width, height, depth } = renderer.size(model);
    const reach = 0.6 * Math.max(width, depth) + 0.4 * Math.min(width, depth);
    const small = !level && UNITS[kind].role === '딜러';
    const widthLimit = span === 3 ? 8.1 : span === 2 ? 5.4 : small ? 2.3 : 2.65;
    const heightLimit = span === 3 ? 5.8 : span === 2 ? 3.85 : small ? 2.05 : 2.4;
    const fit = Math.min(widthLimit / reach, heightLimit / height);
    const float = flying && !fall ? 0.35 + Math.sin(this.time * 2 + x + z) * 0.12 : 0;
    const top = BASE_HEIGHT + y + PLINTH[level] * LOW * scale + float;
    renderer.model(model, x, top, z, outward(side) * 0.75, fit * grow, side, 0, 1, fall); // 가운데 쪽으로 비스듬히 선다
  }

  burn(x, z, passed) {
    if (Math.random() < passed * 7) {
      this.scatter(1, x, 2, z, SMOKE_COLOR, { speed: 0.7, up: 5, size: 0.7, life: 1.7, glow: 1, gravity: -2, wide: 2.4 });
    }
    if (Math.random() < passed * 22) {
      this.scatter(1, x, 1.1, z, FIRE_COLOR, { speed: 0.6, up: 3.2, size: 0.55, life: 0.7, glow: 1, gravity: -2, wide: 2.8 });
    }
  }

  // 왕복 주기와 입금 틱을 공유한다. 금을 든 채 창고에 도착하면 다시 빈손으로 출발한다.
  drawMine({ workers, mineLevel, race, tier = 0 }, side, now, ticks, camera, me, mineSound) {
    const r = this.renderer;
    const dir = outward(side);
    const x = -dir * YARD_X;
    const z = YARD_Z;
    const y = BASE_HEIGHT + 0.42;
    r.model('hall-' + race + '-' + tier, -dir * HALL_X, BASE_HEIGHT, z, 0, 1, side);
    r.model('yard-' + race, x, BASE_HEIGHT, z, 0, 1, side);
    r.model('mine-' + race, x - dir * 13.2, y, z, dir * 1.16, 1.85, side);
    r.model('depot-' + race, x + dir * 13.2, y, z, 0, 1, side);
    drawMineUpgrade(r, mineLevel, x, z, dir, now / TICK_RATE);
    for (let i = 0; i <= mineLevel; i++) {
      r.model('coin', x + dir * (13.2 + (i - mineLevel / 2) * 1.3), y + 5.25, z, now / 15, 1.3, side);
    }
    // 광맥과 보관소를 왕복하는 7초 안에 세 번 찍고 운반한다.
    const lanes = [1.7, -1.7, 0, 3.4, -3.4];
    const seam = x - dir * 10.25;
    const handOffset = (me ? -dir : dir) * 0.48; // 시점을 바꿔도 광부의 오른손 아래에 광맥을 둔다.
    for (const lane of lanes) {
      const rockZ = z + lane + handOffset;
      r.cube(seam, y + 0.16, rockZ, 0.23 * lane, 0, 1.18, 0.48, 1.21, 0.36, 0.32, 0.36);
      r.cube(seam + dir * 0.27, y + 0.38, rockZ, 0.42, 0.21, 0.54, 0.38, 0.52, ...GOLD_COLOR, 0.24);
    }
    workers.forEach((hired, i) => {
      const t = Math.max(0, now - hired) / MINER_PERIOD;
      const phase = t % 1;
      const arrival = 0.285 + (i % 5) * 0.014 + (i >= 5 ? 0.216 : 0);
      const departure = arrival + 0.20;
      const loaded = phase >= departure;
      const mining = phase >= arrival && !loaded;
      const toward = loaded ? dir : -dir;
      const travel = loaded ? (phase - departure) / (1 - departure) : Math.max(0, 1 - phase / arrival);
      const lane = lanes[i % 5];
      const mx = seam + dir * (1.86 + travel * 17.65);
      const mz = z + lane + (i < 5 ? 0.27 : -0.27) * Math.sin(travel * Math.PI);
      const walk = mining ? 0 : Math.sin(travel * Math.PI) * 0.08 + travel * Math.PI * 12;
      const swings = (phase - arrival) * 15;
      const hit = mining ? swings - Math.floor(swings) : 1;
      const gear = '-' + mineLevel + (mining ? '-mining' : loaded ? '-loaded' : '');
      const hover = race === 'alien' ? Math.sin(travel * Math.PI) * (0.18 + 0.09 * Math.sin(t * 24)) : 0;
      r.model(RACE_LOOK[race].miner + gear, mx, y + hover, mz, toward * Math.PI / 2, 1.03, side, walk, hit);
      // 도구가 광맥을 때리는 순간에 한 번만 재생한다.
      const contact = Math.floor(swings - 0.6) + 0.6;
      if (contact > 0 && contact < 3 && (swings - contact) * MINER_PERIOD / 15 < ticks && ticks > 0) {
        const rockZ = z + lane + handOffset;
        this.scatter(4, seam, 0.97, rockZ, GOLD_COLOR, { base: true, speed: 1.8, up: 3.2, size: 0.14, life: 0.35, glow: 1 });
        this.scatter(2, seam, 0.91, rockZ, STONE_COLOR, { base: true, speed: 2.3, up: 2, size: 0.19, life: 0.28 });
        if (mineSound && camera.zoom > 1.05) {
          const pos = camera.toScreen(me ? -seam : seam, rockZ, y + 0.5);
          if (pos.x >= 0 && pos.x <= camera.width && pos.y >= camera.top && pos.y <= camera.height - camera.bottom) {
            const pan = pos.x * 2 / camera.width - 1;
            const volume = Math.min(1, (camera.zoom - 1) * 1.4) * (1 - 0.38 * Math.abs(pan));
            mineSound.mineStrike(mineLevel, volume, pan * 0.75);
          }
        }
      }
      if (t >= 1 && phase < 0.13) {
        r.model('coin', x + dir * 9.6, y + 1.7 + phase * 19, mz, phase * 28, 1.1, side);
      }
    });
  }

  // 한 변을 공유하는 두 건물 사이에 연결선을 하나만 그린다.
  drawLinks(cells, side) {
    const at = occupants(cells);
    const pulse = 0.15 + 0.04 * Math.sin(this.time * 5);
    const y = BASE_HEIGHT + 0.45;
    cells.forEach((b, c) => {
      if (!b || b.kind === MINE) return;
      const n = spanOf(b.kind);
      for (const other of adjacentBuildings(cells, at, c, b.kind)) {
        if (other <= c) continue;
        const m = spanOf(cells[other].kind);
        this.drawLine(cellX(side, c, n), y, cellY(c, n), cellX(side, other, m), y, cellY(other, m), pulse, SPARK_COLOR, 1);
      }
    });
  }

  // ── 장식 ────────────────────────────────────

  // left와 right는 화면에서 왼쪽과 오른쪽에 있는 종족이다
  // 팀전은 넓어진 전장 가장자리와 다섯 출전로 사이에만 장식을 둔다.
  drawWideBorder(left, right) {
    const { halfDepth, scale } = this.field;
    const key = [left, right, scale].join();
    if (this.wideDecorFor !== key) {
      this.wideDecorFor = key;
      this.wideDecor = [];
      const random = seededRandom(17);
      const plant = (name, x, z, size, side = 0) => {
        this.wideDecor.push([name, x, 0, z, random() * 6.28, size * (0.8 + random() * 0.4), side]);
      };
      for (const sign of [-1, 1]) {
        for (let k = 0; k < 62; k++) {
          const x = EDGE * (2 * (k + random()) / 62 - 1);
          const tree = k % 4 !== 0;
          plant(tree ? 'pine' : 'rock', x, sign * (halfDepth + 2 + random() * 3),
            tree && sign > 0 ? 0.76 : 1.05);
        }
      }
      for (const side of [0, 1]) {
        const { decor } = RACE_LOOK[side ? right : left];
        const edge = -outward(side);
        for (let row = 0; row <= ROWS; row++) {
          const z = this.field.laneY(row - 0.5);
          plant(decor[row % decor.length], edge * (EDGE + 1.7), z, 1, side);
          for (const sign of [-1, 1]) {
            if (row === 0 && sign < 0 || row === ROWS && sign > 0) continue;
            plant('pine', edge * (EDGE + 3.1 + random()), z + sign * 2.5, 0.9);
          }
        }
      }
    }
    for (const item of this.wideDecor) this.renderer.model(...item);
  }

  drawDecor(left, right, mirrored) {
    const key = `${left} ${right} ${mirrored}`;
    let decor = this.decorCache.get(key);
    if (!decor) {
      decor = this.plantDecor([left, right]);
      // 장식은 어느 진영에서 보든 화면의 같은 자리에 있어야 하므로, 렌더러가 뒤집을 만큼 미리 뒤집어 둔다
      if (mirrored) decor = decor.map(([name, x, z, angle, scale, side]) => [name, -x, z, -angle, scale, 1 - side]);
      this.decorCache.set(key, decor);
    }
    for (const [name, x, z, angle, scale, side] of decor) {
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
    for (let k = 0; k < 82; k++) plant('pine', along(k, 82, BASE_HALF + 38), BASE_BACK - YARD_DEPTH - 3 - random() * 17, 1.25); // 언덕 뒤의 숲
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
        const offset = 4 + k * CELL_WIDTH;
        if (Math.abs(offset - YARD_X) < 20 || Math.abs(offset - HALL_X) < 6) continue;
        plant(pick(k), way * (4 + k * CELL_WIDTH + random() * 1.5), BASE_BACK - 1.6 - random() * 1.2, 1, side);
      }
      for (let k = 0; k < 4; k++) plant(pick(k), way * (BASE_HALF + 1.5 + random()), BASE_BACK + 2 + k * 5, 1, side);
      for (let k = 0; k <= ROWS; k++) plant(pick(k), way * (EDGE + 1.6), laneY(k - 0.5), 0.9, side); // 유닛이 들어오는 길목의 양옆
    });
    return list;
  }
}
