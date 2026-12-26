import { LocalGame } from './game.js';
import { Bot, BOT_LEVELS } from './rules/bot.js';
import { RACES } from './rules/data.js';
import { TriangleArena, TriangleMatch } from './rules/triangle-match.js';
import { Story } from './story.js';

// 두 AI 모두 실제 세 진영을 보고 판단한다. 화면에서 상대를 바꿔도 전투와 명령은 같은 판에 적용한다.
export class LocalTriangleGame extends LocalGame {
  constructor(seed, races, level = 1, resumed = null) {
    if (!Number.isInteger(level) || !BOT_LEVELS[level]) throw new RangeError('잘못된 AI 난이도입니다.');
    const fronts = resumed?.fronts ?? new TriangleArena(seed, races);
    const enemy = resumed?.enemy ?? 1;
    super(fronts.view(0, enemy).match);
    this.localTriangle = true;
    // 두 상대 보기 모두 같은 원본을 참조한다. 미니맵에서도 같은 AI 번호를 쓴다.
    fronts.trio.localTriangle = true;
    this.fronts = fronts;
    this.player = 0;
    this.enemy = enemy;
    this.players = fronts.trio.sides.map(({ race }) => ({ race }));
    this.bots = [1, 2].map(side => new Bot(fronts.trio, side, BOT_LEVELS[level]));
    this.story = new Story(fronts.trio, resumed?.story);
  }

  get done() {
    return !this.fronts.alive[this.player] || this.fronts.winner >= 0;
  }

  select(enemy) {
    const view = this.fronts.view(this.player, enemy);
    if (!view || !this.fronts.alive[enemy] || this.done) return;
    this.enemy = enemy;
    this.match = view.match;
  }

  command(action, a, b) {
    return !this.done && this.fronts.command(this.player, action, a, b);
  }

  frontReach(side = this.me, past) {
    return this.match.frontReach(side, past);
  }

  advance(want, each) {
    let made = 0;
    while (made < want && !this.done) {
      for (const bot of this.bots) if (this.fronts.alive[bot.side]) bot.step();
      this.fronts.step();
      this.story.note(this.fronts.trio);
      if (!this.done && !this.fronts.alive[this.enemy]) this.select(3 - this.enemy);
      each();
      made++;
    }
    return made;
  }

  damageTeams() {
    return this.players.map(({ race }, p) => ({
      label: (p === this.player ? '나' : 'AI ' + p) + ' · ' + RACES[race].name,
      damage: this.story.damage[p],
    }));
  }

  save() {
    return { ...this.fronts.trio.save(), localTriangle: true, enemy: this.enemy };
  }

  static restore(data, level, story) {
    if (data?.localTriangle !== true || !Number.isInteger(level) || !BOT_LEVELS[level]) return null;
    const trio = TriangleMatch.restore(data);
    if (!trio || trio.winner >= 0 || !trio.alive[0] || ![1, 2].includes(data.enemy) || !trio.alive[data.enemy]) return null;
    const fronts = TriangleArena.fromMatch(trio);
    return new LocalTriangleGame(null, null, level, { fronts, enemy: data.enemy, story });
  }
}
