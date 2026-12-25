// 결과 화면에서 판을 돌아보는 표와 그래프. story.js가 적어 둔 것과 끝난 판의 상태를 보여 준다.

import { CRUMBLE_FROM, LEVEL_NAMES, MINE, RACES, TICK_RATE } from '../rules/data.js';
import { STORY_EVERY } from '../story.js';

const IDLE_GOLD = 250; // 이만큼 남기고 졌으면 골드를 제때 쓰지 않은 것이다. '보통'과 '어려움'이 진 110판에서는 많아야 236이 남았다
const GRAPH_STEPS = [20, 50, 100, 200, 300, 500, 1000, 2000, 3000]; // 세로줄의 눈금 간격

const reportNumber = new Intl.NumberFormat('ko-KR');
export const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`;

// 왜 졌는지 짐작하게 하는 사실 하나. 컴퓨터끼리 붙여 보면 이대로 한 쪽이 거의 늘 졌다(기계족의 건물을 흩어 놓은 쪽은 23%를 이겼다).
// 딱 맞는 것이 없으면 빈 글이다
function reportLesson(match, story, steps, me) {
  const foe = 1 - me;
  const { race, cells, gold, walls, bombed } = match.sides[me];
  if (gold >= IDLE_GOLD) return `골드가 ${reportNumber.format(gold)} 남아 있었습니다. 남는 골드로는 더 비싼 건물을 짓거나 업그레이드하세요.`;
  if (story.merged[foe] >= 4 && story.merged[me] * 2 <= story.merged[foe]) {
    return `상대는 ${story.merged[foe]}번 합쳤고 우리는 ${story.merged[me]}번이었습니다. 같은 건물 3채가 모이면 바로 합쳐 보세요.`;
  }
  if (RACES[race].links) {
    const homes = [...cells.keys()].filter((cell) => cells[cell] && cells[cell].kind !== MINE);
    const alone = homes.filter((cell) => !match.neighbors(me, cell)).length;
    if (alone >= 2 && alone * 2 >= homes.length) return `건물 ${homes.length}채 가운데 ${alone}채가 홀로 떨어져 있었습니다. 위아래나 양옆으로 붙이면 유닛이 강해집니다.`;
  }
  if (steps[foe] >= 2 && steps[me] * 2 < steps[foe]) {
    return `상대는 업그레이드를 ${steps[foe]}번 올렸고 우리는 ${steps[me]}번이었습니다. 군대가 커지면 Q와 W를 눌러 보세요.`;
  }
  // 성벽이 하나도 뚫리지 않았으면 땅 유닛은 탑에 닿지 못한다
  if (walls.every((hp) => hp > 0)) return match.tick < CRUMBLE_FROM ? '성벽은 남아 있었지만 비행 유닛이 넘어와 탑을 무너뜨렸습니다.' : '';
  return bombed ? '' : '폭탄을 쓰지 않았습니다. 성벽이 뚫린 뒤에 B를 누르면 우리 쪽에 들어온 적이 모두 쓰러집니다.';
}

export class Report {
  #at;
  #crowds = []; // [우리, 상대]
  #from = 0;
  #most = 1; // 그래프 맨 위의 유닛 수

  // at: { versus 표, graph 그래프 전체, plot svg, scale 눈금 글자, spot 가리킨 때의 글, lesson 한 줄 }
  constructor(at) {
    this.#at = at;
    at.graph.addEventListener('pointermove', (e) => this.#point(e.clientX));
    at.graph.addEventListener('pointerleave', () => this.#point(null));
  }

  show(match, story, me, lost) {
    const at = this.#at;
    const foe = 1 - me;
    const pair = (list) => [list[me], list[foe]];
    const steps = match.sides.map(({ upgrades }) => upgrades.reduce((sum, level) => sum + level, 0));
    at.versus.tBodies[0].innerHTML = [
      ['지은 건물', match.sides.map(({ built }) => `${built}채`)],
      ['합친 횟수', story.merged.map((times) => `${times}번`)],
      ['최고 레벨', story.best.map((level) => LEVEL_NAMES[level] ?? '없음')],
      ['업그레이드', steps.map((times) => `${times}번`)],
      ['광부', story.miners.map((miners) => `${miners}명`)],
      ['골드 상자', story.chests.map((chests) => `${chests}개`)],
      ['내보낸 유닛', story.sent(match).map((units) => `${reportNumber.format(units)}명`)],
      ['쓰러뜨린 적', story.slain.map((units) => `${reportNumber.format(units)}명`)],
      ['최다 처치', story.heroes().map((name) => name ?? '없음')],
    ].map(([name, texts]) => `<tr><th scope="row">${name}</th>${pair(texts).map((text) => `<td>${text}</td>`).join('')}</tr>`).join('');

    const text = lost ? reportLesson(match, story, steps, me) : '';
    at.lesson.hidden = !text;
    at.lesson.textContent = text;

    this.#crowds = story.crowds.map(pair);
    this.#from = story.from;
    at.graph.hidden = this.#crowds.length < 3; // 점이 둘뿐이면 흐름이라고 할 것이 없다
    if (!at.graph.hidden) this.#draw();
  }

  // 그래프 안의 자리는 백분율이다. svg의 viewBox도 0부터 100까지다. 화면에서는 늘어나므로 선의 굵기는 따로 지킨다
  #x(i) {
    return (i / (this.#crowds.length - 1)) * 100;
  }

  #y(units) {
    return 100 - (units / this.#most) * 100;
  }

  #draw() {
    const at = this.#at;
    const top = Math.max(1, ...this.#crowds.flat());
    const step = GRAPH_STEPS.find((size) => top / size <= 4) ?? GRAPH_STEPS.at(-1);
    this.#most = Math.ceil(top / step) * step;
    const marks = [];
    for (let units = 0; units <= this.#most; units += step) marks.push(units);
    const line = (which) => this.#crowds.map((units, i) => `${i ? 'L' : 'M'}${this.#x(i).toFixed(2)} ${this.#y(units[which]).toFixed(2)}`).join('');
    at.plot.innerHTML = `${marks.map((units) => `<path class="grid" d="M0 ${this.#y(units)}H100"/>`).join('')}<path class="foe" d="${line(1)}"/><path class="home" d="${line(0)}"/>`;
    const end = this.#from + (this.#crowds.length - 1) * STORY_EVERY;
    at.scale.innerHTML = `<div>${marks.map((units) => `<span style="top:${this.#y(units)}%">${reportNumber.format(units)}</span>`).join('')}</div><b>${clockText(this.#from / TICK_RATE)}</b><b>${clockText(end / TICK_RATE)}</b>`;
    const [ours, others] = [0, 1].map((which) => Math.max(...this.#crowds.map((units) => units[which])));
    at.plot.setAttribute('aria-label', `전장의 유닛 수. 가장 많을 때 우리 ${ours}명, 상대 ${others}명`);
    this.#point(null);
  }

  // 가리킨 때의 유닛 수를 적는다. null이면 거둔다
  #point(x) {
    const { plot, spot } = this.#at;
    spot.hidden = x === null;
    if (x === null) return;
    const box = plot.getBoundingClientRect();
    const last = this.#crowds.length - 1;
    const i = Math.max(0, Math.min(last, Math.round(((x - box.left) / box.width) * last)));
    const [ours, others] = this.#crowds[i];
    spot.style.left = `${this.#x(i)}%`;
    spot.dataset.turn = i > last / 2; // 오른쪽 절반에서는 글을 왼쪽에 적는다
    spot.innerHTML = `<p><b>${clockText((this.#from + i * STORY_EVERY) / TICK_RATE)}</b><span class="key">우리 ${reportNumber.format(ours)}명</span><span class="key foe">상대 ${reportNumber.format(others)}명</span></p>`
      + `<i class="home" style="top:${this.#y(ours)}%"></i><i class="foe" style="top:${this.#y(others)}%"></i>`;
  }
}
