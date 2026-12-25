// 화면보다 넓은 전장: 끌기, 자판, 창의 끝, 작은 지도, 싸움 따라가기, 확대, 뒤집힌 화면
async function scenario() {
  const { BOMB_PAST, EDGE, HALF_DEPTH, RACES, TOWER_X } = LAYOUT;
  const { camera } = d;
  const bones = RACES.undead.kinds[0][0];
  const near = (a, b, by = 1) => Math.abs(a - b) <= by;
  const field = (x, y = 0) => { const p = camera.toScreen(x, y); return [p.x, p.y]; }; // 화면에서 본 전장의 자리
  const visible = (x, y = 0) => { const [px] = field(x, y); return px > 0 && px < innerWidth; };
  const lift = (code) => document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
  const onMap = (x) => { const r = $('map').getBoundingClientRect(); return [r.left + ((x / EDGE + 1) / 2) * r.width, r.top + r.height / 2]; };
  const slides = () => camera.slide.toFixed(1);
  const clear = () => { const { battle } = d.match(); for (let i = 0; i < battle.top; i++) if (battle.id[i]) battle.hp[i] = 0; };
  // 화면에서 본 x의 자리에서 양쪽이 맞붙게 한다
  const fight = (x) => {
    const out = side() === 0 ? 1 : -1;
    for (let i = 0; i < 40; i++) for (const s of [side(), 1 - side()]) d.match().battle.spawn(kindsOf(d.match().sides[s].race)[0][0], s, out * (x + (s === side() ? -1 : 1) * (1 + (i % 4))), -9 + Math.floor(i / 4) * 2);
  };
  // 화면이 멈출 때까지 기다린다
  const rest = async () => { for (let i = 0; i < 80; i++) { const before = camera.slide; await wait(80); if (Math.abs(camera.slide - before) < 0.05) return; } };

  await startAgainst('undead', 'kingdom');
  press($('lessonClose')); calm();
  noSpawn(); // 시험이 부른 유닛만 싸우게 한다
  await frames(3);

  // 건물 넷을 짓고, 전장도 옮겨 보지 않고 상대 건물도 눌러 보지 않은 사람에게 뜨는 안내
  const advised = async () => {
    me().cells.fill(null);
    [...kindsOf('undead')[0].slice(0, 3), kindsOf('undead')[1][0]].forEach((kind, i) => { me().cells[at(1, i)] = builtOf(kind); });
    me().built = 4; me().gold = 0; Object.assign(d.ui, { peeked: false, looked: false }); await frames(3);
    return $('tip').textContent;
  };

  // ---- 납작한 창에는 전장이 다 들어온다 ----
  if (camera.reach === 0) {
    check('전장의 양 끝이 다 보인다', visible(-EDGE, HALF_DEPTH) && visible(EDGE, HALF_DEPTH), `${field(-EDGE, HALF_DEPTH)[0].toFixed(0)}~${field(EDGE, HALF_DEPTH)[0].toFixed(0)} / ${innerWidth}`);
    key('KeyD'); await frames(10); lift('KeyD');
    await drag([innerWidth * 0.6, field(0)[1]], [innerWidth * 0.4, field(0)[1]]);
    check('움직일 것이 없다', camera.slide === 0 && camera.panX === 0, slides());
    // 전장이 겨우 다 들어오는 높이로 맞춘다. 더 납작하면 전장 너머까지 보여서, 어디서 싸우든 단추가 뜰 까닭이 없다
    const { top, bottom } = camera;
    let tall = innerHeight;
    while (camera.reach === 0) camera.fit(innerWidth, tall += 2, top, bottom);
    camera.fit(innerWidth, tall - 2, top, bottom);
    fight(88); await wait(300);
    const seen = Math.min(camera.corners()[1].x, camera.corners()[2].x);
    check('화면의 끝에서 싸워도 그쪽을 가리키는 단추가 뜨지 않는다', !d.follow.on && camera.reach === 0 && d.follow.spot > seen - 8 && !shown($('toFight')), `싸움 ${d.follow.spot.toFixed(1)}, ${seen.toFixed(1)}까지 보임`);
    dispatchEvent(new Event('resize')); await frames(2);
    check('화면보다 넓다고 알리지 않는다', !(await advised()).includes('넓습니다'), $('tip').textContent);
    checkLayout('납작한 창');
    return;
  }

  // ---- 처음 화면 ----
  check('전장은 화면보다 넓다', camera.reach > 10, `${camera.reach.toFixed(1)}`);
  check('처음에는 우리 탑이 있는 왼쪽 끝을 비춘다', near(camera.slide, -camera.reach, 0.01) && visible(-TOWER_X) && !visible(TOWER_X), slides());
  const leftEnd = () => field(-EDGE, HALF_DEPTH)[0];
  check('전장의 왼쪽 끝이 창의 끝에 닿아 있다', leftEnd() >= -1 && leftEnd() < 60, leftEnd().toFixed(0));
  check('옮겨 보기 전에는 전장이 넓다고 알린다', (await advised()).includes('넓습니다'), $('tip').textContent);
  checkLayout('왼쪽 끝');

  // ---- 끌기 ----
  const cells = () => [at(0, 12), at(4, 0), at(2, 6)].map((c) => spot(c).map((v) => v.toFixed(2)).join()).join(' ');
  const still = cells();
  const [x, y] = [innerWidth * 0.6, field(0)[1]];
  const grabbed = camera.ground(x, y).x;
  await drag([x, y], [x - 200, y + 20]);
  check('전장을 끌면 잡은 땅이 포인터를 따라온다', near(camera.ground(x - 200, y).x, grabbed, 0.3), `${grabbed.toFixed(1)} → ${camera.ground(x - 200, y).x.toFixed(1)}`);
  check('기지는 움직이지 않는다', cells() === still);
  check('끌고 나면 싸움을 따라가지 않는다', d.follow.on === false);
  check('한 번 옮겨 보면 상대 건물을 눌러 보라고 한다', $('tip').textContent.includes('상대 건물을 누르면'), $('tip').textContent);
  const kept = camera.slide;
  await wait(600);
  check('놓은 자리에 그대로 있다', camera.slide === kept, slides());
  const hill = spot(at(4, 6));
  await drag(hill, [hill[0] + 220, hill[1]]);
  check('기지에서 끌면 전장이 움직이지 않는다', camera.slide === kept, slides());
  await drag([x, y], [x + 2000, y]);
  check('왼쪽 끝을 지나서는 끌리지 않는다', near(camera.slide, -camera.reach, 0.01) && leftEnd() >= -1 && leftEnd() < 60, `${slides()} ${leftEnd().toFixed(0)}`);
  await drag([x, y], [x - 2000, y]);
  check('오른쪽 끝까지 끌면 상대의 탑이 보인다', near(camera.slide, camera.reach, 0.01) && visible(TOWER_X) && visible(EDGE - 1, HALF_DEPTH), slides());
  checkLayout('오른쪽 끝');
  move(x, y);
  check('전장 위에서는 잡는 손 모양이다', canvas.style.cursor === 'grab', canvas.style.cursor);

  // ---- 전장을 밀어 둔 채로 짓기 ----
  me().cells.fill(null); me().gold = 500;
  press(card(bones));
  tapCell(at(1, 3)); await frames();
  tapCell(at(4, 12)); await frames();
  check('전장을 밀어 두어도 누른 칸에 지어진다', me().cells[at(1, 3)]?.kind === bones && me().cells[at(4, 12)]?.kind === bones, me().cells.map((c, i) => (c ? i : '')).filter(String).join());
  rightClick(); tapCell(at(1, 3), 1); await frames();
  const chosen = d.ui.selected;
  await drag([x, y], [x + 12, y]);
  check('전장을 조금만 끌어도 골라 둔 건물은 그대로다', chosen === at(1, 3) && d.ui.selected === chosen, `${chosen} ${d.ui.selected}`);
  rightClick(); press(card(bones));
  check('카드를 들고 전장을 끌 수 있다', await (async () => { const from = camera.slide; await drag([x, y], [x + 150, y]); return camera.slide < from && d.ui.placing === bones; })(), slides());
  rightClick();

  // ---- 자판과 창의 끝 ----
  for (const [code, way] of [['KeyA', -1], ['KeyD', 1], ['ArrowLeft', -1], ['ArrowRight', 1]]) {
    camera.slideTo(0);
    key(code); await frames(12); lift(code);
    const moved = camera.slide;
    await frames(6);
    check(`${code}를 누르고 있으면 움직이고 떼면 멈춘다`, moved * way > 3 && camera.slide === moved, `${moved.toFixed(1)}`);
  }
  camera.slideTo(0);
  move(innerWidth - 3, y); await frames(4);
  check('창의 끝을 스치기만 하면 움직이지 않는다', camera.slide === 0, slides());
  await wait(500);
  check('창의 끝에 대고 있으면 그쪽으로 움직인다', camera.slide > 5, slides());
  move(x, y); await frames(2);
  const left = camera.slide;
  await wait(300);
  check('포인터를 떼면 멈춘다', camera.slide === left);
  canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: -300, deltaY: 0, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  check('옆으로 굴리면 전장이 옆으로 움직인다', camera.slide < left && camera.zoom === 1, `${left.toFixed(1)} → ${slides()}`);
  move(innerWidth - 3, y); await wait(600);
  const pushed = camera.slide;
  key('KeyS'); await rest();
  check('창의 끝에 대고 있어도 S를 누르면 싸움으로 돌아간다', pushed > 0 && d.follow.on && near(camera.slide, -camera.reach, 1), `${pushed.toFixed(1)} → ${slides()}`);
  await drag([x, y], [4, y]);
  const dropped = camera.slide;
  await wait(500);
  check('끌다가 창의 끝에서 놓아도 도로 밀리지 않는다', dropped > 0 && camera.slide === dropped, `${dropped.toFixed(1)} → ${slides()}`);
  move(x, y); await frames(2); move(4, y); await wait(500);
  check('벗어났다가 다시 대면 움직인다', camera.slide < dropped, `${dropped.toFixed(1)} → ${slides()}`);
  move(x, y); await frames(2);
  const parked = camera.slide;
  camera.fit(0, 0); camera.fit(0, innerHeight); dispatchEvent(new Event('resize')); await frames(2);
  check('창이 사라졌다가 돌아와도 보던 자리가 그대로다', camera.slide === parked && camera.reach > 10, `${parked.toFixed(1)} → ${slides()}`);

  // ---- 작은 지도 ----
  tap(...onMap(EDGE - 1)); await frames();
  check('지도의 오른쪽 끝을 누르면 오른쪽 끝을 본다', near(camera.slide, camera.reach, 0.01), slides());
  await drag(onMap(0), onMap(-10));
  check('지도에서 끌면 따라 움직인다', near(camera.slide, -10, 0.6), slides());
  const cards0 = me().cells.filter(Boolean).length;
  press(card(bones));
  { const from = onMap(5); move(...from); down(...from); const to = spot(at(2, 4)); move(...to); await frames(1); up(...to); await frames(); }
  check('지도에서 끌어 기지 위에서 놓아도 짓지 않는다', me().cells.filter(Boolean).length === cards0);
  rightClick();
  const colours = () => { const { width, height } = $('map'); const { data } = $('map').getContext('2d').getImageData(0, 0, width, height); return new Set(Array.from({ length: width * height }, (_, i) => data.slice(i * 4, i * 4 + 3).join())).size; };
  check('지도에 그림이 있다', colours() > 6, colours());

  // 지도에서 전장의 그 자리(y는 위아래 끝을 0과 1로 본 것)에 칠해진 색
  const dot = (x, y = 0.5) => { const { width, height } = $('map'); return $('map').getContext('2d').getImageData(Math.round(((x / EDGE + 1) / 2) * width), Math.round(y * height), 1, 1).data.slice(0, 3).join(); };
  const towerDot = () => dot(-TOWER_X);
  const calmDot = towerDot();
  me().hp -= 500; await wait(1);
  check('우리 탑이 맞으면 지도에서 탑이 깜빡인다', await until(() => towerDot() !== calmDot, 700) && await until(() => towerDot() === calmDot, 1500), `${calmDot} ${towerDot()}`);

  // 장면을 한 번 그려, 전장의 그 자리들에 칠해진 색을 읽는다
  const paint = (spots, aiming = false) => {
    d.scene.draw(d.match(), camera, { time: 1, part: 0, ticks: 0, look: { side: side(), hover: -1, selected: -1, placing: null, lifted: -1, foe: -1, aiming }, me: side() });
    const { gl } = d.renderer;
    const box = gl.canvas.getBoundingClientRect();
    const scale = gl.drawingBufferWidth / box.width;
    return spots.map((place) => {
      const [px, py] = field(...place);
      const color = new Uint8Array(4);
      gl.readPixels((px - box.left) * scale, (box.bottom - py) * scale, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, color);
      return [...color].slice(0, 3);
    });
  };
  const looks = async (who) => {
    tap(...onMap(0)); await frames(2);
    camera.slideTo(-camera.reach);
    const [ours] = paint([[-TOWER_X, 4.5]]); // 탑의 발밑에 두른 고리의 앞쪽
    camera.slideTo(camera.reach);
    const [theirs] = paint([[TOWER_X, 4.5]]);
    check(`${who}왼쪽에 파란 우리 탑이, 오른쪽에 붉은 상대 탑이 서 있다`, ours[2] - ours[0] > 60 && theirs[0] - theirs[2] > 60, `${ours} / ${theirs}`);
  };
  // 폭탄 단추를 가리키면 닿는 곳이 지도와 전장에 붉게 보이는지. 화면을 밀어 두어도 전장의 같은 자리여야 한다
  const aims = async (who) => {
    tap(...onMap(0)); await wait(200);
    const lands = () => [dot(-45, 0.05), dot(45, 0.05)];
    const [ours, theirs] = lands();
    $('bomb').dispatchEvent(new PointerEvent('pointerenter')); await wait(200);
    check(`${who}폭탄 단추를 가리키면 지도에서 우리 쪽만 물든다`, lands()[0] !== ours && lands()[1] === theirs, `${ours} ${lands().join(' ')} ${theirs}`);
    $('bomb').dispatchEvent(new PointerEvent('pointerleave')); await wait(200);
    check(`${who}떼면 도로 돌아온다`, lands()[0] === ours, `${ours} ${lands()[0]}`);
    for (const slide of [0, 15]) {
      camera.slideTo(slide);
      const spots = [[-20], [BOMB_PAST - 1], [BOMB_PAST + 3]];
      const [plain, aimed] = [paint(spots), paint(spots, true)];
      const redder = aimed.map(([r, g], i) => r - g - (plain[i][0] - plain[i][1]));
      check(`${who}폭탄이 닿는 곳은 끝까지 붉고 그 너머는 그대로다 (화면을 ${slide}만큼 밀고)`, redder[0] > 12 && redder[1] > 12 && redder[2] === 0, redder.join(' '));
    }
  };
  await looks('');
  await aims('');

  // ---- 싸움 따라가기 ----
  tap(...onMap(EDGE - 1)); await frames();
  fight(-80); await wait(700);
  check('싸움이 왼쪽 화면 밖이면 왼쪽 끝에 단추가 뜬다', shown($('toFight')) && $('toFight').dataset.way === 'left' && $('toFight').getBoundingClientRect().left < 40, `${d.follow.spot.toFixed(0)} ${flat($('toFight'))}`);
  checkLayout('싸움을 가리키는 단추');
  press($('toFight')); await rest();
  check('누르면 싸움으로 돌아간다', d.follow.on && visible(d.follow.spot) && !shown($('toFight')), `${slides()} 싸움 ${d.follow.spot.toFixed(0)}`);
  tap(...onMap(EDGE - 1)); await frames();
  key('KeyS'); await rest();
  check('S를 눌러도 돌아간다', d.follow.on && visible(d.follow.spot), slides());
  clear(); await wait(300);
  fight(75); await wait(400); await rest();
  check('싸움이 옮겨 가면 화면이 따라간다', near(camera.slide, camera.reach, 1) && visible(d.follow.spot), `${slides()} 싸움 ${d.follow.spot.toFixed(0)}`);
  tap(...onMap(1 - EDGE)); await wait(300);
  check('싸움이 오른쪽 화면 밖이면 오른쪽 끝에 단추가 뜬다', shown($('toFight')) && $('toFight').dataset.way === 'right' && $('toFight').getBoundingClientRect().right > innerWidth - 40, `${slides()} 싸움 ${d.follow.spot.toFixed(0)} ${$('toFight').dataset.way} ${shown($('toFight'))}`);

  // ---- 확대 ----
  key('KeyS'); clear(); await wait(300);
  camera.slideTo(0);
  camera.zoomAt(3, innerWidth / 2, y); await frames();
  const zoomed = camera.ground(x, y).x;
  await drag([x, y], [x - 180, y]);
  check('확대해도 잡은 땅이 포인터를 따라온다', near(camera.ground(x - 180, y).x, zoomed, 0.3), `${zoomed.toFixed(1)} → ${camera.ground(x - 180, y).x.toFixed(1)}`);
  tap(...onMap(EDGE - 6)); await frames();
  check('확대해도 지도를 누르면 전장의 끝까지 본다', visible(EDGE - 6), slides());
  key('KeyS'); await frames();
  check('S는 확대도 푼다', camera.zoom === 1);
  camera.zoomAt(2, innerWidth / 2, y);
  const watched = camera.slide;
  fight(75); await wait(900);
  check('확대해서 보는 동안에는 저절로 움직이지 않는다', camera.slide === watched);
  camera.zoomAt(0.01, innerWidth / 2, y);

  // ---- 결말 ----
  tap(...onMap(1 - EDGE)); await frames();
  d.match().winner = side(); await wait(900);
  check('이기면 무너지는 상대의 탑을 비춘다', visible(TOWER_X), slides());
  await until(() => d.mode() === 'over', 5000); await wait(300);
  check('결과 창 뒤에서도 지도가 지워지지 않는다', d.mode() === 'over' && colours() > 6, `${d.mode()} ${colours()}`);
  press($('again')); await frames(3);
  check('새 판은 다시 우리 탑에서 시작한다', near(camera.slide, -camera.reach, 0.01) && d.follow.on, slides());

  // ---- 메뉴 뒤의 전투 구경 ----
  await quitToMenu();
  press($('watch')); await frames(3);
  await drag([x, y], [x - 200, y]);
  const strayed = d.mode() === 'watch' && !d.follow.on;
  key('Escape'); await frames(2);
  check('구경하며 옮겨 본 화면은 나오면 다시 싸움을 따라간다', strayed && d.mode() === 'menu' && d.follow.on, `${strayed} ${d.mode()} ${d.follow.on}`);

  // ---- 온라인에서 뒤집힌 화면 ----
  window.__lobby.set(3, 0);
  press(rivalInput(3)); press(race('undead')); await frames(2);
  window.__lobby.pair(1, 1); await frames(3);
  check('1번 진영도 자기 탑이 왼쪽에 보인다', side() === 1 && near(camera.slide, -camera.reach, 0.01) && visible(-TOWER_X), `${side()} ${slides()}`);
  await looks('1번 진영에서도 ');
  await aims('1번 진영에서도 ');
  key('KeyS');
  fight(75); await wait(400); await rest();
  // 지도의 그 사이(전장의 x)에 찍힌 우리 유닛과 적의 점
  const specks = (from, to) => {
    const { width, height } = $('map');
    const [start, end] = [from, to].map((far) => Math.round(((far / EDGE + 1) / 2) * width));
    const { data } = $('map').getContext('2d').getImageData(start, 0, end - start, height);
    const count = (color) => Array.from({ length: data.length / 4 }, (_, i) => data.slice(i * 4, i * 4 + 3).join()).filter((dot) => dot === color).length;
    return [count('169,204,255'), count('255,176,168')];
  };
  check('1번 진영에서도 지도에 양쪽 유닛이 싸우는 자리에 찍힌다', specks(60, 88).every((n) => n > 0), specks(60, 88).join(' '));
  check('1번 진영에서도 싸움을 따라간다', near(camera.slide, camera.reach, 1) && visible(d.follow.spot) && d.follow.spot > 50, `${slides()} 싸움 ${d.follow.spot.toFixed(0)}`);
  checkLayout('1번 진영');
}
