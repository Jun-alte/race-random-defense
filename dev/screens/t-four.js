// 네 종족: 메뉴, 도감, 규칙 안내, 속성 미리 보기, 치료, 왕국군의 골드
async function scenario() {
  const { RACES, UNITS, ELEMENTS, SPAWN_INCOME, FIRST_SPAWN, TICK_RATE } = LAYOUT;
  const names = Object.keys(RACES);
  const kindOf = (name, level, want = () => true) => RACES[name].kinds[level].find((k) => want(UNITS[k]));
  const built = builtOf;
  await until(() => window.__lobby);
  await frames(3);

  // ---- 메뉴와 도감 ----
  const picks = [...document.querySelectorAll('.race')];
  check('종족 카드가 RACES 차례대로 있다', picks.map((el) => el.dataset.race).join() === names.join(), flat($('races')));
  check('규칙 설명이 다 있다', picks.every((el) => el.querySelector('small').textContent === RACES[el.dataset.race].rule));
  checkLayout('메뉴');
  const first = d.match().sides.map((s) => s.race);
  window.__lobby.set(3, 2);
  for (const el of document.querySelectorAll('claude-share')) el.hidden = false;
  press(rivalInput(3)); await frames();
  checkLayout('메뉴, 온라인');
  press($('menuCodex')); await frames();
  for (const tab of $('codexTabs').children) {
    press(tab); await frames();
    const { race: name } = tab.dataset;
    if (!name) { checkLayout('도감 규칙'); continue; }
    const units = RACES[name].kinds.flat().map((k) => UNITS[k]);
    const heals = [...$('codexList').querySelectorAll('dt')].filter((el) => el.textContent === '치료').length;
    const gems = $('codexList').querySelectorAll('.gem').length;
    check(`도감 ${tab.textContent}: 치료와 속성`, heals === units.filter((u) => u.heal).length && gems === units.filter((u) => u.element).length, `치료 ${heals}, 속성 ${gems}`);
    checkLayout(`도감 ${tab.textContent}`);
  }
  key('Escape'); await frames();
  press(rivalInput(1));

  // ---- 처음 하는 종족의 규칙 안내 ----
  for (const name of names) {
    await startAgainst(name, names[0]);
    check(`${RACES[name].name}: 처음이면 규칙을 알려 준다`, shown($('lesson')) && $('lessonRule').textContent === RACES[name].rule && $('lessonAdvice').textContent.length > 10 && shown($('lessonGoal')) === (name === names[0]), flat($('lesson')));
    checkLayout(`${RACES[name].name} 규칙 안내`);
    if (name === names[0]) press($('lessonClose'));
    else { d.match().tick = FIRST_SPAWN + 5 * TICK_RATE - 2; d.match().spawnAt = 1e6; }
    await until(() => !shown($('lesson')), 2000);
    check(`${RACES[name].name}: ${name === names[0] ? '닫기를 누르면' : '유닛이 나올 때쯤'} 사라진다`, !shown($('lesson')) && d.mode() === 'play');
    await quitToMenu();
  }
  const second = d.match().sides.map((s) => s.race);
  check('메뉴 뒤의 두 종족', second[0] !== second[1], `${first.join()} → ${second.join()}`);
  await startAgainst(names[3], names[2]);
  check('두 번째부터는 알려 주지 않는다', !shown($('lesson')) && localStorage.getItem('defense-taught') === names.join(), localStorage.getItem('defense-taught'));
  calm(); await frames(20);

  // ---- 정령족: 속성 ----
  const { fire, ice, wind, earth } = ELEMENTS;
  const ember = kindOf('spirit', 0, (u) => u.element === 'fire');
  me().gold = 0; me().built = 9; await frames(3);
  check('건물 카드에 속성이 보인다', cards().every((el) => gemsIn(el) === ELEMENTS[UNITS[el.dataset.kind].element].bit) && card(ember).getAttribute('aria-label').includes(`${fire.name} 속성`), card(ember).getAttribute('aria-label'));
  press(card(ember)); await frames(3);
  check('카드의 정보에 타고난 속성', gemsIn($('infoElement')) === fire.bit && !shown($('infoGems')) && $('infoPower').textContent.includes('합성 효과'), flat($('info')));
  checkLayout('정령족 카드를 고름');
  rightClick(); await frames(2);
  me().cells[20] = built(ember, earth.bit);
  me().cells[21] = built(ember);
  me().cells[22] = built(ember, wind.bit);
  await frames(3);
  const tipBefore = $('tip').textContent;
  tapCell(21, 1); await frames(3);
  const expect = fire.bit | earth.bit | wind.bit;
  check('합치기 버튼이 남을 속성을 보여 준다', gemsIn($('infoAction')) === expect && !$('infoAction').disabled, `${flat($('infoAction'))} / 안내: ${tipBefore} → ${$('tip').textContent}`);
  checkLayout('정령족 합치기 전');
  press($('infoAction')); await frames(3);
  check('미리 본 속성이 새 건물에 남는다', me().cells[21]?.gems === expect && gemsIn($('infoGems')) === expect, flat($('info')));
  const unit = UNITS[me().cells[21].kind];
  const { hp, atk } = d.match().power(side(), 21);
  check('능력치는 실제로 나오는 값', statsOf()['체력'] === String(Math.round(unit.hp * hp)) && statsOf()['공격력'] === String(Math.round(unit.atk * atk)) && hp > 1 && atk > 1, JSON.stringify(statsOf()));

  // 넷이면 앞 칸의 둘이 재료가 된다. 어느 건물을 고르느냐에 따라 남는 속성이 다르다
  rightClick();
  stand(me(), [[0, ember], [1, ember], [30, ember, ice.bit], [31, ember, earth.bit | wind.bit]]);
  await frames(3);
  tapCell(30, 1); await frames(3);
  check('고른 건물과 재료의 속성만 남는다', gemsIn($('infoAction')) === (fire.bit | ice.bit), flat($('infoAction')));
  rightClick(); await frames(2);
  key('KeyE'); await frames(3);
  check('E만 누르면 속성이 가장 많이 남는 곳에서 합친다', me().cells[31]?.gems === (fire.bit | earth.bit | wind.bit) && me().cells[30]?.kind === ember, `${me().cells[30]?.gems}/${me().cells[31]?.gems}`);
  me().cells[30].gems = 15; await frames(2);
  rightClick(); tapCell(30, 1); await frames(3);
  checkLayout('속성 넷을 물려받은 건물');
  say(`     ${flat($('info'))}`);
  const legend = kindOf('spirit', 3);
  me().cells[40] = built(legend); await frames(2); rightClick(); tapCell(40, 1); await frames(3);
  check('전설은 합칠 수 없으므로 남는 효과를 적지 않는다', !shown($('infoAction')) && $('infoPower').textContent === '', flat($('info')));
  await quitToMenu();
  checkLayout('이어하기가 있는 메뉴');

  // ---- 왕국군: 골드와 치료 ----
  await startAgainst('kingdom', 'spirit');
  const payText = () => `${$('spawnIncome').textContent} / ${$('payIncome').textContent}`;
  const none = payText();
  for (let i = 0; i < 130; i++) d.match().battle.spawn(kindOf('kingdom', 0), side(), -40 + (i % 13), -12 + Math.floor(i / 13) * 2.4);
  await frames(2);
  const income = d.match().income(side());
  check('유닛 덕에 더 버는 몫', income > SPAWN_INCOME && payText() === `${LAYOUT.SPAWN_EVERY / TICK_RATE}초마다 +${SPAWN_INCOME} / +${income - SPAWN_INCOME}`, `${none} → ${payText()}`);
  const priest = kindOf('kingdom', 1, (u) => u.heal) ?? kindOf('kingdom', 2, (u) => u.heal);
  me().cells[20] = built(priest); await frames(2); tapCell(20, 1); await frames(3);
  check('치료 수치', statsOf()['치료'] === String(Math.round(UNITS[priest].heal)), JSON.stringify(statsOf()));
  checkLayout('왕국군, 치료하는 건물');
  await quitToMenu();

  // ---- 기계족: 연결은 그대로 ----
  await startAgainst('machine', 'undead');
  calm();
  const bolt = kindOf('machine', 0);
  me().cells[20] = built(bolt); me().cells[21] = built(kindOf('machine', 1)); me().cells[20 + LAYOUT.COLS] = built(bolt);
  await frames(2); tapCell(20, 1); await frames(3);
  check('기계족의 연결', $('infoPower').textContent === `연결 2채: 체력·공격력 +${Math.round(LAYOUT.LINK_BONUS * 200)}%` && statsOf()['체력'] === String(Math.round(UNITS[bolt].hp * (1 + 2 * LAYOUT.LINK_BONUS))), `${$('infoPower').textContent} ${JSON.stringify(statsOf())}`);
  const links = async () => { // 화면을 한 번 그릴 때 긋는 연결선의 수. 옆으로 붙은 건물은 한 줄, 위아래로 붙은 건물은 두 줄이다
    const { drawLinks } = d.scene;
    let lines = 0;
    d.scene.drawLinks = (...a) => { lines = 0; d.scene.drawLine = () => { lines++; }; drawLinks.apply(d.scene, a); delete d.scene.drawLine; };
    await frames(3);
    delete d.scene.drawLinks;
    return lines;
  };
  rightClick(); me().gold = 100;
  const [idle, corner, far] = [await links(), 21 + LAYOUT.COLS, 24 + LAYOUT.COLS];
  press(card(bolt)); move(...spot(corner)); const beside = await links();
  move(...spot(far)); const apart = await links();
  move(...spot(20)); const taken = await links();
  press($('mine')); move(...spot(corner)); const mine = await links();
  rightClick();
  down(...spot(21, 1)); move(...spot(far)); const dragged = await links(); const held = d.ui.lifted;
  move(...spot(corner)); const turned = await links();
  move(...spot(21)); up(...spot(21)); await frames(2);
  check('놓거나 옮길 칸을 가리키면 이어질 연결을 미리 보여 준다', [idle, beside, apart, taken, mine, dragged, turned].join() === '3,6,3,3,3,2,3' && held === 21, `${idle} | ${beside} ${apart} ${taken} ${mine} | ${dragged} ${turned} ${held}`);
  check('미리 보기만 하고 놓지 않으면 그대로다', me().cells.filter(Boolean).length === 3 && me().cells[21] !== null && await links() === 3, me().cells.filter(Boolean).length);
  check('다른 종족에는 속성도 유닛 덕도 없다', !shown($('payIncome')) && [...document.querySelectorAll('#tray .gem')].every((el) => !shown(el)));
  await quitToMenu();
}
