// 네 종족의 건물 48채를 카드, 내 건물, 상대 건물로 하나씩 보면서, 정보 창의 글자가 넘치지 않는지 본다
async function scenario() {
  const { UNITS } = LAYOUT;
  for (const name of ['undead', 'machine', 'kingdom', 'spirit']) {
    press(rivalInput(1));
    await startAgainst(name, name);
    $('lesson').hidden = $('lessonGoal').hidden = false;
    await frames(1);
    check(`${name}: 규칙 안내가 제자리에 들어간다`, !problems().length, problems().join(' / '));
    press($('lessonClose'));
    if (d.game().bot) d.game().bot = null;
    await frames(3);
    const bad = [];
    let count = 0;
    const look = async (kind, how) => {
      await frames(2);
      const seen = $('infoName').textContent;
      if (seen !== UNITS[kind].name) bad.push(`${how} ${UNITS[kind].name} 대신 '${seen}'`);
      bad.push(...problems().filter((problem) => problem.includes('info') || problem.includes('정보')).map((problem) => `${how} ${UNITS[kind].name}: ${problem}`));
      count++;
    };
    for (const kind of kindsOf(name).flat()) {
      move(...centre(card(kind)));
      await look(kind, '카드');
      move(...spot(at(4, 10)));
      for (const gems of name === 'spirit' ? [0, 7, 11, 15] : [0]) {
        stand(me(), [[at(2, 0), kind, gems], [at(2, 1), kind, gems], [at(3, 0), kind, gems]]);
        await frames(1);
        tapCell(at(2, 0));
        await look(kind, `내 건물(${gems})`);
        rightClick();
        stand(foe(), [[at(2, 0), kind, gems]]);
        await frames(1);
        tapFoe(at(2, 0));
        await look(kind, `상대 건물(${gems})`);
        rightClick();
      }
      stand(me(), []);
      stand(foe(), []);
    }
    check(`${name}: ${count}번 보는 동안 정보 창이 넘치지 않는다`, count >= 36 && !bad.length, bad.join(' / '));
    rightClick(); key('Escape'); await frames();
    press($('quit')); await frames(3);
  }
}
