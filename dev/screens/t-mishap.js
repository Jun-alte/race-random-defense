// 뜻하지 않은 일: 미끄러진 손, 끄는 도중에 누른 키, 그림을 잃은 그래픽 카드, 늦게 도착한 조작, 가려진 창
async function scenario() {
  const { MINE, MINER_COST, ELEMENTS, UNITS } = LAYOUT;
  const closeLesson = () => { if (shown($('lessonClose'))) press($('lessonClose')); };
  const count = () => me().cells.filter(Boolean).length;
  const tip = () => $('tip').textContent;

  // ---- 자판으로 시작 ----
  await until(() => window.__lobby); await frames(3);
  press(rivalInput(1));
  // 포인터가 카드 자리에 있는 채로 Enter를 누른 경우. 카드에 아직 건물이 정해지지 않았을 때 포인터가 들어온다
  $('cards').children[0].dispatchEvent(new PointerEvent('pointerenter'));
  await startAgainst('undead', 'machine');
  calm(); closeLesson();
  $('cards').children[0].dispatchEvent(new PointerEvent('pointerenter')); await frames();
  check('포인터가 카드에 있는 채로 시작해도 정보가 뜬다', $('infoName').textContent === UNITS[kindsOf('undead')[0][0]].name, $('infoName').textContent);
  $('cards').children[0].dispatchEvent(new PointerEvent('pointerleave'));
  const started = d.match().tick; await wait(600);
  check('판이 멈추지 않는다', d.match().tick > started + 5, d.match().tick - started);

  // ---- 미끄러진 클릭 ----
  const slip = async (cell, px, height = 0) => { // 누른 채로 가로로 px만큼 움직인다
    const [x, y] = spot(cell, height);
    move(x - px / 2, y); down(x - px / 2, y); await frames(1);
    for (const step of [0, px / 2]) { move(x + step, y); await frames(1); }
    up(x + px / 2, y); await frames();
  };
  const [bones, archer, zombie] = kindsOf('undead')[0];
  me().gold = 2000;
  key('Digit1');
  for (const [i, px] of [0, 8, 14].entries()) await slip(at(1, 3 + 2 * i), px);
  check('누르다가 조금 미끄러져도 지어진다', [3, 5, 7].every((col) => me().cells[at(1, col)]?.kind === bones), count());
  rightClick();
  const slipCard = async (kind) => {
    const [x, y] = centre(card(kind));
    move(x, y); down(x, y); await frames(1);
    move(x + 9, y); await frames(1);
    up(x + 9, y); await frames();
    return d.ui.placing;
  };
  const held = [await slipCard(archer), await slipCard(archer)];
  check('카드를 누르다가 미끄러져도 골라지고, 다시 누르면 내려놓는다', held[0] === archer && held[1] === null, held);
  stand(me(), [[at(2, 5), bones], [at(1, 5), archer]]); await frames();
  const it = me().cells[at(2, 5)];
  for (const height of [0, 1.5, 2.5]) {
    rightClick(); await frames(); await slip(at(2, 5), 8, height);
    check(`건물의 높이 ${height}를 누르다가 미끄러지면 옮기지 않고 고른다`, me().cells[at(2, 5)] === it && d.ui.selected === at(2, 5) && d.ui.lifted === -1, `${me().cells.indexOf(it)}, ${d.ui.selected}`);
  }
  rightClick(); await frames();
  await drag(spot(at(2, 5), 0.5), spot(at(2, 6)));
  check('바로 옆 칸으로는 옮길 수 있다', me().cells[at(2, 6)] === it, me().cells.indexOf(it));
  rightClick(); await frames();

  // ---- 카드를 든 채 건물에 가려진 빈칸 ----
  {
    const [tower] = kindsOf('undead')[3];
    const names = () => me().cells.map((b, cell) => (b ? `${cell}:${UNITS[b.kind].name}` : '')).filter(Boolean).join(' ');
    const start = async () => { stand(me(), [[at(3, 5), tower]]); me().gold = 1000; rightClick(); key('Digit1'); await frames(); };
    await start(); await slip(at(3, 5), 8, 2.2);
    check('건물의 윗부분에 가려진 빈칸을 누르면 거기에 짓는다', me().cells[at(2, 5)]?.kind === bones && me().cells[at(3, 5)]?.kind === tower && d.ui.placing === bones, names());
    const wide = Math.abs(spot(at(2, 6))[0] - spot(at(2, 5))[0]); // 칸의 너비
    const [mid, high] = spot(at(3, 5), 2.2);
    await start(); await drag([mid - wide * 0.1, high], [mid + wide * 0.44, high]);
    check('그 빈칸 안에서는 더 미끄러져도 거기에 짓는다', me().cells[at(2, 5)]?.kind === bones && me().cells[at(3, 5)]?.kind === tower && d.ui.placing === bones, `${wide} ${names()}`);
    await start(); await drag(spot(at(3, 5), 2.2), spot(at(1, 6)));
    check('카드를 들고 있어도 건물의 윗부분을 끌어 옮길 수 있다', me().cells[at(1, 6)]?.kind === tower && count() === 1, names());
    const [x, y] = spot(at(3, 5), 1);
    d.camera.zoomAt(1.6, x, y);
    await start(); await slip(at(3, 5), 8, 2.2);
    check('확대해도 마찬가지다', d.camera.zoom > 1.5 && me().cells[at(2, 5)]?.kind === bones && me().cells[at(3, 5)]?.kind === tower, names());
    d.camera.zoomAt(0.01, x, y); rightClick(); await frames();
  }

  // ---- 끄는 도중에 누른 키 ----
  {
    const [x, y] = centre(card(zombie));
    const [tx, ty] = spot(at(3, 3));
    const before = count();
    move(x, y); down(x, y); await frames(1);
    move((x + tx) / 2, (y + ty) / 2); move(tx, ty); await frames(1);
    key(keyOf(zombie)); await frames(1);
    up(tx, ty); await frames();
    check('카드를 끄는 도중에 같은 키를 눌러 내려놓아도 탈이 없다', d.ui.placing === null && count() === before && window.__errors.length === 0, window.__errors.join(' | '));
  }
  // 건물을 끌고 가다가 키를 누르고 놓는다. 들고 있었는지를 돌려준다
  const midway = async (from, to, code) => {
    const [[x, y], [tx, ty]] = [spot(from, 0.5), spot(to)];
    move(x, y); down(x, y); await frames(1);
    move((x + tx) / 2, (y + ty) / 2); move(tx, ty); await frames(1);
    const { lifted } = d.ui;
    key(code); await frames(1);
    up(tx, ty); await frames();
    return lifted === from;
  };
  {
    stand(me(), [[at(2, 5), archer]]); me().gold = 1000; rightClick(); await frames();
    const lifted = await midway(at(2, 5), at(1, 8), keyOf(bones));
    check('건물을 끄는 도중에 카드를 고르면 건물은 제자리에 두고 카드를 든다', lifted && me().cells[at(2, 5)]?.kind === archer && count() === 1 && d.ui.placing === bones, `${lifted}, ${me().cells.findIndex(Boolean)}, ${d.ui.placing}`);
    stand(me(), [[at(2, 5), bones], [at(2, 6), bones], [at(2, 7), bones]]); rightClick(); await frames();
    const again = await midway(at(2, 5), at(1, 8), 'KeyE');
    check('건물을 끄는 도중에 합치면 합친 건물이 그 자리에 있다', again && count() === 1 && !me().cells[at(1, 8)] && d.ui.lifted === -1, `${again}, ${me().cells.findIndex(Boolean)}`);
    rightClick();
  }

  // ---- 두 손가락 ----
  {
    const finger = (id, type, [x, y]) => fire(under(x, y), type, x, y, { pointerId: id, pointerType: 'touch', isPrimary: id === 1 });
    stand(me(), [[at(2, 3), bones], [at(2, 8), archer]]); await frames();
    finger(1, 'pointerdown', spot(at(2, 3), 0.5)); finger(1, 'pointermove', spot(at(1, 3))); await frames(1);
    finger(2, 'pointerdown', spot(at(2, 8), 0.5)); finger(2, 'pointermove', spot(at(3, 8))); await frames(1);
    finger(1, 'pointermove', spot(at(0, 3))); finger(1, 'pointerup', spot(at(0, 3))); finger(2, 'pointerup', spot(at(3, 8))); await frames();
    check('손가락을 둘 대도 첫 손가락으로 든 건물만 옮겨진다', me().cells[at(0, 3)]?.kind === bones && me().cells[at(2, 8)]?.kind === archer && count() === 2 && d.ui.lifted === -1, me().cells.map((b, cell) => (b ? `${cell}:${UNITS[b.kind].name}` : '')).filter(Boolean).join(' '));
    rightClick(); await frames();
  }

  // ---- E ----
  stand(me(), [[at(2, 3), MINE]]); me().gold = MINER_COST; await frames();
  tapCell(at(2, 3), 1); await frames();
  key('KeyE'); await frames();
  check('광산을 고르고 E를 누르면 광부를 뽑는다', me().cells[at(2, 3)].miners === 1 && me().gold === 0, me().cells[at(2, 3)].miners);
  key('KeyE'); await frames();
  check('골드가 모자라면 얼마나 모자란지 알려 준다', me().cells[at(2, 3)].miners === 1 && tip() === `골드가 ${MINER_COST} 모자랍니다.` && $('tip').dataset.tone === 'bad', tip());
  me().gold = MINER_COST; key('KeyE'); await frames();
  check('조작이 되면 붉은 글을 거둔다', me().cells[at(2, 3)].miners === 2 && $('tip').dataset.tone !== 'bad', tip());
  rightClick(); key('KeyE'); await frames();
  check('합칠 것이 없으면 까닭을 알려 준다', tip().startsWith('합칠 수 있는 건물이 없습니다.') && $('tip').dataset.tone === 'bad', tip());
  checkLayout('합칠 것이 없다는 안내');

  // ---- 그림을 잃었다가 되찾기 ----
  const ink = () => { // 지금 그린 그림의 가운데가 비어 있지 않은지
    d.scene.draw(d.match(), d.camera, { time: 1, part: 0, ticks: 0 });
    const { gl } = d.renderer; const pixels = new Uint8Array(4 * 100);
    gl.readPixels(gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2, 10, 10, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels.filter((_, i) => i % 4 < 3).reduce((a, b) => a + b, 0);
  };
  stand(foe(), [[at(2, 4), kindsOf(foe().race)[3][0]]]); await frames(); // 아직 그린 적이 없는 건물
  const full = ink();
  const loss = d.renderer.gl.getExtension('WEBGL_lose_context');
  loss.loseContext(); await wait(300);
  const lost = d.renderer.gl.isContextLost();
  tapFoe(at(2, 4)); await frames(2);
  loss.restoreContext(); await wait(500);
  check('그래픽 카드가 그림을 잃어도 되찾는다', full > 0 && lost && !d.renderer.gl.isContextLost() && Math.abs(ink() - full) < full / 2, `${full} → ${ink()}`);

  check('그림을 잃은 동안 본 건물의 그림도 되찾는다', shown($('info')) && $('infoImage').src.length > 3000, `${$('infoName').textContent} ${$('infoImage').src.length}`);
  rightClick(); await frames();

  // ---- 건물을 끄는 도중에 끝난 판 ----
  stand(me(), [[at(2, 5), bones]]); await frames();
  {
    const [x, y] = spot(at(2, 5), 0.5);
    move(x, y); down(x, y); move(x + 40, y); await frames(1);
    const { lifted } = d.ui;
    foe().hp = 0; await until(() => d.match().winner >= 0, 2000); await frames();
    check('판이 끝나면 들고 있던 건물을 놓는다', lifted === at(2, 5) && d.ui.lifted === -1 && canvas.style.cursor !== 'grabbing', `${lifted}, ${d.ui.lifted}, ${canvas.style.cursor}`);
    up(x + 40, y); await until(() => d.mode() === 'over', 8000);
    press($('toMenu')); await frames(3);
  }

  // ---- 끌어다 놓은 건물로 합치기 ----
  await startAgainst('spirit', 'machine');
  calm(); closeLesson();
  const ember = kindsOf('spirit')[1][0];
  stand(me(), [[at(0, 0), ember], [at(0, 1), ember], [at(2, 5), ember], [at(4, 8), ember, ELEMENTS.wind.bit]]); await frames();
  await drag(spot(at(4, 8), 1), spot(at(2, 5)));
  check('같은 건물이 넷일 때 끌어다 놓은 둘이 먼저 쓰인다', count() === 2 && !me().cells[at(4, 8)] && UNITS[me().cells[at(2, 5)]?.kind]?.level === 2 && Boolean(me().cells[at(2, 5)].gems & ELEMENTS.wind.bit), me().cells.map((b, cell) => (b ? `${cell}:${UNITS[b.kind].name}${b.gems}` : '')).filter(Boolean).join(' '));
  await quitToMenu();

  // ---- 온라인: 늦게 적용된 조작 ----
  const settled = () => until(() => d.game().busy === 0, 5000);
  window.__lobby.set(2, 1); press(rivalInput(3)); await frames();
  press(race('spirit')); await frames();

  // 상대를 찾는 동안 창이 가려지면 화면은 멈추지만 찾기는 이어진다
  const real = window.requestAnimationFrame;
  let parked = null;
  window.requestAnimationFrame = (job) => { parked = job; return 0; };
  await wait(600); const looks = window.__lobby.looks; await wait(2000);
  check('창이 가려져도 상대를 계속 찾는다', window.__lobby.looks >= looks + 3, window.__lobby.looks - looks);
  window.requestAnimationFrame = real; real(parked); await frames();

  const duel = window.__lobby.pair(0, 8); await frames();
  duel.bot = { step() {} };
  closeLesson();
  const [ember1, frost1] = kindsOf('spirit')[0];
  me().gold = 1000;
  stand(me(), [[at(2, 2), MINE], [at(2, 6), MINE], [at(1, 1), ember1], [at(1, 2), ember1], [at(1, 3), ember1], [at(4, 4), frost1]]);
  stand(foe(), [[at(2, 2), kindsOf('machine')[0][0]]]); await frames();
  tapCell(at(2, 2), 1); await frames(1);
  press($('infoAction')); await frames(1);
  tapCell(at(2, 6), 1); await frames(1);
  await settled(); await frames();
  check('늦게 적용된 고용이 그사이에 고른 광산을 빼앗지 않는다', me().cells[at(2, 2)].miners === 1 && d.ui.selected === at(2, 6), d.ui.selected);
  me().gold = 1000; key('KeyE'); key('KeyE'); key('KeyE'); await frames(2);
  check('고용이 적용되기 전에 E를 또 눌러도 탓하지 않는다', $('tip').dataset.tone !== 'bad', tip());
  await settled(); await frames();
  check('E를 누른 만큼 광부를 뽑는다', me().cells[at(2, 6)].miners === 3, me().cells[at(2, 6)].miners);
  me().gold = MINER_COST + 5; key('KeyE'); key('KeyE'); await frames(2);
  check('보낸 고용의 값까지 셈해서 모자란 골드를 알려 준다', tip() === `골드가 ${MINER_COST - 5} 모자랍니다.`, tip());
  await settled(); me().gold = 1000; await wait(1600);
  rightClick(); key('KeyE'); await frames(1);
  tapFoe(at(2, 2)); await frames(1);
  const seen = d.ui.foe;
  await settled(); await frames();
  check('늦게 적용된 합치기가 보고 있던 상대 건물을 빼앗지 않는다', count() === 4 && seen === at(2, 2) && d.ui.foe === seen && d.ui.selected === -1, `${seen} → ${d.ui.foe}, ${d.ui.selected}`);
  rightClick(); await frames();
  await settled(); me().gold = 1000;
  stand(me(), Array.from({ length: 6 }, (_, i) => [at(1 + (i % 2), 1 + i), frost1])); await frames(); await wait(3000);
  const sounds = [];
  const play = d.sound.play.bind(d.sound);
  d.sound.play = (name) => { sounds.push(name); play(name); };
  key(keyOf(ember1)); tapCell(at(4, 8)); tapCell(at(4, 8)); await frames(1);
  check('방금 누른 칸을 또 누르면 빈칸이 아니라고 한다', tip() === '빈칸에만 지을 수 있습니다.' && sounds.at(-1) === 'deny', `${tip()} ${sounds}`);
  await settled(); rightClick(); key('KeyE'); key('KeyE'); await frames(1);
  check('합치기가 적용되기 전에 또 누르면 기다리라고 한다', tip() === '앞서 한 조작이 적용되고 있습니다.', tip());
  await settled(); key('KeyE'); await settled(); await frames();
  check('적용된 뒤에는 나머지 셋도 합쳐진다', me().cells.filter((b) => b?.kind === frost1).length === 0 && count() === 3, count());
}
