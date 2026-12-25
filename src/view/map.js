// 아래 상태 줄의 작은 지도. 화면보다 넓은 전장을 한눈에 보여 주고, 누르거나 끌면 그 자리를 본다.

import { BOMB_PAST, CRUMBLE_FROM, EDGE, HALF_DEPTH, LANE_WIDTH, TOWER_X, WALL, WALL_HP, laneY } from '../rules/data.js';

const REDRAW = 100; // 화면이 움직이지 않는 동안 다시 그리는 간격 (ms)
const UNIT_DOT = 2; // 유닛 하나를 찍는 점의 크기 (픽셀)
const ALARM_TIME = 600; // 탑이 맞은 뒤 이만큼 깜빡인다 (ms)
const MAP_COLORS = { field: '#4c6b4c', shade: 'rgb(14 38 30 / .55)', frame: '#fff', gold: '#ffd24a', rubble: 'rgb(14 38 30 / .8)', aim: 'rgb(255 70 50 / .5)' };
const MAP_SIDES = [ // 왼쪽의 우리, 오른쪽의 상대
  { land: '#3d6076', wall: '#5d9bff', unit: '#a9ccff' },
  { land: '#7a5549', wall: '#ff6a5c', unit: '#ffb0a8' },
];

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
    return (((clientX - left) / width) * 2 - 1) * EDGE;
  }

  // view는 지금 화면에 보이는 땅의 네 귀퉁이 { x, y }다. 왼쪽 위부터 시계 방향으로 적는다. aiming이면 우리 폭탄이 닿는 곳을 붉게 칠한다
  draw(match, me, view, now, aiming) {
    const seen = view.map(({ x }) => x.toFixed(1)).join();
    if (seen === this.#drawnFor && now - this.#drawnAt < REDRAW) return;
    this.#drawnFor = seen;
    this.#drawnAt = now;
    if (match !== this.#match) { // 다른 판에서 본 체력과 견주지 않는다
      this.#match = match;
      this.#towers = [0, 0];
      this.#hitAt = [-Infinity, -Infinity];
    }

    const pen = this.#pen;
    const [width, height] = [this.#width, this.#height];
    const out = me === 0 ? 1 : -1; // 내 쪽이 늘 왼쪽이다
    const px = (x) => ((x / EDGE + 1) / 2) * width;
    const py = (y) => ((y / HALF_DEPTH + 1) / 2) * height;
    const { battle } = match;
    pen.fillStyle = MAP_COLORS.field;
    pen.fillRect(0, 0, width, height);
    MAP_SIDES.forEach(({ land, wall }, k) => {
      const way = k === 0 ? -1 : 1;
      const { walls } = match.sides[k === 0 ? me : 1 - me];
      pen.fillStyle = land;
      pen.fillRect(k === 0 ? 0 : px(WALL), 0, px(-WALL), height);
      walls.forEach((hp, row) => {
        const tall = py(laneY(row) + LANE_WIDTH / 2) - py(laneY(row) - LANE_WIDTH / 2) - 1;
        const top = py(laneY(row) - LANE_WIDTH / 2) + 0.5;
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
        if (battle.id[i] && battle.side[i] === side) pen.fillRect(px(out * battle.x[i]) - 1, py(battle.y[i]) - 1, UNIT_DOT, UNIT_DOT);
      }
    });
    MAP_SIDES.forEach(({ wall }, k) => {
      const { hp } = match.sides[k === 0 ? me : 1 - me];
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

    // 화면에 보이지 않는 곳은 어둡게 하고, 보이는 곳에는 테두리를 두른다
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
