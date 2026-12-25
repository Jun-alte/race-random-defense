// 상대 건물을 눌러 정보를 본다. 컴퓨터와 하는 판과, 1번 진영이라 좌우가 뒤집힌 온라인 판
async function scenario() {
  const { RACES, UNITS, ELEMENTS, MINE, TICK_RATE } = LAYOUT;
  const kindOf = (name, level, want = () => true) => RACES[name].kinds[level].find((k) => want(UNITS[k]));
  const cursor = async (point) => { move(...point); await frames(1); return canvas.style.cursor; };
  const PEEK = '상대 건물을 누르면 어떤 유닛이 어느 길로 나오는지 볼 수 있습니다.';
  const theirs = () => 1 - side();
  await until(() => window.__lobby);
  await frames(3);

  // 정보 칸이 상대 건물을 제대로 보여 주는지. 어느 진영에서 보든 같아야 한다
  const inspect = async (what, cell) => {
    tapFoe(cell); await frames(3);
    const { kind } = foe().cells[cell];
    const unit = UNITS[kind];
    const { hp, atk } = d.match().power(theirs(), cell);
    check(`${what}: 누르면 정보가 나온다`, d.ui.foe === cell && shown($('info')) && $('infoName').textContent === unit.name && shown($('infoFoe')) && $('infoFoe').textContent === '상대', flat($('info')));
    check(`${what}: 능력치는 상대 진영의 실제 값`, statsOf()['체력'] === String(Math.round(unit.hp * hp)) && statsOf()['공격력'] === String(Math.round(unit.atk * atk)), JSON.stringify(statsOf()));
    const lane = LANES[Math.floor(cell / LAYOUT.COLS)];
    check(`${what}: 버튼 대신 나오는 길`, !shown($('infoAction')) && $('infoNote').textContent === `${lane}로 나옵니다`, $('infoNote').textContent);
    if (unit.flying) check(`${what}: 비행 유닛이라고 적혀 있다`, $('infoFrom').textContent.includes('비행 유닛'), $('infoFrom').textContent);
    checkLayout(what);
  };

  // ---- 컴퓨터와 하는 판 ----
  press(rivalInput(1));
  await startAgainst('undead', 'machine');
  press($('lessonClose'));
  d.game().bot = null; // 시험하는 동안 상대는 가만히 있는다
  const [bolt, second] = [kindOf('machine', 0), kindOf('machine', 1)];
  // A와 B는 붙어 있고, C는 맨 아래 줄이다. D는 비행 유닛, E는 빈칸
  const [A, B, C, D, E, M] = [at(2, 1), at(2, 2), at(4, 4), at(0, 2), at(3, 5), at(3, 1)];
  stand(foe(), [[A, bolt], [B, second], [M, MINE, 0, 3], [C, second], [D, kindOf('machine', 0, (u) => u.flying)]]);
  me().gold = 0; me().built = 9;
  const own = RACES.undead.kinds;
  stand(me(), [[at(2, 0), own[0][0]], [at(2, 1), own[0][1]], [at(2, 2), own[0][2]]]);
  await frames(3);
  check('세 채까지는 상대를 눌러 보라고 하지 않는다', $('tip').textContent !== PEEK, $('tip').textContent);
  me().cells[at(1, 0)] = builtOf(own[1][0]); d.ui.looked = true; await frames(3); // 전장을 옮겨 보라는 말이 먼저라, 옮겨 본 것으로 한다
  check('세 채를 넘으면 알려 준다', $('tip').textContent === PEEK, $('tip').textContent);
  checkLayout('상대 건물 도움말');
  const tick = d.match().tick;
  d.match().tick = 180 * TICK_RATE; noSpawn(); await frames(3);
  check('3분이 지나면 알려 주지 않는다', $('tip').textContent !== PEEK);
  d.match().tick = tick; await frames(2);

  check('상대 건물 위에서만 손가락 모양', await cursor(foeSpot(A)) === 'pointer' && await cursor(foeSpot(E)) === '' && await cursor(spot(at(2, 0), 1)) === 'pointer', `${await cursor(foeSpot(A))}/${await cursor(foeSpot(E))}`);
  await inspect('기계족 상대', A);
  check('상대의 연결도 보인다', $('infoPower').textContent === `연결 1채: 체력·공격력 +${Math.round(LAYOUT.LINK_BONUS * 100)}%`, $('infoPower').textContent);
  check('한 번 누르면 도움말이 사라진다', $('tip').textContent !== PEEK && d.ui.peeked);
  tapFoe(A); await frames(3);
  check('한 번 더 누르면 닫힌다', d.ui.foe === -1 && !shown($('info')) && $('tip').textContent !== PEEK);
  await inspect('맨 아래 줄', C);
  await inspect('상대의 비행 유닛', D);
  tapFoe(B); await frames(3);
  check('다른 상대 건물로 바로 옮겨 간다', d.ui.foe === B && $('infoNote').textContent.startsWith(LANES[2]));
  tapFoe(E, 0); await frames(3);
  check('빈 곳을 누르면 닫힌다', d.ui.foe === -1 && !shown($('info')));
  tapFoe(A); await frames(2);
  key('Escape'); await frames(2);
  check('Esc로 닫고, 멈추지는 않는다', d.ui.foe === -1 && d.mode() === 'play');
  tapFoe(A); await frames(2);
  tapCell(at(2, 0), 1); await frames(3);
  check('내 건물을 고르면 바뀐다', d.ui.foe === -1 && d.ui.selected === at(2, 0) && !shown($('infoFoe')) && shown($('infoAction')) && $('infoNote').textContent === '', flat($('info')));
  tapFoe(A); await frames(2);
  check('상대 건물을 보면 내 건물은 풀린다', d.ui.foe === A && d.ui.selected === -1);
  press(card(own[0][3])); await frames(3);
  check('카드를 고르면 닫힌다', d.ui.foe === -1 && d.ui.placing === own[0][3] && !shown($('infoFoe')), flat($('info')));
  check('카드를 들고도 상대 건물 위에서 손가락 모양', await cursor(foeSpot(A)) === 'pointer');
  tapFoe(A); await frames(2);
  check('카드를 들고 상대 건물을 누르면 그 건물을 본다', d.ui.foe === A && d.ui.placing === null && $('infoName').textContent === UNITS[bolt].name);
  move(...centre(card(own[1][0]))); await frames(2);
  check('상대 건물을 보다가 카드에 올리면 카드의 정보', $('infoName').textContent === UNITS[own[1][0]].name && !shown($('infoFoe')) && d.ui.foe === A);
  move(innerWidth / 2, innerHeight * 0.8); await frames(2);
  check('벗어나면 다시 상대 건물', shown($('infoFoe')) && $('infoName').textContent === UNITS[bolt].name);
  rightClick(); await frames(2);
  tapFoe(M, 0.6); await frames(3);
  check('상대 광산은 광부 수만 보인다', d.ui.foe === M && $('infoFrom').textContent === `광부 3/${LAYOUT.MINERS_PER_MINE}명` && !shown($('infoNote')) && !shown($('infoAction')), flat($('info')));
  checkLayout('상대 광산');

  // 끌면 화면이 움직인다
  rightClick();
  const from = foeSpot(A);
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, clientX: innerWidth / 2, clientY: from[1], bubbles: true, cancelable: true }));
  await frames(2);
  const [startAt, pan] = [foeSpot(A), d.camera.panX];
  await drag(startAt, [startAt[0] - 90, startAt[1]]);
  check('상대 건물에서 끌면 화면이 움직인다', d.camera.panX !== pan && d.ui.foe === -1, `${pan.toFixed(2)} → ${d.camera.panX.toFixed(2)}`);
  tapFoe(B); await frames(2);
  check('확대했을 때도 맞는 건물이 눌린다', d.ui.foe === B);
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 4000, clientX: 400, clientY: 300, bubbles: true, cancelable: true }));
  await frames(2);

  // 옮기거나 합치면 닫힌다
  d.match().command(theirs(), 'move', B, at(2, 5));
  await until(() => d.ui.foe === -1, 1000);
  check('보던 건물이 옮겨지면 닫힌다', d.ui.foe === -1 && !shown($('info')));
  foe().cells[at(0, 0)] = builtOf(bolt); foe().cells[at(0, 1)] = builtOf(bolt); await frames(3);
  tapFoe(A); await frames(2);
  check('첫 줄까지 셋이 되어도 상대 건물에는 합치기가 없다', d.match().canMerge(theirs(), A) && !shown($('infoAction')));
  d.match().command(theirs(), 'merge', A);
  await until(() => d.ui.foe === -1, 1000);
  check('보던 건물이 합쳐지면 닫힌다', d.ui.foe === -1 && foe().cells[A] !== null);
  tapFoe(M, 0.6); await frames(2);
  foe().gold = 500; d.match().command(theirs(), 'hire', M); await frames(4);
  check('광부가 늘면 그대로 새 수를 보여 준다', d.ui.foe === M && $('infoFrom').textContent.startsWith('광부 4/'), $('infoFrom').textContent);
  await quitToMenu();
  check('메뉴로 나가면 풀린다', d.ui.foe === -1);

  // ---- 상대가 정령족 ----
  await startAgainst('kingdom', 'spirit');
  if (shown($('lessonClose'))) press($('lessonClose'));
  d.game().bot = null;
  foe().cells.fill(null);
  foe().cells[at(0, 2)] = builtOf(kindOf('spirit', 2, (u) => u.element === 'wind') ?? kindOf('spirit', 2), 15);
  await frames(3);
  await inspect('속성 넷을 물려받은 상대', at(0, 2));
  check('상대가 물려받은 속성', gemsIn($('infoGems')) === 15, flat($('info')));
  await quitToMenu();

  // ---- 1번 진영: 좌우가 뒤집힌 화면 ----
  window.__lobby.set(3, 0); await frames(2);
  press(rivalInput(3)); press(race('spirit')); await frames(2);
  window.__lobby.pair(1, 8); await frames(3);
  if (shown($('lessonClose'))) press($('lessonClose'));
  check('나는 1번 진영', side() === 1 && d.mode() === 'play', foe().race);
  d.game().bot = { step() {} };
  const [P, Q, R] = [at(2, 0), at(2, 1), at(3, 7)];
  stand(foe(), [[P, bolt], [Q, second], [R, second]]);
  me().cells[R] = builtOf(kindOf('spirit', 0));
  await frames(3);
  check('뒤집힌 화면에서도 상대 건물 위에서 손가락 모양', await cursor(foeSpot(R)) === 'pointer' && await cursor(foeSpot(at(3, 6))) === '');
  await inspect('뒤집힌 화면', R);
  tapFoe(Q); await frames(3);
  check('뒤집힌 화면의 연결', d.ui.foe === Q && $('infoPower').textContent.startsWith('연결 1채'), $('infoPower').textContent);
  tapCell(R, 1); await frames(3);
  check('뒤집힌 화면에서 내 건물', d.ui.foe === -1 && d.ui.selected === R);
  tapFoe(P); await frames(2);
  d.match().command(0, 'move', P, at(0, 5));
  await until(() => d.ui.foe === -1, 1500);
  check('뒤집힌 화면에서도 옮겨지면 닫힌다', d.ui.foe === -1);
}
