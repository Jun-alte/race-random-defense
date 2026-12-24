// 종족이 넷일 때의 메뉴와 도감. work4\many.html로 돌린다.
async function scenario() {
  const count = document.querySelectorAll('.race').length;
  await until(() => window.__lobby);
  await frames(3);
  check('종족 카드 수', count === 4, count);
  checkLayout('메뉴');
  window.__lobby.set(3, 2);
  for (const el of document.querySelectorAll('claude-share')) el.hidden = false;
  press(rivalInput(3)); await frames();
  checkLayout('메뉴, 온라인, 공유 버튼');
  for (const tab of $('codexTabs').children) {
    if (!$('codex').open) { press($('menuCodex')); await frames(); }
    press(tab); await frames();
    checkLayout(`도감 ${tab.textContent}`);
  }
  key('Escape'); await frames();
  press(rivalInput(1));
  press(race('spirit')); await frames();
  check('새 종족으로 시작', d.mode() === 'play');
  key('Escape'); await frames(); press($('quit')); await frames(3);
  checkLayout('이어하기가 있는 메뉴');
}
