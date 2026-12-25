// 온라인 화면: 가짜 로비로 상대를 흉내 내어, 기다림과 늦게 적용되는 조작과 끝나는 방법을 본다
async function scenario() {
  const L = () => window.__lobby;
  const applied = window.__applied;
  const played = [];
  const play = d.sound.play.bind(d.sound);
  d.sound.play = (name) => { played.push(name); play(name); };
  const heard = () => played.splice(0).join();
  const marks = () => [...$('marks').children].filter((el) => !el.hidden);
  const settled = () => until(() => d.game().busy === 0, 5000);
  const showShare = (on) => { for (const el of document.querySelectorAll('claude-share')) el.hidden = !on; };

  // ---- 메뉴 ----
  await until(() => window.__lobby);
  await frames(3);
  check('연결되면 온라인을 고를 수 있다', !rivalInput(3).disabled && rivalInput(1).checked);
  L().set(2, 1); await frames();
  check('기다리는 사람이 온라인 옆에 보인다', flat($('rivalPicks').children[3]) === '온라인 1명 대기 중', flat($('rivalPicks').children[3]));
  checkLayout('메뉴, 기다리는 사람 있음');
  showShare(true); await frames();
  check('공유 버튼이 보인다', shown(document.querySelector('#menu claude-share button')));
  press(rivalInput(3)); await frames();
  check('온라인 고르기', rivalInput(3).checked && localStorage.getItem('defense-rival') === '3', $('rivalNote').textContent);
  checkLayout('메뉴, 온라인을 고름, 공유 버튼');

  // ---- 기다림 ----
  press(race('undead')); await frames();
  check('상대를 기다린다', d.mode() === 'seek' && L().seeking === 'undead' && shown($('seek')), flat($('seekBox')));
  checkLayout('기다림, 공유 버튼');
  showShare(false); await frames();
  checkLayout('기다림, 공유 버튼 없음');
  check('기다리는 동안 메뉴는 눌리지 않는다', $('menu').inert);
  L().set(0, 0); await frames();
  check('혼자일 때의 글', $('seekHere').textContent.includes('나만'), $('seekHere').textContent);
  key('Escape'); await frames();
  check('Esc로 그만두기', d.mode() === 'menu' && L().seeking === null && !$('menu').inert);
  press(race('machine')); await frames();
  press($('stopSeek')); await frames();
  check('그만두기 버튼', d.mode() === 'menu' && L().seeking === null);

  // ---- 1번 진영으로 시작 ----
  press(race('undead')); await frames();
  heard();
  let duel = L().pair(1, 8); await frames();
  check('짝이 맞으면 바로 시작', d.mode() === 'play' && d.game() === duel && side() === 1 && me().race === 'undead' && heard() === 'start');
  check('속도와 멈춤은 없고 나가기가 있다', !shown($('speed')) && !shown($('stop')) && shown($('leave')));
  check('내 기지는 왼쪽에 나온다', $('homeRace').textContent.includes('언데드') && $('foeRace').textContent.includes('기계족'), `${$('homeRace').textContent} / ${$('foeRace').textContent}`);
  checkLayout('온라인 판 시작');

  if (shown($('lessonClose'))) press($('lessonClose'));

  // ---- 늦게 적용되는 건물 짓기 ----
  const { BUILD_COST, MINE, MINE_COST, MINER_COST } = LAYOUT;
  const [bones, archer, zombie] = kindsOf('undead')[0];
  const kind = archer;
  const gold = me().gold;
  press(card(kind)); await frames(1);
  check('카드는 기다리지 않고 바로 골라진다', d.ui.placing === kind && d.game().busy === 0 && heard() === 'pick');
  move(...spot(9)); await frames();
  check('뒤집힌 판에서 가리킨 칸', d.ui.hover === 9, d.ui.hover);
  tapCell(9); await frames(1);
  check('보낸 건물은 아직 지어지지 않았다', me().cells[9] === null && d.game().busy === 1 && marks().length === 1);
  check('골드는 바로 줄어 보인다', $('gold').textContent === String(gold - BUILD_COST[0]) && me().gold === gold, $('gold').textContent);
  check('적용되기 전에는 소리가 없고 카드는 그대로다', heard() === '' && d.ui.placing === kind);
  {
    const r = marks()[0].getBoundingClientRect(); const p = cellAt(9, 1);
    check('기다리는 표시가 그 칸 위에 있다', Math.hypot(r.x + r.width / 2 - p.x, r.y + r.height / 2 - p.y) < 4, `${Math.round(r.x + r.width / 2)},${Math.round(r.y + r.height / 2)} / ${Math.round(p.x)},${Math.round(p.y)}`);
  }
  tapCell(9); await frames(1);
  check('기다리는 칸에는 다시 지을 수 없다', d.game().busy === 1 && heard() === 'deny' && d.ui.placing === kind, d.game().busy);
  await settled(); await frames();
  check('적용되면 건물이 생기고 소리가 나고 표시가 사라진다', me().cells[9]?.kind === kind && marks().length === 0 && heard() === 'place' && d.ui.placing === kind && d.ui.selected === -1);

  // ---- 빠르게 여러 번 ----
  me().gold = 100; await frames();
  for (const [code, cell] of [['Digit1', 0], ['Digit3', 4], ['Digit2', 8], ['Digit1', 10], ['Digit4', 12], ['Digit1', 14], ['Digit1', 16]]) { if (d.ui.placing !== kindsOf('undead').flat()[KEYS.indexOf(code)]) key(code); tapCell(cell); }
  await frames(1);
  check('기다리는 것까지 세어 골드만큼만 짓는다', d.game().busy === 5 && $('gold').textContent === '0' && marks().length === 5 && $('tip').textContent.startsWith(`골드가 ${BUILD_COST[0]} 모자랍니다`), `${d.game().busy}, ${$('gold').textContent}, ${$('tip').textContent}`);
  await settled(); await frames();
  check('다섯 채가 모두 제자리에', applied.slice(-5).every((o) => o.ok) && [0, 4, 8, 10, 12].map((c) => me().cells[c]?.kind).join() === [bones, zombie, archer, bones, kindsOf('undead')[0][3]].join() && me().cells[14] === null, [0, 4, 8, 10, 12].map((c) => me().cells[c]?.kind).join());
  rightClick(); await frames();
  await drag(centre(card(bones)), spot(20)); me().gold = 0;
  check('골드 없이 끌어다 놓으면 보내지 않는다', d.game().busy === 0 && me().cells[20] === null && d.ui.placing === bones);
  rightClick(); await frames();
  // ---- 옮기기, 고르기 ----
  heard();
  await drag(spot(9, 0.5), spot(18));
  check('옮기기도 기다린다', d.game().busy === 1 && marks().length === 2);
  await settled(); await frames();
  check('옮겨지고 그 건물이 골라진다', me().cells[18]?.kind === kind && me().cells[9] === null && d.ui.selected === 18 && heard() === 'move', d.ui.selected);
  rightClick(); await frames();
  for (const cell of [0, 4, 8, 18]) {
    tapCell(cell, 1.6); await frames();
    check(`뒤집힌 판에서 ${cell}번 칸의 건물 몸통 누르기`, d.ui.selected === cell, d.ui.selected);
    rightClick(); await frames();
  }

  // ---- 광산 ----
  me().gold = 90; await frames();
  key('KeyM'); tapCell(23); await frames(1);
  check('광산도 기다린다', d.game().busy === 1 && marks().length === 1 && $('gold').textContent === String(90 - MINE_COST) && d.ui.placing === null);
  await settled(); await frames();
  check('광산이 서고 골라진다', me().cells[23]?.kind === MINE && d.ui.selected === 23);
  press($('infoAction')); await frames(1);
  check('광부를 보내는 동안에도 이어서 뽑을 수 있다', !$('infoAction').disabled && d.game().busy === 1 && marks().length === 1);
  press($('infoAction')); await frames(1);
  check('보낸 값까지 셈해서 골드가 모자라면 막힌다', $('infoAction').disabled && d.game().busy === 2 && $('gold').textContent === String(90 - MINE_COST - 2 * MINER_COST), $('gold').textContent);
  await settled(); me().gold = 100; await frames();
  check('광부가 왔다', me().cells[23].miners === 2 && !$('infoAction').disabled, me().cells[23].miners);
  rightClick();

  // ---- 합치기 ----
  me().cells.fill(null); me().gold = 100;
  const put = (cell, k) => { me().cells[cell] = { kind: k, queue: 0, miners: 0, gems: 0 }; };
  put(1, 0); put(2, 0); put(5, 0); put(6, 1); await frames();
  key('KeyE'); await frames(1);
  check('합칠 때 같은 건물이 모두 기다린다', d.game().busy === 1 && marks().length === 3);
  key('KeyE'); await frames(1);
  check('같은 합치기를 두 번 보내지 않는다', d.game().busy === 1);
  key('Digit2'); tapCell(10); await frames(1);
  check('합치는 동안 다른 건물을 지을 수 있다', d.game().busy === 2 && marks().length === 4);
  await settled(); await frames();
  check('합쳐졌다', me().cells.filter(Boolean).length === 3 && me().cells[10]?.kind === archer && d.ui.placing === archer && applied.slice(-2).every((o) => o.ok), me().cells.map((c) => c?.kind ?? '-').join());
  check('합치는 소리', heard().includes('merge'));

  // ---- 업그레이드와 폭탄 ----
  const { UPGRADE_COST, BOMB_PAST } = LAYOUT;
  const arms = () => [...document.querySelectorAll('.arm')];
  rightClick(); me().gold = 2 * UPGRADE_COST[0]; await frames();
  heard();
  key('KeyQ'); await frames(1);
  check('업그레이드도 기다린다', d.game().busy === 1 && me().upgrades.join() === '0,0' && $('gold').textContent === String(UPGRADE_COST[0]) && flat(arms()[0]).includes('1단계') && heard() === '', flat(arms()[0]));
  key('KeyQ'); await frames(1);
  check('보낸 것까지 세어 다음 값을 치른다', d.game().busy === 1 && heard() === 'deny' && $('tip').textContent === `골드가 ${UPGRADE_COST[1] - UPGRADE_COST[0]} 모자랍니다.`, $('tip').textContent);
  press(arms()[1]); await settled(); await frames();
  check('둘 다 올랐다', me().upgrades.join() === '1,1' && me().gold < UPGRADE_COST[0] && heard() === 'upgrade,upgrade' && applied.slice(-2).every((o) => o.ok), me().upgrades.join());
  {
    // 내가 1번 진영이면 우리 쪽은 규칙의 오른쪽이다. 화면에서는 왼쪽에 보인다
    const { battle } = d.match();
    me().walls[0] = 0; await frames(1);
    const near = () => [...battle.id.slice(0, battle.top)].filter((id, i) => id && battle.side[i] === 0 && battle.x[i] >= -BOMB_PAST).length;
    for (let i = 0; i < 12; i++) battle.spawn(kindsOf('machine')[0][0], 0, 30 + (i % 4), Math.floor(i / 4) * 2);
    await frames(1);
    check('1번 진영에서도 들어온 적을 센다', battle.reach(1) === near() && near() >= 12 && flat($('bomb')) === `폭탄 ${near()}명`, `${flat($('bomb'))} / ${near()}`);
    move(...centre($('bomb'))); await frames(2);
    key('KeyB'); await frames(1);
    check('폭탄도 기다린다', d.game().busy === 1 && !me().bombed && $('bomb').disabled && near() >= 12);
    key('KeyB'); await frames(1);
    check('폭탄을 두 번 보내지 않는다', d.game().busy === 1 && heard() === 'deny');
    await settled(); await frames(2);
    check('적용되면 터진다', me().bombed && near() === 0 && applied.at(-1).ok, near());
  }

  // ---- 멈출 수 없다 ----
  rightClick(); key('Escape'); await frames();
  check('온라인에서는 Esc로 멈추지 않는다', d.mode() === 'play');
  const t0 = d.match().tick; await wait(2000);
  check('시간은 제 빠르기로 간다', Math.abs(d.match().tick - t0 - 40) <= 2, d.match().tick - t0);

  // ---- 상대의 신호가 끊김 ----
  duel.state = 'wait'; await frames(3);
  check('신호가 끊기면 띠로 알린다', shown($('band')), $('band').textContent);
  checkLayout('신호를 기다림');
  duel.state = 'play'; await frames(3);
  check('다시 이어지면 띠가 사라진다', $('band').hidden);

  // ---- 창이 가려졌을 때 ----
  const raf = window.requestAnimationFrame;
  let parked = null;
  window.requestAnimationFrame = (job) => { parked = job; return 0; };
  await wait(300);
  const t1 = d.match().tick; await wait(4000);
  const ran = d.match().tick - t1;
  check('화면이 멈춰도 판은 계속된다', ran >= 70 && ran <= 90, `4초에 ${ran}틱`);
  window.requestAnimationFrame = raf;
  raf(parked); await frames(3);
  check('돌아오면 그대로 이어진다', d.mode() === 'play' && d.match().tick > t1 + ran - 1);
  await wait(9000);
  check('온라인 판은 저장하지 않는다', localStorage.getItem('defense-save') === null);

  // ---- 나가기 ----
  press($('leave')); await frames();
  check('나가기는 한 번 더 물어본다', d.mode() === 'play' && $('leave').textContent === '정말 나가기');
  checkLayout('정말 나가기');
  await wait(3200);
  check('3초가 지나면 다시 나가기', $('leave').textContent === '나가기' && d.mode() === 'play');
  press($('leave')); press($('leave')); await frames(3);
  check('두 번 누르면 나간다', d.mode() === 'menu' && duel.closed);
  check('메뉴로 나와도 온라인이 골라져 있다', rivalInput(3).checked);

  // ---- 상대가 나감 ----
  press(race('machine')); await frames();
  duel = L().pair(0, 6); await frames(3);
  check('0번 진영으로도 시작한다', d.mode() === 'play' && side() === 0 && me().race === 'machine');
  heard();
  duel.state = 'left';
  const from = performance.now();
  await until(() => d.mode() === 'over', 10000);
  check('상대가 나가면 이긴다', $('verdict').textContent === '승리' && $('reason').textContent.includes('떠났'), `${flat($('resultBox'))}, ${Math.round(performance.now() - from)}ms`);
  check('이기는 소리', heard().endsWith('win'));
  checkLayout('상대가 나감');
  press($('again')); await frames(3);
  check('새 상대 찾기', d.mode() === 'seek' && L().seeking === 'machine' && duel.closed);

  // ---- 어긋남 ----
  duel = L().pair(1, 6); await frames(3);
  heard();
  duel.state = 'broken'; await until(() => d.mode() === 'over', 10000);
  check('계산이 어긋나면 비긴다', $('verdict').textContent === '무승부' && heard() === '', flat($('resultBox')));
  checkLayout('무승부');
  press($('toMenu')); await frames(3);

  // ---- 1번 진영의 승패 ----
  for (const [winner, word] of [[1, '승리'], [0, '패배']]) {
    press(race('undead')); await frames();
    duel = L().pair(1, 6); await frames(3);
    d.match().winner = winner;
    await until(() => d.mode() === 'over', 10000);
    check(`1번 진영에서 ${winner}번이 이기면 ${word}`, $('verdict').textContent === word);
    press($('toMenu')); await frames(3);
  }

  // ---- 기다리지 않을 때 짝이 오면 ----
  L().seeking = 'undead';
  duel = L().pair(1, 6); await frames(3);
  check('메뉴에 있을 때 온 짝은 돌려보낸다', d.mode() === 'menu' && duel.closed);
}
