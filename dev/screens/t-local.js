// 컴퓨터와 하는 판: 메뉴부터 승패까지. 건물을 골라 짓는 여러 방법과, 전에 되던 것이 그대로 되는지를 함께 본다.
async function scenario() {
  const { BUILD_COST, MINE, MINE_COST, MINER_COST, TOWER_HP, CRUMBLE_FROM, UNITS, LEVEL_NAMES } = LAYOUT;
  const kinds = kindsOf('undead');
  const [bones, archer, zombie, bat] = kinds[0];
  const count = () => me().cells.filter(Boolean).length;

  // ---- 메뉴 ----
  await frames(3);
  check('메뉴로 시작', d.mode() === 'menu', d.mode());
  check('메뉴 뒤 전투에 유닛이 있다', d.match().battle.counts[0] + d.match().battle.counts[1] > 200, d.match().battle.counts.join('+'));
  check('처음 상대는 보통', rivalInput(1).checked && flat($('rivalPicks')) === '쉬움 보통 어려움 온라인', flat($('rivalPicks')));
  check('연결이 없으면 온라인을 고를 수 없다', rivalInput(3).disabled, $('rivalNote').textContent);
  check('저장한 판이 없으면 이어하기가 없다', $('savedGame').hidden);
  check('공유 버튼은 숨어 있다', [...document.querySelectorAll('claude-share')].every((el) => !shown(el)));
  checkLayout('메뉴');
  press($('watch')); await frames();
  check('구경하기: 메뉴가 숨는다', d.mode() === 'watch' && $('menu').offsetHeight === 0);
  checkLayout('구경');
  key('Escape'); await frames();
  check('Esc로 메뉴가 돌아온다', d.mode() === 'menu' && $('menu').offsetHeight > 0);
  press($('watch')); await frames();
  press($('showMenu')); await frames();
  check('메뉴 보기 버튼', d.mode() === 'menu');

  // ---- 도감 ----
  press($('menuCodex')); await frames();
  const entries = () => [...document.querySelectorAll('#codexList article')];
  check('메뉴에서 도감이 열린다', $('codex').open && entries().length === 12, entries().length);
  check('도감 첫 칸', flat(entries()[0]).includes('해골병사') && flat(entries()[0]).includes('공동묘지'), flat(entries()[0]));
  check('도감에 건물 값이 있다', entries().every((el, i) => el.querySelector('div p').textContent.endsWith(` ${BUILD_COST[UNITS[kinds.flat()[i]].level]}`)), entries().map((el) => el.querySelector('div p').textContent).join());
  check('도감의 비행 표시', entries().every((el, i) => Boolean(el.querySelector('.flies')) === Boolean(UNITS[kinds.flat()[i]].flying)) && $('codexRule').textContent.includes('비행 유닛은 성벽을 넘어'), $('codexRule').textContent);
  check('도감 그림이 모두 있다', entries().every((el) => el.querySelector('img').src.startsWith('data:image/png')));
  check('도감 레벨 제목', [...document.querySelectorAll('#codexList h3')].map(flat).join() === LEVEL_NAMES.map((name, level) => `${name} 한 번에 ${LAYOUT.UNITS_PER_BUILDING[level]}명`).join(), [...document.querySelectorAll('#codexList h3')].map(flat).join());
  checkLayout('도감 언데드');
  press($('codexTabs').children[1]); await frames();
  check('도감 종족 바꾸기', flat(entries()[0]).includes('톱니병'), $('codexRule').textContent);
  checkLayout('도감 기계족');
  const pressed = () => $('codexTabs').querySelector('[aria-pressed=true]').textContent;
  press($('codexTabs').lastElementChild); await frames();
  check('도감의 규칙 칸', pressed() === '규칙' && entries().length === 9 && entries().every((el) => el.querySelector('img').src.startsWith('data:image/png')), `${pressed()}, ${entries().length}칸`);
  check('규칙에 업그레이드, 폭탄, 골드 상자가 있다', ['업그레이드QW', '폭탄B', '골드 상자'].every((title) => entries().some((el) => el.querySelector('h4').textContent === title)), entries().map((el) => el.querySelector('h4').textContent).join());
  check('종족의 규칙과 속성은 치운다', !$('codexRule').textContent && !$('codexGems').children.length);
  checkLayout('도감 규칙');
  key('Escape'); await frames();
  check('Esc로 도감만 닫힌다', !$('codex').open && d.mode() === 'menu');
  press($('menuCodex')); await frames(); press($('codexClose')); await frames();
  check('닫기 버튼', !$('codex').open);
  press($('menuRules')); await frames();
  check('메뉴에서 바로 규칙을 연다', $('codex').open && pressed() === '규칙' && document.activeElement.textContent === '규칙', document.activeElement.textContent);
  press($('codexTabs').firstElementChild); await frames();
  check('규칙에서 종족으로 돌아간다', pressed() === '언데드' && entries().length === 12, entries().length);
  key('Escape'); await frames();
  press($('menuCodex')); await frames(); tap(4, 4); await frames();
  check('바깥을 누르면 닫힌다', !$('codex').open);

  // ---- 상대와 소리 ----
  press(rivalInput(0)); await frames();
  check('상대를 쉬움으로', rivalInput(0).checked && localStorage.getItem('defense-rival') === '0');
  press($('sound')); await frames();
  check('소리 끄기', d.sound.muted && $('sound').title === '소리 켜기' && localStorage.getItem('defense-muted') === '1');
  press($('sound')); await frames();
  check('소리 켜기', !d.sound.muted && $('sound').title === '소리 끄기');
  const played = [];
  const play = d.sound.play.bind(d.sound);
  d.sound.play = (name) => { played.push(name); play(name); };
  const heard = () => played.splice(0).join();

  press(race('undead')); await frames(20);
  calm();
  check('언데드로 시작', d.mode() === 'play' && me().race === 'undead', `상대 ${foe().race}`);
  check('시작 소리', heard() === 'start');
  check('맨 처음에는 이기는 방법도 알려 준다', shown($('lesson')) && shown($('lessonGoal')), flat($('lessonGoal')));
  checkLayout('규칙 안내');
  press($('lessonClose')); await frames();
  check('혼자 하는 판에는 속도와 멈춤이 있고 나가기는 없다', shown($('speed')) && shown($('stop')) && !shown($('leave')));
  say(`안내 1: ${$('tip').textContent}`);
  checkLayout('판 시작');

  // ---- 건물 카드 ----
  check('카드 12장이 레벨 차례로 있다', cards().map((el) => Number(el.dataset.kind)).join() === kinds.flat().join(), cards().map(flat).join(' / '));
  check('카드에 이름, 값, 그림이 있다', cards().every((el) => {
    const unit = UNITS[el.dataset.kind];
    return flat(el).includes(unit.name) && el.querySelector('em').innerText.includes(BUILD_COST[unit.level]) && el.querySelector('img').src.startsWith('data:image/png');
  }));
  check('읽어 주는 글', card(zombie).getAttribute('aria-label') === '시체 구덩이, 좀비, 1레벨, 20골드' && card(bat).getAttribute('aria-label').includes('비행 유닛'), `${card(zombie).getAttribute('aria-label')} / ${card(kinds[3][0]).getAttribute('aria-label')}`);
  const dim = () => [...cards(), $('mine')].filter((el) => el.classList.contains('poor')).map((el) => Number(el.dataset.kind)).join();
  check('골드가 모자란 카드만 어둡다', dim() === kinds.flat().filter((k) => BUILD_COST[UNITS[k].level] > me().gold).join(), dim());

  move(...centre(card(zombie))); await frames();
  check('카드에 올리면 고르지 않아도 정보가 뜬다', d.ui.placing === null && shown($('info')) && $('infoName').textContent === UNITS[zombie].name, flat($('info')));
  checkLayout('카드에 올렸을 때');
  move(...centre(card(bat))); await frames();
  check('비행 유닛은 정보에도 적혀 있다', $('infoFrom').textContent.includes('비행 유닛'), $('infoFrom').textContent);
  move(innerWidth / 2, innerHeight * 0.8); await frames();
  check('벗어나면 정보가 사라진다', !shown($('info')) && shown($('infoEmpty')));

  let gold = me().gold;
  press(card(bones)); await frames();
  check('카드를 누르면 골라진다', d.ui.placing === bones && card(bones).getAttribute('aria-pressed') === 'true' && heard() === 'pick' && me().gold === gold);
  check('고른 카드의 정보', $('infoName').textContent === UNITS[bones].name && $('infoNote').textContent === '같은 건물 0/3채' && !shown($('infoAction')), flat($('info')));
  say(`안내 2: ${$('tip').textContent}`);
  move(...spot(at(2, 0))); await frames();
  check('가리킨 빈칸', d.ui.hover === at(2, 0) && canvas.style.cursor === 'pointer', d.ui.hover);
  tapCell(at(2, 0)); await frames();
  check('빈칸을 누르면 지어진다', me().cells[at(2, 0)]?.kind === bones && me().gold === gold - BUILD_COST[0] && me().built === 1 && heard() === 'place');
  check('카드는 고른 채로 남는다', d.ui.placing === bones && d.ui.selected === -1);
  say(`안내 3: ${$('tip').textContent}`);
  tapCell(at(2, 1)); await frames();
  check('이어서 짓기', me().cells[at(2, 1)]?.kind === bones && me().built === 2 && $('gold').textContent === String(gold - 2 * BUILD_COST[0]));
  check('같은 건물의 수가 점으로 보인다', card(bones).dataset.copies === '2' && card(zombie).dataset.copies === '0' && card(bones).getAttribute('aria-label').includes('기지에 2채'));
  say(`안내 4: ${$('tip').textContent}`);
  press(card(bones)); await frames();
  check('같은 카드를 다시 누르면 내려놓는다', d.ui.placing === null);

  // 자판
  const all = kinds.flat();
  const picked = [];
  for (const code of KEYS) { key(code); picked.push(d.ui.placing); }
  check('자판 1~9, 0, -, =로 고른다', picked.join() === all.join(), picked.join());
  key('Equal');
  check('같은 키로 내려놓는다', d.ui.placing === null);
  key('Numpad3'); await frames();
  check('숫자판도 된다', d.ui.placing === zombie);
  rightClick(); await frames();
  check('오른쪽 클릭으로 내려놓는다', d.ui.placing === null);
  key('Digit2'); key('Escape'); await frames();
  check('Esc는 카드를 내려놓고, 멈추지는 않는다', d.ui.placing === null && d.mode() === 'play');
  card(archer).click(); await frames();
  check('초점이 있는 카드를 Enter로 고르기', d.ui.placing === archer);
  rightClick(); heard();

  // 끌어서 짓기
  gold = me().gold;
  await drag(centre(card(bat)), spot(at(1, 0)));
  check('카드를 끌어다 지으면 하나만 짓고 내려놓는다', me().cells[at(1, 0)]?.kind === bat && d.ui.placing === null && me().gold === gold - 20 && heard() === 'pick,place');
  await drag(centre(card(bat)), spot(at(1, 0)));
  check('찬 칸에 끌어다 놓으면 안 된다', me().built === 3 && d.ui.placing === bat && heard() === 'pick,deny' && $('tip').textContent === '빈칸에만 지을 수 있습니다.' && $('tip').dataset.tone === 'bad', $('tip').textContent);
  checkLayout('붉은 안내');
  await drag(centre(card(bat)), [innerWidth * 0.5, innerHeight * 0.75]);
  check('전장에 끌어다 놓으면 아무 일도 없다', me().built === 3 && d.ui.placing === bat);
  await wait(2600);
  check('붉은 안내는 잠깐만 보인다', $('tip').dataset.tone === '');

  // 골드가 모자랄 때
  me().gold = 100; await frames();
  const golem = kinds[2][1];
  press(card(golem)); await frames();
  check('비싼 건물도 고를 수 있다', d.ui.placing === golem && card(golem).classList.contains('poor') && $('infoName').textContent === UNITS[golem].name, $('tip').textContent);
  check('모자란 골드를 알려 준다', $('tip').textContent.startsWith(`골드가 ${BUILD_COST[2] - 100} 모자랍니다`));
  heard(); tapCell(at(3, 0)); await frames();
  check('모자라면 지어지지 않고 카드는 그대로다', me().cells[at(3, 0)] === null && d.ui.placing === golem && heard() === 'deny' && $('tip').dataset.tone === 'bad');
  checkLayout('골드가 모자랄 때');
  me().gold = BUILD_COST[2]; await frames();
  tapCell(at(3, 0)); await frames();
  check('골드가 모이면 바로 지어진다', me().cells[at(3, 0)]?.kind === golem && me().gold === 0 && heard() === 'rare');
  me().gold = BUILD_COST[3]; key('Equal'); tapCell(at(3, 1)); await frames();
  check('전설도 골라 짓는다', me().cells[at(3, 1)]?.kind === all[11] && heard() === 'pick,legend');
  move(...centre(card(all[11]))); await frames();
  check('전설에는 모은 수를 적지 않는다', $('infoNote').textContent === '' && !shown($('infoNote')), flat($('info')));

  // 카드를 들고 다른 것 누르기
  tapCell(at(2, 0)); await frames();
  check('카드를 들고 내 건물을 누르면 그 건물을 본다', d.ui.placing === null && d.ui.selected === at(2, 0) && $('infoName').textContent === UNITS[bones].name);
  key('Digit1'); await frames();
  check('카드를 고르면 건물 선택이 풀린다', d.ui.placing === bones && d.ui.selected === -1);
  tap(innerWidth * 0.5, innerHeight * 0.75); await frames();
  check('빈 땅을 눌러도 카드는 그대로다', d.ui.placing === bones);
  me().gold = 200;
  const from0 = [innerWidth * 0.55, innerHeight * 0.75];
  canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -600, clientX: 400, clientY: 300 })); await frames();
  const under0 = d.camera.ground(...from0).x; // 잡은 땅은 포인터를 따라온다
  await drag(from0, [innerWidth * 0.45, innerHeight * 0.75]);
  check('카드를 들고도 화면을 끌어 옮길 수 있다', Math.abs(d.camera.ground(innerWidth * 0.45, innerHeight * 0.75).x - under0) < 0.3 && d.ui.placing === bones);
  canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 5000, clientX: 400, clientY: 300 })); await frames();
  rightClick();

  // ---- 고르기, 옮기기, 맞바꾸기 ----
  stand(me(), [[at(0, 9), bones], [at(1, 0), archer]]);
  await frames();
  tapCell(at(0, 9), 1.6); await frames();
  check('건물 몸통을 누르면 정보', d.ui.selected === at(0, 9) && shown($('info')) && $('infoAction').disabled && $('infoAction').textContent === '같은 건물 1/3채', flat($('info')));
  checkLayout('내 건물을 골랐을 때');
  move(...centre(card(kinds[3][0]))); await frames();
  check('건물을 고른 채로 카드에 올리면 카드의 정보', $('infoName').textContent === UNITS[kinds[3][0]].name && d.ui.selected === at(0, 9));
  move(innerWidth / 2, innerHeight * 0.8); await frames();
  check('벗어나면 다시 고른 건물의 정보', $('infoName').textContent === UNITS[bones].name);
  const a = me().cells[at(0, 9)]; const b = me().cells[at(1, 0)];
  heard();
  await drag(spot(at(0, 9), 0.5), spot(at(1, 7)));
  check('끌어서 빈칸으로 옮기기', me().cells[at(1, 7)] === a && me().cells[at(0, 9)] === null && d.ui.selected === at(1, 7), `selected ${d.ui.selected}`);
  check('옮기는 소리', heard() === 'move');
  await drag(spot(at(1, 7), 0.5), spot(at(1, 0)));
  check('건물끼리 맞바꾸기', me().cells[at(1, 0)] === a && me().cells[at(1, 7)] === b);
  tapCell(at(0, 2)); await frames();
  check('빈 바닥을 누르면 선택 해제', d.ui.selected === -1 && !shown($('info')));
  await drag(spot(at(1, 0), 0.5), [innerWidth * 0.5, innerHeight * 0.75]);
  check('전장에 놓으면 제자리', me().cells[at(1, 0)] !== null && d.ui.lifted === -1);
  {
    const from = spot(at(1, 0), 0.5);
    move(...from); down(...from); move(from[0] + 40, from[1]); await frames();
    const lifted = d.ui.lifted;
    fire(canvas, 'pointermove', from[0] + 60, from[1], { buttons: 0 }); await frames();
    check('창 밖에서 단추를 떼면 끌기가 끝난다', lifted === at(1, 0) && d.ui.lifted === -1 && me().cells[at(1, 0)] !== null, lifted);
  }

  // ---- 멈춤과 도감 ----
  key('Escape'); await frames();
  check('고른 것이 없으면 Esc가 멈춘다', d.mode() === 'pause' && $('pause').offsetHeight > 0);
  checkLayout('멈춤');
  const still = d.match().tick; await wait(600);
  check('멈추면 시간이 가지 않는다', d.match().tick === still);
  key('Digit1'); check('멈춘 동안에는 카드가 골라지지 않는다', d.ui.placing === null);
  press($('pauseCodex')); await frames();
  check('멈춤 화면에서 도감', $('codex').open && $('codexTabs').querySelector('[aria-pressed=true]').textContent === '언데드');
  key('Escape'); await frames();
  check('Esc는 도감만 닫고 멈춤은 그대로', !$('codex').open && d.mode() === 'pause');
  key('Escape'); await frames();
  check('Esc로 계속하기', d.mode() === 'play');
  press($('stop')); await frames(); press($('resume')); await frames();
  check('멈춤 버튼과 계속하기', d.mode() === 'play');

  // ---- 광산과 광부 ----
  me().gold = 100;
  await frames();
  heard();
  key('KeyM'); await frames();
  check('M으로 광산 고르기', d.ui.placing === MINE && $('mine').getAttribute('aria-pressed') === 'true' && $('infoName').textContent === '광산', $('tip').textContent);
  checkLayout('광산 카드');
  tapCell(at(0, 3)); await frames();
  check('광산 짓기', me().cells[at(0, 3)]?.kind === MINE && me().gold === 100 - MINE_COST && d.ui.placing === null, `gold ${me().gold}`);
  check('광산 소리', heard() === 'pick,mine');
  check('지은 광산의 정보가 바로 뜬다', d.ui.selected === at(0, 3) && $('infoAction').textContent.includes('광부 고용'));
  checkLayout('광산');
  press($('infoAction')); await frames();
  check('광부 고용', me().cells[at(0, 3)].miners === 1 && me().gold === 50 - MINER_COST && heard() === 'hire', $('infoFrom').textContent);
  press($('infoAction')); await frames();
  check('돈이 모자라면 고용 버튼이 막힌다', me().cells[at(0, 3)].miners === 2 && $('infoAction').disabled, `gold ${me().gold}`);
  const before = me().gold; const tick = d.match().tick;
  await until(() => me().gold > before, 13000);
  const income = Number($('spawnIncome').textContent.match(/\+(\d+)/)[1]);
  check('광부가 골드를 캔다', [2, income, income + 2].includes(me().gold - before), `+${me().gold - before}, ${((d.match().tick - tick) / 20).toFixed(1)}초`);
  say(`수입: ${$('mineIncome').textContent}`);
  rightClick(); await frames();
  me().gold = 10; heard(); await frames();
  press($('mine')); await frames();
  check('돈이 없어도 광산 카드는 골라진다', d.ui.placing === MINE && $('mine').classList.contains('poor') && $('tip').textContent.startsWith(`골드가 ${MINE_COST - 10} 모자랍니다`), $('tip').textContent);
  tapCell(at(0, 4)); await frames();
  check('돈이 없으면 광산도 지어지지 않는다', me().cells[at(0, 4)] === null && d.ui.placing === MINE && heard() === 'pick,deny' && $('tip').dataset.tone === 'bad');
  press($('mine')); await frames();
  check('광산 카드를 다시 누르면 내려놓는다', d.ui.placing === null);
  me().gold = 60;
  await drag(centre($('mine')), spot(at(0, 5)));
  check('광산도 끌어다 짓는다', me().cells[at(0, 5)]?.kind === MINE && d.ui.placing === null && d.ui.selected === at(0, 5));
  rightClick();

  // ---- 합성 ----
  stand(me(), [[at(2, 0), zombie], [at(2, 1), zombie]]);
  me().gold = 2000; heard(); await frames();
  key('Digit3'); await frames();
  check('둘이 서 있으면 점이 둘이다', card(zombie).dataset.copies === '2', $('tip').textContent);
  tapCell(at(2, 2)); await frames();
  check('셋이 되면 합치라고 알려 준다', $('tip').textContent.includes('3채가 모였습니다') && canMerge(at(2, 1)), $('tip').textContent);
  heard();
  key('KeyE'); await frames();
  const made = me().cells[at(2, 0)];
  check('E로 합치기', count() === 1 && UNITS[made?.kind].level === 1 && d.ui.selected === at(2, 0) && d.ui.placing === null && heard() === 'merge', `${$('infoName').textContent} ${$('infoLevel').textContent}`);
  stand(me(), [[at(2, 0), kinds[1][0]], [at(2, 1), kinds[1][0]], [at(1, 1), kinds[1][0]]]); await frames();
  tapCell(at(2, 1), 1.2); await frames();
  check('합칠 수 있는 건물을 고르면 합치기 버튼', d.ui.selected === at(2, 1) && !$('infoAction').disabled && $('infoAction').textContent.includes('합치기'), flat($('info')));
  checkLayout('합치기');
  heard(); press($('infoAction')); await frames();
  check('합치기 버튼과 3레벨 소리', count() === 1 && UNITS[me().cells[at(2, 1)]?.kind].level === 2 && heard() === 'rare');
  stand(me(), [[at(2, 0), kinds[2][0]], [at(2, 1), kinds[2][0]], [at(1, 1), kinds[2][0]]]); await frames();
  await drag(spot(at(2, 0), 0.5), spot(at(1, 1)));
  check('끌어다 겹쳐 합치기와 전설 소리', count() === 1 && UNITS[me().cells[at(1, 1)]?.kind].level === 3 && heard().endsWith('legend'));
  key('KeyE'); await frames();
  check('합칠 것이 없으면 E가 소리로 알린다', heard() === 'deny');

  // ---- 빈칸이 없을 때 ----
  me().cells = me().cells.map((_, c) => builtOf(all[c % 3])); await frames();
  rightClick(); key('Digit4'); await frames();
  check('빈칸이 없으면 알려 준다', $('tip').textContent.startsWith('빈칸이 없습니다'), $('tip').textContent);
  checkLayout('기지가 가득');
  tapCell(at(2, 3), 0); await frames();
  check('가득 찬 기지에서도 건물은 골라진다', d.ui.placing === null && d.ui.selected >= 0);
  rightClick();
  stand(me(), [[at(2, 0), zombie], [at(1, 0), bones], [at(3, 0), archer], [at(0, 3), MINE, 0, 2]]);
  await frames();

  // ---- 확대와 옮기기 ----
  canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -600, clientX: 400, clientY: 300 })); await frames();
  check('휠로 확대', d.camera.zoom > 1.5, d.camera.zoom.toFixed(2));
  const from = [innerWidth * 0.7, innerHeight * 0.75];
  const held = d.camera.ground(...from).x;
  const touched = under(...from);
  await drag(from, [innerWidth * 0.6, innerHeight * 0.75]);
  const now = d.camera.ground(innerWidth * 0.6, innerHeight * 0.75).x;
  check('빈 바닥을 끌어 화면 옮기기', Math.abs(now - held) < 0.3, `${touched.id} ${held.toFixed(1)} → ${now.toFixed(1)}`);
  canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 5000, clientX: 400, clientY: 300 })); await frames();
  check('휠로 축소하면 처음 화면', d.camera.zoom === 1 && Math.abs(d.camera.panX) < 1e-9);

  // ---- 속도 ----
  press($('speed')); await frames();
  check('속도 2배', $('speed').textContent === '2배');
  const t0 = d.match().tick; await wait(2000);
  const ran = d.match().tick - t0;
  check('2배에서 2초에 80틱쯤', ran >= 60 && ran <= 100, ran);

  // ---- 탑과 성벽 ----
  {
    const { WALL_HP, WALL, LANE_WIDTH, HALF_DEPTH } = LAYOUT;
    const marks = (id) => [...$(id).children].map((el) => (el.classList.contains('broken') ? 'x' : getComputedStyle(el).getPropertyValue('--rest').trim() || '1')).join();
    d.match().chest = -1; d.match().chestAt = CRUMBLE_FROM + 600; // 골드 상자의 소식이 끼어들지 않게 한다
    await frames(3); await until(() => $('tip').dataset.tone === '', 15000);
    const full = [me().hp, foe().hp];
    const seenHp = [];
    for (const rest of [1, 0.999999, 0.5004, 0.012345, 0.009999, 0.00054, 0.000003]) { foe().hp = rest * TOWER_HP; await frames(1); seenHp.push($('foeHp').textContent); }
    [me().hp, foe().hp] = full;
    check('탑의 체력은 백분율로 보인다', seenHp.join() === '100%,99%,50%,1%,0.9%,0.1%,0.1%', seenHp.join());
    check('성벽은 길마다 한 토막씩', $('homeWalls').children.length === 5 && $('homeWalls').children[0].title.startsWith('맨 위 길의 우리 성벽') && $('foeWalls').children[4].title.startsWith('맨 아래 길의 상대 성벽'), $('homeWalls').children[0].title);
    me().walls = [WALL_HP, WALL_HP / 2, 0.004 * WALL_HP, WALL_HP, WALL_HP]; await frames();
    check('깎인 성벽', marks('homeWalls') === '1.000,0.500,0.004,1.000,1.000' && $('homeWalls').children[2].title.endsWith('0.4%'), marks('homeWalls'));
    me().walls[2] = WALL_HP / 4; // 그사이 들어온 적에게 무너져서 아래 소식의 차례가 달라지지 않게

    // 진짜 규칙으로 상대 성벽 한 토막을 무너뜨린다
    foe().walls[1] = 60; // 거의 무너진 토막
    for (let i = 0; i < 12; i++) d.match().battle.spawn(zombie, side(), WALL - 3 - (i % 3), LANE_WIDTH * 1.5 - HALF_DEPTH - 2 + Math.floor(i / 3));
    await until(() => foe().walls[1] === 0, 20000); await frames();
    check('유닛이 성벽을 무너뜨리면 알려 준다', $('tip').textContent === '위쪽 길의 상대 성벽이 무너졌습니다.' && $('tip').dataset.tone === 'good' && marks('foeWalls').split(',')[1] === 'x', `${$('tip').textContent} ${marks('foeWalls')}`);
    checkLayout('성벽이 무너진 소식');
    me().walls[0] = 0; me().walls[4] = 0; await frames();
    const news = [];
    for (let i = 0; i < 130; i++) { const line = $('tip').textContent; if (news.at(-1) !== line) news.push(line); await wait(100); }
    // 우리 성벽이 무너진 것은 나쁜 소식이라, 먼저 와서 기다리던 상대의 폭탄보다 앞서 뜬다
    const wanted = ['위쪽 길의 상대 성벽이 무너졌습니다.', '맨 위 길의 우리 성벽이 무너졌습니다.', '맨 아래 길의 우리 성벽이 무너졌습니다.', '이제 상대도 폭탄을', '이제 폭탄을 쓸 수 있습니다.'];
    check('소식이 급한 차례로 뜨고 사라진다', wanted.every((line, i) => news[i]?.startsWith(line)) && news.length === 6, news.join(' → '));
    check('무너진 성벽은 비어 있다', marks('homeWalls').split(',').map((mark) => (mark === 'x' ? 'x' : 'o')).join('') === 'xooox', marks('homeWalls')); // 나머지는 적이 조금 깎았을 수 있다
    d.match().chest = -1; d.match().chestAt = CRUMBLE_FROM + 600;
    await frames(3); await until(() => $('tip').dataset.tone === '', 15000); // 상자 소식이 떠 있으면 지나갈 때까지
    me().guardianHp = foe().guardianHp = 0;
    d.match().tick = CRUMBLE_FROM - 60 * LAYOUT.TICK_RATE - 30; d.match().spawnAt = CRUMBLE_FROM + 300;
    await until(() => $('tip').dataset.tone === 'warn', 5000);
    check('탑이 저절로 무너지기 1분 전에 알려 준다', $('tip').textContent.startsWith('1분 뒤부터 수호자가 쓰러진 탑이 조금씩 무너집니다.'), $('tip').textContent);
    await until(() => $('tip').dataset.tone !== 'warn', 8000);
    d.match().tick = CRUMBLE_FROM - 30;
    await until(() => $('tip').dataset.tone === 'warn', 5000);
    check('탑이 저절로 무너지기 시작하면 알려 준다', $('tip').textContent === `${CRUMBLE_FROM / LAYOUT.TICK_RATE / 60}분이 지나 수호자가 쓰러진 탑이 조금씩 무너집니다.`, $('tip').textContent);
    checkLayout('탑이 무너지기 시작하는 소식');
    await wait(1500);
    check('그 뒤로 두 탑의 체력이 줄어든다', me().hp < TOWER_HP && foe().hp < TOWER_HP, `${$('homeHp').textContent}/${$('foeHp').textContent}`);
    d.match().tick = 3000; d.match().spawnAt = 3200; await wait(4500);
  }

  // ---- 저장과 이어하기 ----
  await until(() => localStorage.getItem('defense-save'), 15000);
  check('10초 안에 저장된다', localStorage.getItem('defense-save') !== null, `${(localStorage.getItem('defense-save')?.length / 1024).toFixed(0)}KB`);
  key('Escape'); await frames();
  check('멈춤', d.mode() === 'pause');
  const state = () => JSON.stringify([me().gold, me().built, me().walls, me().cells.map((c) => c?.kind ?? '-'), d.match().battle.counts]);
  const [kept, keptTick] = [state(), d.match().tick];
  press($('quit')); await frames(3);
  check('메뉴로 나가면 이어하기가 뜬다', d.mode() === 'menu' && shown($('savedGame')), $('savedGame').textContent);
  checkLayout('이어하기가 있는 메뉴');
  press($('savedGame'));
  const back = state();
  await frames();
  calm();
  check('이어하면 하던 판 그대로', d.mode() === 'play' && d.match().tick - keptTick < 20 && back === kept, back);
  check('이어한 판에서는 전에 무너진 성벽을 알리지 않는다', !$('tip').textContent.includes('무너졌'), $('tip').textContent);
  check('이어한 판의 카드', cards().length === 12 && card(zombie).dataset.copies === '1');

  // ---- 승리 ----
  press($('speed')); press($('speed')); await frames();
  heard();
  d.match().tick = CRUMBLE_FROM + 5; d.match().spawnAt = CRUMBLE_FROM + 300; foe().guardianHp = 0; foe().hp = 40; // 저절로 무너지게 한다
  localStorage.setItem('defense-record', JSON.stringify({ 'spirit 2': { wins: 3, losses: 1, fastest: 9000 } })); // 그사이에 다른 창에서 쌓은 전적
  let endAt = 0;
  let early = ''; // 탑이 무너지는 동안의 전적
  const ended = await until(() => {
    if (d.match().winner >= 0) { endAt ||= performance.now(); if (d.mode() === 'play') early = localStorage.getItem('defense-record'); }
    return d.mode() === 'over';
  }, 90000);
  check('승패가 난다', ended, `winner ${d.match().winner}, ${(d.match().tick / 20).toFixed(0)}초`);
  check('탑이 무너지는 2초 뒤에 결과가 뜬다', performance.now() - endAt > 1900 && performance.now() - endAt < 2300, Math.round(performance.now() - endAt));
  await frames();
  check('승리 화면', $('verdict').textContent === '승리' && $('reason').textContent === '상대의 탑이 무너졌습니다.', flat($('resultBox')));
  checkReport('승리', true);
  check('상대, 걸린 시간, 전적을 적는다', /^쉬움 상대 · \d+:\d\d · 언데드 1승 0패$/.test($('resultNote').textContent) && !shown($('resultLesson')), $('resultNote').textContent);
  check('이기면 더 센 상대를 권한다', shown($('nextLevel')) && $('nextLevel').textContent === '보통에 도전', $('nextLevel').textContent);
  check('결과 창이 뜨기 전에 창을 닫아도 전적에 남는다', JSON.parse(early)['undead 0']?.wins === 1, early);
  check('다른 창에서 쌓은 전적을 지우지 않는다', JSON.parse(localStorage.getItem('defense-record'))['spirit 2']?.wins === 3, localStorage.getItem('defense-record'));
  check('이기는 소리', heard().endsWith('win'));
  check('끝난 판은 저장에서 지운다', localStorage.getItem('defense-save') === null);
  checkLayout('승리');
  key('Digit1'); await frames();
  check('결과 화면에서는 카드가 골라지지 않는다', d.mode() === 'over' && d.ui.placing === null);
  press($('again')); await frames();
  check('다시 하기', d.mode() === 'play' && d.match().tick < 20 && me().race === 'undead' && $('speed').textContent === '1배');
  check('새 판의 흐름은 처음부터 적는다', d.story().from === 0 && d.story().crowds.length <= 1 && d.story().merged.join() === '0,0', JSON.stringify(d.story()));
  check('두 번째부터는 규칙을 알려 주지 않는다', !shown($('lesson')));

  // ---- 패배 ----
  calm();
  d.match().tick = CRUMBLE_FROM + 5; d.match().spawnAt = CRUMBLE_FROM + 300; me().hp = 5;
  const lost = await until(() => d.mode() === 'over', 120000);
  await frames();
  check('패배 화면', lost && $('verdict').textContent === '패배' && $('reason').textContent === '우리 탑이 무너졌습니다.', flat($('resultBox')));
  check('가장 쉬운 상대에게 지면 다른 상대를 권하지 않는다', !shown($('nextLevel')) && /언데드 1승 1패 · 최단 \d+:\d\d$/.test($('resultNote').textContent), $('resultNote').textContent);
  press($('toMenu')); await frames(3);
  const recordOf = (name) => race(name).querySelector('i').textContent;
  check('메뉴의 종족 카드에 고른 상대와의 전적이 보인다', recordOf('undead') === '1승 1패' && recordOf('machine') === '', recordOf('undead'));
  checkLayout('전적이 있는 메뉴');
  press(rivalInput(1)); await frames();
  check('상대를 바꾸면 그 상대와의 전적이다', recordOf('undead') === '');
  check('메뉴로', d.mode() === 'menu' && $('result').offsetHeight === 0 && $('savedGame').hidden);
  press(race('machine')); await frames(20);
  check('기계족으로 시작', d.mode() === 'play' && me().race === 'machine');
  check('다른 종족의 규칙 안내에는 이기는 방법이 없다', shown($('lesson')) && !shown($('lessonGoal')), flat($('lesson')));
  check('카드가 새 종족의 것으로 바뀐다', cards().map((el) => Number(el.dataset.kind)).join() === kindsOf('machine').flat().join() && cards().every((el) => el.dataset.copies === '0' && el.querySelector('img').src), cards().map(flat).join(' / '));
  key('Escape'); await frames(); press($('restart')); await frames();
  check('다시 시작', d.mode() === 'play' && d.match().tick < 20 && me().race === 'machine');

  // ---- 기계족 연결 보너스 ----
  me().gold = 200; await frames();
  key('Digit1'); tapCell(at(0, 8)); tapCell(at(0, 9)); await frames();
  rightClick(); tapCell(at(0, 8), 0.8); await frames();
  check('연결 보너스가 보인다', /\+\d+%/.test($('infoPower').textContent), $('infoPower').textContent);
  checkLayout('연결 보너스');
  // 창을 닫을 때
  dispatchEvent(new PageTransitionEvent('pagehide')); await frames();
  check('창을 닫을 때 저장한다', JSON.parse(localStorage.getItem('defense-save'))?.race === 'machine');
}
