// 아래 상태 줄의 작은 지도. 화면보다 넓은 전장을 한눈에 보여 주고, 누르거나 끌면 그 자리를 본다.

import { BOMB_PAST, CRUMBLE_FROM, EDGE, HALF_DEPTH, TOWER_X, WALL, WALL_HP, DUEL_FIELD } from '../rules/data.js';
import { TRI_BASES, TRI_BOMB_RADIUS, TRI_X, triWall } from '../rules/triangle-map.js';

const REDRAW = 100; // 화면이 움직이지 않는 동안 다시 그리는 간격 (ms)
const UNIT_DOT = 2; // 유닛 하나를 찍는 점의 크기 (픽셀)
const ALARM_TIME = 600; // 탑이 맞은 뒤 이만큼 깜빡인다 (ms)
const MAP_COLORS = { field: '#4c6b4c', shade: 'rgb(14 38 30 / .55)', frame: '#fff', gold: '#ffd24a', rubble: 'rgb(14 38 30 / .8)', aim: 'rgb(255 70 50 / .5)' };
const MAP_SIDES = [ // 왼쪽의 우리, 오른쪽의 상대
  { land: '#3d6076', wall: '#5d9bff', unit: '#a9ccff' },
  { land: '#7a5549', wall: '#ff6a5c', unit: '#ffb0a8' },
];

const MAP_TRIO = [...MAP_SIDES, { land: '#664877', wall: '#c483ff', unit: '#e4c5ff' }];
const MAP_TRIO_EDGE = TRI_X;

export class FieldMap {
  #canvas;
  #pen;
  #width = 1; // 지도의 크기 (CSS 픽셀)
  #height = 1;
  #drawnAt = 0;
  #drawnFor = ''; // 마지막으로 그린 화면의 자리
  #match = null; // 마지막으로 그린 판
  #towers = [0, 0]; // 마지막으로 본 두 탑의 체력. 왼쪽이 먼저다
  #hitAt = [-Infinity, -Infinity]; // 탑이 맞아서 체력이 줄어든 것을 본 때

  constructor(canvas) {
    this.#canvas = canvas;
    this.#pen = canvas.getContext('2d');
  }

  // 창의 크기가 바뀌면 부른다
  fit() {
    const canvas = this.#canvas;
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.#width = width;
    this.#height = height;
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    this.#pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.#drawnFor = '';
  }

  // 화면의 가로 위치가 가리키는 전장의 x
  xAt(clientX) {
    const { left, width } = this.#canvas.getBoundingClientRect();
    const edge = this.#match?.triangle ? MAP_TRIO_EDGE : EDGE;
    const x = (((clientX - left) / Math.max(1, width)) * 2 - 1) * edge;
    return this.#match?.triangle ? Math.max(-edge, Math.min(edge, x)) : x;
  }

