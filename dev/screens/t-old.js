// 앞서 올린 두 종족 판에서 저장한 것을 새 판에서 이어한다. 저장한 것은 -Before에서 넣어 둔다
async function scenario() {
  check('앞서 올린 판의 저장이 이어하기로 뜬다', d.mode() === 'menu' && shown($('savedGame')), $('savedGame').textContent);
  press($('savedGame')); await frames(3);
  const from = d.match().tick;
  check('그 판이 열린다', d.mode() === 'play' && me().race === 'undead' && foe().race === 'machine', `${d.match().battle.counts.join(' 대 ')}명, 탑 ${$('homeHp').textContent} 대 ${$('foeHp').textContent}, 골드 ${me().gold}`);
  check('건물은 같은 줄의 같은 열에 있고 성벽은 온전하다', me().cells.length === LAYOUT.CELLS && me().walls.every((hp) => hp > 0.9 * LAYOUT.WALL_HP), me().cells.map((b, c) => (b ? c : -1)).filter((c) => c >= 0).join());
  const cell = me().cells.findIndex((b) => b && b.kind >= 0);
  tapCell(cell); await frames(3);
  check('내 건물의 정보가 보인다', shown($('info')), `${$('infoName').textContent}: ${$('infoStats').textContent}`);
  rightClick();
  await wait(3000);
  const { built } = me();
  me().gold = 100; key('Digit1'); tapCell(GOOD.find((c) => !me().cells[c])); await frames(3);
  check('건물을 더 지을 수 있다', me().built === built + 1, me().built);
  rightClick();
  await wait(27000);
  const [left, right] = d.match().battle.counts;
  check('싸움이 이어진다', d.match().tick >= from + 500 && left + right > 0, `틱 ${from} → ${d.match().tick}, ${left} 대 ${right}명`);
}
