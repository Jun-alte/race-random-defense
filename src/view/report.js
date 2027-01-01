// 결과 화면에서 판을 돌아보는 표와 그래프. story.js가 적어 둔 것과 끝난 판의 상태를 보여 준다.

import { LEVEL_NAMES, MINE, RACES, TICK_RATE, UNITS } from '../rules/data.js';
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
  if (Number.isFinite(gold) && gold >= IDLE_GOLD) return `골드가 ${reportNumber.format(gold)} 남아 있었습니다. 남는 골드로는 더 비싼 건물을 짓거나 업그레이드하세요.`;
  if (RACES[race].links) {
    const homes = [...cells.keys()].filter((cell) => cells[cell] && cells[cell].kind !== MINE);
    const alone = homes.filter((cell) => !match.neighbors(me, cell)).length;
    if (alone >= 2 && alone * 2 >= homes.length) return `건물 ${homes.length}채 가운데 ${alone}채가 홀로 떨어져 있었습니다. 위아래나 양옆으로 붙이면 유닛이 강해집니다.`;
  }
  if (steps[foe] >= 2 && steps[me] * 2 < steps[foe]) {
    return `상대는 업그레이드를 ${steps[foe]}번 올렸고 우리는 ${steps[me]}번이었습니다. 군대가 커지면 Q와 W를 눌러 보세요.`;
  }
  if (walls.every((hp) => hp > 0)) return '';
  return bombed ? '' : '폭탄을 쓰지 않았습니다. 성벽이 뚫린 뒤에 B를 누르면 우리 기지에 접근한 적을 쓰러뜨릴 수 있습니다.';
}

// 저장한 판에서 불러올 때도 유닛의 이름으로 초상화를 찾는다.
const REPORT_PORTRAITS = new Map(UNITS.flatMap((unit, i) => unit.model ? [[unit.name, i]] : []));
const reportDamageNumber = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 1 });
const damageText = n => n > 0 && n < 0.05 ? '<0.1' : reportDamageNumber.format(n);

