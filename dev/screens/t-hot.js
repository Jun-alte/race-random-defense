// 새 판이 올라와 페이지가 새로 열릴 때 하던 판을 이어서 여는지. claude.hot은 -Before에서 흉내 낸다
async function scenario() {
  check('처음 열면 메뉴가 뜬다', d.mode() === 'menu');
  READY({});
  check('넘겨받은 것이 없으면 그대로 메뉴다', d.mode() === 'menu');
  check('메뉴에서는 하던 판이 없다고 넘긴다', SNAP().playing === false);

  await startAgainst('kingdom', 'spirit');
  if (shown($('lessonClose'))) press($('lessonClose'));
  for (let i = 0; i < 3; i++) { press(cards()[i]); await frames(); tapCell(GOOD[i]); await frames(); }
  rightClick();
  await wait(15000);
  const from = d.match();
  const last = SNAP();
  const was = JSON.stringify(from.save());
  check('하는 중이라고 넘긴다', last.playing === true, `틱 ${from.tick}, 유닛 ${from.battle.counts.join(' 대 ')}`);
  const stored = JSON.parse(localStorage.getItem('defense-save'));
  check('그 순간의 판이 저장되어 있다', JSON.stringify(stored.match) === was, `${Math.round(was.length / 1024)}KB`);

  key('Escape'); await frames(); // 새로 열린 페이지처럼 메뉴에서 시작한다
  press($('quit')); await frames(3);
  check('메뉴에 이어하기가 있다', shown($('savedGame')), $('savedGame').textContent);
  READY(last); await frames(3);
  check('하던 판이 멈춘 채로 열린다', d.mode() === 'pause' && JSON.stringify(d.match().save()) === was);
  await frames(20);
  check('멈춘 동안에도 카드와 골드가 채워져 있다', cards().every((el) => el.querySelector('b').textContent && el.querySelector('img').src) && $('gold').textContent === String(me().gold));
  press($('resume')); await wait(1000);
  check('계속하기를 누르면 이어진다', d.mode() === 'play' && d.match().tick > from.tick, `틱 ${from.tick} → ${d.match().tick}`);

  // 앞서 올린 판에서 저장한 것
  key('Escape'); await frames(); press($('quit')); await frames(3);
}
