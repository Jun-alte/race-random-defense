import { CoopArena } from '../rules/coop.js';
import { Fronts } from '../rules/fronts.js';
import { TriangleArena } from '../rules/triangle-match.js';
import { RACES, TICK_RATE } from '../rules/data.js';
import { RULES_VERSION } from '../rules/version.js';
import { Story } from '../story.js';

// 같은 출처의 공개 방. 링크에는 방 번호만 들어가고 좌석 티켓은 창의 메모리에만 둔다.
export async function arenaRequest(op, info = {}) {
  const response = await fetch('/api/rooms', {
    method: 'POST', headers: {'Content-Type':'application/json'}, cache: 'no-store',
    body: JSON.stringify({op, edition: RULES_VERSION, ...info}),
    keepalive: op === 'leave', signal: AbortSignal.timeout(8500),
  });
  if (!response.ok) throw Error('방 서버가 응답하지 않습니다.');
  const result = await response.json();
  if (result.error) throw Object.assign(Error(result.error), {invalid: true});
  return result;
}

export class ArenaGame {
  constructor(key, room) {
    this.key = key;
    this.player = room.player;
    this.players = room.players;
    this.coop = room.coop ?? null;
    if (this.coop) {
      // 두 사람의 좌석 번호와 전장 진영 번호는 별개다. 사람은 모두 왼쪽 팀이다.
      this.fronts = new CoopArena(room.seed, room.players, this.coop);
      this.me = 0;
      this.match = this.fronts.view(this.player);
      this.story = new Story(this.match);
      this.stories = new Map([[this.match,this.story]]);
    } else {
      const Arena = room.players.length === 3 ? TriangleArena : Fronts;
      this.fronts = new Arena(room.seed, room.players.map(p => p.race));
      this.stories = new Map(this.fronts.matches.map(m => [m,new Story(m)]));
      this.select((this.player + 1) % this.players.length);
    }
    this.starting = true;
    this.state = 'play';
    this.busy = this.after = this.sequence = this.until = 0;
    this.sending = [];
    this.pending = [];
    this.last = performance.now();
    this.heartbeat = -Infinity;
    this.poll();
  }

  select(enemy) {
    if (this.coop) return;
    const view = this.fronts.view(this.player,enemy);
    if (!view || !this.fronts.alive[enemy] || this.done) return;
    this.enemy = enemy;
    this.match = view.match;
    this.me = view.me;
    this.story = this.stories.get(this.match.trio ?? this.match);
  }

  get done() {
    return this.closed || !this.fronts.alive[this.player] || this.fronts.winner >= 0 || this.state === 'broken';
  }

  command(action, a=0, b=0) {
    if (this.done || this.busy >= 12 || this.sequence >= 8192) return false;
    if (action === 'shift' && ((a !== 0 && a !== 1) || b !== 0)) return false;
    this.sending.push({seq:++this.sequence, action, a, b});
    this.busy++;
    this.flush();
    return true;
  }

  // 쓰기가 읽기를 기다리지 않게 한다. 쓰기끼리는 전송 순서를 지키며 재시도 때도 같은 seq를 쓴다.
  async flush() {
    if (this.done || this.writing || !this.sending.length) return;
    this.writing = true;
    const inputs = this.sending.slice(0,12);
    let retry = false;
    try {
      this.receive(await arenaRequest('sync',{...this.key,after:this.after,inputs}));
      this.sending.splice(0,inputs.length);
    } catch (error) {
      retry = true;
      this.failed(error);
    } finally {
      this.writing = false;
      if (!this.done && this.sending.length) {
        if (retry) this.retryTimer = setTimeout(()=>this.flush(),350);
        else this.flush();
      }
    }
  }

  failed(error) {
    if (this.done) return;
    const gap = performance.now() - this.last;
    if (error.invalid || gap > 42000) this.state = 'broken';
    else if (gap > 2000) this.state = 'wait';
  }