  // view는 지금 화면에 보이는 땅의 네 귀퉁이 { x, y }다. 왼쪽 위부터 시계 방향으로 적는다. aiming이면 우리 폭탄이 닿는 곳을 붉게 칠한다
  draw(match, me, view, now, aiming, deck = false) {
    const seen = match.triangle
      ? [match.player, match.enemy, aiming, ...view.map(({ x, y }) => [x.toFixed(1), y.toFixed(1)])].join()
      : view.map(({ x }) => x.toFixed(1)).join();
    if (this.#match === match && seen === this.#drawnFor && now - this.#drawnAt < REDRAW) return;
    this.#drawnFor = seen;
    this.#drawnAt = now;
    if (match !== this.#match) { // 다른 판에서 본 체력과 견주지 않는다
      this.#match = match;
      this.#towers = Array(match.triangle ? 3 : 2).fill(0);
      this.#hitAt = this.#towers.map(() => -Infinity);
      this.#canvas.setAttribute('aria-label', match.localTriangle
        ? '세 진영 전장 지도. 위쪽 파랑은 나, 왼쪽 빨강은 AI 1, 오른쪽 보라는 AI 2'
        : match.triangle
        ? '세 진영 전장 지도. 위쪽 파랑 P1, 왼쪽 빨강 P2, 오른쪽 보라 P3. 내 진영 P' + (match.player + 1)
        : '전장 지도');
    }

    const pen = this.#pen;
    const [width, height] = [this.#width, this.#height];
    if (match.triangle) {
      const px = x => ((x / MAP_TRIO_EDGE + 1) / 2) * width;
      const py = y => ((y / HALF_DEPTH + 1) / 2) * height;
      this.#drawTrio(match, now, aiming, px, py, deck);
      this.#frame(view, px, py);
      return;
    }
    const out = me === 0 ? 1 : -1; // 내 쪽이 늘 왼쪽이다
    const px = (x) => ((x / EDGE + 1) / 2) * width;
    const { halfDepth, laneWidth, laneY } = match.battle.field ?? DUEL_FIELD;
    const py = (y) => ((y / halfDepth + 1) / 2) * height;
    const { battle } = match;
    pen.fillStyle = deck ? '#304055' : MAP_COLORS.field;
    pen.fillRect(0, 0, width, height);
    MAP_SIDES.forEach(({ land, wall }, k) => {
      const way = k === 0 ? -1 : 1;
      const { walls } = match.sides[k === 0 ? me : 1 - me];
      pen.fillStyle = land;
      pen.fillRect(k === 0 ? 0 : px(WALL), 0, px(-WALL), height);
      walls.forEach((hp, row) => {
        const tall = py(laneY(row) + laneWidth / 2) - py(laneY(row) - laneWidth / 2) - 1;
        const top = py(laneY(row) - laneWidth / 2) + 0.5;
        pen.fillStyle = MAP_COLORS.rubble;
        pen.fillRect(px(way * WALL) - 1.5, top, 3, tall);
        pen.fillStyle = wall;
        pen.fillRect(px(way * WALL) - 1.5, top + tall * (1 - hp / WALL_HP), 3, (tall * hp) / WALL_HP); // 남은 체력만큼 아래부터 찬다
      });
    });
    if (aiming) {
      pen.fillStyle = MAP_COLORS.aim;
      pen.fillRect(0, 0, px(BOMB_PAST), height);
    }
    MAP_SIDES.forEach(({ unit }, k) => {
      const side = k === 0 ? me : 1 - me;
      pen.fillStyle = unit;
      for (let i = 0; i < battle.top; i++) {
        if (battle.id[i] && battle.side[i] === side && !battle.isHidden(i, me)) pen.fillRect(px(out * battle.x[i]) - 1, py(battle.y[i]) - 1, UNIT_DOT, UNIT_DOT);
      }
    });
    MAP_SIDES.forEach(({ wall }, k) => {
      const side = k === 0 ? me : 1 - me;
      const { hp, guardianHp } = match.sides[side];
      if (guardianHp > 0 && hp > 0) {
        const post = battle.guardianPosts[side];
        this.#guardian(px(out * post.x), py(post.y));
      }
      if (hp < this.#towers[k] && match.tick < CRUMBLE_FROM) this.#hitAt[k] = now; // 저절로 무너질 때는 깜빡이지 않는다
      this.#towers[k] = hp;
      const blink = now - this.#hitAt[k] < ALARM_TIME && Math.floor(now / 200) % 2 === 0;
      pen.beginPath();
      pen.arc(px((k === 0 ? -1 : 1) * TOWER_X), py(0), blink ? 6 : 4.5, 0, 7);
      pen.fillStyle = blink ? MAP_COLORS.gold : wall;
      pen.fill();
      pen.lineWidth = 1.5;
      pen.strokeStyle = MAP_COLORS.frame;
      pen.stroke();
    });
    if (match.chest >= 0) {
      pen.fillStyle = MAP_COLORS.gold;
      pen.fillRect(px(0) - 3, py(laneY(match.chest)) - 3, 6, 6);
    }

    this.#frame(view, px, py);
  }

  // 세 기지는 자기 진영과 관계없이 같은 자리에 표시한다.
  #guardian(x, y) {
    const pen = this.#pen;
    pen.save();
    pen.translate(x, y);
    pen.rotate(Math.PI / 4);
    pen.fillStyle = MAP_COLORS.frame;
    pen.fillRect(-3.6, -3.6, 7.2, 7.2);
    pen.fillStyle = MAP_COLORS.gold;
    pen.fillRect(-2.5, -2.5, 5, 5);
    pen.restore();
  }

  #drawTrio({ trio, player, enemy }, now, aiming, px, py, deck) {
    const pen = this.#pen;
    const { battle, sides, alive } = trio;
    const width = this.#width, height = this.#height;
    pen.save();
    pen.fillStyle = deck ? '#263448' : '#274f42';
    pen.fillRect(0, 0, width, height);
    pen.lineCap = 'round';
    const line = (x, y, xx, yy, color, thick) => {
      pen.beginPath();
      pen.moveTo(px(x), py(y));
      pen.lineTo(px(xx), py(yy));
      pen.strokeStyle = color;
      pen.lineWidth = thick;
      pen.stroke();
    };
    TRI_BASES.forEach(({ x, y }, side) => {
      line(x, y, 0, 0, alive[side] ? MAP_TRIO[side].land : '#394938', 11);
      line(x, y, 0, 0, '#e9dcb33b', 1.5);
    });
    if (aiming && alive[player]) {
      const { x, y } = TRI_BASES[player];
      pen.beginPath();
      pen.ellipse(px(x), py(y), TRI_BOMB_RADIUS * width / (2 * MAP_TRIO_EDGE),
        TRI_BOMB_RADIUS * height / (2 * HALF_DEPTH), 0, 0, Math.PI * 2);
      pen.fillStyle = MAP_COLORS.aim;
      pen.fill();
    }
    TRI_BASES.forEach(({ dx, dy }, side) => {
      if (!alive[side]) return;
      sides[side].walls.forEach((hp, row) => {
        const { x, y } = triWall(side, row);
        const tx = -dy * 1.52, ty = dx * 1.52;
        line(x - tx, y - ty, x + tx, y + ty, MAP_COLORS.rubble, 3);
        if (hp <= 0) return;
        const fraction = hp / WALL_HP;
        line(x - tx * fraction, y - ty * fraction, x + tx * fraction, y + ty * fraction, MAP_TRIO[side].wall, 2);
      });
    });
    for (let i = 0; i < battle.top; i++) {
      if (!battle.id[i] || battle.isHidden(i, player)) continue;
      pen.fillStyle = MAP_TRIO[battle.side[i]].unit;
      pen.fillRect(px(battle.x[i]) - 1, py(battle.y[i]) - 1, UNIT_DOT, UNIT_DOT);
    }
    if (trio.chest >= 0) {
      pen.fillStyle = MAP_COLORS.gold;
      pen.fillRect(px(0) - 2.5, py(0) - 2.5, 5, 5);
    }
    pen.textBaseline = 'middle';
    pen.font = 'bold 11px system-ui';
    TRI_BASES.forEach(({ x, y }, side) => {
      const hp = sides[side].hp;
      if (alive[side] && sides[side].guardianHp > 0) {
        const post = battle.guardianPosts[side];
        this.#guardian(px(post.x), py(post.y));
      }
      if (hp < this.#towers[side] && trio.tick < CRUMBLE_FROM) this.#hitAt[side] = now;
      this.#towers[side] = hp;
      const blink = now - this.#hitAt[side] < ALARM_TIME && Math.floor(now / 200) % 2 === 0;
      const cx = px(x), cy = Math.max(5.2, py(y));
      const rim = side === player ? MAP_COLORS.frame : side === enemy ? MAP_COLORS.gold : '#1c2727';
      pen.beginPath();
      pen.arc(cx, cy, side === player ? 4 : 3.5, 0, Math.PI * 2);
      pen.fillStyle = !alive[side] ? MAP_COLORS.rubble : blink ? MAP_COLORS.gold : MAP_TRIO[side].wall;
      pen.fill();
      pen.lineWidth = side === player ? 2 : 1.25;
      pen.strokeStyle = alive[side] ? rim : '#85958c';
      pen.stroke();
      const right = side === 2;
      pen.textAlign = right ? 'right' : 'left';
      pen.fillStyle = !alive[side] ? '#98aa9f' : side === player ? MAP_COLORS.frame
        : side === enemy ? MAP_COLORS.gold : MAP_TRIO[side].unit;
      const label = !alive[side] ? '×' : trio.localTriangle
        ? (side === player ? '나' : 'AI ' + side) : 'P' + (side + 1);
      pen.fillText(label, cx + (right ? -7 : 7), Math.max(7, cy));
    });
    pen.restore();
  }

  // 화면에 보이지 않는 곳은 어둡게 하고, 보이는 곳에는 테두리를 두른다
  #frame(view, px, py) {
    const pen = this.#pen;
    const width = this.#width, height = this.#height;
    if (!view.length) return;
    const corners = view.map(({ x, y }) => [px(x), py(y)]);
    const frame = () => corners.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.beginPath();
    pen.rect(0, 0, width, height);
    frame();
    pen.closePath();
    pen.fillStyle = MAP_COLORS.shade;
    pen.fill('evenodd');
    pen.beginPath();
    frame();
    pen.closePath();
    pen.lineWidth = 2;
    pen.strokeStyle = MAP_COLORS.frame;
    pen.stroke();
  }
}
