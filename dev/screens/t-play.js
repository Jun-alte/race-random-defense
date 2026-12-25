// 두 판을 처음부터 끝까지, 카드에서 고른 건물을 지어서 해 본다. 한창 싸울 때 나갔다가 이어한다.
async function scenario() {
  const { UNITS, RACES, MINE, BUILD_COST, MINE_COST, MINER_COST, MINERS_PER_MINE } = LAYOUT;
  // 몇 채 지었는지에 따라 노리는 레벨. 처음에는 1레벨로 줄을 채우고, 뒤로 갈수록 골드를 모아 비싼 것을 짓는다
  const AIM = [0, 0, 0, 1, 0, 0, 1, 1, 2, 1, 2, 3, 2, 2, 3];
  const pairs = [['kingdom', 'spirit', 1], ['spirit', 'undead', 1], ['undead', 'kingdom', 1], ['machine', 'spirit', 1]];
  for (const [name, foes, level] of pairs.filter((_, i) => (window.PAIR === undefined ? i < 2 : window.PAIR === i))) {
    if (d.mode() === 'over') { press($('toMenu')); await frames(3); }
    press(rivalInput(level));
    await startAgainst(name, foes);
    check(`${name} 대 ${foes}로 시작`, me().race === name && foe().race === foes);
    if (shown($('lessonClose'))) press($('lessonClose'));
    press($('speed')); press($('speed')); await frames();
    const used = { merge: 0, build: [0, 0, 0, 0], mine: 0, hire: 0 };
    const news = new Set();
    let peak = 0; let richest = 0; let wrong = 0; let most = 0; let left = false; let missed = 0; let way = 0;
    let covered = problems();
    for (let i = 0; i < 9000 && d.mode() === 'play'; i++) {
      const { cells, gold, built } = me();
      const mine = cells.findIndex((c) => c?.kind === MINE);
      const free = GOOD.find((c) => !cells[c]);
      const want = AIM[Math.min(AIM.length - 1, built)];
      peak = Math.max(peak, d.match().battle.counts[0] + d.match().battle.counts[1]);
      richest = Math.max(richest, d.match().income(side()));
      if ($('tip').dataset.tone) news.add($('tip').textContent);
      if (i % 200 === 0) covered = covered.concat(problems());
      if (!left && d.match().tick > 5000) {
        left = true;
        rightClick(); key('Escape'); await frames();
        const was = JSON.stringify(d.match().save());
        press($('quit')); await frames(3);
        const label = $('savedGame').textContent;
        press($('savedGame'));
        check(`${name} 한창 싸울 때 나갔다가 이어하기`, was === JSON.stringify(d.match().save()) && !shown($('lesson')), `${label}, ${Math.round(was.length / 1024)}KB`);
        press($('speed')); press($('speed')); await frames();
        continue; // 이어하면 판이 새 객체가 된다
      }
      if (mergeCell() >= 0) {
        const shownFor = cells.map((b, c) => (b && canMerge(c) ? d.match().materials(side(), c).gems : -1));
        const was = [...cells];
        rightClick(); key('KeyE'); used.merge++;
        const made = cells.findIndex((b, c) => b && b !== was[c] && shownFor[c] >= 0);
        const best = Math.max(...shownFor.filter((g) => g >= 0).map((g) => g.toString(2).replaceAll('0', '').length));
        if (made < 0 || cells[made].gems !== shownFor[made] || cells[made].gems.toString(2).replaceAll('0', '').length !== best) wrong++;
      } else if (mine < 0 && built >= 3) {
        if (gold >= MINE_COST) { key('KeyM'); tapCell(at(4, 10)); used.mine++; }
      } else if (mine >= 0 && cells[mine].miners < MINERS_PER_MINE) {
        if (gold >= MINER_COST) { if (d.ui.selected !== mine) { rightClick(); tapCell(mine); await frames(); } press($('infoAction')); used.hire++; }
      } else if (gold >= BUILD_COST[want] && free !== undefined) {
        // 이미 둘 있는 것을 먼저, 그다음은 하나 있는 것. 없으면 돌아가며 고른다
        const copies = (kind) => d.match().copies(side(), kind);
        const kinds = RACES[name].kinds[want];
        const kind = [...kinds.slice(built % kinds.length), ...kinds.slice(0, built % kinds.length)].sort((a, b) => copies(b) - copies(a))[0];
        // 자판, 카드 누르기, 끌어다 놓기를 번갈아 쓴다
        way = (way + 1) % 3;
        if (way === 2) await drag(centre(card(kind)), spot(free));
        else {
          if (d.ui.placing !== kind) { if (way) key(keyOf(kind)); else press(card(kind)); }
          tapCell(free);
        }
        used.build[want]++;
        if (me().cells[free]?.kind !== kind) missed++;
      }
      most = Math.max(most, ...cells.map((b) => (b?.gems ?? 0).toString(2).replaceAll('0', '').length));
      await wait(100);
    }
    await until(() => d.mode() === 'over', 5000);
    const fallen = d.match().sides.map(({ walls }) => walls.filter((hp) => hp <= 0).length);
    const told = [...news].filter((text) => text.includes('성벽이 무너졌습니다')).length;
    check(`${name} 대 ${foes}: 탑이 무너져 판이 끝난다`, d.mode() === 'over' && Math.min(...d.match().sides.map(({ hp }) => hp)) <= 0, `${flat($('resultBox'))}, 최대 유닛 ${peak}, 한 번에 번 골드 최대 ${richest}, ${JSON.stringify(used)}, 탑 ${$('homeHp').textContent}/${$('foeHp').textContent}`);
    check(`${name}: 고른 건물이 고른 칸에 지어졌다`, missed === 0 && used.build[0] > 3 && used.build[1] > 0 && flat($('versus')).includes(`지은 건물 ${me().built}채 ${foe().built}채`), `어긋남 ${missed}`);
    checkReport(name);
    check(`${name}: 무너진 성벽을 알려 주었다`, told > 0 || fallen[0] + fallen[1] === 0, `무너진 토막 ${fallen.join(' 대 ')}, 소식 ${[...news].join(' | ')}`);
    check(`${name}: 합칠 때마다 미리 본 속성이 남았다`, wrong === 0, `어긋남 ${wrong}, 한 건물의 속성 최대 ${most}`);
    check(`${name}: 하는 동안 넘치거나 겹친 글자가 없다`, covered.length === 0, [...new Set(covered)].join(' / '));
    if (d.mode() !== 'over') { rightClick(); key('Escape'); await frames(); press($('quit')); await frames(3); }
  }
}
