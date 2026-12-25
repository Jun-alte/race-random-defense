// 시험 도구: 실제 포인터와 키보드 이벤트를 흉내 낸다. 뒤에 붙는 시나리오가 scenario()를 정의한다.
const lines = [];
const say = (text) => { lines.push(text); };
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  say(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : ` [${detail}]`}`);
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const frames = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise((done) => requestAnimationFrame(done)); };
const until = async (test, limit = 60000) => {
  const from = performance.now();
  while (!test() && performance.now() - from < limit) await wait(30);
  return test();
};

const d = window.defense;
const $ = (id) => document.getElementById(id);
const canvas = $('view');
const side = () => d.game().me;
const me = () => d.match().sides[side()];
const foe = () => d.match().sides[1 - side()];
const canMerge = (cell) => d.match().canMerge(side(), cell);
const mergeCell = () => me().cells.findIndex((c, n) => c && canMerge(n));
// 칸의 자리는 진짜 view/layout.js에서 온다(layout-kit.ps1). 내 기지는 진영과 상관없이 늘 화면 왼쪽이고, 0번 열이 가운데에 가깝다
const { COLS: COLUMNS, BASE_HEIGHT: HILL } = LAYOUT;
const cellAt = (cell, height = 0) => d.camera.toScreen(LAYOUT.cellX(0, cell), LAYOUT.cellY(cell), HILL + height);
// 건물을 놓기 좋은 순서: 가운데 가까운 열부터, 가운데 줄부터
const GOOD = Array.from({ length: LAYOUT.CELLS }, (_, n) => n)
  .sort((a, b) => (a % COLUMNS) - (b % COLUMNS) || Math.abs(Math.floor(a / COLUMNS) - 2) - Math.abs(Math.floor(b / COLUMNS) - 2));
const fire = (el, type, x, y, more = {}) => el.dispatchEvent(new PointerEvent(type, {
  bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 1, pointerType: 'mouse', isPrimary: true, ...more,
}));
const under = (x, y) => document.elementFromPoint(x, y);
let over = null; // 포인터가 올라가 있는 카드나 폭탄 단추
const move = (x, y) => {
  const el = under(x, y) ?? canvas;
  const now = el.closest('.card, #bomb');
  if (now !== over) {
    over?.dispatchEvent(new PointerEvent('pointerleave'));
    over = now;
    over?.dispatchEvent(new PointerEvent('pointerenter'));
  }
  fire(el, 'pointermove', x, y);
};
const down = (x, y) => { const el = under(x, y); fire(el, 'pointerdown', x, y); return el; };
const up = (x, y) => fire(under(x, y) ?? canvas, 'pointerup', x, y);
// 화면 위치를 누른다. 그 자리에 정말 보이는 요소가 이벤트를 받으므로 가려진 버튼은 실패한다.
const tap = (x, y) => {
  move(x, y);
  const el = down(x, y);
  up(x, y);
  const target = el.closest('button, input, dialog') ?? el;
  if (!target.disabled) target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 }));
  return el;
};
const centre = (el) => { const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const press = (el) => tap(...centre(el));
const tapCell = (cell, height) => { const p = cellAt(cell, height); return tap(p.x, p.y); };
const rightClick = () => canvas.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
const drag = async (from, to) => {
  move(...from); down(...from);
  for (let i = 1; i <= 6; i++) { move(from[0] + ((to[0] - from[0]) * i) / 6, from[1] + ((to[1] - from[1]) * i) / 6); await frames(1); }
  up(...to);
  await frames();
};
const key = (code, target = document.body) => {
  const event = new KeyboardEvent('keydown', { code, key: code === 'Space' ? ' ' : code, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
};
const cards = () => [...document.querySelectorAll('#cards .card')].filter((el) => !el.hidden);
const card = (kind) => (kind === LAYOUT.MINE ? $('mine') : cards().find((el) => Number(el.dataset.kind) === kind));
const kindsOf = (name) => LAYOUT.RACES[name].kinds;
const at = (row, col) => row * COLUMNS + col; // 줄은 위에서부터, 열은 가운데에서부터
// 기지를 비우고 [칸, 종류, 속성, 광부]들을 세운다
const stand = (base, list) => {
  base.cells.fill(null);
  for (const [cell, ...rest] of list) base.cells[cell] = builtOf(...rest);
};
const empties = () => me().cells.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
const spot = (cell, height = 0) => { const p = cellAt(cell, height); return [p.x, p.y]; };
const race = (name) => document.querySelector(`.race[data-race=${name}]`);
const rivalInput = (i) => $('rivalPicks').children[i].querySelector('input');
const shown = (el) => el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0;
const flat = (el) => el.innerText.replace(/\s+/g, ' ').trim();
const LANES = ['맨 위 길', '위쪽 길', '가운데 길', '아래쪽 길', '맨 아래 길'];
const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const keyOf = (kind) => KEYS[LAYOUT.RACES[me().race].kinds.flat().indexOf(kind)];
const statsOf = () => Object.fromEntries([...$('infoStats').children].map((row) => [row.children[0].textContent, row.children[1].textContent]));
const gemsIn = (el) => [...el.querySelectorAll('.gem')].reduce((sum, g) => sum | (LAYOUT.ELEMENTS[g.dataset.gem]?.bit ?? 0), 0);
// 아무 일도 일어나지 않게 상대를 세워 둔다
const calm = () => { if (d.game().bot) d.game().bot = null; };
// 이제부터 건물에서 유닛이 나오지 않게 한다. 화면에는 늘 19초쯤 남은 것으로 보인다
const noSpawn = () => setInterval(() => { d.match().spawnAt = d.match().tick + 19 * LAYOUT.TICK_RATE; }, 100);

// 안내 글이 기지와 전장 사이의 절벽을 벗어난 만큼 [위, 아래]. 벗어나지 않았으면 null
const level = (x, y, height) => d.camera.toScreen(x, y, height);
function offCliff(el) {
  const [front, back] = [level(0, LAYOUT.BASE_FRONT, HILL).y, level(0, -LAYOUT.HALF_DEPTH, 0).y];
  const r = el.getBoundingClientRect();
  return d.camera.zoom === 1 && (r.top < front - 1 || r.bottom > back + 1) ? [r.top - front, back - r.bottom].map(Math.round) : null;
}
// 시험하는 동안 뜬 글 가운데 두 줄이 되어 절벽을 벗어난 것
const tooLong = new Set();
new MutationObserver(() => { if (shown($('tray')) && shown($('tip')) && offCliff($('tip'))) tooLong.add($('tip').textContent); })
  .observe($('tip'), { childList: true, characterData: true, subtree: true });

// 지금 화면에서 글자가 넘치거나, 창 밖으로 나가거나, 서로 겹치는 곳을 찾는다
function problems() {
  const found = [];
  const name = (el) => el.id || `${el.tagName.toLowerCase()}.${el.className}:${el.textContent.trim().slice(0, 12)}`;
  const scrolls = (el) => el.closest('#codexList, #menu') !== null;
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg, #marks, script, style, #testlog') || !shown(el)) continue;
    const r = el.getBoundingClientRect();
    if (el.textContent.trim() && !el.querySelector('button, section, article, dl') && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && getComputedStyle(el).display !== 'inline') {
      found.push(`넘침 ${name(el)} ${el.scrollWidth}>${el.clientWidth}`);
    }
    if (el.tagName === 'BUTTON' && r.height < 43.5) found.push(`낮은 버튼 ${name(el)} ${r.height.toFixed(0)}`);
    if (!scrolls(el) && el !== canvas && (r.left < -0.6 || r.right > innerWidth + 0.6 || r.top < -0.6 || r.bottom > innerHeight + 0.6)) {
      found.push(`창 밖 ${name(el)} ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    }
    // 글자가 부모 상자 아래로 삐져나왔는지
    if (['BUTTON', 'ARTICLE'].includes(el.tagName)) {
      for (const inner of el.querySelectorAll('b, small, strong, p, h4, dl, span')) {
        if (!shown(inner)) continue;
        const q = inner.getBoundingClientRect();
        if (q.bottom > r.bottom + 1 || q.right > r.right + 1 || q.left < r.left - 1 || q.top < r.top - 1) found.push(`상자 밖 ${name(inner)} in ${name(el)}`);
      }
    }
    if (parseFloat(getComputedStyle(el).fontSize) < 13 && el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) found.push(`작은 글자 ${name(el)}`);
  }
  // 판과 안내 글이 기지나 전장을 가리지 않는지
  if (shown($('tray')) && d.camera.zoom === 1) {
    const under = $('tray').getBoundingClientRect().bottom;
    const over = $('status').getBoundingClientRect().top;
    const { BASE_FRONT, BASE_BACK, HALF_DEPTH, EDGE } = LAYOUT;
    const roof = level(0, BASE_BACK, HILL + 3.5).y;
    const [front, edge] = [level(0, BASE_FRONT, HILL).y, level(0, HALF_DEPTH, 0).y];
    if (roof < under - 1) found.push(`위쪽 판이 기지를 가림 ${(under - roof).toFixed(0)}`);
    if (edge > over + 1) found.push(`아래쪽 판이 전장을 가림 ${(edge - over).toFixed(0)}`);
    if (level(LAYOUT.cellX(0, COLUMNS - 1) - 2.3, BASE_FRONT, HILL).x < -1) found.push('기지가 창 밖');
    const unit = level(1, HALF_DEPTH, 0).x - level(0, HALF_DEPTH, 0).x; // 전장의 앞쪽 끝에서 1이 차지하는 픽셀
    if (level(-EDGE, HALF_DEPTH, 0).x + (d.camera.slide + d.camera.reach) * unit < -1) found.push('끝까지 밀어도 전장의 끝이 창 밖');
    const info = $('info');
    if (shown(info)) {
      const r = info.getBoundingClientRect();
      for (const el of info.querySelectorAll('h2, p, dl, button')) {
        const q = el.getBoundingClientRect();
        if (shown(el) && (q.top < r.top - 0.6 || q.bottom > r.bottom + 0.6)) found.push(`정보 창을 넘침 ${el.id || el.tagName} ${[q.top - r.top, r.bottom - q.bottom].map(Math.round)}`);
      }
    }
    const lesson = $('lesson');
    if (shown(lesson)) {
      const r = lesson.getBoundingClientRect();
      if (r.top < front - 1 || r.bottom > over + 1) found.push(`규칙 안내가 기지나 아래 판을 가림 ${[r.top - front, over - r.bottom].map(Math.round)}`);
    }
    for (const id of ['tip', 'band']) {
      const off = shown($(id)) && offCliff($(id));
      if (off) found.push(`${id}이 절벽을 벗어남 ${off}`);
    }
  }
  const boxes = ['purse', 'cards', 'info', 'infoEmpty', 'speed', 'stop', 'leave', 'bomb', 'sound', 'meter', 'tip', 'band', 'lesson', 'toFight', 'home', 'clock', 'map', 'crowd', 'foe', 'intro', 'rivalPicks', 'rivalNote', 'races']
    .map((id) => $(id)).concat([...document.querySelectorAll('claude-share')]).filter((el) => el && shown(el) && !el.closest('[inert]') && !(el.id === 'tip' && !el.textContent)); // 창에 덮인 것은 겹쳐도 된다
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    if (a.contains(b) || b.contains(a)) return;
    const p = a.getBoundingClientRect(); const q = b.getBoundingClientRect();
    const w = Math.min(p.right, q.right) - Math.max(p.left, q.left);
    const h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
    if (w > 1 && h > 1) found.push(`겹침 ${name(a)}×${name(b)} ${w.toFixed(0)}×${h.toFixed(0)}`);
  }));
  return found;
}
const checkLayout = (what) => { const found = problems(); check(`배치: ${what}`, found.length === 0, found.join(' / ')); };

