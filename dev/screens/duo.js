// 창 두 개(iframe)를 가짜 room으로 이어서, 진짜 lobby.js와 duel.js로 온라인 대전을 처음부터 끝까지 해 본다
const lines = [];
let failed = 0;
const say = (text) => lines.push(text);
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  say(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` [${detail}]`}`);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const until = async (test, limit = 30000) => {
  const from = performance.now();
  while (!test() && performance.now() - from < limit) await wait(20);
  return test();
};
const hub = new FakeHub({ delay: [40, 120] });
const seats = { a: hub.open(), b: hub.open() };
window.claudeFor = (id) => ({ use: async (name) => (name === 'room' ? seats[id].room : null) });

const digest = (m) => JSON.stringify([m.sides.map(({ gold, hp, walls, built, cells }) => [gold, Math.round(hp * 100), walls.map((w) => Math.round(w * 100)), built, cells.map((c) => (c ? [c.kind, c.miners, c.gems] : 0))]), m.battle.counts]);
function record(match) {
  const book = new Map();
  const step = match.step.bind(match);
  match.step = () => { step(); book.set(match.tick, digest(match)); };
  return book;
}

// 화면을 누르는 사람. 할 일을 하나씩 한다
function hand(k, order = k.GOOD) {
  const used = { merge: 0, build: 0, mine: 0, hire: 0 };
  const act = () => {
    const { d, key, tapCell, press, $, card, kindsOf, LAYOUT } = k;
    const me = k.me();
    if (d.mode() !== 'play') return;
    const mine = me.cells.findIndex((c) => c?.kind === -1);
    const free = order.find((c) => !me.cells[c]);
    if (k.mergeCell() >= 0) { key('KeyE'); used.merge++; }
    else if (mine < 0 && me.built >= 3) { if (me.gold >= 50) { key('KeyM'); tapCell(49); used.mine++; } }
    else if (mine >= 0 && me.cells[mine].miners < 5 && me.gold >= 20) {
      if (d.ui.selected !== mine) { k.rightClick(); tapCell(mine); } else { press($('infoAction')); used.hire++; }
    } else if (free !== undefined) {
      const level = used.build % 12 === 11 ? 2 : used.build % 6 === 5 ? 1 : 0; // 가끔은 비싼 것도 짓는다
      const kinds = kindsOf(me.race)[level];
      const kind = kinds[Math.floor(used.build / 6) % kinds.length];
      if (me.gold < LAYOUT.BUILD_COST[level]) return;
      if (d.ui.placing !== kind) press(card(kind));
      tapCell(free); used.build++;
    }
  };
  return { act, used };
}

async function run() {
  const frames = {};
  for (const id of ['a', 'b']) {
    const frame = document.createElement('iframe');
    frame.id = id;
    frame.width = 900;
    frame.height = 640;
    document.body.append(frame);
    frame.srcdoc = window.PAGE;
    frames[id] = frame.contentWindow;
  }
  await until(() => frames.a.kit && frames.b.kit, 60000);
  const [a, b] = [frames.a.kit, frames.b.kit];
  await until(() => !a.rivalInput(3).disabled && !b.rivalInput(3).disabled, 10000);
  check('두 창 모두 온라인을 고를 수 있다', !a.rivalInput(3).disabled && !b.rivalInput(3).disabled);

  a.press(a.rivalInput(3)); a.press(a.race('spirit'));
  await until(() => b.flat(b.$('rivalPicks')).includes('1명'), 5000);
  check('다른 창의 메뉴에 기다리는 사람이 보인다', b.flat(b.$('rivalPicks').children[3]) === '온라인 1명 대기 중', b.flat(b.$('rivalPicks').children[3]));
  await until(() => a.$('seekHere').textContent.includes('1명'), 3000);
  check('기다리는 창에 함께 연 사람 수', a.$('seekHere').textContent.includes('1명'), a.$('seekHere').textContent);
  const t0 = performance.now();
  b.press(b.rivalInput(3)); b.press(b.race('kingdom'));
  await until(() => a.d.mode() === 'play' && b.d.mode() === 'play', 15000);
  check('짝이 맞아 함께 시작한다', a.d.mode() === 'play' && b.d.mode() === 'play' && a.side() !== b.side(), `${Math.round(performance.now() - t0)}ms, 진영 ${a.side()}/${b.side()}`);
  check('종족이 맞다', a.me().race === 'spirit' && b.me().race === 'kingdom' && a.foe().race === 'kingdom' && b.foe().race === 'spirit');
  await wait(300);
  check('온라인에서도 처음 하는 종족의 규칙을 알려 준다', a.shown(a.$('lesson')) && b.shown(b.$('lesson')), `${a.$('lessonTitle').textContent}/${b.$('lessonTitle').textContent}`);

  // ---- 함께 2분 ----
  for (const k of [a, b]) for (const base of k.d.match().sides) { base.gold = 4000; base.hp *= 100; } // 합치기까지 많이 해 보게 하고, 그동안 탑이 무너지지 않게 한다
  const books = [record(a.d.match()), record(b.d.match())];
  const players = [hand(a), hand(b)];
  let waited = 0;
  let peakGap = 0;
  const lag = [];
  let pay = 0; let missed = 0;
  for (let i = 0; i < 600; i++) {
    pay = Math.max(pay, Number(b.$("payIncome").textContent.match(/\d+/)?.[0] ?? 0));
    if (a.$("payIncome").textContent) missed++;
    players[i % 2].act();
    await wait(200);
    if (!a.$('band').hidden || !b.$('band').hidden) waited++;
    peakGap = Math.max(peakGap, Math.abs(a.d.match().tick - b.d.match().tick));
  }
  // 조작 하나가 적용되기까지 걸리는 시간
  for (let i = 0; i < 4; i++) {
    a.rightClick();
    const { COLS } = a.LAYOUT;
    const empty = a.me().cells.findIndex((c, n) => c && !a.me().cells[n + 1] && n % COLS < COLS - 1);
    if (empty < 0) break;
    const from = performance.now();
    const kind = a.me().cells[empty].kind;
    await a.drag(a.spot(empty, 0.5), a.spot(empty + 1));
    await until(() => a.me().cells[empty + 1]?.kind === kind, 3000);
    lag.push(Math.round(performance.now() - from));
    await wait(300);
  }
  const both = [...books[0].keys()].filter((t) => books[1].has(t));
  const split = both.find((t) => books[0].get(t) !== books[1].get(t));
  check('두 화면의 판이 같다', both.length > 500 && split === undefined, `${both.length}틱 비교, 어긋난 틱 ${split ?? '없음'}`);
  check('진행이 끊기지 않는다', a.d.match().tick > 2200, `${a.d.match().tick}틱, 띠가 보인 횟수 ${waited}/600, 틱 차이 최대 ${peakGap}`);
  const held = a.d.match().sides[a.side()].cells.reduce((sum, c) => sum | (c?.gems ?? 0), 0);
  check('정령족 건물에 속성이 남고, 왕국군은 유닛 덕에 더 번다', held > 0 && pay > 0 && missed === 0, `속성 ${held}, 유닛 덕 최대 +${pay}`);
  check('두 사람 모두 조작했다', players.every(({ used }) => used.build > 10 && used.merge > 0 && used.hire > 0), JSON.stringify(players.map(({ used }) => used)));
  check('보낸 조작이 모두 적용됐다', [a, b].every((k) => k.d.game().busy === 0) && a.$('marks').querySelectorAll('i:not([hidden])').length === 0, `${a.d.game().busy}/${b.d.game().busy}`);
  say(`     끌어 옮긴 뒤 적용까지(끄는 0.4초 포함): ${lag.join(', ')}ms`);

  // ---- 한쪽 창이 가려짐 ----
  const raf = frames.b.requestAnimationFrame;
  let parked = null;
  frames.b.requestAnimationFrame = (job) => { parked = job; return 0; };
  await wait(2500);
  const [ta, tb] = [a.d.match().tick, b.d.match().tick];
  let bands = 0;
  for (let i = 0; i < 40; i++) { await wait(250); if (!a.$('band').hidden) bands++; }
  check('한쪽이 가려져도 둘 다 계속된다', a.d.match().tick - ta > 150 && b.d.match().tick - tb > 150, `10초에 ${a.d.match().tick - ta}/${b.d.match().tick - tb}틱, 띠 ${bands}/40`);
  frames.b.requestAnimationFrame = raf;
  raf(parked);
  await wait(3000);
  check('돌아온 뒤에도 어긋나지 않는다', a.d.game().state !== 'broken' && b.d.game().state !== 'broken' && a.d.mode() === 'play', `${a.d.game().state}/${b.d.game().state}`);

  // ---- 잠깐 끊김 ----
  seats.b.cut(4000);
  await until(() => !a.$('band').hidden, 6000);
  check('상대가 끊기면 띠가 뜬다', !a.$('band').hidden, a.$('band').textContent);
  // 끊긴 동안 지은 건물은 이어진 뒤에 적용된다. 골드는 위에서 기다리는 동안 모였다
  const spare = a.GOOD.find((c) => !a.me().cells[c]);
  a.rightClick(); a.key('Digit2'); a.tapCell(spare);
  check('끊긴 동안 누른 건물은 기다린다', a.d.game().busy === 1 && a.me().cells[spare] === null, `골드 ${a.me().gold}`);
  await until(() => a.$('band').hidden && a.d.game().busy === 0, 12000);
  await wait(1000);
  check('다시 이어지면 띠가 사라지고 계속된다', a.$('band').hidden && a.d.game().state === 'play' && b.d.game().state === 'play', `${a.d.game().state}/${b.d.game().state}`);
  check('기다리던 건물이 두 화면에 모두 지어졌다', a.me().cells[spare] !== null && a.me().cells[spare].kind === b.d.match().sides[a.side()].cells[spare]?.kind);

  // ---- 나가기와 다시 찾기 ----
  a.press(a.$('leave')); a.press(a.$('leave'));
  await wait(100);
  check('나간 쪽은 메뉴로', a.d.mode() === 'menu');
  await until(() => b.d.mode() === 'over', 12000);
  check('남은 쪽이 이긴다', b.$('verdict').textContent === '승리' && b.$('reason').textContent.includes('떠났'), b.flat(b.$('resultBox')));
  b.press(b.$('again'));
  await until(() => a.flat(a.$('rivalPicks')).includes('1명'), 8000);
  a.press(a.race('machine'));
  await until(() => a.d.mode() === 'play' && b.d.mode() === 'play', 20000);
  check('같은 사람과 다시 붙을 수 있다', a.d.mode() === 'play' && b.d.mode() === 'play' && a.me().race === 'machine', `${a.d.mode()}/${b.d.mode()}`);
  await wait(3000);

  // ---- 승패 ----
  await until(() => a.d.match().tick === b.d.match().tick, 10000);
  for (const k of [a, b]) k.d.match().sides[a.side()].hp = 0;
  await until(() => a.d.mode() === 'over' && b.d.mode() === 'over', 10000);
  check('한쪽은 지고 한쪽은 이긴다', a.$('verdict').textContent === '패배' && b.$('verdict').textContent === '승리', `${a.$('verdict').textContent}/${b.$('verdict').textContent}`);
  a.press(a.$('toMenu')); b.press(b.$('toMenu'));
  await wait(1500);
  check('끝난 뒤 둘 다 메뉴, 기다리는 사람 없음', a.d.mode() === 'menu' && b.d.mode() === 'menu' && a.flat(a.$('rivalPicks').children[3]) === '온라인', a.flat(a.$('rivalPicks').children[3]));

  // ---- 상대가 창을 닫음 ----
  a.press(a.race('undead')); b.press(b.race('undead'));
  await until(() => a.d.mode() === 'play' && b.d.mode() === 'play', 20000);
  check('세 번째 판도 시작한다', a.d.mode() === 'play' && b.d.mode() === 'play');
  await wait(2000);
  const gone = performance.now();
  frames.b.requestAnimationFrame = () => 0;
  document.getElementById('b').remove();
  seats.b.close();
  await until(() => a.d.mode() === 'over', 40000);
  check('상대가 창을 닫으면 이긴다', a.$('verdict').textContent === '승리', `${((performance.now() - gone) / 1000).toFixed(1)}초 뒤`);
  a.press(a.$('toMenu'));
  const errors = [...frames.a.__errors, ...frames.b.__errors];
  check('콘솔 오류 없음', errors.length === 0, errors.join(' | '));
  for (const w of [frames.a, frames.b]) w.requestAnimationFrame = () => 0;
}

run().catch((error) => { failed++; say(`FAIL 시험이 멈췄다: ${error.stack}`); }).then(() => {
  say(failed ? `실패 ${failed}개` : '모두 통과');
  const log = document.createElement('pre');
  log.id = 'testlog';
  log.textContent = `@@BEGIN\n${lines.join('\n')}\n@@END`;
  document.body.append(log);
});
