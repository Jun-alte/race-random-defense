// 혼자하기의 1대1, 3인 개인전, 팀전에서 AI의 종족을 고른다.
import { PLAYABLE_RACES, canPickRace } from '../rules/picks.js';
import { RACES, TEAM_TURN_TICKS, TICK_RATE, UNIT_LIFETIME } from '../rules/data.js';

// 저장된 1~3은 팀당 인원이고, 그 외 값은 별도 모드를 구분한다.
export const SOLO_TRIANGLE_MODE = 4;
const SANDBOX_MODE = 5;

export class TeamPicker {
  constructor(size, onChange) {
    this.controls = document.getElementById('teamSetup');
    this.options = document.getElementById('teamOptions');
    this.buttons = [...document.querySelectorAll('#squads button')];
    this.slots = [...this.options.querySelectorAll('select')];
    this.opponents = document.getElementById('botOpponents');
    this.second = document.getElementById('botRace2');
    this.strip = document.getElementById('teamStrip');
    this.lastUpdate = -1;
    this.size = this.buttons.some(button => Number(button.dataset.format) === size) ? size : 1;
    this.buttons.forEach(button => button.onclick = () => {
      this.size = Number(button.dataset.format);
      onChange(this.size);
    });
    for (const slot of [...this.slots, this.second]) {
      slot.add(new Option('무작위',''));
      for (const id of PLAYABLE_RACES) slot.add(new Option(RACES[id].name, id));
    }
  }

  get sandbox() {
    return this.size === SANDBOX_MODE;
  }

  get teamSize() {
    return this.size === 2 || this.size === 3 ? this.size : 1;
  }

  show(online) {
    const triangle = !online && this.size === SOLO_TRIANGLE_MODE;
    this.controls.hidden = online;
    this.options.hidden = online || this.teamSize === 1;
    if (!this.options.hidden) {
      const seconds = TEAM_TURN_TICKS / TICK_RATE;
      this.options.querySelector('p').textContent =
        `내가 1번입니다. 양 팀이 한 명씩 ${seconds}초마다 교대하고, 내 차례는 ${seconds * this.teamSize}초마다 돌아옵니다. 살아남은 유닛은 소환 후 최대 ${UNIT_LIFETIME / TICK_RATE}초간 함께 싸웁니다.`;
    }
    this.opponents.classList.toggle('freeForAll', triangle);
    document.getElementById('botRace2Field').hidden = !triangle;
    document.getElementById('triangleNote').hidden = !triangle;
    document.getElementById('rivalRaceLabel').textContent = triangle ? 'AI 1' : this.teamSize === 1 ? '상대 종족' : '적군 1번';
    this.buttons.forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.format) === this.size)));
    this.slots.forEach((slot, i) => slot.hidden = this.options.hidden || i % 2 >= this.teamSize - 1);
  }

  restoreTriangle(races) {
    this.size = SOLO_TRIANGLE_MODE;
    document.getElementById('botRace').value = canPickRace(races[1]) ? races[1] : '';
    this.second.value = canPickRace(races[2]) ? races[2] : '';
    this.show(false);
  }

  rosters(race, enemy) {
    const triangle = this.size === SOLO_TRIANGLE_MODE;
    const teams = triangle ? [[race, enemy, this.second.value]] : [[race], [enemy]];
    if (!triangle) {
      for (let side = 0; side < 2; side++) for (let k = 0; k < this.teamSize - 1; k++) {
        teams[side].push(this.slots[side * 2 + k].value);
      }
    }
    // 직접 고른 종족은 중복을 허용한다. 무작위로 고르는 자리는 나머지 종족에서 뽑는다.
    const used = new Set(teams.flat());
    const pool = PLAYABLE_RACES.filter(id => !used.has(id));
    const filled = teams.map(team => team.map(id => canPickRace(id) ? id : pool.splice(Math.floor(Math.random() * pool.length), 1)[0]));
    return triangle ? filled[0] : filled;
  }

  update(match, force = false) {
    // 배속이나 연결 지연으로 몇 틱을 건너뛰어도 교대 직후의 명단을 표시한다.
    const bucket = Math.floor(match.tick / 5);
    if (!force && (!match.rosters || bucket === this.lastUpdate)) return;
    this.lastUpdate = bucket;
    this.strip.hidden = !match.rosters;
    if (!match.rosters) return;
    const size = match.rosters[0].length;
    const tags = this.strip.children;
    const mine = match.coopSeat ?? 0;
    const together = match.coopSeat != null;
    const wait = Math.ceil((match.spawnAt - match.tick) / TICK_RATE);
    const current = match.activeSeat < 0 ? '준비 중' : `${match.activeSeat + 1}번 출전`;
    const status = `${size}대${size} · ${current}\n다음 ${match.nextSeat + 1}번 · ${wait}초`;
    if (tags[1].textContent !== status) tags[1].textContent = status;
    // 적군은 공개된 종족과 출전 순서만 표시한다.
    match.rosters.forEach((races, side) => {
      const row = tags[side * 2];
      if (row.children.length !== size) row.replaceChildren(...races.map(() => document.createElement('em')));
      races.forEach((raceId, seat) => {
        const tag = row.children[seat];
        const race = RACES[raceId].name;
        const built = side ? null : match.bases[side][seat].built;
        let label = race;
        if (!side && seat === mine) label = '나';
        else if (!side && together && seat < 2) label = match.coopAlive[seat] ? '친구' : 'AI 대행';
        const text = `${'①②③'[seat]} ${label}` + (side ? '' : ` ${built}`);
        if (force || tag.textContent !== text) {
          tag.textContent = text;
          tag.title = `${side ? '적군' : '아군'} ${seat + 1}번 · ${label === race ? race : label + ' ' + race}` + (side ? '' : ` · 건물 ${built}채`);
        }
        const active = String(seat === match.activeSeat);
        if (tag.getAttribute('aria-current') !== active) tag.setAttribute('aria-current', active);
      });
    });
  }
}