function damageRanking(damage) {
  const rows = [];
  let units = 0, structures = 0;
  for (const [name, hit] of Object.entries(damage ?? {})) {
    const a = Number.isFinite(hit?.units) ? Math.max(0, hit.units) : 0;
    const b = Number.isFinite(hit?.structures) ? Math.max(0, hit.structures) : 0;
    if (hit?.units == null && hit?.structures == null) continue;
    rows.push({ name, units: a, structures: b, total: a + b });
    units += a;
    structures += b;
  }
  rows.sort((a, b) => b.total - a.total || b.units - a.units || a.name.localeCompare(b.name, 'ko'));
  return { rows, units, structures };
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

  show(match, story, me, lost, damageTeams) {
    const at = this.#at;
    const foe = 1 - me;
    // 3인 전장의 원본 기록은 전역 진영 번호로, 화면의 기지 두 개는 내 쪽부터 들어온다.
    const trio = match.triangle && story.slain.length === 3 ? match.trio : null;
    const pair = list => trio && list.length === 3 ? [list[match.player], list[match.enemy]] : [list[me], list[foe]];
    const order = trio ? [match.player, ...[0, 1, 2].filter(side => side !== match.player)] : [me, foe];
    const teams = damageTeams?.length ? damageTeams : order.map((side, index) => ({
      label: (!index ? '나' : trio ? 'P' + (side + 1) : '상대') + ' · ' + RACES[(trio ?? match).sides[side].race].name,
      damage: story.damage?.[side],
    }));
    const comparison = !match.triangle ? null : match.localTriangle ? 'AI ' + match.enemy : 'P' + (match.enemy + 1);
    this.#showDamage(teams, RACES[match.sides[foe].race].name, comparison);
    if (match.rosters) {
      at.damageScope.textContent = '각 팀의 모든 병력 합산';
      at.storyScope.textContent = match.coopSeat != null ? '경제는 나와 적군 주장 기준 · 전투는 팀 합산' : '경제는 양 팀 주장 기준 · 전투는 팀 합산';
    }
    const steps = match.sides.map(({ upgrades }) => upgrades.reduce((sum, level) => sum + level, 0));
    at.versus.tBodies[0].innerHTML = [
      ['지은 건물', match.sides.map(({ built }) => `${built}채`)],
      ['최고 레벨', story.best.map((level) => LEVEL_NAMES[level] ?? '없음')],
      ['업그레이드', steps.map((times) => `${times}번`)],
      ['광부', story.miners.map((miners) => `${miners}명`)],
      ['골드 상자', story.chests.map((chests) => `${chests}개`)],
      ['내보낸 유닛', story.sent(trio ?? match).map((units) => `${reportNumber.format(units)}명`)],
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

  #showDamage(teams, opponent, comparison) {
    const { damageTeams, damageScope, storyScope } = this.#at;
    const multi = teams.length > 2;
    damageScope.textContent = comparison != null ? '세 진영 전장' : multi ? '모든 전선 합산' : '전체 경기';
    storyScope.textContent = comparison != null ? '비교 상대 ' + comparison + ' · ' + opponent
      : multi ? '마지막 전선 · 상대 ' + opponent : '상대 ' + opponent;
    damageTeams.replaceChildren();
    const buttons = teams.map(({ label }, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.setAttribute('aria-controls', 'damageList');
      button.addEventListener('click', () => select(i));
      damageTeams.append(button);
      return button;
    });
    const select = index => {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
      this.#rank(teams[index], index !== 0);
    };
    select(0);
  }

  #rank({ label, damage }, theirs) {
    const { damageSummary, damageList, paint } = this.#at;
    const { rows, units, structures } = damageRanking(damage);
    const totals = damageSummary.querySelectorAll('b');
    [units + structures, units, structures].forEach((value, i) => {
      totals[i].textContent = damageText(value);
    });
    damageSummary.setAttribute('aria-label', label + ' 피해량 합계');
    damageList.setAttribute('aria-label', label + ' 유닛별 피해량 순위');
    damageList.replaceChildren();
    damageList.scrollTop = 0;
    if (!rows.length) {
      const empty = document.createElement('li');
      empty.className = 'damageEmpty';
      empty.textContent = '이 진영에서 피해를 준 유닛이 없습니다.';
      damageList.append(empty);
      return;
    }

    // 한 진영의 최댓값을 기준으로 두 피해 막대를 이어 붙인다. 피해 구분은 색과 글자로 모두 표시한다.
    const peak = rows[0].total || 1;
    rows.forEach(({ name, units, structures, total }, rank) => {
      const row = document.createElement('li');
      row.className = 'damageRow';
      row.innerHTML = '<span class="damageIndex" aria-hidden="true"></span><img alt="" draggable="false">' +
        '<div class="damageBody"><strong></strong><span class="damageSplit"><span class="hitUnits"></span><span class="hitFort"></span></span>' +
        '<b></b><div class="damageTrack" aria-hidden="true"><i></i><i></i></div></div>';
      row.querySelector('.damageIndex').textContent = rank + 1;
      const kind = REPORT_PORTRAITS.get(name);
      const img = row.querySelector('img');
      if (kind !== undefined) paint(img, kind, theirs);
      else img.hidden = true;
      row.querySelector('strong').textContent = name;
      row.querySelector('b').textContent = damageText(total);
      const split = ['적 유닛 ' + damageText(units), '성벽·탑 ' + damageText(structures)];
      row.querySelectorAll('.damageSplit span').forEach((el, i) => {
        el.textContent = damageText(i ? structures : units);
        el.setAttribute('aria-label', split[i]);
      });
      row.title = name + ' · ' + split.join(' · ') + ' · 합계 ' + damageText(total);
      row.setAttribute('aria-label', row.title);
      row.querySelectorAll('i').forEach((bar, i) => {
        bar.style.width = 100 * (i ? structures : units) / peak + '%';
      });
      damageList.append(row);
    });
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
