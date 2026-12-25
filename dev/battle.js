// 대규모 전투만 돌려 보는 시험 페이지. 유닛이 1,000명쯤 되도록 양쪽 기지를 채우고 계속 싸우게 한다.
// 주소 뒤에 붙이는 값 (예: #warm=300&zoom=3&px=0.4&py=0.5)
//   seed 시작값, summons 양쪽이 미리 지어 둔 건물 수(1레벨로 쳐서), warm 미리 돌려 둘 틱 수, me 내 진영
//   top·bottom 게임에서 버튼과 막대가 가리는 높이(픽셀), zoom·px·py 확대 배율과 중심(화면 비율), slide 화면의 가운데에 둘 전장의 x
//   place=칸 그 칸에 건물을 놓으려는 화면, select=칸 내 건물을 고른 화면, foe=칸 상대 건물을 고른 화면
//     (칸 번호는 줄 × 13 + 열. select와 foe는 함께 쓸 수 있다. foe가 빈칸이면 거기에 광산을 놓는다)
//   build=1 보통 건물과 전설 건물을 새로 짓고 전설 하나를 합성한다. 정령족이면 합성한 건물에 네 속성이 다 모인다
//   walls=1,0.5,0.2,0,1 성벽 다섯 토막의 체력을 이 비율로 붙잡아 둔다. tower=0.4 탑도 그렇게 한다
//     (둘 다 0번 진영/1번 진영의 차례로 적는다. 예: tower=1/0.3. 하나만 적으면 양쪽이 같다. 안 적으면 무너지지 않는다)
//   breach=토막 준비가 끝난 순간 그 성벽 토막이 무너진다. 0번 진영은 0~4, 1번 진영은 5~9다
//   real=1 성벽과 탑이 규칙대로 닳는다. siege=1 내 건물을 비운다. 둘을 함께 쓰면 상대가 내 성벽을 부수고 탑까지 온다
//   heals 치료하는 빛이 이만큼 모일 때까지(길어도 30초) 더 돌린다. 왕국군이 있어야 한다
//   end=0이나 end=1 그 진영이 이기고 판이 끝난다
//   after 위의 일이 있은 뒤 이만큼(초) 지난 순간에서 멈춘다. 그 순간을 캡처할 때 쓴다
//   pictures=1 portrait 그림, bench=1 그리기 시간 재기

import { fillBases } from '../src/rules/bot.js';
import { EDGE, HALF_DEPTH, MINE, RACES, ROWS, TICK_RATE, TOWER_HP, WALL_HP } from '../src/rules/data.js';
import { Match } from '../src/rules/match.js';
import { Camera } from '../src/view/camera.js';
import { Renderer } from '../src/view/renderer.js';
import { Scene } from '../src/view/scene.js';