async function runScenario() {
  const log = document.createElement('pre');
  log.id = 'testlog';
  log.style.cssText = 'position:fixed;left:-9999px';
  document.body.append(log);
  try {
    await scenario();
  } catch (error) {
    failed++;
    say(`FAIL 시험이 멈췄다: ${error.stack}`);
  }
  check('안내 글이 모두 한 줄에 들어간다', tooLong.size === 0, [...tooLong].join(' / '));
  check('콘솔 오류 없음', window.__errors.length === 0, window.__errors.join(' | '));
  say(failed ? `실패 ${failed}개` : '모두 통과');
  log.textContent = `@@BEGIN\n${lines.join('\n')}\n@@END`;
  window.requestAnimationFrame = () => 0; // 남은 가상 시간을 빨리 보낸다
}

// 상대 종족을 정해서 시작한다. main.js가 상대 종족과 시작값을 Math.random으로 정하므로 그동안만 값을 묶어 둔다
const startAgainst = async (mine, foes) => {
  const names = Object.keys(LAYOUT.RACES);
  const real = Math.random;
  Math.random = () => (names.indexOf(foes) + 0.37) / names.length;
  press(race(mine));
  Math.random = real;
  await frames(3);
};
// 결과 화면의 표와 그래프가 끝난 판과 맞는지. leapt면 시험이 시각을 건너뛰어서 점의 수가 걸린 시간과 맞지 않는다
function checkReport(name, leapt = false) {
  const story = d.story();
  const units = (side) => { const { id, side: sides, type, top } = d.match().battle; let n = 0; for (let i = 0; i < top; i++) if (id[i] && sides[i] === side && type[i] !== LAYOUT.RISEN) n++; return n; };
  const pair = (list) => [list[side()], list[1 - side()]];
  const row = (title, texts) => flat($('versus')).includes(`${title} ${texts.join(' ')}`);
  const steps = d.match().sides.map(({ upgrades }) => upgrades.reduce((a, b) => a + b));
  const wide = (n) => `${n.toLocaleString('ko-KR')}명`;
  check(`${name}: 결과의 표가 판과 맞는다`, row('지은 건물', pair(d.match().sides.map(({ built }) => `${built}채`)))
    && row('합친 횟수', pair(story.merged.map((n) => `${n}번`))) && row('업그레이드', pair(steps.map((n) => `${n}번`)))
    && row('골드 상자', pair(story.chests.map((n) => `${n}개`))) && row('쓰러뜨린 적', pair(story.slain.map(wide)))
    && row('내보낸 유닛', pair([0, 1].map((s) => wide(units(s) + story.slain[1 - s])))), flat($('versus')));
  const most = story.deeds.map((deeds) => Object.entries(deeds).reduce((best, deed) => (deed[1] > best[1] ? deed : best), ['없음', 0])[0]);
  const sums = story.deeds.map((deeds) => Object.values(deeds).reduce((a, b) => a + b, 0));
  check(`${name}: 가장 많이 쓰러뜨린 유닛이 맞는다`, row('최다 처치', pair(most)) && sums.join() === story.slain.join(), `${flat($('versus'))} ${JSON.stringify(story.deeds)}`);
  const points = story.crowds.length;
  check(`${name}: 유닛 수의 그래프가 있다`, points < 3 ? !shown($('graph')) : shown($('graph')) && $('plot').querySelectorAll('.home, .foe').length === 2 && (leapt || Math.abs(points - 1 - (d.match().tick - story.from) / LAYOUT.SPAWN_EVERY) <= 1), `점 ${points}개, ${flat($('plotScale'))}`);
  if (points < 3) return;
  const box = $('plot').getBoundingClientRect();
  fire($('graph'), 'pointermove', box.right - 1, box.top + 5);
  const said = flat($('plotSpot'));
  const inside = $('plotSpot').querySelector('p').getBoundingClientRect();
  check(`${name}: 그래프를 가리키면 그때의 유닛 수가 뜬다`, shown($('plotSpot')) && said.endsWith(pair(story.crowds.at(-1)).map((n, i) => `${['우리', '상대'][i]} ${wide(n)}`).join(' ')) && inside.left >= box.left && inside.right <= box.right, said);
  fire($('graph'), 'pointerleave', box.right + 40, box.top);
  check(`${name}: 벗어나면 사라진다`, !shown($('plotSpot')));
}
const quitToMenu = async () => { rightClick(); key('Escape'); await frames(); press($('quit')); await frames(3); };

// 상대 기지는 진영과 상관없이 늘 화면 오른쪽이다
const foeSpot = (cell, height = 1) => { const p = d.camera.toScreen(LAYOUT.cellX(1, cell), LAYOUT.cellY(cell), HILL + height); return [p.x, p.y]; };
const tapFoe = (cell, height) => tap(...foeSpot(cell, height));
const builtOf = (kind, gems = 0, miners = 0) => ({ kind, queue: 0, miners, gems });
