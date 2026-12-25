// 마구 누르기: 아무 자판과 단추와 자리를 누르고 끌어도 오류가 나거나 판이 이상해지지 않는지.
// window.SEED가 순서를 정한다. 실패하면 마지막에 한 일이 함께 적힌다
async function scenario() {
  const { CELLS, EDGE, MINE, MINERS_PER_MINE, UNITS, UPGRADE_COST, WALL_HP } = LAYOUT;
  const STEPS = 2000;
  let dice = window.SEED ?? 1;
  const roll = () => { dice = (dice * 48271) % 2147483647; return dice / 2147483647; };
  const pick = (list) => list[Math.floor(roll() * list.length)];
  const some = (chance) => roll() < chance;
  const recent = []; // 마지막에 한 일
  const note = (what) => { recent.push(what); if (recent.length > 24) recent.shift(); };

  // 확대하면 칸이 창 밖에 있을 수도 있다
  const inside = ([x, y]) => [Math.min(innerWidth - 2, Math.max(2, x)), Math.min(innerHeight - 2, Math.max(2, y))];
  const cell = () => inside(spot(Math.floor(roll() * CELLS), roll() * 2));
  const anywhere = () => [2 + roll() * (innerWidth - 4), 2 + roll() * (innerHeight - 4)];
  const handle = () => (cards().some(shown) && some(0.5) ? centre(pick(cards())) : cell()); // 끌 수 있는 것
  const strike = () => { const code = pick([...KEYS, 'KeyM', 'KeyE', 'KeyE', 'KeyQ', 'KeyW', 'KeyB', 'Escape', 'Space', 'Enter', 'Tab']); note(code); key(code); };
  const playing = (job) => () => { if (d.mode() === 'play') job(); };
  const land = () => inside([roll() * innerWidth, d.camera.toScreen(0, (roll() * 2 - 1) * 18).y]); // 전장의 아무 데나
  const onMap = () => { const r = $('map').getBoundingClientRect(); return [r.left + roll() * r.width, r.top + r.height / 2]; };

  // [얼마나 자주, 이름, 할 일]
  const acts = [
    [14, '칸', () => tap(...cell())],
    [6, '상대 칸', () => tap(...inside(foeSpot(Math.floor(roll() * CELLS))))],
    [4, '아무 데나', () => tap(...anywhere())],
    [18, '자판', strike],
    [10, '단추', () => {
      const button = pick([...document.querySelectorAll('button, input[type=radio]')].filter((el) => shown(el) && !el.disabled));
      note(button.id || button.className || button.textContent);
      tap(...inside(centre(button)));
    }],
    [3, '오른쪽 단추', rightClick],
    [12, '끌기', () => drag(handle(), some(0.8) ? cell() : anywhere())],
    [3, '끌다가 자판', async () => {
      const [from, to] = [handle(), cell()];
      move(...from); down(...from); move(...to); await frames(1);
      strike(); await frames(1);
      up(...to);
    }],
    [2, '끌다가 끊김', () => {
      const [from, to] = [cell(), cell()];
      move(...from); down(...from); move(...to);
      fire(canvas, 'pointercancel', ...to);
    }],
    [6, '전장 끌기', () => drag(land(), some(0.8) ? land() : anywhere())],
    [3, '지도', () => (shown($('map')) ? drag(onMap(), some(0.7) ? onMap() : anywhere()) : undefined)],
    [6, '옮겨 보는 자판', async () => {
      const code = pick(['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyS', 'KeyS']);
      note(code);
      key(code); await frames(1 + Math.floor(roll() * 5));
      if (some(0.8)) document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true })); // 가끔은 뗀 것을 모른다
    }],
    [2, '창의 끝', async () => { move(some(0.5) ? 3 : innerWidth - 3, land()[1]); await wait(300); }],
    [2, '옆으로 굴리기', () => {
      const [x, y] = land();
      under(x, y).dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: (roll() - 0.5) * 900, deltaY: 0, clientX: x, clientY: y }));
    }],
    [3, '확대', () => {
      const [x, y] = anywhere();
      under(x, y).dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: (roll() - 0.5) * 900, clientX: x, clientY: y }));
    }],
    [2, '창 크기', () => dispatchEvent(new Event('resize'))],
    [3, '시간', () => wait(1500)],
    [3, '골드', playing(() => { if (me().gold < 2000) me().gold += 400; })],
    [2, '성벽', playing(() => { pick([me(), foe()]).walls[Math.floor(roll() * 5)] = some(0.5) ? 0 : WALL_HP / 4; })],
    [1, '끝', playing(() => { if (some(0.3)) pick([me(), foe()]).hp = 1; })],
    [2, '짝', () => { if (d.mode() === 'seek') window.__lobby.pair(some(0.5) ? 1 : 0, pick([1, 8, 40])); }],
  ];
  const often = acts.flatMap(([times, ...act]) => new Array(times).fill(act));

  const trouble = () => {
    const mode = d.mode();
    if (window.__errors.length) return '오류';
    if (document.body.dataset.mode !== mode) return `화면은 ${document.body.dataset.mode}, 게임은 ${mode}`;
    if (!(Math.abs(d.camera.slide) <= d.camera.reach && d.camera.reach < EDGE)) return `밀린 전장 ${d.camera.slide} / ${d.camera.reach}`;
    if (d.ui.lifted >= 0) return `놓았는데 들려 있는 칸 ${d.ui.lifted}`;
    for (const { gold, cells, upgrades } of d.match().sides) {
      if (!(gold >= 0)) return `골드 ${gold}`;
      if (upgrades.some((level) => !(level >= 0 && level <= UPGRADE_COST.length))) return `업그레이드 ${upgrades}`;
      for (const b of cells) if (b && !(b.kind === MINE ? b.miners >= 0 && b.miners <= MINERS_PER_MINE : UNITS[b.kind])) return `건물 ${JSON.stringify(b)}`;
    }
    return document.body.innerText.match(/.*(NaN|undefined|null|Infinity).*/)?.[0] ?? '';
  };

  await until(() => window.__lobby); await frames(3);
  window.__lobby.set(3, 1);
  const seen = new Map(); // 상태 → 그 상태로 있던 횟수
  const messy = new Set(); // 배치가 어긋난 곳
  let wrong = '';
  let step = 0;
  for (; step < STEPS && !wrong; step++) {
    const [name, act] = pick(often);
    note(name);
    await act(); await frames(1);
    wrong = trouble();
    seen.set(d.mode(), (seen.get(d.mode()) ?? 0) + 1);
    if (step % 40 === 0 && d.mode() !== 'over') { rightClick(); await frames(3); problems().forEach((what) => messy.add(`${d.mode()} ${what}`)); }
  }
  check(`마구 눌러도 탈이 없다 (${step}번)`, !wrong, wrong && `${wrong} | ${recent.join(' ')}`);
  check('배치가 어긋나지 않는다', !messy.size, [...messy].slice(0, 5).join(' / '));
  check('판을 하고 멈추고 끝까지 가 보았다', ['menu', 'play', 'pause', 'over'].every((mode) => seen.has(mode)), [...seen].join(' '));
}