  receive(packet) {
    if (this.done) return;
    this.last = performance.now();
    this.state = 'play';
    // 두 응답이 겹치거나 역순으로 와도 서버의 순번을 한 번씩만 읽는다.
    for (const e of packet.events) {
      if (e.id <= this.after) continue;
      const player = this.players.findIndex(p=>p.n===e.seat);
      if (player<0 || e.tick<=this.fronts.tick) {
        this.state = 'broken';
        return;
      }
      this.after = e.id;
      this.pending.push({...e,player});
    }
    if (packet.elapsed >= 0) this.starting = false;
    // 한 페이지를 다 채웠다면 읽지 못한 조작이 남아 있을 수 있다.
    this.backlog = packet.events.length === 256;
    if (!this.backlog) this.until = Math.max(this.until,Math.floor(packet.elapsed*TICK_RATE/1000));
  }

  async poll() {
    if (this.done || this.active) return;
    this.active = true;
    clearTimeout(this.timer);
    const start = performance.now();
    const beat = start - this.heartbeat > 4600;
    let retry = false;
    try {
      this.receive(await arenaRequest('sync',{...this.key,after:this.after,beat}));
      if (beat) this.heartbeat = start;
    } catch (error) {
      retry = true;
      this.failed(error);
    } finally {
      this.active = false;
      if (!this.done) this.timer = setTimeout(()=>this.poll(),retry ? 650 :
        this.backlog ? 0 : Math.max(20,125 - (performance.now()-start)));
    }
  }

  // 확정된 명령은 해당 틱의 시작에 반영한다. 서버가 그 틱을 닫을 때까지 전투는 진행하지 않는다.
  applyOrders() {
    while (this.pending[0]?.tick <= this.fronts.tick+1) {
      const {player, action, a, b} = this.pending.shift();
      if (action === 'exit') this.fronts.forfeit(player);
      else {
        this.fronts.command(player,action,a,b);
        if (player === this.player) this.busy--;
      }
    }
  }

  advance(want, each) {
    if (this.done) return 0;
    if (performance.now() - this.last > 2400) this.state = 'wait';
    if (performance.now() - this.last > 1000) this.poll();
    const left = this.until - this.fronts.tick;
    const maximum = Math.min(left, want + Math.min(48, Math.max(0,left - 2)));
    let made = 0;
    while (!this.done && made < maximum) {
      this.applyOrders();
      this.fronts.step();
      for (const [match,story] of this.stories) if (match.tick === this.fronts.tick) story.note(match);
      if (!this.coop && !this.done && !this.fronts.alive[this.enemy]) this.select(this.fronts.alive.findIndex((alive,i)=>alive && i!==this.player));
      each();
      made++;
    }
    if (!this.done) this.applyOrders();
    return made;
  }

  // 4인전에서는 모든 전선을 합치고, 3인전에서는 공통 전장을 한 번만 센다.
  damageTeams() {
    if (this.coop) return this.match.rosters.map((team,side) => ({
      label:(side?'적군':'아군')+' · '+team.map(race=>RACES[race].name).join(' / '),
      damage:this.story.damage[side],
    }));
    const teams = this.players.map(({race}, p) => ({
      label: (p === this.player ? '나 ' : '') + 'P' + (p+1) + ' · ' + RACES[race].name,
      damage: Object.create(null),
    }));
    for (const [match, story] of this.stories) {
      match.players.forEach((p, side) => {
        const damage = teams[p].damage;
        for (const [name, hit] of Object.entries(story.damage[side])) {
          const sum = damage[name] ??= { units: 0, structures: 0 };
          sum.units += hit.units;
          sum.structures += hit.structures;
        }
      });
    }
    return [teams[this.player], ...teams.filter((_, p) => p !== this.player)];
  }

  close() {
    if (this.closed) return;
    clearTimeout(this.timer);
    clearTimeout(this.retryTimer);
    if (this.fronts.alive[this.player] && this.fronts.winner < 0) arenaRequest('leave',this.key).catch(()=>{});
    this.closed = true;
  }
}