{
  const options = new URLSearchParams(location.hash.slice(1));
  const number = (name, fallback) => (options.has(name) ? Number(options.get(name)) : fallback);
  const canvas = document.getElementById('view');
  const meter = document.getElementById('meter');

  const renderer = new Renderer(canvas);
  const scene = new Scene(renderer);
  const camera = new Camera();
  const match = new Match(number('seed', 3), [options.get('a') ?? 'undead', options.get('b') ?? 'machine']);
  const { battle } = match;
  const me = number('me', 0);
  const mine = match.sides[me];
  const { kinds, gems } = RACES[mine.race]; // 정령족이면 시험 삼아 놓는 건물에 속성 보석도 띄운다
  let look; // 비워 두면 구경만 하는 화면
  battle.events = [];
  fillBases(match, number('summons', 80));

  const resize = () => {
    renderer.resize(innerWidth, innerHeight);
    camera.fit(innerWidth, innerHeight, number('top', 0), number('bottom', 0));
  };
  addEventListener('resize', resize);
  resize();
  camera.slideTo(number('slide', 0));
  camera.zoomAt(number('zoom', 1), innerWidth * number('px', 0.5), innerHeight * number('py', 0.5));

  if (options.has('real')) {
    for (const side of match.sides) {
      side.hp = TOWER_HP;
      side.walls.fill(WALL_HP);
    }
  }
  const ratios = (name) => {
    const [left, right = left] = (options.get(name) ?? '').split('/');
    return [left, right].map((list) => list.split(',').filter(Boolean).map(Number));
  };
  const [walls, towers] = [ratios('walls'), ratios('tower')];
  const hold = () => match.sides.forEach((side, k) => {
    walls[k].forEach((left, row) => { side.walls[row] = left * WALL_HP; });
    if (towers[k].length) side.hp = towers[k][0] * TOWER_HP;
  });
  hold();
  const advance = () => {
    match.step();
    hold();
    scene.absorb(match);
  };
  const put = (cell, kind, miners = 0, held = 0) => {
    mine.cells[cell] = { kind, queue: 0, miners, gems: gems ? held : 0 };
  };
  if (options.has('place')) {
    const hover = number('place', 41);
    put(24, MINE, 4);
    put(46, MINE, 5);
    [14, 27, 28].forEach((c, k) => put(c, kinds[1][0], 0, [15, 6, 1][k])); // 합칠 수 있는 건물 셋
    mine.cells[hover] = null;
    look = { side: me, hover, selected: -1, placing: kinds[2][0], lifted: -1 };
  }
  if (options.has('select') || options.has('foe')) {
    look = { side: me, hover: -1, selected: number('select', -1), placing: null, lifted: -1, foe: number('foe', -1) };
    if (look.foe >= 0) match.sides[1 - me].cells[look.foe] ??= { kind: MINE, queue: 0, miners: 3, gems: 0 };
  }
  if (options.has('siege')) mine.cells.fill(null);
  if (options.has('build')) {
    [28, 29, 30].forEach((c) => put(c, kinds[2][0], 0, 14));
    mine.cells[17] = null;
    mine.cells[45] = null;
  }
  if (options.has('pictures')) {
    const pictures = [
      [['skeleton'], 0, 240, 240], [['knight'], 1, 240, 240], [['trooper', 'gunner', 'tank'], 0, 480, 240],
    ];
    for (const [names, side, width, height] of pictures) {
      const image = new Image(width, height);
      image.src = renderer.portrait(names, side, width, height, [0.91, 0.87, 0.77]);
      document.getElementById('pictures').append(image);
    }
  }

  // 게임과 똑같이 시간을 흘려 한 프레임을 그린다
  let time = 0; // 화면이 흐른 시간(초)
  let debt = 0; // 아직 계산하지 않은 틱
  let clock = 0; // 화면에 그린 때(틱)
  const sum = { frames: 0, seconds: 0, steps: 0, step: 0, draw: 0, units: 0 };
  const show = (seconds) => {
    time += seconds;
    debt += seconds * TICK_RATE;
    const t0 = performance.now();
    for (; debt >= 1; debt--) {
      advance();
      sum.steps++;
    }
    const t1 = performance.now();
    const part = match.winner >= 0 ? 1 : debt;
    const before = clock;
    clock = match.tick + part;
    scene.draw(match, camera, { time, part, ticks: Math.max(0, clock - before), look, me });
    sum.frames++;
    sum.seconds += seconds;
    sum.step += t1 - t0;
    sum.draw += performance.now() - t1;
    sum.units += battle.counts[0] + battle.counts[1];
  };
  const clear = () => Object.keys(sum).forEach((key) => { sum[key] = 0; });

  // 처음부터 맞붙은 장면이 보이도록 미리 돌려 둔다. 마지막 2초는 그리면서 돌려 방향과 효과까지 자리 잡게 한다.
  while (match.tick < number('warm', 190) - 40 && match.winner < 0) advance();
  clock = match.tick;
  if (!options.has('bench')) renderer.end = () => {}; // 미리 돌리는 동안은 실제로 그리지 않아서 컴퓨터가 덜 바쁘다
  for (let f = 0; f < 120; f++) show(1 / 60);
  for (let f = 0; f < 1800 && scene.heals.length < number('heals', 0); f++) show(1 / 60);

  if (options.has('build')) {
    mine.gold = 5000;
    match.command(me, 'build', kinds[0][0], 45);
    match.command(me, 'build', kinds[3][1], 17);
    match.command(me, 'merge', 28);
  }
  if (options.has('breach')) {
    const piece = number('breach', 0);
    walls[Math.floor(piece / ROWS)] = [];
    match.sides[Math.floor(piece / ROWS)].walls[piece % ROWS] = 0;
  }

  if (options.has('end')) match.winner = number('end', 0);
  for (let f = 0; f < number('after', 0) * 60; f++) show(1 / 60);
  delete renderer.end; // 이제부터 그린다
  show(0);

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    camera.zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
  }, { passive: false });
  let from = null;
  canvas.addEventListener('pointerdown', (event) => {
    from = event;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!event.buttons || !from) return;
    camera.drag(from.clientX, from.clientY, event.clientX, event.clientY);
    from = event;
  });

  if (options.has('bench')) {
    // 유닛 수를 맞춰 놓고 2초를 그려 평균 시간을 잰다
    const lines = [];
    for (const goal of [1000, 2000, 3000]) {
      for (let k = 0; battle.counts[0] + battle.counts[1] < goal; k++) {
        const side = k % 2;
        const list = RACES[match.sides[side].race].kinds[k % 4];
        const away = 2 + ((k % 160) / 160) * (EDGE / 2);
        battle.spawn(list[k % list.length], side, side === 0 ? -away : away, (((k * 7) % 28) / 14 - 1) * (HALF_DEPTH - 2));
      }
      clear();
      for (let f = 0; f < 120; f++) show(1 / 60);
      lines.push(`평균 ${Math.round(sum.units / sum.frames)}명: `
        + `규칙 ${(sum.step / sum.steps).toFixed(2)}ms, 그리기 ${(sum.draw / sum.frames).toFixed(2)}ms`);
    }
    meter.textContent = lines.join('\n');
  } else {
    const frozen = options.has('after');
    clear();
    let last = performance.now();
    requestAnimationFrame(function frame(now) {
      show(frozen ? 0 : Math.min(0.1, Math.max(0, (now - last) / 1000)));
      last = now;
      if (sum.seconds >= 0.5) {
        const units = (battle.counts[0] + battle.counts[1]).toLocaleString('ko-KR');
        meter.textContent = `유닛 ${units}명 · ${Math.round(sum.frames / sum.seconds)}fps\n`
          + `규칙 ${(sum.step / sum.frames).toFixed(1)}ms · 그리기 ${(sum.draw / sum.frames).toFixed(1)}ms`;
        clear();
      }
      requestAnimationFrame(frame);
    });
  }
}
