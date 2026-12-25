// 시험용 껍데기: 연결 없이 온라인 화면을 확인한다. window.__lobby로 다른 사람을 흉내 낸다.
import { Bot } from '../rules/bot.js';
import { Match } from '../rules/match.js';

class FakeDuel {
  constructor(race, me, delay) {
    this.match = new Match(7, me ? ['machine', race] : [race, 'machine']);
    this.me = me;
    this.state = 'play';
    this.queue = [];
    this.delay = delay;
    this.closed = false;
    this.bot = new Bot(this.match, 1 - me);
  }

  get busy() {
    return this.queue.length;
  }

  command(action, a, b) {
    if (this.state !== 'play') return false;
    this.queue.push({ at: this.match.tick + this.delay, action, a, b });
    return true;
  }

  advance(want, each) {
    if (this.state !== 'play') return 0;
    let done = 0;
    while (done < want && this.match.winner < 0) {
      while (this.queue.length && this.queue[0].at <= this.match.tick) {
        const { action, a, b } = this.queue.shift();
        window.__applied.push({ action, a, b, ok: this.match.command(this.me, action, a, b) });
      }
      this.bot.step();
      this.match.step();
      each();
      done++;
    }
    return done;
  }

  close() {
    this.closed = true;
  }
}

export class Lobby {
  constructor(room, { onChange, onDuel }) {
    Object.assign(this, { here: 0, waiting: 0, seeking: null, looks: 0, onChange, onDuel });
    window.__lobby = this;
    window.__applied = [];
  }

  seek(race) {
    this.seeking = race;
  }

  cancel() {
    this.seeking = null;
  }

  look() {
    this.looks++;
  }

  set(here, waiting) {
    this.here = here;
    this.waiting = waiting;
    this.onChange();
  }

  pair(me = 1, delay = 8) {
    const duel = new FakeDuel(this.seeking, me, delay);
    this.seeking = null;
    this.onDuel(duel);
    return duel;
  }
}
